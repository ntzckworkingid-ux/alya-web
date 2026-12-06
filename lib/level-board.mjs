// Leaderboard level (pilihan di leaderboard Stream). Fungsi murni, dites di tests/level-board.test.mjs.
// Rumus level sama dengan chat.js: level = floor(akar(total pesan / levelDiv)) + 1. Level override (Founder/Owner) tidak punya progres.

export const levelFromMsgs = (n, div) => Math.floor(Math.sqrt(Math.max(0, n || 0) / div)) + 1;

// Info level satu akun. level = level yang tampil (bisa override), msgs = total pesan.
export function levelInfo({ level, override = false, msgs = 0, div }) {
  const L = Math.max(1, level | 0), n = Math.max(0, msgs || 0);
  if (override) return { level: L, override: true, msgs: n, pct: 1, toNext: 0 };
  const cur = (L - 1) ** 2 * div, nxt = L ** 2 * div;
  return { level: L, override: false, msgs: n, pct: Math.min(1, Math.max(0, (n - cur) / (nxt - cur))), toNext: Math.max(0, Math.ceil(nxt - n)) };
}

// Urutkan akun: level tertinggi dulu, lalu total pesan. Akun yang belum aktif (level 1, 0 pesan) tidak ikut.
export function rankLevels(ids, infoOf, limit = 50) {
  return ids.map(id => ({ id, ...infoOf(id) }))
    .filter(x => x.level > 1 || x.msgs > 0 || x.override)
    .sort((a, b) => b.level - a.level || b.msgs - a.msgs)
    .slice(0, limit);
}

// Tingkat warna untuk lencana: bronze, silver, gold, diamond, legend.
export function tierOf(level) {
  return level >= 1000 ? 'legend' : level >= 100 ? 'diamond' : level >= 30 ? 'gold' : level >= 10 ? 'silver' : 'bronze';
}
export const TIER_NAME = { bronze: 'Pemula', silver: 'Aktif', gold: 'Veteran', diamond: 'Elite', legend: 'Legenda' };
