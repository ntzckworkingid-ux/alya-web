import { icon } from '../lib/anime-icons.js';
import { createStreamHero } from '../stream-hero/stream-hero.js';
import { ago, clock } from '../lib/anime-watch.mjs';
import { DEFAULT_CATEGORIES, FEED_POSITIONS, bookItem, browseBooks, coverProxyUrl, detailBook, feedBooks, formatCount, homeBooks, homeCategories, mergeBooks, needsCoverProxy, searchBooks, streamSources } from './model.mjs';

const FALLBACK_BOOK = { bookId: '41000119953', title: 'Drama Dramabox' };
const CRAWL_BATCH = 4;          // jumlah permintaan paralel per gelombang
const CRAWL_GAP = 1500;         // jeda antar gelombang (ms) supaya tidak melewati batas permintaan
const MAX_PAGE = 15;            // halaman terdalam per sumber (feed/kategori); berhenti lebih awal bila tidak ada judul baru
const CATALOG_TTL = 30 * 60_000; // hasil dipakai ulang 30 menit agar tidak memuat ulang terus
const SEARCH_MAX_PAGE = 6;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
// Antrean sumber katalog: feed (Top Hits, dll.) lalu setiap kategori, halaman demi halaman.
const freshQueue = categories => [
  ...FEED_POSITIONS.map(item => ({ kind: 'feed', id: item.id, label: item.name, page: 1, tries: 0 })),
  ...categories.map(item => ({ kind: 'browse', id: item.id, label: item.name, page: 1, tries: 0 }))
];

