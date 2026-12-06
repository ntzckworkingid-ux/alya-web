// Logika murni untuk beranda Stream (tanpa DOM): sapaan, jenis tontonan, sisa waktu, nomor episode, waktu relatif.

/* Sapaan menurut jam di zona waktu aplikasi (tz = selisih jam dari UTC, bawaan WIB). */
export function greeting(nowMs, tz = 7) {
  const hour = new Date(nowMs + tz * 3600e3).getUTCHours();
  if (hour >= 4 && hour < 11) return 'Selamat Pagi';
  if (hour >= 11 && hour < 15) return 'Selamat Siang';
  if (hour >= 15 && hour < 18) return 'Selamat Sore';
  return 'Selamat Malam';
}

/* Jenis tontonan dari id aplikasi: dh- donghua, dk- drakor, selain itu anime. */
export function kindOf(id) {
  const s = String(id || '');
  if (/^dh-/.test(s)) return 'Donghua';
  if (/^dk-/.test(s)) return 'Drakor';
  return 'Anime';
}

/* "7 mnt lagi" dari posisi dan durasi (detik). Kosong bila durasi tidak diketahui atau sudah habis. */
export function remainText(pos, dur) {
  pos = Number(pos) || 0; dur = Number(dur) || 0;
  if (dur <= 0) return '';
  const left = Math.max(0, dur - pos);
  if (left < 45) return '';
  if (left < 3600) return Math.max(1, Math.round(left / 60)) + ' mnt lagi';
  const j = Math.floor(left / 3600), m = Math.round(left % 3600 / 60);
  return j + ' j' + (m ? ' ' + m + ' mnt' : '') + ' lagi';
}

const EP_KEYS = ['episode_terbaru', 'latest_episode', 'latestEpisode', 'last_episode', 'lastEpisode', 'current_episode', 'currentEpisode', 'episode', 'eps', 'ep', 'episode_number', 'number', 'newest_episode'];
/* Nomor episode terbaru dari satu entri katalog. Nama kolom tiap sumber berbeda, jadi dibaca defensif. */
export function epNumber(raw) {
  if (!raw || typeof raw !== 'object') return '';
  for (const k of EP_KEYS) {
    const v = raw[k];
    if (v == null || typeof v === 'object') continue;
    const m = String(v).match(/(\d{1,4}(?:[.,]\d+)?)\s*$/) || String(v).match(/(\d{1,4}(?:[.,]\d+)?)/);
    if (m) return m[1].replace(',', '.');
  }
  return '';
}

const DATE_KEYS = ['updated_at', 'update_at', 'updatedAt', 'date', 'created_at', 'release_date', 'released', 'time', 'upload_date'];
/* Waktu rilis (ms) dari satu entri, atau 0 bila tidak ada. Angka 10 digit dianggap detik. */
export function dateOf(raw) {
  if (!raw || typeof raw !== 'object') return 0;
  for (const k of DATE_KEYS) {
    const v = raw[k]; if (v == null || v === '' || typeof v === 'object') continue;
    const t = typeof v === 'number' ? (v < 1e12 ? v * 1000 : v) : Date.parse(String(v).replace(' ', 'T'));
    if (Number.isFinite(t) && t > 0) return t;
  }
  return 0;
}

/* "27 menit lalu" dari waktu rilis; kosong bila tidak ada atau di masa depan jauh. */
export function agoText(ms, now = Date.now()) {
  if (!Number.isFinite(ms) || ms <= 0) return '';
  const s = Math.max(0, (now - ms) / 1000);
  if (s < 45) return 'baru saja';
  if (s < 3600) return Math.round(s / 60) + ' menit lalu';
  if (s < 86400) return Math.round(s / 3600) + ' jam lalu';
  if (s < 86400 * 7) return Math.round(s / 86400) + ' hari lalu';
  if (s < 86400 * 30) return Math.round(s / (86400 * 7)) + ' minggu lalu';
  return '';
}

/* Gabung beberapa daftar selang-seling (anime, donghua, ...) tanpa judul/ id ganda, maksimal `limit`. */
export function interleave(lists, limit = 6) {
  const out = [], seen = new Set(), queues = lists.map(l => [...l]);
  while (out.length < limit && queues.some(q => q.length)) {
    for (const q of queues) {
      while (q.length) { const x = q.shift(); if (x && !seen.has(x.id)) { seen.add(x.id); out.push(x); break; } }
      if (out.length >= limit) break;
    }
  }
  return out;
}
