// Favorit profil (showcase): fungsi murni, tanpa DOM dan tanpa Firebase supaya mudah dites.
// Satu profil menyimpan maksimal 5 favorit. Urutan pertama (slot s1) tampil sebagai banner besar, sisanya poster kecil.
import { animeItem, catalogSections, validAnime } from '../lib/anime-model.mjs';
import { coverProxyUrl, needsCoverProxy, searchBooks } from '../dracin/model.mjs';
import { comic, listOf } from '../komik/js/model.mjs';

export const SLOTS = ['s1', 's2', 's3', 's4', 's5'];
export const MAX = SLOTS.length;
export const KINDS = [
  { id: 'anime', label: 'Anime' },
  { id: 'donghua', label: 'Donghua' },
  { id: 'dracin', label: 'Dracin' },
  { id: 'komik', label: 'Komik' },
  { id: 'lain', label: 'Lainnya' },
];
export const kindLabel = id => (KINDS.find(k => k.id === id) || { label: 'Favorit' }).label;

const IMG_RE = /^(https:\/\/\S+|\/api\/(dracin|komik)\/img\?u=\S+|data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+)$/;

// Bentuk dokumen yang boleh disimpan. Dipakai klien dan dicerminkan oleh firestore.txt.
export function cleanItem(x) {
  if (!x || typeof x !== 'object') return null;
  const kind = String(x.kind || ''), id = String(x.id ?? '').trim(), title = String(x.title ?? '').trim().replace(/\s+/g, ' ');
  const image = String(x.image ?? '');
  if (!KINDS.some(k => k.id === kind)) return null;
  if (!id || id.length > 600 || !title || title.length > 200) return null;
  if (image && (image.length > (image.startsWith('data:') ? 300000 : 2048) || !IMG_RE.test(image))) return null;
  return { kind, id, title: title.slice(0, 200), image };
}

// Dokumen Firestore (id dokumen = slot) -> daftar berurutan s1..s5, entri rusak dibuang.
export function ordered(docs) {
  const out = [];
  for (const d of docs || []) {
    const slot = d.slot ?? d.id, it = cleanItem(d.data ?? d);
    if (SLOTS.includes(slot) && it) out.push({ slot, ...it });
  }
  return out.sort((a, b) => SLOTS.indexOf(a.slot) - SLOTS.indexOf(b.slot)).map(({ slot, ...it }) => it);
}

// Gambar yang ditampilkan: sampul komik diproxy (hotlink diblokir sumber), selain itu apa adanya.
export function imageSrc(it) {
  if (!it || !it.image) return '';
  return it.kind === 'komik' && it.image.startsWith('https://') ? '/api/komik/img?u=' + encodeURIComponent(it.image) : it.image;
}

export const layout = items => ({ banner: items[0] || null, rest: items.slice(1, MAX) });
export const sameItem = (a, b) => !!a && !!b && a.kind === b.kind && a.id === b.id;
export const has = (items, it) => items.some(x => sameItem(x, it));

// Operasi daftar (selalu mengembalikan salinan baru).
export function add(items, it) { const c = cleanItem(it); if (!c || has(items, c) || items.length >= MAX) return items.slice(); return [...items, c]; }
export function remove(items, i) { return items.filter((_, k) => k !== i); }
export function move(items, i, to) {
  if (i < 0 || i >= items.length) return items.slice();
  to = Math.max(0, Math.min(items.length - 1, to));
  const out = items.slice(); const [x] = out.splice(i, 1); out.splice(to, 0, x); return out;
}
export const makeBanner = (items, i) => move(items, i, 0);

// ---- hasil pencarian dari tiap sumber -> bentuk favorit ----
export function fromAnimeSearch(data, kind = 'anime') {
  const seen = new Set(), out = [];
  for (const [, list] of catalogSections(data)) for (const x of list) {
    const a = animeItem(x); if (!validAnime(a) || seen.has(a.id)) continue; seen.add(a.id);
    const it = cleanItem({ kind, id: a.id, title: a.title, image: a.image }); if (it) out.push(it);
  }
  return out;
}
export function fromDracinSearch(data) {
  return searchBooks(data).map(b => cleanItem({ kind: 'dracin', id: b.bookId, title: b.title, image: b.cover && needsCoverProxy(b.cover) ? coverProxyUrl(b.cover) : (b.cover || '') }))
    .filter(Boolean);
}
export function fromKomikSearch(data) {
  const seen = new Set(), out = [];
  for (const raw of listOf(data)) {
    const c = comic(raw); if (!c || seen.has(c.slug)) continue; seen.add(c.slug);
    const it = cleanItem({ kind: 'komik', id: c.slug, title: c.title, image: c.image }); if (it) out.push(it);
  }
  return out;
}