export function createDracin({ h, state, social, toast, sheet, favButton }) {
  let root = null, feed = null, observer = null, generation = 0, seriesToken = 0, detailToken = 0;
  let pending = new Set(), items = [], books = [], homeCatalog = [], seriesIndex = 0, loadingSeries = false, activeIndex = -1, activeVideo = null;
  let currentBook = null, currentDetail = null, catalogQuery = '', catalogMode = 'all', selectedCategory = '', selectedTag = '', knownCategories = [];
  const loadedBooks = new Set();
  // Cache topik bertahan walau tab Dracin ditutup/dibuka lagi (destroy tidak menghapusnya).
  const topicCache = { rows: [], queue: null, at: 0, categories: [] };
  let sideEl = null, backdropEl = null, sideBookId = '', keyHandler = null;
  let crawling = false, loadingMore = false, searchPage = 1, searchExhausted = false, refreshCatalog = null;
  const fmt = formatCount;
  const sh = createStreamHero({ h, icon });

  /* ---------- riwayat & lanjutkan menonton ---------- */
  // Progres disimpan per episode di users/{uid}/dracinProgress (id episode: {drama_id}_{nomor}).
  const progressCache = new Map(), progressLoads = new Map();
  let historyCache = { at: 0, rows: [] }, cacheUid = '', flushHandler = null;
  const sessionUid = () => {
    const uid = state()?.uid || '';
    if (uid !== cacheUid) { cacheUid = uid; progressCache.clear(); progressLoads.clear(); historyCache = { at: 0, rows: [] }; }
    return uid;
  };
  const epDone = p => p.dur > 0 && p.pos >= p.dur - 3;
  const epPartial = p => p.dur > 0 && p.pos >= 3 && !epDone(p);
  function loadProgress(bookId) {
    if (!sessionUid()) return Promise.resolve(new Map());
    if (progressCache.has(bookId)) return Promise.resolve(progressCache.get(bookId));
    if (!progressLoads.has(bookId)) {
      progressLoads.set(bookId, social.progressOf(bookId)
        .then(map => { progressCache.set(bookId, map); return map; })
        .catch(() => new Map())
        .finally(() => progressLoads.delete(bookId)));
    }
    return progressLoads.get(bookId);
  }
  async function loadHistory(force = false) {
    if (!sessionUid()) return [];
    if (!force && Date.now() - historyCache.at < 20_000) return historyCache.rows;
    const rows = await social.recent(30);
    historyCache = { at: Date.now(), rows };
    return rows;
  }
  // Simpan posisi tonton (maks. tiap 8 detik kecuali dipaksa: jeda, selesai, pindah episode, tab ditutup).
  function saveProgressNow(item, force = false) {
    if (!item?.video || !sessionUid()) return;
    const video = item.video, dur = video.duration, pos = video.currentTime;
    if (!dur || !Number.isFinite(dur) || pos < 1) return;
    const now = Date.now();
    if (!force && now - (item.savedAt || 0) < 8000) return;
    item.savedAt = now;
    const cover = item.book.cover || '';
    const image = /^https:\/\//.test(cover) && cover.length <= 2048 ? cover : '';
    social.saveProgress(item.episode.videoId, { id: item.book.bookId, title: item.book.title, image }, item.episode.number, pos, dur);
    const entry = { epId: item.episode.videoId, anime: item.book.bookId, title: item.book.title, image, ep: String(item.episode.number), pos: Math.floor(pos), dur: Math.floor(dur), at: now };
    const map = progressCache.get(item.book.bookId) || new Map();
    map.set(entry.epId, entry); progressCache.set(item.book.bookId, map);
    historyCache.at = 0;
  }
  // Episode terakhir yang ditonton untuk satu drama (dari peta progres), dan ke mana harus lanjut.
  function resumeTarget(detail, map) {
    const last = [...map.values()].filter(p => p.anime === detail.bookId).sort((a, b) => b.at - a.at)[0];
    if (!last) return null;
    const num = Number(last.ep) || 1;
    const nextNo = epDone(last) ? num + 1 : num;
    let index = detail.episodes.findIndex(e => e.epNo === nextNo);
    const finishedAll = epDone(last) && index < 0;
    if (index < 0) index = detail.episodes.findIndex(e => e.epNo === num);
    if (index < 0) return null;
    return { index, epNo: detail.episodes[index].epNo, pos: finishedAll || epDone(last) ? 0 : last.pos, finishedAll };
  }

  function stopMedia() {
    try { saveProgressNow(items[activeIndex], true); } catch { /* progres opsional */ }
    observer?.disconnect(); observer = null;
    items.forEach(item => {
      try { item.hls?.destroy?.(); } catch {}
      item.hls = null; clearTimeout(item.timer);
      if (item.video) { item.video.pause(); item.video.removeAttribute('src'); item.video.load?.(); }
    });
    activeVideo = null; activeIndex = -1;
    if (keyHandler) { document.removeEventListener('keydown', keyHandler); keyHandler = null; }
    if (flushHandler) { window.removeEventListener('pagehide', flushHandler); document.removeEventListener('visibilitychange', flushHandler); flushHandler = null; }
    sideEl = backdropEl = null; sideBookId = '';
  }
  function destroy() {
    generation++; seriesToken++; detailToken++;
    stopMedia();
    pending.forEach(c => c.abort()); pending.clear();
    items = []; books = []; homeCatalog = []; loadedBooks.clear(); loadingSeries = false;
    loadingMore = false; crawling = false; searchPage = 1; searchExhausted = false; refreshCatalog = null;
    currentBook = currentDetail = null; catalogQuery = ''; catalogMode = 'all'; selectedCategory = ''; selectedTag = ''; knownCategories = [];
    root = feed = null;
  }
  async function api(action, params = {}, signal) {
    const url = new URLSearchParams({ action, ...Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)])) });
    const controller = signal ? null : new AbortController();
    if (controller) pending.add(controller);
    try {
      const response = await fetch('/api/dracin?' + url, { cache: 'no-store', signal: signal || controller.signal });
      const body = await response.json().catch(() => null);
      if (!response.ok || !body?.ok) throw new Error(body?.error || 'Dracin tidak bisa dimuat.');
      return body.data;
    } finally { if (controller) pending.delete(controller); }
  }
  const note = text => h('p', { class: 'dracin-note', role: 'status' }, text);
  const button = (label, action, cls = '') => h('button', { type: 'button', class: cls, onclick: action }, label);
  const backButton = (action, label = 'Kembali') => button([icon('back', 20), h('span', {}, label)], action, 'dracin-back');
  const resolvePosterSrc = url => (!url ? '' : needsCoverProxy(url) ? coverProxyUrl(url) : url);
  const coverNode = (book, className = 'dracin-cover') => {
    const wrap = h('div', { class: className });
    if (book?.cover) {
      const direct = !needsCoverProxy(book.cover);
      const img = h('img', {
        src: direct ? book.cover : coverProxyUrl(book.cover),
        alt: book.title || 'Poster drama',
        loading: 'lazy',
        decoding: 'async',
        referrerpolicy: 'no-referrer'
      });
      img.addEventListener('error', () => {
        if (direct && !img.dataset.px) {
          img.dataset.px = '1';
          img.src = coverProxyUrl(book.cover);
          return;
        }
        img.remove();
        wrap.prepend(h('span', { class: 'dracin-cover-fallback' }, 'DRAMA'));
      });
      wrap.append(img);
    } else wrap.append(h('span', { class: 'dracin-cover-fallback' }, 'DRAMA'));
    return wrap;
  };

  function posterCard(book) {
    const poster = coverNode(book, 'dracin-card-poster');
    if (book.isNew) poster.append(h('span', { class: 'dracin-new-badge' }, 'Baru'));
    if (book.views) poster.append(h('span', { class: 'dracin-card-views' }, icon('eye', 13), fmt(book.views)));
    const title = h('strong', { class: 'dracin-card-title' }, book.title);
    const meta = h('small', { class: 'dracin-card-meta' }, [book.category || book.tags?.[0], book.totalEpisodes ? `${book.totalEpisodes} episode` : book.status].filter(Boolean).join(' · ') || 'Drama pendek');
    const tagRow = book.tags?.length ? h('span', { class: 'dracin-card-tags' }, book.tags.slice(0, 2).map(tag => h('em', {}, tag))) : null;
    return button([poster, h('span', { class: 'dracin-card-copy' }, title, meta, tagRow)], () => showDetail(book), 'dracin-card');
  }

  const rankNames = (source, pickNames) => {
    const count = new Map();
    source.forEach(book => new Set(pickNames(book).map(x => String(x || '').trim()).filter(Boolean)).forEach(name => count.set(name, (count.get(name) || 0) + 1)));
    return [...count.entries()].sort((x, y) => y[1] - x[1]).slice(0, 40).map(([name]) => name);
  };
  const getCategories = source => {
    const fromBooks = rankNames(source, book => [book.category]);
    const names = new Set([...knownCategories.map(item => item.name), ...fromBooks]);
    return [...names].slice(0, 40);
  };
  const getTags = source => rankNames(source, book => book.tags || []);

  function applyCatalogFilters(source) {
    let rows = [...source];
    if (selectedCategory) rows = rows.filter(book => book.category === selectedCategory);
    if (selectedTag) rows = rows.filter(book => book.tags?.includes(selectedTag));
    if (catalogMode === 'rank') {
      const hasRank = rows.some(book => book.rank > 0 || book.views > 0);
      if (hasRank) rows.sort((a, b) => (b.views - a.views) || ((a.rank || Infinity) - (b.rank || Infinity)));
    } else if (catalogMode === 'new') {
      const hasNew = rows.some(book => book.isNew || book.updatedAt);
      if (hasNew) rows.sort((a, b) => Number(b.isNew) - Number(a.isNew) || String(b.updatedAt).localeCompare(String(a.updatedAt)));
    }
    return rows;
  }

  function renderCatalog({ source = books, title = '', emptyMessage = '' } = {}) {
    if (!root) return;
    stopMedia(); items = []; feed = null; refreshCatalog = null;
    root.classList.remove('dracin-player-mode', 'dracin-detail-mode');
    root.replaceChildren();
    const page = h('div', { class: 'dracin-catalog' });
    const head = h('header', { class: 'dracin-catalog-head' },
      h('div', { class: 'dracin-catalog-brand' }, h('span', { class: 'dracin-eyebrow' }, 'ALYA · STREAMING'), h('strong', {}, 'Dracin')),
      h('div', { class: 'dracin-head-side' },
        button([icon('clock', 16), h('span', {}, 'Riwayat')], () => showHistory(), 'dracin-history-button'),
        h('span', { class: 'dracin-catalog-caption' }, title || 'Drama pendek pilihan'))
    );
    const input = h('input', { type: 'search', maxlength: '120', placeholder: 'Cari judul drama…', autocomplete: 'off', value: catalogQuery, 'aria-label': 'Cari judul drama' });
    const searchStatus = h('div', { class: 'dracin-search-status', 'aria-live': 'polite' });
    const searchForm = h('form', { class: 'dracin-search-form', onsubmit: async event => {
      event.preventDefault();
      const query = input.value.trim();
      if (!query) { catalogQuery = ''; books = [...homeCatalog]; catalogMode = 'all'; selectedCategory = ''; selectedTag = ''; renderCatalog({ source: books }); return; }
      catalogQuery = query; searchStatus.textContent = 'Mencari…';
      try {
        const result = searchBooks(await api('search', { q: query }));
        books = result; searchPage = 1; searchExhausted = result.length === 0;
        selectedCategory = ''; selectedTag = ''; catalogMode = 'all';
        renderCatalog({ source: result, title: `Hasil pencarian “${query}”`, emptyMessage: 'Tidak ada drama yang cocok dengan pencarian ini.' });
      } catch (error) { searchStatus.textContent = error.message; }
    } }, icon('search', 20), input, h('button', { type: 'submit' }, 'Cari'));

    const categoryPanel = h('div', { class: 'dracin-category-panel', hidden: true });
    const categoryButton = button([icon('filter', 18), 'Kategori'], () => {
      categoryPanel.hidden = !categoryPanel.hidden;
      categoryButton.classList.toggle('is-active', !categoryPanel.hidden);
    }, 'dracin-filter-button' + (selectedCategory ? ' is-active' : ''));
    const tagPanel = h('div', { class: 'dracin-category-panel dracin-tag-panel', hidden: true });
    const tagButton = button([icon('filter', 18), 'Tag'], () => {
      tagPanel.hidden = !tagPanel.hidden;
      tagButton.classList.toggle('is-active', !tagPanel.hidden);
    }, 'dracin-filter-button' + (selectedTag ? ' is-active' : ''));
    const rankButton = button([icon('trophy', 18), 'Peringkat'], () => {
      catalogMode = catalogMode === 'rank' ? 'all' : 'rank';
      renderCatalog({ source, title });
    }, 'dracin-filter-button' + (catalogMode === 'rank' ? ' is-active' : ''));
    const newButton = button([icon('star', 18), 'Baru Tayang'], () => {
      catalogMode = catalogMode === 'new' ? 'all' : 'new';
      renderCatalog({ source, title });
    }, 'dracin-filter-button' + (catalogMode === 'new' ? ' is-active' : ''));
    const filters = h('div', { class: 'dracin-filter-row' }, categoryButton, tagButton, rankButton, newButton);

    // Katalog aktif: hasil pencarian bila sedang mencari, selain itu seluruh katalog beranda (terus bertambah).
    const currentSource = () => (catalogQuery ? books : homeCatalog.length ? homeCatalog : source);
    const fillCategories = rows => {
      const categories = getCategories(rows);
      categoryPanel.replaceChildren(button('Semua kategori', () => { selectedCategory = ''; renderCatalog({ source: currentSource(), title }); }, 'dracin-category-chip' + (!selectedCategory ? ' is-selected' : '')));
      categories.forEach(category => categoryPanel.append(button(category, () => { selectedCategory = category; renderCatalog({ source: currentSource(), title }); }, 'dracin-category-chip' + (selectedCategory === category ? ' is-selected' : ''))));
      if (!categories.length) categoryPanel.append(note('Kategori belum tersedia dari sumber drama.'));
      const tags = getTags(rows);
      tagPanel.replaceChildren(button('Semua tag', () => { selectedTag = ''; renderCatalog({ source: currentSource(), title }); }, 'dracin-category-chip' + (!selectedTag ? ' is-selected' : '')));
      tags.forEach(tag => tagPanel.append(button(tag, () => { selectedTag = tag; renderCatalog({ source: currentSource(), title }); }, 'dracin-category-chip' + (selectedTag === tag ? ' is-selected' : ''))));
      if (!tags.length) tagPanel.append(note('Tag belum tersedia dari sumber drama.'));
    };

    const sectionTitle = h('strong', {}), sectionCount = h('small', {});
    const sectionHead = h('div', { class: 'dracin-section-head' },
      h('div', {}, sectionTitle, sectionCount),
      (selectedCategory || selectedTag || catalogMode !== 'all' || catalogQuery) ? button('Atur ulang', () => { selectedCategory = ''; selectedTag = ''; catalogMode = 'all'; catalogQuery = ''; books = [...homeCatalog]; renderCatalog({ source: books }); }, 'dracin-reset-filter') : null
    );
    const grid = h('div', { class: 'dracin-grid' });
    const more = h('div', { class: 'dracin-more' });

    const fillMore = () => {
      more.replaceChildren();
      if (catalogQuery) {
        if (searchExhausted || searchPage >= SEARCH_MAX_PAGE || !books.length) return;
        more.append(button(loadingMore ? 'Memuat…' : 'Muat hasil berikutnya', loadMoreSearch, 'dracin-more-button'));
      } else if (crawling) {
        more.append(note(`Memuat drama lainnya… ${homeCatalog.length} judul sejauh ini`));
      } else if (topicCache.queue?.length) {
        more.append(button('Lanjutkan memuat drama', () => crawlCatalog(generation), 'dracin-more-button'));
      } else if (homeCatalog.length) {
        more.append(note(`Semua ${homeCatalog.length} drama sudah dimuat. Gunakan pencarian untuk judul lain.`));
      }
      more.querySelector('button')?.toggleAttribute('disabled', loadingMore);
    };

    // Mode urutan asli (tanpa kategori/peringkat/baru): cukup menambah kartu baru di ujung grid, tanpa membangun ulang. Jumlah kolom diatur CSS.
    const cols = { ready: false, count: 0 };
    const placeCard = book => grid.append(posterCard(book));
    const fillGrid = () => {
      const src = currentSource();
      const activeRows = applyCatalogFilters(src);
      sectionTitle.textContent = selectedTag ? `Tag: ${selectedTag}` : selectedCategory || (catalogMode === 'rank' ? 'Peringkat drama' : catalogMode === 'new' ? 'Baru tayang' : title ? 'Hasil pencarian' : 'Temukan drama');
      sectionCount.textContent = `${activeRows.length} judul`;
      const incremental = cols.ready && catalogMode === 'all' && !selectedCategory && !selectedTag && activeRows.length >= cols.count;
      if (incremental) activeRows.slice(cols.count).forEach(placeCard);
      else {
        grid.replaceChildren();
        activeRows.forEach(placeCard);
        cols.ready = activeRows.length > 0;
        if (!activeRows.length) grid.replaceChildren(h('div', { class: 'dracin-empty-catalog' }, h('strong', {}, 'Belum ada drama'), note(emptyMessage || 'Coba kata kunci atau kategori lain.')));
      }
      cols.count = activeRows.length;
      fillCategories(src);
      fillMore();
    };
    refreshCatalog = fillGrid;
    fillGrid();

    // Banner besar + peringkat hanya di beranda (tanpa pencarian, kategori, atau urutan khusus).
    const home = catalogMode === 'all' && !selectedCategory && !selectedTag && !catalogQuery;
    const covered = source.filter(book => book.cover);
    const banner = home ? sh.hero(covered.slice(0, 5).map(book => ({
      book, title: book.title, kind: 'Dracin', genres: (book.tags || []).slice(0, 3), synopsis: book.intro.length > 200 ? book.intro.slice(0, 197).trimEnd() + '…' : book.intro,
      chips: [book.isNew ? 'Baru' : '', book.totalEpisodes ? `${book.totalEpisodes} episode` : book.status, book.views ? `${fmt(book.views)} ditonton` : '']
    })), { art: slide => coverNode(slide.book, 'dracin-hero-cover'), onOpen: slide => showDetail(slide.book), label: 'Drama pilihan', bleed: 13 }) : null;
    const continueBox = home ? h('section', { class: 'dracin-continue', hidden: true }) : null;
    if (continueBox) fillContinue(continueBox);
    const ranked = home ? [...source].filter(book => book.views > 0).sort((a, b) => b.views - a.views).slice(0, 20) : [];
    const topRail = ranked.length >= 3 ? sh.topRail('Paling banyak ditonton', ranked.map(book => posterCard(book))) : null;
    page.append(...[head, banner, searchForm, searchStatus, filters, categoryPanel, tagPanel, continueBox, topRail, sectionHead, grid, more].filter(Boolean)); // append(null) menulis teks "null"
    root.append(page);
    if (catalogQuery) input.value = catalogQuery;
  }

  // Satu gelombang: ambil beberapa tugas (feed atau kategori, per halaman) dari antrean dan gabung tanpa duplikat.
  // Sumber yang masih memberi judul baru dilanjutkan ke halaman berikutnya (adaptif, aman bila sumber mengabaikan page).
  async function loadMoreCatalog(count = CRAWL_BATCH) {
    if (loadingMore || !root) return 'busy';
    const token = generation;
    if (!topicCache.queue) topicCache.queue = freshQueue(knownCategories);
    const tasks = topicCache.queue.splice(0, count);
    if (!tasks.length) return 'empty';
    loadingMore = true;
    const fetchTask = task => task.kind === 'feed'
      ? api('feed', { position: task.id, page: task.page }).then(data => feedBooks(data))
      : api('browse', { category_id: task.id, page: task.page }).then(data => browseBooks(data));
    const results = await Promise.allSettled(tasks.map(task => fetchTask(task).then(rows => ({ ...task, rows }))));
    if (token !== generation || !root) { topicCache.queue.unshift(...tasks); loadingMore = false; return 'stopped'; }
    topicCache.at = Date.now();
    let merged = homeCatalog, total = 0, failed = 0;
    results.forEach((result, index) => {
      if (result.status !== 'fulfilled') {
        failed++;
        const task = tasks[index];
        if (task.tries < 1) topicCache.queue.push({ ...task, tries: task.tries + 1 });
        return;
      }
      const { rows, ...task } = result.value;
      const label = task.kind === 'browse' ? task.label : '';
      const next = mergeBooks(merged, rows, label);
      merged = next.rows; total += next.added;
      if (next.added > 0 && task.page < MAX_PAGE) topicCache.queue.push({ ...task, page: task.page + 1, tries: 0 });
    });
    loadingMore = false;
    if (total) { homeCatalog = merged; topicCache.rows = homeCatalog; if (!catalogQuery) books = [...homeCatalog]; refreshCatalog?.(); }
    return failed === tasks.length ? 'failed' : total ? 'added' : 'idle';
  }

  // Muat seluruh antrean di latar belakang secara bertahap sampai habis (atau berhenti bila sumber bermasalah).
  async function crawlCatalog(token) {
    if (crawling || !root || token !== generation) return;
    crawling = true; refreshCatalog?.();
    let strikes = 0;
    try {
      while (token === generation && root) {
        while (token === generation && root?.classList.contains('dracin-player-mode')) await sleep(1500); // jangan rebutan kuota saat menonton
        if (token !== generation || !root) break;
        const outcome = await loadMoreCatalog(CRAWL_BATCH);
        if (outcome === 'busy' || outcome === 'empty' || outcome === 'stopped') break;
        if (outcome === 'failed') { if (++strikes >= 2) { toast('Drama tambahan belum bisa dimuat. Coba lagi nanti.'); break; } await sleep(4000); continue; }
        strikes = 0;
        await sleep(CRAWL_GAP);
      }
    } finally { if (token === generation) { crawling = false; refreshCatalog?.(); } }
  }

  // Halaman berikutnya untuk hasil pencarian (berhenti otomatis kalau sumber tidak memberi judul baru).
  async function loadMoreSearch() {
    if (loadingMore || !root || !catalogQuery) return;
    const token = generation, query = catalogQuery;
    loadingMore = true; refreshCatalog?.();
    try {
      const nextPage = searchPage + 1;
      const rows = searchBooks(await api('search', { q: query, page: nextPage }));
      if (token !== generation || !root || query !== catalogQuery) return;
      const next = mergeBooks(books, rows);
      searchPage = nextPage;
      if (!next.added) searchExhausted = true; else books = next.rows;
    } catch (error) { if (token === generation) toast(error.message); }
    finally { if (token === generation) { loadingMore = false; refreshCatalog?.(); } }
  }

  function historyCard(p, className) {
    const pct = p.dur ? Math.min(100, p.pos / p.dur * 100) : 0;
    const poster = coverNode({ cover: p.image, title: p.title }, className + '-poster');
    const bar = h('i', {}); bar.style.width = pct + '%';
    poster.append(h('span', { class: 'dracin-continue-bar' }, bar));
    const status = epDone(p) ? 'Selesai' : `${clock(p.pos)} / ${clock(p.dur)}`;
    return { poster, status };
  }
  function fillContinue(box) {
    loadHistory().then(rows => {
      if (!box.isConnected || !root || !rows.length) return;
      const cards = rows.slice(0, 10).map(p => {
        const { poster, status } = historyCard(p, 'dracin-continue');
        return button([poster, h('span', { class: 'dracin-continue-copy' }, h('strong', {}, p.title), h('small', {}, `Ep ${p.ep} · ${status}`))], () => resumeWatch(p), 'dracin-continue-card');
      });
      box.replaceChildren(
        h('div', { class: 'dracin-section-head' }, h('div', {}, h('strong', {}, 'Lanjutkan menonton'), h('small', {}, `${rows.length} drama terakhir`)), button('Riwayat', () => showHistory(), 'dracin-reset-filter')),
        h('div', { class: 'dracin-continue-row' }, cards)
      );
      box.hidden = false;
    }).catch(() => {});
  }
  // Buka drama langsung di episode terakhir (atau episode berikutnya bila sudah selesai).
  async function resumeWatch(p) {
    if (!root) return;
    const token = ++detailToken;
    toast('Membuka ' + p.title + '…');
    try {
      const detail = detailBook(await api('detail', { drama_id: p.anime }), { bookId: p.anime, title: p.title, cover: p.image });
      if (token !== detailToken || !root) return;
      if (!detail?.episodes?.length) throw new Error('Daftar episode belum tersedia.');
      const num = Number(p.ep) || 1, target = epDone(p) ? num + 1 : num;
      let index = detail.episodes.findIndex(e => e.epNo === target);
      if (index < 0) index = detail.episodes.findIndex(e => e.epNo === num);
      startPlayer(detail, Math.max(0, index));
    } catch (error) { if (token === detailToken) toast(error.message || 'Drama belum bisa dibuka.'); }
  }
  async function showHistory() {
    if (!root) return;
    if (!sessionUid()) return toast('Masuk untuk melihat riwayat nonton.');
    const token = ++detailToken;
    stopMedia(); items = []; feed = null;
    root.classList.remove('dracin-player-mode'); root.classList.add('dracin-detail-mode');
    const list = h('div', { class: 'dracin-history-list' }, note('Memuat riwayat…'));
    const clearButton = button('Hapus semua', () => {}, 'dracin-history-clear');
    clearButton.hidden = true;
    const page = h('div', { class: 'dracin-detail dracin-history' }, h('header', { class: 'dracin-detail-header' }, backButton(() => backToCatalog()), h('strong', {}, 'Riwayat nonton'), clearButton), list);
    root.replaceChildren(page);
    let rows = [];
    const forget = id => { progressCache.delete(id); historyCache.at = 0; };
    const paint = () => {
      clearButton.hidden = !rows.length;
      if (!rows.length) { list.replaceChildren(h('div', { class: 'dracin-empty-catalog' }, h('strong', {}, 'Belum ada riwayat'), note('Drama yang kamu tonton akan muncul di sini.'))); return; }
      list.replaceChildren(...rows.map(p => {
        const { poster, status } = historyCard(p, 'dracin-history-item');
        const open = button([poster, h('span', { class: 'dracin-history-copy' }, h('strong', {}, p.title), h('small', {}, `Episode ${p.ep} · ${status}`), h('small', {}, ago(p.at)))], () => resumeWatch(p), 'dracin-history-open');
        const remove = button(icon('x', 16), async () => {
          remove.disabled = true;
          try { await social.removeProgress(p.anime); forget(p.anime); rows = rows.filter(x => x.anime !== p.anime); paint(); }
          catch { remove.disabled = false; toast('Gagal menghapus riwayat.'); }
        }, 'dracin-history-remove');
        remove.setAttribute('aria-label', 'Hapus ' + p.title + ' dari riwayat');
        return h('div', { class: 'dracin-history-item' }, open, remove);
      }));
    };
    let armed = 0;
    clearButton.onclick = async () => {
      if (!armed) { armed = setTimeout(() => { armed = 0; clearButton.textContent = 'Hapus semua'; }, 3500); clearButton.textContent = 'Yakin? Ketuk lagi'; return; }
      clearTimeout(armed); armed = 0; clearButton.disabled = true;
      try { await Promise.all(rows.map(p => social.removeProgress(p.anime))); rows.forEach(p => forget(p.anime)); rows = []; paint(); }
      catch { toast('Sebagian riwayat gagal dihapus.'); }
      finally { clearButton.disabled = false; clearButton.textContent = 'Hapus semua'; }
    };
    try { rows = await loadHistory(true); } catch { rows = []; }
    if (token !== detailToken || !root) return;
    paint();
  }

  async function showDetail(book) {
    if (!root) return;
    const token = ++detailToken;
    currentBook = book; currentDetail = null;
    stopMedia(); items = []; feed = null;
    root.classList.remove('dracin-player-mode'); root.classList.add('dracin-detail-mode');
    const page = h('div', { class: 'dracin-detail' });
    const header = h('header', { class: 'dracin-detail-header' }, backButton(() => backToCatalog()), h('strong', {}, 'Detail drama'));
    const loading = h('div', { class: 'dracin-detail-loading' }, note('Memuat detail dan daftar episode…'));
    page.append(header, loading); root.replaceChildren(page);
    try {
      const detail = detailBook(await api('detail', { drama_id: book.bookId }), book);
      if (token !== detailToken || !root) return;
      if (!detail) throw new Error('Detail drama tidak dapat dibaca.');
      currentDetail = detail;
      renderDetail(detail);
    } catch (error) {
      if (token !== detailToken || !root) return;
      loading.replaceChildren(h('strong', {}, 'Drama belum bisa dibuka'), note(error.message), button('Coba lagi', () => showDetail(book), 'dracin-primary-button'));
    }
  }

  function renderDetail(detail) {
    if (!root) return;
    root.classList.remove('dracin-player-mode'); root.classList.add('dracin-detail-mode');
    const page = h('div', { class: 'dracin-detail' });
    const header = h('header', { class: 'dracin-detail-header' }, backButton(() => backToCatalog()), h('strong', {}, 'Detail drama'));
    const hero = h('section', { class: 'dracin-detail-hero' },
      coverNode(detail, 'dracin-detail-poster'),
      h('div', { class: 'dracin-detail-info' },
        h('span', { class: 'dracin-detail-kicker' }, 'DRAMA PENDEK'),
        h('h1', {}, detail.title),
        h('p', { class: 'dracin-detail-meta' }, [detail.status, detail.totalEpisodes ? `${detail.totalEpisodes} episode` : '', detail.views ? `${fmt(detail.views)} ditonton` : ''].filter(Boolean).join(' · ') || 'Drama Dramabox'),
        detail.tags?.length || detail.category ? h('div', { class: 'dracin-detail-tags' }, [...(detail.category ? [detail.category] : []), ...(detail.tags || [])].map(tag => h('span', {}, tag))) : null,
        favButton ? favButton({ kind: 'dracin', id: detail.bookId, title: detail.title, image: detail.cover && needsCoverProxy(detail.cover) ? coverProxyUrl(detail.cover) : (detail.cover || '') }, 'dracin-fav') : null
      )
    );
    const synopsis = h('section', { class: 'dracin-synopsis' }, h('h2', {}, 'Sinopsis'), h('p', {}, detail.intro || 'Sinopsis belum tersedia dari sumber drama.'));
    const episodeTitle = h('div', { class: 'dracin-episodes-head' }, h('h2', {}, 'Pilih episode'), h('span', {}, `${detail.episodes.length} episode`));
    const episodes = h('div', { class: 'dracin-episode-grid' });
    const epButtons = new Map();
    detail.episodes.forEach((episode, index) => {
      const b = button([h('span', {}, String(episode.number)), h('small', {}, 'Episode')], () => startPlayer(detail, index), 'dracin-episode-button');
      epButtons.set(episode.videoId, b); episodes.append(b);
    });
    let resumeIndex = 0;
    const start = button([icon('play', 17), detail.episodes.length ? 'Mulai menonton' : 'Episode belum tersedia'], () => {
      if (detail.episodes.length) startPlayer(detail, resumeIndex);
    }, 'dracin-primary-button');
    // Tandai episode yang sudah/sedang ditonton dan ubah tombol menjadi "Lanjutkan".
    loadProgress(detail.bookId).then(map => {
      if (!root || currentDetail !== detail || !map.size) return;
      map.forEach((p, epId) => { const b = epButtons.get(epId); if (b) b.classList.add(epDone(p) ? 'is-watched' : 'is-partial'); });
      const target = resumeTarget(detail, map);
      if (!target) return;
      resumeIndex = target.index;
      start.replaceChildren(icon('play', 17), target.finishedAll ? 'Tonton ulang' : `Lanjutkan Ep ${target.epNo}${target.pos ? ' · ' + clock(target.pos) : ''}`);
    });
    start.disabled = !detail.episodes.length;
    page.append(header, hero, start, synopsis, h('section', { class: 'dracin-episodes-section' }, episodeTitle, episodes));
    root.replaceChildren(page);
  }

  function backToCatalog() {
    detailToken++; seriesToken++;
    stopMedia(); items = []; feed = null; currentBook = currentDetail = null;
    root?.classList.remove('dracin-detail-mode', 'dracin-player-mode');
    renderCatalog({ source: books });
  }

  function makeSlide(item, index) {
    const video = h('video', { class: 'dracin-video', playsinline: true, muted: true, loop: false, preload: 'none', poster: resolvePosterSrc(item.episode.cover || item.book.cover || ''), 'aria-label': item.book.title + ' episode ' + item.episode.number });
    video.muted = true; video.playsInline = true; video.loop = false;
    const shade = h('div', { class: 'dracin-shade', 'aria-hidden': 'true' });
    const loading = h('div', { class: 'dracin-video-state' }, icon('playc', 34, 1.8), h('span', {}, 'Memuat video…'));
    const title = h('strong', { class: 'dracin-caption-title' }, item.book.title);
    const desc = h('p', { class: 'dracin-caption-desc' }, item.book.intro || item.episode.title || 'Tonton episode ini.');
    const episodeTag = h('span', { class: 'dracin-episode-tag' }, 'EP ' + item.episode.number);
    const caption = h('div', { class: 'dracin-caption' }, episodeTag, title, desc, item.book.tags?.length ? h('div', { class: 'dracin-tags' }, item.book.tags.slice(0, 4).map(t => h('span', {}, t))) : null);
    const likeCount = h('span', { class: 'dracin-action-count' }, fmt(item.episode.sourceLikes || 0));
    const like = button([icon('heart', 27, 2), likeCount], () => toggleLike(item, like, likeCount), 'dracin-action dracin-like');
    const comment = button([icon('bubble', 26, 1.9), h('span', { class: 'dracin-action-label' }, 'Komentar')], () => openComments(item), 'dracin-action');
    const sound = button(icon('mute', 23, 1.8), () => {
      video.muted = !video.muted; sound.classList.toggle('is-on', !video.muted);
      sound.replaceChildren(icon(video.muted ? 'mute' : 'vol', 23, 1.8));
    }, 'dracin-action dracin-sound');
    const play = button(icon('pause', 22, 2.3), () => {
      if (video.paused) video.play().catch(() => showVideoError(item, loading, 'Ketuk lagi untuk memutar video.'));
      else video.pause();
    }, 'dracin-action dracin-play');
    const side = h('div', { class: 'dracin-actions' }, like, comment, sound, play);
    video.addEventListener('click', () => { if (video.paused) video.play().catch(() => {}); else video.pause(); });
    video.addEventListener('play', () => play.replaceChildren(icon('pause', 22, 2.3)));
    video.addEventListener('pause', () => play.replaceChildren(icon('play', 22, 2.3)));
    video.addEventListener('timeupdate', () => saveProgressNow(item));
    video.addEventListener('pause', () => saveProgressNow(item, true));
    video.addEventListener('ended', () => { saveProgressNow(item, true); scrollToIndex(index + 1); });
    video.addEventListener('error', () => { setTimeout(() => { if (item.streamUrl && !item.hlsTried && !item.error && video.error) showVideoError(item, loading, 'Video tidak dapat diputar.'); else if (item.hlsTried && video.error && !video.src.includes('m3u8')) showVideoError(item, loading, 'Video tidak dapat diputar.'); }, 400); });
    // Bilah progres: klik/geser untuk mencari posisi (nyaman di PC, tipis di HP).
    const fill = h('i', {});
    const bar = h('div', { class: 'dracin-progress', role: 'slider', 'aria-label': 'Posisi video', 'aria-valuemin': '0', 'aria-valuemax': '100' }, fill);
    const seekTo = event => { const box = bar.getBoundingClientRect(); if (video.duration && box.width) video.currentTime = Math.max(0, Math.min(1, (event.clientX - box.left) / box.width)) * video.duration; };
    video.addEventListener('timeupdate', () => { if (video.duration) { const pct = Math.min(100, video.currentTime / video.duration * 100); fill.style.width = pct + '%'; bar.setAttribute('aria-valuenow', String(Math.round(pct))); } });
    bar.addEventListener('pointerdown', event => { event.stopPropagation(); seekTo(event); bar.setPointerCapture?.(event.pointerId); bar.onpointermove = seekTo; });
    bar.addEventListener('pointerup', () => { bar.onpointermove = null; });
    bar.addEventListener('pointercancel', () => { bar.onpointermove = null; });
    const slide = h('article', { class: 'dracin-slide', 'data-index': String(index) }, video, shade, loading, caption, side, bar);
    item.video = video; item.loadingNode = loading; item.likeButton = like; item.likeCount = likeCount; item.slide = slide; item.soundButton = sound; item.playButton = play;
    return slide;
  }
  function showVideoError(item, node, message) {
    node.classList.add('is-error');
    node.replaceChildren(h('span', {}, message), button('Coba lagi', () => { clearTimeout(item.timer); item.hlsTried = false; item.loaded = false; item.error = ''; node.classList.remove('is-error'); node.replaceChildren(icon('playc', 34, 1.8), h('span', {}, 'Memuat video…')); ensureStream(item); }, 'dracin-retry'));
  }
  // Posisi gulir sebuah slide; di layar lebar feed punya padding atas sehingga harus dikurangi.
  const slideTop = slide => slide.offsetTop - (parseFloat(getComputedStyle(feed).paddingTop) || 0);
  function scrollToIndex(index) {
    const target = items[index]?.slide;
    if (target && feed) feed.scrollTo({ top: slideTop(target), behavior: 'smooth' });
  }
  function openComments(item) {
    if (!state()?.uid) return toast('Masuk untuk melihat dan menulis komentar.');
    const comments = social.comments(item.episode.videoId, { id: item.book.bookId, title: item.book.title });
    const wrapper = h('div', { class: 'anime-view dracin-comments-view' }, comments.el);
    wrapper._animeCleanup = () => comments.destroy();
    sheet(wrapper, true);
  }
  async function toggleLike(item, control, count) {
    if (!state()?.uid) return toast('Masuk untuk menyukai video.');
    control.disabled = true;
    try {
      const info = item.socialInfo || await social.episodeInfo(item.episode.videoId);
      item.socialInfo = await social.vote(item.episode.videoId, item.book.bookId, 'like', info);
      control.classList.toggle('is-liked', item.socialInfo.likes.includes(state().uid));
      count.textContent = fmt(Math.max(item.episode.sourceLikes || 0, item.socialInfo.likes.length));
    } catch (error) { toast('Like gagal disimpan: ' + error.message); }
    finally { control.disabled = false; }
  }
  async function loadSocial(item) {
    if (item.socialReady || !state()?.uid) return;
    item.socialReady = true;
    try {
      item.socialInfo = await social.episodeInfo(item.episode.videoId);
      const liked = item.socialInfo.likes.includes(state().uid);
      item.likeButton?.classList.toggle('is-liked', liked);
      if (item.likeCount) item.likeCount.textContent = fmt(Math.max(item.episode.sourceLikes || 0, item.socialInfo.likes.length));
    } catch { item.socialReady = false; }
  }
  async function ensureStream(item) {
    if (item.loaded || item.loading || item.error || !item.video) return;
    item.loading = true;
    const video = item.video;
    const spinner = () => { item.loadingNode?.classList.remove('is-error', 'is-hidden'); item.loadingNode?.replaceChildren(icon('playc', 34, 1.8), h('span', {}, 'Memuat video…')); };
    const fail = message => { clearTimeout(item.timer); item.error = message; showVideoError(item, item.loadingNode, message); };
    try {
      let data;
      const params = { drama_id: item.book.bookId, episode: item.episode.epNo };
      try { data = await api('stream', params); }
      catch { await sleep(1200); data = await api('stream', params); }
      const src = streamSources(data);
      const resumeAt = await Promise.race([loadProgress(item.book.bookId).then(map => map.get(item.episode.videoId)), sleep(1500).then(() => null)]).then(p => (p && epPartial(p) ? p.pos : 0)).catch(() => 0);
      if (src.locked) throw new Error(src.freeEpisodes ? `Episode ini terkunci. Episode gratis hanya sampai ${src.freeEpisodes}.` : 'Episode ini terkunci di sumber.');
      if (!src.mp4 && !src.hls) throw new Error('Alamat video tidak ditemukan dari sumber.');
      item.streamUrl = src.mp4 || src.hls; item.loaded = true;
      const useHls = async url => {
        const mod = await import('hls.js'); const Hls = mod.default;
        if (!Hls.isSupported()) throw new Error('Browser ini tidak mendukung HLS.');
        item.hls?.destroy?.();
        const hls = new Hls({ enableWorker: true, maxBufferLength: 24, backBufferLength: 12 });
        item.hls = hls; hls.loadSource(url); hls.attachMedia(video);
        hls.on(Hls.Events.MANIFEST_PARSED, () => { if (activeVideo === video) video.play().catch(() => {}); });
        hls.on(Hls.Events.ERROR, (_event, info) => { if (info?.fatal) fail('Stream sedang bermasalah.'); });
      };
      // Overlay "Memuat" baru hilang saat video benar-benar jalan; bila tidak jalan dalam 25 detik, tampilkan error + coba lagi.
      const ready = () => { clearTimeout(item.timer); item.loadingNode?.classList.add('is-hidden'); };
      ['playing', 'loadeddata'].forEach(name => video.addEventListener(name, ready, { once: true }));
      video.addEventListener('waiting', () => { if (!video.paused && item.loadingNode && !item.loadingNode.classList.contains('is-error')) item.loadingNode.classList.remove('is-hidden'); });
      video.addEventListener('playing', () => item.loadingNode?.classList.add('is-hidden'));
      item.timer = setTimeout(() => { if (video.readyState < 2) fail('Video terlalu lama dimuat.'); }, 25_000);
      spinner();
      if (resumeAt) video.addEventListener('loadedmetadata', () => {
        try { video.currentTime = Math.max(0, Math.min(resumeAt, (video.duration || resumeAt) - 1)); } catch { /* biarkan dari awal */ }
        if (items[activeIndex] === item) toast('Lanjut dari ' + clock(resumeAt));
      }, { once: true });
      const playNative = url => {
        video.src = url; video.load();
        video.addEventListener('canplay', () => { if (activeVideo === video) video.play().catch(() => {}); }, { once: true });
      };
      if (src.mp4) {
        playNative(src.mp4);
        // MP4 gagal diputar: coba HLS sebagai cadangan (sekali).
        video.addEventListener('error', () => {
          if (item.hlsTried || !src.hls) return;
          item.hlsTried = true;
          if (video.canPlayType('application/vnd.apple.mpegurl')) playNative(src.hls); else useHls(src.hls).catch(e => fail(e.message));
        }, { once: true });
      } else if (video.canPlayType('application/vnd.apple.mpegurl')) playNative(src.hls);
      else await useHls(src.hls);
    } catch (error) {
      fail(error.message || 'Video gagal dimuat.');
    } finally { item.loading = false; }
  }
  function activate(item, index) {
    if (!item) return;
    if (activeVideo && activeVideo !== item.video) activeVideo.pause();
    activeVideo = item.video; activeIndex = index;
    if (item.video?.src || item.hls) item.video.play().catch(() => {});
    if (backdropEl) { const poster = resolvePosterSrc(item.episode.cover || item.book.cover || ''); backdropEl.style.backgroundImage = poster ? `url("${poster.replace(/"/g, '%22')}")` : ''; }
    if (sideEl) { if (sideBookId !== item.book.bookId) renderSide(item.book); markSideActive(item); }
    ensureStream(item); loadSocial(item);
    if (!item.viewed && state()?.uid) { item.viewed = true; social.markViewed(item.episode.videoId, item.book.bookId).catch(() => { item.viewed = false; }); }
    if (index >= items.length - 2) appendNextSeries();
  }
  function observeSlide(item) { if (observer) observer.observe(item.slide); }
  function appendEpisodes(book, episodes) {
    episodes.forEach(ep => {
      if (items.some(x => x.episode.videoId === ep.videoId)) return;
      const item = { book, episode: ep, loaded: false, loading: false, error: '', socialReady: false, socialInfo: null, viewed: false };
      const index = items.length; items.push(item); feed.append(makeSlide(item, index)); observeSlide(item);
    });
  }
  async function loadSeries(book, reset = false, suppliedDetail = null) {
    const token = ++seriesToken;
    if (reset) {
      stopMedia(); items = []; loadedBooks.clear(); feed.replaceChildren(note('Menyiapkan episode…'));
    }
    loadingSeries = true;
    try {
      const raw = suppliedDetail || await api('detail', { drama_id: book.bookId });
      if (token !== seriesToken) return;
      const detail = suppliedDetail?.episodes ? suppliedDetail : detailBook(raw, book);
      if (!detail?.episodes?.length) throw new Error('Daftar episode belum tersedia.');
      loadedBooks.add(detail.bookId);
      if (reset) feed.replaceChildren();
      appendEpisodes(detail, detail.episodes);
      const label = root?.querySelector('.dracin-brand small'); if (label) label.textContent = detail.title;
      if (!items.length) feed.replaceChildren(note('Belum ada episode untuk drama ini.'));
    } catch (error) {
      if (token === seriesToken) {
        const retry = button('Coba lagi', () => loadSeries(book, reset), 'dracin-retry');
        const failed = h('div', { class: reset ? 'dracin-empty' : 'dracin-feed-end' }, h('strong', {}, 'Drama belum bisa dibuka'), h('p', {}, error.message), retry);
        if (reset) feed.replaceChildren(failed); else feed.append(failed);
      }
    } finally { if (token === seriesToken) loadingSeries = false; }
  }
  async function appendNextSeries() {
    if (loadingSeries || !books.length) return;
    let nextIndex = seriesIndex + 1;
    while (nextIndex < books.length && loadedBooks.has(books[nextIndex].bookId)) nextIndex++;
    if (nextIndex >= books.length) return;
    const next = books[nextIndex]; seriesIndex = nextIndex;
    await loadSeries(next, false);
  }
  function setupObserver() {
    observer?.disconnect();
    observer = new IntersectionObserver(entries => {
      const visible = entries.filter(e => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (!visible || visible.intersectionRatio < .62) return;
      const index = Number(visible.target.dataset.index);
      if (!Number.isInteger(index) || index === activeIndex) return;
      activate(items[index], index);
    }, { root: feed, threshold: [.25, .62, .85] });
  }

  // Panel info + daftar episode di samping pemutar (hanya tampil di layar lebar, diatur CSS).
  function renderSide(book) {
    if (!sideEl) return;
    sideBookId = book.bookId;
    const meta = [book.status, book.totalEpisodes ? `${book.totalEpisodes} episode` : '', book.views ? `${fmt(book.views)} ditonton` : ''].filter(Boolean).join(' · ');
    const tags = [...(book.category ? [book.category] : []), ...(book.tags || [])];
    const eps = h('div', { class: 'dracin-side-eps' });
    (book.episodes || []).forEach(ep => {
      const b = button(String(ep.number), () => {
        const i = items.findIndex(x => x.book.bookId === book.bookId && x.episode.epNo === ep.epNo);
        if (i >= 0) scrollToIndex(i);
      }, 'dracin-side-ep');
      b.dataset.ep = String(ep.epNo);
      eps.append(b);
    });
    sideEl.replaceChildren(
      h('div', { class: 'dracin-side-head' }, coverNode(book, 'dracin-side-poster'), h('div', { class: 'dracin-side-info' }, h('strong', {}, book.title), h('small', {}, meta || 'Drama pendek'))),
      tags.length ? h('div', { class: 'dracin-detail-tags' }, tags.map(tag => h('span', {}, tag))) : null,
      h('p', { class: 'dracin-side-intro' }, book.intro || 'Sinopsis belum tersedia dari sumber drama.'),
      h('div', { class: 'dracin-episodes-head' }, h('h2', {}, 'Episode'), h('span', {}, `${(book.episodes || []).length} episode`)),
      eps
    );
  }
  function markSideActive(item) {
    if (!sideEl) return;
    sideEl.querySelectorAll('.dracin-side-ep').forEach(b => b.classList.toggle('is-active', b.dataset.ep === String(item.episode.epNo)));
    sideEl.querySelector('.dracin-side-ep.is-active')?.scrollIntoView?.({ block: 'nearest' });
  }
  // Pintasan keyboard untuk PC/laptop: ↑↓ ganti episode, ←→ geser 5 dtk, spasi putar/jeda, M suara, L suka.
  function bindKeys() {
    keyHandler = event => {
      if (!feed || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
      const tag = event.target?.tagName || '';
      if (/^(input|textarea|select)$/i.test(tag) || event.target?.isContentEditable) return;
      if (document.querySelector('.dracin-comments-view')) return;
      const item = items[activeIndex], key = event.key;
      if (key === 'ArrowDown' || key === 'PageDown') { event.preventDefault(); scrollToIndex(activeIndex + 1); }
      else if (key === 'ArrowUp' || key === 'PageUp') { event.preventDefault(); scrollToIndex(Math.max(0, activeIndex - 1)); }
      else if (key === 'ArrowRight' && item?.video?.duration) { event.preventDefault(); item.video.currentTime = Math.min(item.video.duration, item.video.currentTime + 5); }
      else if (key === 'ArrowLeft' && item?.video) { event.preventDefault(); item.video.currentTime = Math.max(0, item.video.currentTime - 5); }
      else if (key === ' ' && tag !== 'BUTTON') { event.preventDefault(); item?.playButton?.click(); }
      else if (key === 'm' || key === 'M') item?.soundButton?.click();
      else if (key === 'l' || key === 'L') item?.likeButton?.click();
    };
    document.addEventListener('keydown', keyHandler);
    flushHandler = event => { if (event.type === 'pagehide' || document.hidden) saveProgressNow(items[activeIndex], true); };
    window.addEventListener('pagehide', flushHandler); document.addEventListener('visibilitychange', flushHandler);
  }

  function startPlayer(detail, startIndex = 0) {
    if (!root || !detail?.episodes?.length) return;
    currentBook = detail; currentDetail = detail;
    const foundIndex = books.findIndex(book => book.bookId === detail.bookId);
    if (foundIndex < 0) { books = [detail, ...books.filter(book => book.bookId !== detail.bookId)]; seriesIndex = 0; }
    else seriesIndex = foundIndex;
    detailToken++; seriesToken++;
    stopMedia(); items = []; loadedBooks.clear(); loadingSeries = false;
    root.classList.remove('dracin-detail-mode'); root.classList.add('dracin-player-mode');
    feed = h('div', { class: 'dracin-feed', 'aria-label': 'Episode drama vertikal' });
    const brand = h('div', { class: 'dracin-brand' }, h('strong', {}, 'DRACIN'), h('small', {}, detail.title));
    const top = h('header', { class: 'dracin-topbar' }, backButton(() => { stopMedia(); renderDetail(currentDetail); }, 'Detail'), brand);
    backdropEl = h('div', { class: 'dracin-backdrop', 'aria-hidden': 'true' });
    sideEl = h('aside', { class: 'dracin-side', 'aria-label': 'Info drama dan daftar episode' });
    const stepper = h('div', { class: 'dracin-stepper' },
      button(icon('up', 22, 2.2), () => scrollToIndex(Math.max(0, activeIndex - 1)), 'dracin-step'),
      button(icon('down', 22, 2.2), () => scrollToIndex(activeIndex + 1), 'dracin-step'));
    stepper.firstChild.setAttribute('aria-label', 'Episode sebelumnya'); stepper.lastChild.setAttribute('aria-label', 'Episode berikutnya');
    root.replaceChildren(backdropEl, feed, top, stepper, sideEl);
    renderSide(detail); bindKeys();
    setupObserver();
    loadedBooks.add(detail.bookId);
    appendEpisodes(detail, detail.episodes);
    if (items.length) requestAnimationFrame(() => {
      const index = Math.max(0, Math.min(startIndex, items.length - 1));
      feed.scrollTop = slideTop(items[index].slide);
      if (index === 0) activate(items[0], 0);
    });
  }

  async function loadHome() {
    const token = generation;
    const page = h('div', { class: 'dracin-loading-home' }, note('Memuat katalog drama…'));
    root.replaceChildren(page);
    try {
      const data = await api('home');
      if (token !== generation || !root) return;
      books = homeBooks(data);
      if (!books.length) books = [bookItem(FALLBACK_BOOK)].filter(Boolean);
      knownCategories = homeCategories(data);
      if (!knownCategories.length) knownCategories = DEFAULT_CATEGORIES;
      // Pakai hasil yang masih segar supaya katalog langsung lengkap saat tab dibuka lagi.
      if (topicCache.rows.length && Date.now() - topicCache.at < CATALOG_TTL) books = mergeBooks(books, topicCache.rows).rows;
      else { topicCache.rows = []; topicCache.queue = freshQueue(knownCategories); }
      homeCatalog = [...books];
      catalogQuery = ''; catalogMode = 'all'; selectedCategory = ''; selectedTag = '';
      renderCatalog({ source: books });
      crawlCatalog(token); // lanjut memuat feed dan kategori di latar belakang
    } catch (error) {
      if (token !== generation || !root) return;
      root.replaceChildren(h('div', { class: 'dracin-empty-catalog dracin-home-error' }, h('strong', {}, 'Katalog belum tersedia'), note(error.message), button('Muat ulang', loadHome, 'dracin-primary-button')));
    }
  }

  function catalog(container) {
    destroy();
    root = h('section', { class: 'dracin dracin-catalog-mode', 'aria-label': 'Dracin Dramabox' });
    container.append(root);
    loadHome();
    return root;
  }
  return { catalog, destroy };
}
