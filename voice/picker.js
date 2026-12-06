// Pemilih sumber nobar: cari judul di katalog stream (anime / donghua / drakor), pilih episode, lalu server video
// dipilih otomatis. Tidak ada kolom tautan: semua sumber datang dari katalog yang sama dengan menu Stream.
import { searchItems, episodeChoices, pickMedia, watchTitle } from './model.mjs';
import { imageProxy } from '../lib/anime-image.mjs';

async function api(r, params = {}) {
  const res = await fetch('/api/anime?' + new URLSearchParams({ r, ...params }));
  const out = await res.json().catch(() => ({}));
  if (!res.ok || !out.ok) throw new Error(out.error || 'Gagal dimuat');
  return out.data;
}

export function createNobarPicker({ h, ico, toast, origin, onPick, onCancel }) {
  const root = h('div', { class: 'vc-form vc-pick' });
  let seq = 0, timer = 0, query = '', anime = null, busy = false;

  const closeBtn = () => h('button', { type: 'button', class: 'vc-btn ghost', onclick: onCancel }, 'Batal');
  const head = (title, sub, back) => h('div', { class: 'vc-ph' },
    back ? h('button', { type: 'button', class: 'vc-ib', 'aria-label': 'Kembali', onclick: back }, ico('back', 18)) : null,
    h('div', { class: 'vc-pt' }, h('h4', {}, title), sub ? h('small', {}, sub) : null));
  const note = text => h('p', { class: 'vc-pn', role: 'status' }, text);
  const thumb = a => {
    const img = h('img', { class: 'vc-pi', alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' });
    const proxied = a.image ? imageProxy(a.image) : '';
    img.src = a.image || '';
    img.onerror = () => { if (proxied && img.src !== location.origin + proxied) img.src = proxied; else img.removeAttribute('src'); };
    return img;
  };

  // ---- langkah 1: cari judul ----
  const input = h('input', { class: 'vc-in', type: 'search', maxlength: 120, placeholder: 'Cari anime, donghua, atau drakor', 'aria-label': 'Cari tontonan', autocomplete: 'off', enterkeyhint: 'search' });
  const list = h('div', { class: 'vc-pl', role: 'list' });
  const searchView = h('div', { class: 'vc-ps' }, head('Mulai nobar', 'Pilih tontonan dari Stream'), input, list, h('div', { class: 'vc-row' }, closeBtn()));

  function renderResults(items, empty) {
    if (!items.length) { list.replaceChildren(note(empty)); return; }
    list.replaceChildren(...items.slice(0, 30).map(a => h('button', { type: 'button', class: 'vc-pr', role: 'listitem', onclick: () => openAnime(a) }, thumb(a), h('span', {}, a.title))));
  }
  async function runSearch(q) {
    const my = ++seq;
    list.replaceChildren(note(q ? 'Mencari…' : 'Memuat…'));
    try {
      const data = await api(q ? 'search' : 'ongoing', q ? { q } : {});
      if (my !== seq) return;
      renderResults(searchItems(data), q ? 'Tidak ada hasil untuk "' + q + '".' : 'Ketik judul untuk mencari.');
    } catch (e) { if (my === seq) list.replaceChildren(note(e.message || 'Gagal memuat. Coba lagi.')); }
  }
  input.addEventListener('input', () => {
    clearTimeout(timer);
    const q = input.value.trim();
    if (q.length === 1) return;
    timer = setTimeout(() => { query = q; runSearch(q); }, 350);
  });

  // ---- langkah 2: pilih episode ----
  async function openAnime(a) {
    anime = a; const my = ++seq;
    const box = h('div', { class: 'vc-pe' }, note('Memuat episode…'));
    root.replaceChildren(head(a.title, 'Pilih episode', () => show()), box);
    try {
      const eps = episodeChoices(await api('episodes', { id: a.id }));
      if (my !== seq) return;
      if (!eps.length) { box.replaceChildren(note('Belum ada episode untuk judul ini.')); return; }
      box.replaceChildren(...eps.map(e => h('button', { type: 'button', class: 'vc-ep', onclick: () => choose(a, e, box) }, e.label.replace(/^Episode /, ''))));
      box.classList.add('grid');
    } catch (e) { if (my === seq) box.replaceChildren(note(e.message || 'Episode gagal dimuat.')); }
  }

  // ---- langkah 3: ambil server video lalu mulai ----
  async function choose(a, ep, box) {
    if (busy) return;
    busy = true; box.classList.add('busy');
    root.querySelector('.vc-st')?.remove();
    const status = note('Menyiapkan ' + ep.label + '…'); status.classList.add('vc-st');
    root.append(status);
    try {
      const media = pickMedia(await api('stream', { id: ep.id }), origin);
      if (!media) { status.textContent = 'Episode ini hanya punya pemutar embed yang tidak bisa diputar bareng. Coba episode lain, atau pakai Bagikan layar (desktop).'; return; }
      onPick(media, watchTitle(a.title, ep.label));
    } catch (e) { status.textContent = e.message || 'Gagal menyiapkan episode.'; toast(status.textContent); }
    finally { busy = false; box.classList.remove('busy'); }
  }

  function show() {
    seq++; anime = null;
    root.replaceChildren(searchView);
    if (!list.children.length) runSearch(query);
    input.focus({ preventScroll: true });
  }
  show();
  return root;
}
