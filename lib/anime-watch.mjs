// Fungsi murni untuk fitur nonton: waktu, periode leaderboard, komentar, info episode.
// Tidak menyentuh DOM atau Firebase supaya bisa diuji langsung dengan `node --test`.

export const MAX_FLUSH = 120;       // detik maksimum per penulisan watchStats (dicek juga di firestore rules)
export const COMMENT_MAX = 300;     // karakter per komentar (dicek juga di rules)
export const SPEEDS = [0.75, 1, 1.25, 1.5, 2];

const pad = n => String(n).padStart(2, '0');

// Kunci periode harus sama persis antara penulisan dan pembacaan leaderboard.
export function periodKeys(now = Date.now(), tzOffset = 7) {
  const t = new Date(now + tzOffset * 36e5), y = t.getUTCFullYear(), mo = t.getUTCMonth(), d = t.getUTCDate();
  const mon = new Date(Date.UTC(y, mo, d - (t.getUTCDay() + 6) % 7));
  return {
    dk: `${y}-${pad(mo + 1)}-${pad(d)}`,
    wk: `${mon.getUTCFullYear()}-${pad(mon.getUTCMonth() + 1)}-${pad(mon.getUTCDate())}`,
    mk: `${y}-${pad(mo + 1)}`
  };
}

// Detik nonton pada satu periode: 'd' hari ini, 'w' minggu ini, 'm' bulan ini, 'all' semuanya.
export function periodSeconds(s, p, keys = periodKeys()) {
  if (!s) return 0;
  if (p === 'all') return s.sec || 0;
  if (p === 'd') return s.dk === keys.dk ? s.d || 0 : 0;
  if (p === 'w') return s.wk === keys.wk ? s.w || 0 : 0;
  return s.mk === keys.mk ? s.m || 0 : 0;
}

// Dokumen watchStats berikutnya setelah menambah `delta` detik. Bentuknya mengikuti aturan di firestore.txt.
export function nextWatchStats(old, delta, keys = periodKeys()) {
  delta = Math.max(1, Math.min(MAX_FLUSH, Math.floor(delta)));
  const same = (k, key) => old && old[k] === key;
  return {
    sec: (old?.sec || 0) + delta,
    d: (same('dk', keys.dk) ? old.d : 0) + delta, dk: keys.dk,
    w: (same('wk', keys.wk) ? old.w : 0) + delta, wk: keys.wk,
    m: (same('mk', keys.mk) ? old.m : 0) + delta, mk: keys.mk
  };
}

// 3725 -> "1 j 2 m", 540 -> "9 m", 40 -> "40 d"
export function fmtDuration(sec) {
  sec = Math.max(0, Math.floor(sec || 0));
  const hrs = Math.floor(sec / 3600), min = Math.floor(sec % 3600 / 60);
  if (hrs) return hrs + ' j' + (min ? ' ' + min + ' m' : '');
  if (min) return min + ' m';
  return sec + ' d';
}

// 1331 -> "22:11", 3725 -> "1:02:05"
export function clock(sec) {
  sec = Math.max(0, Math.floor(Number(sec) || 0));
  const hrs = Math.floor(sec / 3600), min = Math.floor(sec % 3600 / 60), s = sec % 60;
  return hrs ? `${hrs}:${pad(min)}:${pad(s)}` : `${min}:${pad(s)}`;
}

// 12600 -> "12,6 rb", 1200000 -> "1,2 jt"
export function fmtCount(n) {
  n = Math.max(0, Math.floor(Number(n) || 0));
  const f = (v, unit) => (v >= 100 ? Math.round(v) : Math.round(v * 10) / 10).toString().replace('.', ',') + ' ' + unit;
  if (n >= 1e6) return f(n / 1e6, 'jt');
  if (n >= 1e3) return f(n / 1e3, 'rb');
  return String(n);
}

export function ago(date, now = Date.now()) {
  const t = date instanceof Date ? date.getTime() : Number(date);
  if (!Number.isFinite(t)) return '';
  const s = Math.max(0, (now - t) / 1000);
  if (s < 45) return 'baru saja';
  if (s < 3600) return Math.round(s / 60) + ' menit lalu';
  if (s < 86400) return Math.round(s / 3600) + ' jam lalu';
  if (s < 86400 * 7) return Math.round(s / 86400) + ' hari lalu';
  if (s < 86400 * 30) return Math.round(s / (86400 * 7)) + ' minggu lalu';
  if (s < 86400 * 365) return Math.round(s / (86400 * 30)) + ' bulan lalu';
  return Math.round(s / (86400 * 365)) + ' tahun lalu';
}

// ---- field episode dari API Koma: nama kolom belum terverifikasi, jadi semuanya dibaca defensif ----
export const epId = e => String(e?.id_episode ?? e?.episode_id ?? e?.id ?? '');
export const epLabel = e => String(e?.number ?? e?.episode ?? e?.eps ?? e?.title ?? e?.name ?? '?');
export function epDate(e) {
  for (const k of ['date', 'created_at', 'updated_at', 'release_date', 'release', 'time', 'upload_date']) {
    const v = e?.[k]; if (v == null || v === '') continue;
    const t = typeof v === 'number' ? (v < 1e12 ? v * 1000 : v) : Date.parse(String(v).replace(' ', 'T'));
    if (Number.isFinite(t) && t > 0) return new Date(t);
  }
  return null;
}

