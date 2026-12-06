// Logika murni untuk voice chat dan nobar (tanpa DOM / Firebase) supaya bisa diuji.
import { animeItem, validAnime, safeUrl, episodeList, catalogSections } from '../lib/anime-model.mjs';
import { epId, epLabel, autoPick } from '../lib/anime-watch.mjs';

export const HB_TTL = 60_000;      // anggota dianggap keluar bila detak jantung lebih tua dari ini
export const SPEAK_RMS = 0.025;    // ambang bicara (0..1)
export const DRIFT_TOL = 1.4;      // selisih posisi putar (detik) sebelum dipaksa sinkron

const num = v => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const ms = t => (t && typeof t.toMillis === 'function' ? t.toMillis() : num(t));

// Anggota aktif = detak jantung masih baru. now = waktu server perkiraan (ms).
export const isActive = (m, now) => !!m && !!m.uid && now - ms(m.hb) < HB_TTL;

export function sortMembers(list) {
  return [...list].sort((a, b) => (ms(a.joinedAt) - ms(b.joinedAt)) || String(a.uid).localeCompare(String(b.uid)));
}

// Penelepon proaktif hanya ke yang masuk lebih dulu; yang lebih dulu menunggu tawaran (hindari tabrakan penawaran).
export function shouldInitiate(me, other) {
  const a = ms(me.joinedAt), b = ms(other.joinedAt);
  if (a && b && a !== b) return a > b;
  return String(me.uid) > String(other.uid);
}

// "Sopan" mengalah saat dua tawaran bertabrakan (perfect negotiation).
export const isPolite = (myUid, otherUid) => String(myUid) > String(otherUid);

// ---- Nobar: sumber tontonan dipilih dari katalog stream (anime / donghua / drakor), tanpa tempel tautan ----

export const WATCH_URL_MAX = 1000;  // batas panjang url di firestore.txt
const HLS_HINT = /m3u8|\bhls\b|manifest|playlist/i;
const FILE_EXT = /\.(mp4|webm|mov|m4v)(\?|$)/i;

// Url yang tersimpan di status nobar: https saja, tanpa kredensial, panjang terbatas. Jenisnya (hls / file) disimpulkan dari url.
export function watchMedia(raw) {
  const url = String(raw || '').trim();
  if (!url || url.length > WATCH_URL_MAX) return { ok: false };
  let u; try { u = new URL(url); } catch { return { ok: false }; }
  if (u.protocol !== 'https:' || u.username || u.password) return { ok: false };
  const kind = FILE_EXT.test(u.pathname + u.search) ? 'file' : (/\.m3u8$/i.test(u.pathname) || HLS_HINT.test(u.href)) ? 'hls' : 'file';
  return { ok: true, kind, url: u.href };
}

// Hasil pencarian /api/anime?r=search (atau daftar lain) -> [{id, title, image}] unik dan valid.
export function searchItems(data) {
  const seen = new Set(), out = [];
  for (const [, list] of catalogSections(data)) for (const x of list) {
    const a = animeItem(x);
    if (validAnime(a) && !seen.has(a.id)) { seen.add(a.id); out.push({ id: a.id, title: a.title, image: a.image }); }
  }
  return out;
}

const numText = v => { const m = String(v ?? '').match(/\d+(?:[.,]\d+)?/g); return m ? m[m.length - 1].replace(',', '.') : String(v ?? '').replace(/^(episode|eps?|e)\s*/i, '').trim() || '?'; };

// Respons /api/anime?r=episodes -> [{id, num, label}] terurut menurut nomor episode.
export function episodeChoices(data) {
  const out = [], seen = new Set();
  for (const e of episodeList(data)) {
    const id = epId(e);
    if (!/^[a-zA-Z0-9_-]{1,100}$/.test(id) || seen.has(id)) continue;
    seen.add(id);
    const n = Number.isFinite(e?.sortKey) ? e.sortKey : parseFloat(numText(epLabel(e)));
    out.push({ id, key: Number.isFinite(n) ? n : Infinity, label: 'Episode ' + numText(epLabel(e)) });
  }
  return out.sort((a, b) => a.key - b.key);
}

// Dari respons /api/anime?r=stream pilih satu server berkas langsung (mp4 / HLS) yang bisa disinkronkan.
// Embed (iframe) tidak bisa dikontrol bareng. Jalur proxy sendiri (/api/aio/media) dijadikan https mutlak memakai origin.
export function pickMedia(data, origin = '') {
  const cands = [];
  for (const s of data?.all || []) {
    if (!s || typeof s.url !== 'string') continue;
    let url = s.url.startsWith('/api/aio/media?') && origin ? origin + s.url : safeUrl(s.url);
    const w = watchMedia(url);
    if (!w.ok) continue;
    const direct = s.type === 'direct' || s.hls || FILE_EXT.test(w.url) || /\.m3u8(\?|$)/i.test(w.url) || HLS_HINT.test(w.url);
    if (!direct) continue;
    cands.push({ url: w.url, kind: s.hls || /\.m3u8(\?|$)/i.test(w.url) ? 'hls' : w.kind, quality: s.quality, type: 'direct', name: s.name, main: !!s.main });
  }
  if (!cands.length) return null;
  const main = cands.findIndex(c => c.main);
  return cands[main >= 0 ? main : autoPick(cands)];
}

// Judul yang tampil di panggung nobar (maks. 80 karakter, sesuai firestore.txt).
export const watchTitle = (anime, ep) => [anime, ep].filter(Boolean).join(' · ').slice(0, 80);

// Posisi yang seharusnya sekarang menurut status bersama.
export function syncTarget(state, serverNow) {
  if (!state || !state.url) return null;
  const base = Math.max(0, num(state.pos));
  if (!state.playing) return base;
  const at = ms(state.at);
  return base + (at ? Math.max(0, (serverNow - at) / 1000) : 0);
}

export const needsSeek = (current, target, tol = DRIFT_TOL) => target != null && Math.abs(num(current) - target) > tol;

// Selisih jam server - jam lokal, dari dokumen sendiri yang baru ditulis serverTimestamp.
export const clockOffset = (serverMs, localMs) => (serverMs ? serverMs - localMs : 0);

export function rms(bytes) {
  if (!bytes || !bytes.length) return 0;
  let sum = 0;
  for (let i = 0; i < bytes.length; i++) { const v = (bytes[i] - 128) / 128; sum += v * v; }
  return Math.sqrt(sum / bytes.length);
}
export const isSpeaking = level => level > SPEAK_RMS;

export function fmtTime(sec) {
  const s = Math.max(0, Math.floor(num(sec)));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(r).padStart(2, '0');
}

// Muatan sinyal dari Firestore: harus untuk kita, bertipe dikenal, dan JSON valid.
export function readSignal(d, myUid) {
  if (!d || d.to !== myUid || !d.from || d.from === myUid) return null;
  if (d.type !== 'desc' && d.type !== 'ice') return null;
  try {
    const p = JSON.parse(d.data);
    if (!p || typeof p !== 'object') return null;
    if (d.type === 'desc' && !['offer', 'answer'].includes(p.type)) return null;
    return { from: d.from, type: d.type, payload: p };
  } catch { return null; }
}

export const canJoin = (members, uid, max) => members.some(m => m.uid === uid) || members.length < max;
