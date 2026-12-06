// Misi harian (V34). Fungsi murni: tanpa DOM, tanpa Firebase, supaya bisa dites.
// Syarat tiap misi dibaca dari dompet Fragment (fragments/{uid}) yang sudah dijaga rules, jadi server bisa membuktikannya:
//   a  login  : hadiah harian hari ini sudah diambil      (dompet.dr == hari ini)
//   b  nonton : 15 menit nonton hari ini                  (dompet.dn == hari ini dan dompet.dw >= 3, 1 fragment = 5 menit)
//   c  komik  : 3 chapter baru hari ini                   (dompet.dn == hari ini dan dompet.dc >= 6, 2 fragment = 1 chapter)
//   z  bonus  : a, b, c sudah diklaim hari ini
// Status klaim disimpan di missionState/{uid} = { a, b, c, z, at }; tiap huruf berisi nomor hari WIB saat diklaim (0 = belum pernah).
// Angka hadiah dan syarat DICERMINKAN oleh firestore.txt (blok "Misi harian", fungsi fgMission). Ubah di dua tempat sekaligus.
import { dayNumber, TZ } from '../fragments/model.mjs';

export const WATCH_NEED = 3;     // fragment dari nonton hari ini (= 15 menit)
export const COMIC_NEED = 6;     // fragment dari komik hari ini (= 3 chapter)
export const MISSIONS = Object.freeze([
  Object.freeze({ id: 'a', title: 'Ambil hadiah login', hint: 'Klaim Hadiah Harian di tab Stream', reward: 3, goal: 1, unit: '' }),
  Object.freeze({ id: 'b', title: 'Nonton 15 menit', hint: 'Anime, donghua, atau drakor', reward: 5, goal: 15, unit: 'menit' }),
  Object.freeze({ id: 'c', title: 'Baca 3 chapter komik', hint: 'Baca sampai habis', reward: 5, goal: 3, unit: 'chapter' }),
]);
export const BONUS = Object.freeze({ id: 'z', title: 'Selesaikan semua misi', hint: 'Klaim tiga misi di atas', reward: 10 });
export const DAILY_TOTAL = MISSIONS.reduce((a, m) => a + m.reward, 0) + BONUS.reward;
export const IDS = ['a', 'b', 'c', 'z'];

const dayInt = v => (Number.isInteger(v) && v >= 0 && v <= 99991231 ? v : 0);
export const emptyState = () => ({ a: 0, b: 0, c: 0, z: 0 });
export function readState(d) {
  if (!d || typeof d !== 'object') return emptyState();
  return { a: dayInt(d.a), b: dayInt(d.b), c: dayInt(d.c), z: dayInt(d.z) };
}
export const isClaimed = (s, id, now) => s[id] === dayNumber(now);

// Kemajuan misi a/b/c: { have, goal } dalam satuan tampilan (menit, chapter).
export function progress(w, id, now) {
  const day = dayNumber(now), m = MISSIONS.find(x => x.id === id);
  if (!m) return { have: 0, goal: 0 };
  if (id === 'a') return { have: w.dr === day ? 1 : 0, goal: 1 };
  if (id === 'b') return { have: w.dn === day ? Math.min(w.dw, WATCH_NEED) * 5 : 0, goal: m.goal };
  return { have: w.dn === day ? Math.floor(Math.min(w.dc, COMIC_NEED) / 2) : 0, goal: m.goal };
}
// Syarat terpenuhi? (sama persis dengan rules)
export function met(w, id, now) {
  const day = dayNumber(now);
  if (id === 'a') return w.dr === day;
  if (id === 'b') return w.dn === day && w.dw >= WATCH_NEED;
  if (id === 'c') return w.dn === day && w.dc >= COMIC_NEED;
  return false;
}
export const rewardOf = id => (id === BONUS.id ? BONUS.reward : (MISSIONS.find(m => m.id === id) || { reward: 0 }).reward);

// 'claimed' | 'ready' | 'open' (belum memenuhi syarat)
export function statusOf(w, s, id, now) {
  if (isClaimed(s, id, now)) return 'claimed';
  if (id === 'z') return MISSIONS.every(m => isClaimed(s, m.id, now)) ? 'ready' : 'open';
  return met(w, id, now) ? 'ready' : 'open';
}

// Klaim satu misi. Mengembalikan { wallet, state, reward } atau null kalau belum boleh.
export function claim(w, s, id, now) {
  if (!IDS.includes(id) || statusOf(w, s, id, now) !== 'ready') return null;
  const r = rewardOf(id);
  return { wallet: { ...w, bal: w.bal + r, earned: w.earned + r }, state: { ...s, [id]: dayNumber(now) }, reward: r };
}

// Ringkasan untuk kartu di Stream.
export function summary(w, s, now) {
  const rows = [...MISSIONS, BONUS].map(m => ({ ...m, status: statusOf(w, s, m.id, now), ...(m.id === 'z' ? { have: MISSIONS.filter(x => isClaimed(s, x.id, now)).length, goal: MISSIONS.length } : progress(w, m.id, now)) }));
  const done = rows.filter(r => r.status === 'claimed').length;
  return { rows, done, ready: rows.filter(r => r.status === 'ready').length, total: rows.length, earned: rows.filter(r => r.status === 'claimed').reduce((a, r) => a + r.reward, 0) };
}

// Milidetik sampai pergantian hari WIB (00.00).
export function msToReset(now, tz = TZ) {
  const d = 86400000, local = now + tz * 3600000;
  return d - (((local % d) + d) % d);
}
export function resetText(ms) {
  const m = Math.max(0, Math.ceil(ms / 60000)), h = Math.floor(m / 60);
  return h > 0 ? h + ' jam ' + String(m % 60).padStart(2, '0') + ' menit' : m + ' menit';
}
