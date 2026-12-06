// Logika playlist Musik. Fungsi murni tanpa jaringan/DOM, supaya bisa diuji di tests/playlist.test.mjs
// dan diimpor browser (music.js). Penyimpanan: users/{uid}/musicPlaylists/{id} di Firestore + cadangan localStorage.
import { track } from './model.mjs';

export const PL_MAX = 50;        // jumlah playlist per akun
export const TRACKS_MAX = 300;   // lagu per playlist
export const NAME_MAX = 60;
export const DESC_MAX = 200;

const arr = v => (Array.isArray(v) ? v : []);
const str = v => (typeof v === 'string' ? v : '');

export function newId(rand = Math.random, now = Date.now) {
  let s = 'p' + now().toString(36);
  while (s.length < 14) s += Math.floor(rand() * 36).toString(36);
  return s.slice(0, 14);
}
export const validPlId = v => /^[A-Za-z0-9]{6,24}$/.test(str(v));

export const cleanName = (v, fallback = 'Playlist Baru') => str(v).replace(/\s+/g, ' ').trim().slice(0, NAME_MAX) || fallback;
export const cleanDesc = v => str(v).replace(/[ \t]+/g, ' ').trim().slice(0, DESC_MAX);

// Bentuk lagu yang disimpan di dokumen playlist (sama dengan favorit).
export function slim(t) {
  const x = track(t); if (!x) return null;
  return { id: x.id, title: x.title, artist: x.artist, dur: x.dur, image: x.image };
}
const slimList = list => { const seen = new Set(), out = []; for (const t of arr(list)) { const s = slim(t); if (s && !seen.has(s.id)) { seen.add(s.id); out.push(s); if (out.length >= TRACKS_MAX) break; } } return out; };

export function makePlaylist({ name, desc, tracks } = {}, { id = newId(), now = Date.now() } = {}) {
  return { id, name: cleanName(name), desc: cleanDesc(desc), tracks: slimList(tracks), createdAt: now, updatedAt: now };
}

// Data dari Firestore / localStorage -> playlist valid atau null.
export function parsePlaylist(raw, fallbackId = '') {
  if (!raw || typeof raw !== 'object') return null;
  const id = str(raw.id) || fallbackId; if (!validPlId(id)) return null;
  const at = v => { const n = typeof v?.toMillis === 'function' ? v.toMillis() : Number(v); return Number.isFinite(n) && n > 0 ? n : 0; };
  const p = { id, name: cleanName(raw.name), desc: cleanDesc(raw.desc), tracks: slimList(raw.tracks), createdAt: at(raw.createdAt), updatedAt: at(raw.updatedAt) };
  if (raw._local) p._local = true;
  return p;
}

// Payload yang ditulis ke Firestore (kunci harus persis sama dengan firestore.txt).
export const toDoc = p => ({ id: p.id, name: p.name, desc: p.desc, tracks: p.tracks.map(t => ({ id: t.id, title: t.title, artist: t.artist, dur: t.dur, image: t.image })), createdAt: p.createdAt, updatedAt: p.updatedAt });

// Tambah lagu. Duplikat dilewati; berhenti di TRACKS_MAX. Tidak mengubah objek asli.
export function addTracks(p, list, now = Date.now()) {
  const have = new Set(p.tracks.map(t => t.id)), add = [];
  let dup = 0, full = 0;
  for (const t of arr(list)) {
    const s = slim(t); if (!s) continue;
    if (have.has(s.id)) { dup++; continue; }
    if (p.tracks.length + add.length >= TRACKS_MAX) { full++; continue; }
    have.add(s.id); add.push(s);
  }
  return { pl: add.length ? { ...p, tracks: [...p.tracks, ...add], updatedAt: now } : p, added: add.length, dup, full };
}
export const removeTrack = (p, id, now = Date.now()) => (p.tracks.some(t => t.id === id) ? { ...p, tracks: p.tracks.filter(t => t.id !== id), updatedAt: now } : p);
export function moveTrack(p, from, to, now = Date.now()) {
  const n = p.tracks.length;
  if (from === to || from < 0 || to < 0 || from >= n || to >= n) return p;
  const tracks = p.tracks.slice(); const [t] = tracks.splice(from, 1); tracks.splice(to, 0, t);
  return { ...p, tracks, updatedAt: now };
}
export const rename = (p, name, desc, now = Date.now()) => ({ ...p, name: cleanName(name, p.name), desc: cleanDesc(desc), updatedAt: now });

// Gabung hasil server dengan cadangan lokal. Server menang, kecuali playlist lokal yang belum pernah
// tersinkron (_local): itu dipertahankan (lebih baru) supaya tidak hilang saat rules belum dipublish.
// Playlist lokal yang sudah tersinkron tapi tidak ada di server = sudah dihapus di perangkat lain.
export function mergePlaylists(remote, local) {
  const map = new Map(arr(remote).map(p => [p.id, p]));
  for (const l of arr(local)) { if (l._local) map.set(l.id, l); }
  return sortPlaylists([...map.values()]);
}
export const sortPlaylists = list => list.slice().sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0) || a.name.localeCompare(b.name));

// Sampul playlist: 4 sampul berbeda -> mozaik 2x2, kurang dari itu -> sampul pertama, kosong -> [].
export function mosaic(p) {
  const imgs = []; for (const t of arr(p?.tracks)) { if (t.image && !imgs.includes(t.image)) imgs.push(t.image); if (imgs.length === 4) break; }
  return imgs.length >= 4 ? imgs : imgs.slice(0, 1);
}

export const totalDur = list => arr(list).reduce((s, t) => s + (Number(t.dur) || 0), 0);
export function durText(sec) {
  sec = Math.max(0, Math.round(Number(sec) || 0));
  const h = Math.floor(sec / 3600), m = Math.round((sec % 3600) / 60);
  if (h) return h + ' jam' + (m && m < 60 ? ' ' + m + ' mnt' : '');
  return Math.max(1, m) + ' mnt';
}
export const countText = n => n + ' lagu';

// Antrean: sisipkan setelah lagu yang sedang diputar (Putar Berikutnya) atau di akhir (Putar Terakhir).
export function queueInsert(queue, index, list, next) {
  const add = arr(list).filter(Boolean);
  if (!add.length) return queue.slice();
  if (!next || index < 0) return [...queue, ...add];
  return [...queue.slice(0, index + 1), ...add, ...queue.slice(index + 1)];
}
// Hapus dari antrean tanpa menghapus lagu yang sedang diputar. Mengembalikan {queue, index}.
export function queueRemove(queue, index, at) {
  if (at < 0 || at >= queue.length || at === index) return { queue: queue.slice(), index };
  return { queue: queue.filter((_, k) => k !== at), index: at < index ? index - 1 : index };
}
