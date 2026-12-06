import { comic, listOf, sectionsOf, chapters, pages, chapterMeta, detailObject, validRef, webtoonRef, chapterNo } from './model.mjs';
import { icon } from '../../lib/anime-icons.js';

const HARI = [['senin', 'Sen'], ['selasa', 'Sel'], ['rabu', 'Rab'], ['kamis', 'Kam'], ['jumat', 'Jum'], ['sabtu', 'Sab'], ['minggu', 'Min']];
const proxied = src => '/api/komik/img?u=' + encodeURIComponent(src);
const num = t => { const m = String(t).match(/(\d+(?:[.,]\d+)?)/); return m ? parseFloat(m[1].replace(',', '.')) : NaN; };

export function createKomik({ h, state, toast, favButton, onChapterDone }) {
  let root, gen = 0, stopReader = () => {}, pending = new Set(), cat = { q: '', hari: '' };
  const uid = () => state().uid || 'anon';
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem('komik-' + k + ':' + uid()) || 'null') ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem('komik-' + k + ':' + uid(), JSON.stringify(v)); } catch {} }
  };
  const btn = (label, fn, cls = '') => h('button', { type: 'button', class: cls, onclick: fn }, label);
  const note = t => h('p', { class: 'kk-note', role: 'status' }, t);
  function destroy() { gen++; stopReader(); stopReader = () => {}; pending.forEach(c => c.abort()); pending.clear(); }
  async function api(action, params = {}) {
    const c = new AbortController(); pending.add(c);
    try {
      const clean = Object.fromEntries(Object.entries({ action, ...params }).filter(([, v]) => v !== '' && v != null));
      const r = await fetch('/api/komik?' + new URLSearchParams(clean), { signal: c.signal });
      const b = await r.json();
      if (!r.ok || !b.ok) throw Error(b.error || 'Komik gagal dimuat.');
      return b.data;
    } finally { pending.delete(c); }
  }
  const toTop = () => { window.scrollTo(0, 0); let n = root; while (n) { if (n.scrollTop) n.scrollTop = 0; n = n.parentElement; } };
  const scroller = () => { let n = root; while (n && n !== document.body) { const o = getComputedStyle(n).overflowY; if ((o === 'auto' || o === 'scroll') && n.scrollHeight > n.clientHeight + 4) return n; n = n.parentElement; } return window; };
  const errorBox = (m, retry) => h('div', { class: 'kk-empty', role: 'alert' }, h('p', {}, m), btn('Coba lagi', retry, 'kk-btn'));
  const star = r => h('span', { class: 'kk-star' }, icon('star', 12, 2), r.toFixed(1));

  function cover(c, extra) {
    const w = h('div', { class: 'kk-cover' });
    if (c.image) w.append(h('img', { src: c.image, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer', onerror: e => { const im = e.target; if (!im.dataset.px) { im.dataset.px = '1'; im.src = proxied(c.image); return; } im.remove(); w.append(h('span', { class: 'kk-nocover' }, c.title)); } }));
    else w.append(h('span', { class: 'kk-nocover' }, c.title));
    if (c.type) w.append(h('span', { class: 'kk-type' }, c.type));
    if (extra) w.append(extra);
    return w;
  }
  function card(c, rank) {
    const meta = [c.latest, c.status].filter(Boolean).join(' · ');
    return h('button', { type: 'button', class: 'kk-card', onclick: () => open(c.slug, c) },
      cover(c, rank ? h('span', { class: 'kk-rank' }, String(rank).padStart(2, '0')) : null),
      h('span', { class: 'kk-card-copy' }, h('strong', {}, c.title),
        h('span', { class: 'kk-card-meta' }, c.rating ? star(c.rating) : null, meta ? h('small', {}, meta) : null)));
  }
  function setLink(slug, ch) { const u = new URL(location.href); ['komik', 'chapter'].forEach(k => u.searchParams.delete(k)); if (slug) u.searchParams.set('komik', slug); if (ch) u.searchParams.set('chapter', ch); history.replaceState(null, '', u); }
  function home() { setLink(); destroy(); renderCatalog(); }

  /* ---------------- Katalog ---------------- */
  function renderCatalog() {
    const ticket = ++gen;
    const input = h('input', { type: 'search', placeholder: 'Cari judul komik', 'aria-label': 'Cari komik', maxlength: 120, value: cat.q });
    const search = h('form', { class: 'kk-search', onsubmit: e => { e.preventDefault(); cat = { q: input.value.trim(), hari: '' }; renderCatalog(); } }, icon('search', 18), input, h('button', { type: 'submit' }, 'Cari'));
    const chip = (label, on, fn) => h('button', { type: 'button', class: 'kk-chip' + (on ? ' on' : ''), 'aria-pressed': String(!!on), onclick: fn }, label);
    const days = h('div', { class: 'kk-tabs', role: 'tablist' }, chip('Beranda', !cat.hari && !cat.q, () => { cat = { q: '', hari: '' }; renderCatalog(); }), ...HARI.map(([v, l]) => chip(l, cat.hari === v, () => { cat = { q: '', hari: v }; renderCatalog(); })));
    const body = h('div', { class: 'kk-body' });
    const parts = [h('header', { class: 'kk-head' }, h('h2', {}, 'Komik'), h('p', {}, 'Webtoon pilihan, update tiap hari.')), search, days];
    const rec = store.get('recent', null);
    if (rec && webtoonRef(rec.slug) && webtoonRef(rec.chapter)) parts.push(h('button', { type: 'button', class: 'kk-resume', onclick: () => read(rec.slug, rec.chapter, rec) },
      cover({ ...rec, type: '' }), h('span', {}, h('small', {}, 'LANJUTKAN BACA'), h('strong', {}, rec.title), h('em', {}, rec.chapterTitle ? 'Chapter ' + chapterNo(rec.chapterTitle) : 'Chapter terakhir')), icon('next', 18)));
    const favs = store.get('fav', []).filter(f => webtoonRef(f?.slug)); // buang favorit lama dari sumber komiku
    if (favs.length && !cat.q && !cat.hari) parts.push(h('section', { class: 'kk-section' }, h('div', { class: 'kk-section-head' }, h('h3', {}, 'Pustaka saya'), h('span', {}, favs.length + ' judul')), h('div', { class: 'kk-rail kk-shelf' }, ...favs.map(f => card(f)))));
    parts.push(body);
    root.replaceChildren(...parts);
    const action = cat.q ? 'search' : (cat.hari ? 'jadwal' : 'home');
    const dedupe = new Set();
    async function load() {
      body.replaceChildren(note('Memuat komik…'));
      try {
        const raw = await api(action, { q: cat.q, hari: cat.hari });
        if (ticket !== gen) return;
        const sections = action === 'home' ? sectionsOf(raw) : (action === 'jadwal' && raw && !Array.isArray(raw) && !listOf(raw).length ? sectionsOf(raw) : [['Hasil', listOf(raw)]]);
        body.replaceChildren(); let added = 0;
        sections.forEach(([name, list], si) => {
          const items = list.map(comic).filter(c => c && !dedupe.has(c.slug)); items.forEach(c => dedupe.add(c.slug)); if (!items.length) return;
          added += items.length;
          const featured = si === 0 && action === 'home' && items.length > 4 ? items[0] : null;
          const rest = featured ? items.slice(1) : items;
          const sec = h('section', { class: 'kk-section' });
          const title = action === 'home' ? (String(name).replace(/[_-]/g, ' ')) : (cat.q ? 'Hasil untuk “' + cat.q + '”' : 'Update hari ' + cat.hari);
          sec.append(h('div', { class: 'kk-section-head' }, h('h3', {}, title), h('span', {}, items.length + ' judul')));
          if (featured) sec.append(h('button', { type: 'button', class: 'kk-feature', onclick: () => open(featured.slug, featured) }, cover(featured), h('span', { class: 'kk-feature-copy' }, h('small', {}, 'PILIHAN HARI INI'), h('strong', {}, featured.title), h('span', {}, featured.rating ? star(featured.rating) : null, h('em', {}, [featured.type, featured.latest].filter(Boolean).join(' · '))), featured.description ? h('p', {}, featured.description.slice(0, 120)) : null)));
          sec.append(h('div', { class: 'kk-grid' }, ...rest.map((c, i) => card(c, action === 'home' && si === 0 && !featured && i < 9 ? i + 1 : 0))));
          body.append(sec);
        });
        if (!added) body.replaceChildren(note('Belum ada komik ditemukan. Coba kata kunci atau hari lain.'));
      } catch (e) { if (ticket === gen && e.name !== 'AbortError') body.replaceChildren(errorBox(e.message, load)); }
    }
    load();
  }

  /* ---------------- Detail ---------------- */
  async function open(slug, seed = {}, focusChapter) {
    destroy(); const ticket = gen; setLink(slug); toTop();
    root.replaceChildren(btn([icon('back', 16), 'Kembali'], home, 'kk-back'), note('Memuat detail…'));
    try {
      const rawD = await api('detail', { slug }), rawC = null;
      if (ticket !== gen) return;
      const detail = detailObject(rawD);
      const c = { ...(comic({ ...seed, ...detail, slug }) || comic({ slug, ...seed })), slug };
      let list = c.chapters.length ? c.chapters : chapters(detail?.chapters || detail?.chapter_list || detail?.chapterList || detail?.episodes || detail?.episode_list || rawC);
      if (list.length > 1 && num(list[0].title) < num(list[list.length - 1].title)) list = [...list].reverse(); // list = terbaru dulu
      const asc = [...list].reverse();
      const readSet = new Set(store.get('read:' + slug, []));
      const rec = store.get('recent', null), resume = rec?.slug === slug ? rec.chapter : '';
      const fav = () => store.get('fav', []).some(f => f.slug === slug);
      const favBtn = h('button', { type: 'button', class: 'kk-btn kk-fav', 'aria-pressed': String(fav()), onclick: () => {
        const cur = store.get('fav', []); const on = cur.some(f => f.slug === slug);
        store.set('fav', on ? cur.filter(f => f.slug !== slug) : [{ slug, title: c.title, image: c.image, type: c.type, rating: c.rating, latest: c.latest, status: c.status }, ...cur].slice(0, 60));
        favBtn.setAttribute('aria-pressed', String(!on)); favBtn.lastChild.textContent = on ? 'Simpan' : 'Tersimpan'; toast(on ? 'Dihapus dari pustaka' : 'Disimpan ke pustaka');
      } }, icon('heart', 17), fav() ? 'Tersimpan' : 'Simpan');
      const startRef = resume || asc[0]?.slug;
      const readBtn = btn(resume ? 'Lanjutkan' : 'Mulai baca', () => startRef && read(slug, startRef, c, asc), 'kk-btn kk-primary'); readBtn.disabled = !startRef;
      let newest = true;
      const listEl = h('ol', { class: 'kk-chapters' });
      const drawList = () => { const items = newest ? list : asc; listEl.replaceChildren(...items.map(ch => h('li', {}, h('button', { type: 'button', class: 'kk-ch' + (readSet.has(ch.slug) ? ' done' : '') + (ch.slug === resume ? ' current' : ''), onclick: () => read(slug, ch.slug, c, asc) }, h('strong', {}, chapterNo(ch)), ch.date ? h('small', {}, ch.date) : null, readSet.has(ch.slug) ? icon('check', 15) : null)))); };
      drawList();
      const sortBtn = btn(newest ? 'Terbaru dulu' : 'Terlama dulu', () => { newest = !newest; sortBtn.textContent = newest ? 'Terbaru dulu' : 'Terlama dulu'; drawList(); }, 'kk-link');
      const syn = h('p', { class: 'kk-syn' }, c.description || 'Sinopsis belum tersedia.');
      const facts = [['Tipe', c.type], ['Status', c.status], ['Penulis', c.author], ['Dibaca', c.views]].filter(f => f[1]);
      root.replaceChildren(btn([icon('back', 16), 'Kembali'], home, 'kk-back'),
        h('article', { class: 'kk-detail' },
          h('div', { class: 'kk-hero' }, cover({ ...c, type: '' }), h('div', { class: 'kk-hero-copy' },
            h('h2', {}, c.title),
            c.rating ? h('div', { class: 'kk-score' }, h('strong', {}, c.rating.toFixed(1)), h('span', {}, h('i', { style: 'width:' + Math.min(100, c.rating * 10) + '%' }), h('b', {})), h('small', {}, 'dari 10')) : null,
            h('p', { class: 'kk-facts' }, ...facts.map(([k, v]) => h('span', {}, h('small', {}, k), v))))),
          c.genres.length ? h('div', { class: 'kk-tags' }, ...c.genres.map(g => h('span', {}, g))) : null,
          h('div', { class: 'kk-actions' }, readBtn, favBtn, favButton ? favButton({ kind: 'komik', id: slug, title: c.title, image: c.image }, 'kk-btn') : null),
          syn, c.description && c.description.length > 180 ? btn('Selengkapnya', e => { syn.classList.toggle('open'); e.target.textContent = syn.classList.contains('open') ? 'Ringkas' : 'Selengkapnya'; }, 'kk-link') : null,
          h('div', { class: 'kk-section-head' }, h('h3', {}, 'Chapter'), h('span', {}, list.length + ' chapter'), sortBtn),
          list.length ? listEl : note('Daftar chapter belum tersedia dari sumber.')));
      if (focusChapter) read(slug, focusChapter, c, asc);
    } catch (e) { if (ticket === gen && e.name !== 'AbortError') root.replaceChildren(btn([icon('back', 16), 'Kembali'], home, 'kk-back'), errorBox(e.message, () => open(slug, seed, focusChapter))); }
  }

  /* ---------------- Pembaca ---------------- */
  async function read(slug, chSlug, c = {}, asc = null) {
    destroy(); const ticket = gen; setLink(slug, chSlug); toTop();
    root.replaceChildren(btn([icon('back', 16), 'Kembali'], () => open(slug, c), 'kk-back'), note('Memuat chapter…'));
    try {
      if (!asc) { const d = await api('detail', { slug }); const detail = detailObject(d); const cc = comic({ ...c, ...detail, slug }); c = cc || c; let l = c.chapters; if (l.length > 1 && num(l[0].title) > num(l[l.length - 1].title)) l = [...l].reverse(); asc = l; }
      const raw = await api('chapter', { slug: chSlug });
      if (ticket !== gen) return;
      const imgs = pages(raw), meta = chapterMeta(raw);
      const i = asc.findIndex(x => x.slug === chSlug);
      const title = chapterNo(asc[i] || { title: meta.title, slug: chSlug }) || 'Chapter';
      const prev = asc[i - 1]?.slug || meta.prev, next = asc[i + 1]?.slug || meta.next;
      const go = r => r && read(slug, r, c, asc);
      if (!imgs.length) { root.replaceChildren(btn([icon('back', 16), 'Kembali'], () => open(slug, c), 'kk-back'), errorBox('Gambar chapter ini belum tersedia dari sumber.', () => read(slug, chSlug, c, asc))); return; }
      const done = new Set(store.get('read:' + slug, [])); done.add(chSlug); store.set('read:' + slug, [...done]);
      store.set('recent', { slug, title: c.title || slug, image: c.image || '', chapter: chSlug, chapterTitle: title });
      const bar = h('div', { class: 'kk-bar' }, btn(icon('back', 18), () => open(slug, c), 'kk-icon'), h('div', { class: 'kk-bar-title' }, h('small', {}, c.title || ''), h('strong', {}, title)), h('span', { class: 'kk-pct' }, '0%'));
      const meter = h('div', { class: 'kk-meter' }, h('i', {}));
      const chSelect = h('select', { class: 'kk-select', 'aria-label': 'Pilih chapter', onchange: e => go(e.target.value) }, ...asc.map(x => h('option', { value: x.slug, selected: x.slug === chSlug }, chapterNo(x))));
      const dock = h('div', { class: 'kk-dock' }, h('button', { type: 'button', class: 'kk-nav', disabled: !prev, onclick: () => go(prev) }, icon('back', 16), 'Sebelumnya'), asc.length ? chSelect : null, h('button', { type: 'button', class: 'kk-nav kk-primary', disabled: !next, onclick: () => go(next) }, 'Berikutnya', h('span', { style: 'transform:scaleX(-1);display:inline-flex' }, icon('back', 16))));
      const strip = h('div', { class: 'kk-strip' }, ...imgs.map((src, n) => {
        const im = h('img', { src, alt: 'Halaman ' + (n + 1), loading: n < 3 ? 'eager' : 'lazy', decoding: 'async', referrerpolicy: 'no-referrer' });
        const wrap = h('div', { class: 'kk-page loading' }, im);
        im.onload = () => wrap.classList.remove('loading');
        im.onerror = () => { if (!im.dataset.px) { im.dataset.px = '1'; im.src = proxied(src); return; } wrap.classList.remove('loading'); wrap.replaceChildren(btn('Halaman ' + (n + 1) + ' gagal. Ketuk untuk coba lagi', () => { wrap.replaceChildren(im); wrap.classList.add('loading'); im.dataset.px = ''; im.src = src + (src.includes('?') ? '&' : '?') + 'r=' + Date.now(); }, 'kk-retry')); };
        return wrap;
      }));
      const end = h('div', { class: 'kk-end' }, h('small', {}, 'Akhir chapter ' + title), next ? btn('Lanjut ke chapter berikutnya', () => go(next), 'kk-btn kk-primary kk-wide') : h('p', {}, 'Kamu sudah sampai chapter terbaru.'), btn('Daftar chapter', () => open(slug, c), 'kk-link'));
      root.replaceChildren(h('div', { class: 'kk-reader' }, bar, meter, strip, end, dock));
      root.classList.add('kk-reading');
      const sc = scroller(); let last = sc === window ? window.scrollY : sc.scrollTop, hid = false;
      // Fragment: chapter dihitung sekali per akun-perangkat, setelah dibaca sampai >= 90% dan terbuka minimal 15 detik.
      const paid = new Set(store.get('paid:' + slug, [])), openedAt = Date.now(); let progress = 0, award = null;
      const tryAward = () => {
        if (!onChapterDone || paid.has(chSlug) || progress < .9) return;
        if (Date.now() - openedAt < 15000) { if (!award) award = setTimeout(() => { award = null; tryAward(); }, 15000 - (Date.now() - openedAt) + 50); return; }
        paid.add(chSlug); store.set('paid:' + slug, [...paid]); onChapterDone();
      };
      const onScroll = () => {
        const y = sc === window ? window.scrollY : sc.scrollTop, max = (sc === window ? document.documentElement.scrollHeight - (document.documentElement.clientHeight||window.innerHeight) : sc.scrollHeight - sc.clientHeight) || 1;
        const p = Math.max(0, Math.min(1, y / max)); meter.firstChild.style.width = (p * 100) + '%'; bar.lastChild.textContent = Math.round(p * 100) + '%'; progress = Math.max(progress, p); tryAward();
        const down = y > last + 6; if (Math.abs(y - last) > 6) { const hide = down && y > 120; if (hide !== hid) { hid = hide; bar.classList.toggle('away', hide); dock.classList.toggle('away', hide); } last = y; }
      };
      sc.addEventListener('scroll', onScroll, { passive: true });
      const key = e => { if (e.target.closest?.('input,select,textarea')) return; if (e.key === 'ArrowRight') go(next); if (e.key === 'ArrowLeft') go(prev); };
      document.addEventListener('keydown', key);
      strip.addEventListener('click', () => { hid = !hid; bar.classList.toggle('away', hid); dock.classList.toggle('away', hid); });
      stopReader = () => { clearTimeout(award); award = null; sc.removeEventListener('scroll', onScroll); document.removeEventListener('keydown', key); root?.classList.remove('kk-reading'); };
    } catch (e) { if (ticket === gen && e.name !== 'AbortError') root.replaceChildren(btn([icon('back', 16), 'Kembali'], () => open(slug, c), 'kk-back'), errorBox(e.message, () => read(slug, chSlug, c, asc))); }
  }

  function catalog(container) {
    root = h('section', { class: 'komik', 'aria-label': 'Komik' }); container.append(root);
    const p = new URLSearchParams(location.search), slug = p.get('komik'), ch = p.get('chapter');
    if (webtoonRef(slug)) open(webtoonRef(slug), {}, webtoonRef(ch) || undefined); else { if (slug) setLink(); renderCatalog(); }
  }
  return { catalog, destroy };
}
