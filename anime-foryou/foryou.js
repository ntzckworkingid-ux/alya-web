/* Rekomendasi untukmu (beranda Anime).
   Bukan acak: genre favorit dihitung dari anime yang dilanjutkan nonton (bobot 2) dan anime yang disimpan ke favorit (bobot 1).
   Kandidat diambil dari route `genre` untuk 2 genre teratas, anime yang sudah ditonton/disimpan dibuang,
   lalu dua genre itu digilir supaya daftarnya tidak didominasi satu genre.
   Baris "Mirip ..." hanya muncul kalau genre kandidat benar-benar tumpang tindih (>= 2) dengan salah satu anime milikmu. */
import { episodeList, validAnime } from '../lib/anime-model.mjs';

const CACHE_KEY = 'alya-foryou-genres';
const CACHE_MAX = 80;
const SEED_MAX = 6;
export const SHOW = 5;
const TTL = 5 * 60 * 1000;

const norm = s => String(s || '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const cleanText = (s, max) => String(s || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const statusLabel = s => /ONGOING|AIRING|BERJALAN/i.test(s) ? 'Ongoing' : /FINISH|COMPLETE|TAMAT|SELESAI/i.test(s) ? 'Tamat' : '';

// seeds: [{ genres: string[], w: number }] -> nama genre teratas. Seri jumlah: yang muncul lebih dulu menang.
export function tasteGenres(seeds, top = 2) {
  const score = new Map(), order = [];
  for (const s of Array.isArray(seeds) ? seeds : []) {
    const w = Number(s?.w) > 0 ? Number(s.w) : 1;
    for (const g of new Set((s?.genres || []).filter(x => typeof x === 'string' && x))) {
      if (!score.has(g)) { score.set(g, 0); order.push(g); }
      score.set(g, score.get(g) + w);
    }
  }
  return order.sort((a, b) => score.get(b) - score.get(a) || order.indexOf(a) - order.indexOf(b)).slice(0, top);
}

// lists: [[item, ...], ...] (urutan = prioritas). Digilir antar daftar, tanpa duplikat dan tanpa id yang dikecualikan.
export function interleave(lists, exclude = new Set(), limit = SHOW) {
  const seen = new Set(exclude), out = [], idx = lists.map(() => 0);
  while (out.length < limit) {
    let moved = false;
    for (let i = 0; i < lists.length && out.length < limit; i++) {
      while (idx[i] < lists[i].length) {
        const it = lists[i][idx[i]++];
        if (!it || !it.id || seen.has(it.id)) continue;
        seen.add(it.id); out.push({ ...it, via: it.via ?? i }); moved = true; break;
      }
    }
    if (!moved) break;
  }
  return out;
}

// Seed paling mirip (tumpang tindih genre >= 2). Seri: yang paling baru ditonton (urutan awal) menang.
export function bestSeed(genres, seeds) {
  const want = new Set(genres || []);
  let best = null, bestN = 1;
  for (const s of seeds || []) {
    const n = (s.genres || []).filter(g => want.has(g)).length;
    if (n > bestN) { bestN = n; best = s; }
  }
  return best;
}

export function createForYou({ h, icon, poster, api, metadata, open, favs, recent, uid }) {
  let cache = null;
  const details = new Map(), episodeCounts = new Map();

  const readCache = () => { try { const v = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; } };
  const writeCache = map => {
    try {
      const keys = Object.keys(map);
      for (const k of keys.slice(0, Math.max(0, keys.length - CACHE_MAX))) delete map[k];
      localStorage.setItem(CACHE_KEY, JSON.stringify(map));
    } catch { /* penyimpanan penuh atau diblokir */ }
  };

  const detail = id => { if (!details.has(id)) details.set(id, api('detail', { id }).catch(() => null)); return details.get(id); };
  const epCount = id => {
    if (!episodeCounts.has(id)) episodeCounts.set(id, api('episodes', { id }).then(d => episodeList(d).length).catch(() => 0));
    return episodeCounts.get(id);
  };

  async function collectSeeds() {
    const [r, f] = await Promise.allSettled([recent(), favs()]);
    const seen = new Set(), seeds = [];
    const add = (a, w) => { if (a && validAnime(a) && !seen.has(a.id)) { seen.add(a.id); seeds.push({ id: a.id, title: a.title, w, genres: [] }); } };
    if (r.status === 'fulfilled') for (const p of r.value || []) add({ id: p.anime, title: p.title, image: p.image }, 2);
    const owned = new Set(seeds.map(s => s.id));
    if (f.status === 'fulfilled') f.value.forEach(d => { const a = d.data(); if (a?.id) owned.add(a.id); add(a, 1); });
    return { seeds: seeds.slice(0, SEED_MAX), owned };
  }

  async function genresOf(seed, store) {
    const key = norm(seed.title);
    if (Array.isArray(store[key])) return store[key];
    try {
      const j = await metadata(seed.title);
      const g = (j?.genres || []).filter(x => typeof x === 'string').slice(0, 8);
      store[key] = g;
      return g;
    } catch { return []; }
  }

  async function compute() {
    if (cache && Date.now() - cache.at < TTL && cache.uid === uid()) return cache.data;
    const { seeds, owned } = await collectSeeds();
    if (!seeds.length) return (cache = { at: Date.now(), uid: uid(), data: { empty: true } }).data;
    const store = readCache();
    for (const s of seeds) s.genres = await genresOf(s, store);
    writeCache(store);
    const top = tasteGenres(seeds.filter(s => s.genres.length), 2);
    if (!top.length) return { empty: true };
    const lists = await Promise.all(top.map(async g => {
      try {
        const d = await api('genre', { g, page: 1 });
        return (Array.isArray(d?.movie) ? d.movie : []).map(x => {
          const id = String(x.id_movie ?? x.movie_id ?? x.id ?? '');
          const title = String(x.title || x.name || x.judul || x.movie_title || '').slice(0, 200);
          const img = x.image_poster || x.poster || x.image || x.cover || '';
          let image = ''; try { const u = new URL(String(img).replace(/^http:/, 'https:')); image = u.protocol === 'https:' ? u.href : ''; } catch { /* tanpa poster */ }
          return { id, title, image, via: g };
        }).filter(x => x.id && x.title);
      } catch { return []; }
    }));
    const items = interleave(lists, owned, SHOW);
    const data = { top, items, seeds };
    cache = { at: Date.now(), uid: uid(), data };
    return data;
  }

  async function fill(it, refs, data) {
    const [det, eps, jk] = await Promise.allSettled([detail(it.id), epCount(it.id), metadata(it.title)]);
    if (!refs.root.isConnected) return;
    const m = det.status === 'fulfilled' && det.value ? (Array.isArray(det.value) ? det.value[0] : det.value) : null;
    const d = m?.movie || m?.detail || m || {};
    const st = statusLabel(String(d.status || ''));
    const n = eps.status === 'fulfilled' ? eps.value : 0;
    const when = cleanText(d.year || d.season || d.released, 24);
    const j = jk.status === 'fulfilled' ? jk.value : null;
    const chips = [];
    if (n) chips.push(h('span', { class: 'fy-chip' }, n + ' Eps'));
    if (st) chips.push(h('span', { class: 'fy-chip fy-st ' + (st === 'Ongoing' ? 'on' : 'fin') }, h('i', { 'aria-hidden': 'true' }), st));
    refs.top.replaceChildren(...chips, when ? h('span', { class: 'fy-when' }, when) : null);
    const genres = (j?.genres || []).filter(g => typeof g === 'string');
    const list = [...new Set(genres.length ? genres : [it.via])].slice(0, 2);
    // genre yang jadi alasan rekomendasi selalu tampil, supaya terlihat kenapa anime ini muncul
    if (genres.length && !list.includes(it.via) && genres.includes(it.via)) list[list.length - 1] = it.via;
    refs.genres.replaceChildren(...list.map(g => h('span', { class: 'fy-g' + (g === it.via ? ' hit' : '') }, g)));
    const bits = [];
    if (j?.studio) bits.push(h('span', { class: 'fy-studio' }, j.studio));
    if (j?.score) bits.push(h('span', { class: 'fy-score' }, h('b', { 'aria-hidden': 'true' }, '★'), j.score));
    refs.meta.replaceChildren(...bits);
    refs.meta.hidden = !bits.length;
    const text = cleanText(d.synopsis || d.description || d.sinopsis, 220);
    refs.syn.textContent = text; refs.syn.hidden = !text;
    const like = bestSeed(genres, data.seeds);
    if (like) { refs.like.replaceChildren(icon('heart', 13, 2), h('span', {}, 'Mirip ' + like.title)); refs.like.hidden = false; }
  }

  function card(it, i, data) {
    const a = { id: it.id, title: it.title, image: it.image };
    const refs = {
      top: h('span', { class: 'fy-top' }), genres: h('span', { class: 'fy-gs' }, h('span', { class: 'fy-g hit' }, it.via)),
      meta: h('span', { class: 'fy-meta', hidden: true }), syn: h('span', { class: 'fy-syn', hidden: true }),
      like: h('span', { class: 'fy-like', hidden: true })
    };
    refs.root = h('button', { type: 'button', class: 'fy-card', style: '--i:' + i, onclick: () => open(it.id) },
      h('span', { class: 'fy-pic' }, poster(a)),
      h('span', { class: 'fy-body' }, refs.top, h('strong', { class: 'fy-title' }, it.title), refs.genres, refs.meta, refs.syn, refs.like));
    fill(it, refs, data);
    return refs.root;
  }

  function skeleton() {
    return Array.from({ length: 3 }, () => h('div', { class: 'fy-card fy-skel', 'aria-hidden': 'true' }, h('span', { class: 'fy-pic' }), h('span', { class: 'fy-body' }, h('i', {}), h('i', {}), h('i', {}))));
  }

  function section() {
    const list = h('div', { class: 'fy-list' }, ...skeleton());
    const taste = h('div', { class: 'fy-bar', hidden: true });
    const root = h('section', { class: 'anime-section fy-sec', 'aria-label': 'Rekomendasi untukmu' },
      h('div', { class: 'fy-head' }, h('h3', {}, 'Rekomendasi untukmu'), h('p', {}, 'Dipilih dari tontonan dan simpananmu')), taste, list);
    const retry = () => { cache = null; list.replaceChildren(...skeleton()); run(); };
    function run() {
      compute().then(data => {
        if (!root.isConnected) return;
        if (data.empty) {
          taste.hidden = true;
          list.replaceChildren(h('p', { class: 'fy-empty' }, 'Belum ada bahan buat menebak seleramu. Tonton satu episode atau simpan anime ke favorit, nanti pilihan khusus untukmu muncul di sini.'));
          return;
        }
        if (!data.items.length) { root.hidden = true; return; }
        taste.hidden = false;
        taste.replaceChildren(h('span', { class: 'fy-pill' }, h('span', { class: 'fy-heart' }, icon('heart', 15, 2)), h('span', {}, 'Genre favoritmu: ' + data.top.join(', '))),
          h('span', { class: 'fy-count' }, data.items.length + ' series'));
        list.replaceChildren(...data.items.map((it, i) => card(it, i, data)));
      }).catch(() => {
        if (!root.isConnected) return;
        list.replaceChildren(h('p', { class: 'fy-empty', role: 'alert' }, 'Rekomendasi belum bisa dimuat. ', h('button', { type: 'button', class: 'fy-retry', onclick: retry }, 'Coba lagi')));
      });
    }
    run();
    return root;
  }

  return { section };
}