// Episode yang paling terakhir ditonton untuk satu anime. Item: {ep, at (ms), pos, dur}
export function pickResume(list) {
  return (list || []).filter(x => x && x.ep).sort((a, b) => (b.at || 0) - (a.at || 0))[0] || null;
}
// Posisi simpan kecuali nyaris habis (sisa < 45 detik dianggap selesai dan mulai dari awal)
export function resumeAt(pos, dur) {
  pos = Number(pos) || 0; dur = Number(dur) || 0;
  if (pos < 10) return 0;
  if (dur && dur - pos < 45) return 0;
  return pos;
}
export const progressRatio = (pos, dur) => dur > 0 ? Math.max(0, Math.min(1, pos / dur)) : 0;

// ---- komentar ----
// items: [{id, uid, text, parent, ms, likes: [uid]}]. Mengembalikan komentar utama + balasannya.
// Balasan yatim (komentar induk sudah dihapus) tidak ditampilkan.
export function threads(items, mode = 'pop') {
  const roots = items.filter(c => !c.parent), kids = new Map();
  for (const c of items) if (c.parent) { if (!kids.has(c.parent)) kids.set(c.parent, []); kids.get(c.parent).push(c); }
  roots.sort(mode === 'new' ? (a, b) => b.ms - a.ms : (a, b) => (b.likes.length - a.likes.length) || (b.ms - a.ms));
  return roots.map(c => ({ c, replies: (kids.get(c.id) || []).sort((a, b) => a.ms - b.ms) }));
}
export const cleanComment = s => String(s || '').replace(/\s+/g, ' ').trim().slice(0, COMMENT_MAX);

// ---- kualitas video ----
export const qualityHeight = q => Number(String(q ?? '').match(/(\d{3,4})\s*p?/i)?.[1]) || 0;
export function qualityTier(q) {
  const n = qualityHeight(q);
  return n >= 1080 ? 'FHD' : n >= 720 ? 'HD' : n >= 480 ? 'SD' : n ? n + 'p' : '';
}
export const sizeLabel = v => {
  const n = Number(v); if (!Number.isFinite(n) || n <= 0) return typeof v === 'string' ? v.slice(0, 24) : '';
  return n >= 1e9 ? (n / 1e9).toFixed(1) + ' GB' : n >= 1e6 ? (n / 1e6).toFixed(1) + ' MB' : Math.round(n / 1e3) + ' KB';
};
// Pilihan otomatis: kualitas tertinggi yang masih masuk akal untuk koneksi (Mbps dari navigator.connection.downlink).
export function autoPick(servers, downlink) {
  const cap = !downlink ? 720 : downlink >= 8 ? 1080 : downlink >= 3 ? 720 : downlink >= 1.5 ? 480 : 360;
  const ranked = servers.map((s, i) => ({ i, h: qualityHeight(s.quality), direct: s.type === 'direct' })).sort((a, b) => b.h - a.h);
  return (ranked.find(x => x.h && x.h <= cap && x.direct) || ranked.find(x => x.h && x.h <= cap) || ranked[0] || { i: 0 }).i;
}

// ---- lewati opening / ending ----
// Respons AniSkip v2 -> {op:{start,end}|null, ed:{start,end}|null}. Hanya angka yang masuk akal yang dipakai.
export function parseSkipTimes(json) {
  const out = { op: null, ed: null };
  for (const r of Array.isArray(json?.results) ? json.results : []) {
    const s = Number(r?.interval?.startTime), e = Number(r?.interval?.endTime);
    if (!Number.isFinite(s) || !Number.isFinite(e) || s < 0 || e <= s || e - s > 600) continue;
    const t = String(r.skipType || '');
    const slot = /op$/.test(t) ? 'op' : /ed$/.test(t) ? 'ed' : '';
    if (slot && !out[slot]) out[slot] = { start: Math.round(s * 10) / 10, end: Math.round(e * 10) / 10 };
  }
  return out;
}
// Tombol lewati yang harus tampil pada detik t. data = hasil parseSkipTimes (atau null kalau belum ada).
// Tanpa data opening: dugaan lama (+85 dtk) hanya pada 5 menit pertama dan diberi label jujur "+85 dtk".
export function skipTarget(data, t, dur, { guess = true } = {}) {
  t = Number(t) || 0; dur = Number(dur) || 0;
  const op = data?.op, ed = data?.ed;
  if (op && t >= op.start - 1 && t < op.end - 0.5) return { kind: 'op', to: op.end, label: 'Lewati Opening' };
  if (ed && t >= ed.start - 1 && t < ed.end - 0.5) {
    const toEnd = !dur || ed.end >= dur - 3;
    return { kind: 'ed', to: Math.max(0, dur ? Math.min(ed.end, dur - 0.3) : ed.end), next: toEnd, label: toEnd ? 'Episode berikutnya' : 'Lewati Ending' };
  }
  if (guess && !op && t >= 5 && t < 300) return { kind: 'guess', to: dur ? Math.min(t + 85, dur - 0.3) : t + 85, label: 'Lewati +85 dtk' };
  return null;
}
