// Jadwal tayang anime: fungsi murni (tanpa DOM) supaya bisa diuji dengan `node --test`.
// Bentuk data sumber tidak dijamin, jadi pembacaannya sengaja toleran terhadap beberapa nama kolom.
import { animeItem, validAnime } from './anime-model.mjs';

export const DAY_NAMES = ['MINGGU', 'SENIN', 'SELASA', 'RABU', 'KAMIS', 'JUMAT', 'SABTU'];
export const DAY_SHORT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
export const DAY_LONG = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const pad = n => String(n).padStart(2, '0');

// 7 hari berurutan mulai hari ini (menurut zona waktu tzOffset, default WIB).
export function weekDays(now = Date.now(), tzOffset = 7) {
  const base = new Date(now + tzOffset * 36e5);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate() + i));
    const w = d.getUTCDay();
    return { key: DAY_NAMES[w], num: pad(d.getUTCDate()), short: DAY_SHORT[w], long: DAY_LONG[w], today: i === 0 };
  });
}

// Menit sejak tengah malam pada zona waktu tzOffset.
export function nowMinutes(now = Date.now(), tzOffset = 7) {
  const t = new Date(now + tzOffset * 36e5);
  return t.getUTCHours() * 60 + t.getUTCMinutes();
}

// "21:27", "21.27", "21:27:00", "2026-11-25 21:27:00", detik/milidetik epoch -> menit sejak tengah malam, atau null.
export function parseTime(v, tzOffset = 7) {
  if (v == null || v === '') return null;
  if (typeof v === 'number' || /^\d{9,13}$/.test(String(v).trim())) {
    const n = Number(v), ms = n < 1e12 ? n * 1000 : n;
    return Number.isFinite(ms) && ms > 0 ? nowMinutes(ms, tzOffset) : null;
  }
  const m = String(v).match(/(?:^|[^\d])([01]?\d|2[0-3])[:.]([0-5]\d)(?!\d)/);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}
export const fmtMinutes = m => pad(Math.floor(m / 60)) + ':' + pad(m % 60);

const TIME_KEYS = ['time', 'jam', 'jam_tayang', 'release_time', 'schedule_time', 'broadcast_time', 'air_time', 'time_release', 'time_schedule', 'broadcast', 'release'];
const EP_KEYS = ['episode_terbaru', 'latest_episode', 'last_episode', 'episode_last', 'episode_now', 'episode', 'eps', 'ep', 'episode_number', 'next_episode'];

// Cadangan kalau nama kolom tidak dikenal: pindai semua kolom (satu tingkat ke dalam) mencari jam.
// Kolom yang namanya mengandung time/jam/hour/release/air/broadcast/schedule/tayang boleh berisi tanggal+jam atau epoch;
// kolom lain hanya diterima kalau isinya persis berbentuk jam ("21:27").
const TIMEISH = /time|jam|hour|release|air|broadcast|schedule|tayang|rilis|date|start|waktu|_at$|At$/i;
export function findTime(raw, tzOffset = 7, depth = 0) {
  if (!raw || typeof raw !== 'object') return null;
  for (const [k, v] of Object.entries(raw)) {
    if (v == null || typeof v === 'object') continue;
    const str = String(v).trim();
    if (/^([01]?\d|2[0-3])[:.][0-5]\d(:[0-5]\d)?$/.test(str) || (TIMEISH.test(k) && /(\d[:.]\d{2})|^\d{10,13}$/.test(str))) {
      const m = parseTime(v, tzOffset); if (m != null) return m;
    }
  }
  if (depth < 1) for (const v of Object.values(raw)) { if (v && typeof v === 'object' && !Array.isArray(v)) { const m = findTime(v, tzOffset, depth + 1); if (m != null) return m; } }
  return null;
}

export function scheduleEpisode(m = {}) {
  for (const k of EP_KEYS) {
    const v = m[k];
    if (v == null || typeof v === 'object') continue;
    const s = String(v).trim().replace(/^(episode|eps|ep)\.?\s*/i, '');
    if (s && s.length <= 12 && s !== '0') return s;
  }
  return '';
}

// Respons jadwal (array atau {movie:[..]} atau {data:[..]}) -> [{id,title,image,time,min,ep}] urut jam.
// Judul tanpa jam dikumpulkan di akhir daftar.
export function scheduleItems(data, tzOffset = 7) {
  const list = Array.isArray(data) ? data : [data?.movie, data?.schedule, data?.data, data?.list, data?.anime].find(Array.isArray) || [];
  const seen = new Set(), out = [];
  for (const raw of list) {
    if (!raw || typeof raw !== 'object') continue;
    const a = animeItem(raw);
    if (!validAnime(a) || seen.has(a.id)) continue;
    seen.add(a.id);
    let min = null;
    for (const k of TIME_KEYS) { min = parseTime(raw[k], tzOffset); if (min != null) break; }
    if (min == null) min = findTime(raw, tzOffset);
    out.push({ id: a.id, title: a.title, image: a.image, matched: raw.matched !== false, donghua: !!raw.donghua, min, time: min == null ? '' : fmtMinutes(min), ep: scheduleEpisode(raw) });
  }
  return out.map((x, i) => ({ x, i })).sort((p, q) => (p.x.min ?? 1e9) - (q.x.min ?? 1e9) || p.i - q.i).map(p => p.x);
}

// Status tiap judul pada hari yang dipilih. Hanya hari ini yang bisa "sudah tayang".
// fill = seberapa penuh garis timeline (0..1) sampai jam tayang judul berikutnya.
export function withStatus(items, isToday, nowMin) {
  return items.map((it, i) => {
    const aired = !!isToday && it.min != null && it.min <= nowMin;
    let fill = 0;
    if (aired) {
      const next = items.slice(i + 1).find(n => n.min != null);
      fill = next ? Math.min(1, Math.max(0.12, (nowMin - it.min) / Math.max(1, next.min - it.min))) : 1;
      if (next && next.min <= nowMin) fill = 1;
    }
    return { ...it, aired, fill };
  });
}
