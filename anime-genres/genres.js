import { FALLBACK_GENRES } from '../lib/jikan.mjs';
import { animeItem } from '../lib/anime-model.mjs';
import { hueOf, coverUrls, readCache } from './model.mjs';

/* Kartu genre dengan lima poster miring. Poster tiap genre diambil dari route `genre` (sumber yang sama dengan daftar anime per genre,
   jadi pasti ada gambarnya), hanya saat kartunya hampir terlihat, dua genre sekaligus, lalu disimpan 24 jam di perangkat.
   Kalau kurang dari 3 poster, cadangannya route `genrecovers` (Jikan). */
const KEY = 'alya-genre-covers2';
const mem = {};          // genre -> [url]
const queue = [];
let running = 0;

export function createGenres({ h, icon, api, img }) {
  try { Object.assign(mem, readCache(localStorage.getItem(KEY))); } catch { /* penyimpanan dimatikan */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), covers: mem })); } catch { /* abaikan */ } };

  async function load(name) {
    let urls = [];
    try { const d = await api('genre', { g: name, page: 1 }); urls = coverUrls((Array.isArray(d?.movie) ? d.movie : []).map(x => animeItem(x).image)); } catch { /* coba cadangan */ }
    if (urls.length < 3) {
      try { const d = await api('genrecovers', { gs: name }); urls = coverUrls([...urls, ...(d?.[name] || [])]); } catch { /* biarkan kosong */ }
    }
    if (urls.length) { mem[name] = urls; save(); }
  }
  function pump() {
    while (running < 2 && queue.length) {
      const [name, done] = queue.shift();
      running++;
      load(name).then(done).catch(() => {}).finally(() => { running--; pump(); });
    }
  }
  const request = (name, done) => { if (!queue.some(q => q[0] === name)) { queue.push([name, done]); pump(); } };

  function fan(name) {
    const urls = mem[name] || [];
    const box = h('span', { class: 'gn-fan', 'aria-hidden': 'true' });
    for (let i = 0; i < 5; i++) {
      box.append(h('span', { class: 'gn-p' + (urls[i] ? '' : ' empty'), style: `--i:${i}` }, urls[i] ? img({ title: '', image: urls[i] }) : null));
    }
    return box;
  }

  const seen = typeof IntersectionObserver === 'function' ? new IntersectionObserver(entries => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      seen.unobserve(e.target);
      const el = e.target, name = el.dataset.genre;
      if (!mem[name]?.length) request(name, () => { if (el.isConnected && mem[name]?.length) el.querySelector('.gn-fan')?.replaceWith(fan(name)); });
    }
  }, { rootMargin: '300px 0px' }) : null;

  function card(name, i, onPick) {
    const btn = h('button', { type: 'button', class: 'gn-card', style: `--h:${hueOf(name, FALLBACK_GENRES)};--d:${Math.min(i, 9) * 45}ms`, 'data-genre': name, onclick: () => onPick(name) },
      h('span', { class: 'gn-txt' }, h('strong', {}, name), h('i', { class: 'gn-bar' })),
      fan(name));
    if (seen) seen.observe(btn);
    else if (!mem[name]?.length) request(name, () => { if (btn.isConnected && mem[name]?.length) btn.querySelector('.gn-fan')?.replaceWith(fan(name)); });
    return btn;
  }

  // Layar penuh "Jelajahi": judul, Filter (urutan A-Z / Z-A), tab Untukmu | Genre, lalu kartu tiap genre.
  // onPick(name): tutup layar dan buka daftar anime genre itu.
  function open({ onPick }) {
    let desc = false;
    const body = h('div', { class: 'gn-body' });
    const filter = h('button', { type: 'button', class: 'gn-filter', 'aria-label': 'Urutkan genre', onclick: () => { desc = !desc; draw(); } });
    const ov = h('div', { class: 'gn-screen', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Jelajahi genre' },
      h('div', { class: 'gn-top' },
        h('button', { type: 'button', class: 'gn-back', 'aria-label': 'Kembali', onclick: close }, icon('back', 22, 2.2)),
        h('h2', {}, 'Jelajahi'), filter),
      h('div', { class: 'gn-tabs', role: 'tablist' },
        h('button', { type: 'button', role: 'tab', 'aria-selected': 'false', class: 'gn-tab', onclick: close }, icon('star', 18, 2), h('span', {}, 'Untukmu')),
        h('button', { type: 'button', role: 'tab', 'aria-selected': 'true', class: 'gn-tab on' }, icon('grid', 18, 2), h('span', {}, 'Genre'))),
      body);
    function close() { document.removeEventListener('keydown', onKey, true); ov.remove(); }
    function onKey(e) { if (e.key === 'Escape') { e.stopPropagation(); close(); } }
    function draw() {
      filter.replaceChildren(icon('sliders', 18, 2), h('span', {}, desc ? 'Z-A' : 'A-Z'));
      const names = [...FALLBACK_GENRES].sort((x, y) => desc ? y.localeCompare(x) : x.localeCompare(y));
      const list = h('div', { class: 'gn gn-list', role: 'list', 'aria-label': 'Genre anime' },
        ...names.map((g, i) => h('div', { role: 'listitem' }, card(g, i, name => { close(); onPick(name); }))));
      body.replaceChildren(list);
      body.scrollTop = 0;
    }
    document.addEventListener('keydown', onKey, true);
    draw();
    document.body.append(ov);
    return ov;
  }

  // Bagian "Genre" langsung di beranda Stream: kartu 5 poster per genre. Awalnya 6 kartu, "Lihat semua genre" membuka sisanya di tempat.
  function section({ onPick }) {
    let all = false;
    const wrap = h('div', { class: 'gn gn-list gn-inline', role: 'list', 'aria-label': 'Genre anime' });
    const more = h('button', { type: 'button', class: 'gn-more', onclick: () => { all = !all; draw(); } });
    function draw() {
      const names = all ? FALLBACK_GENRES : FALLBACK_GENRES.slice(0, 6);
      wrap.replaceChildren(...names.map((g, i) => h('div', { role: 'listitem' }, card(g, i, onPick))));
      more.textContent = all ? 'Tutup' : 'Lihat semua genre (' + FALLBACK_GENRES.length + ')';
    }
    draw();
    return h('section', { class: 'anime-section gn-sec' },
      h('div', { class: 'aw-sech' }, h('h3', {}, 'Jelajahi genre')), wrap, more);
  }

  return { open, section };
}
