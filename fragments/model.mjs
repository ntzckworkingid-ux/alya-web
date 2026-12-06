// Fragment: mata uang stream. Fungsi murni (tanpa DOM, tanpa Firebase) supaya mudah dites.
// Angka di sini DICERMINKAN oleh firestore.txt (blok "Fragment"). Ubah di dua tempat sekaligus.
//
// Cara dapat fragment:
//   nonton  : 1 fragment tiap WATCH_SEC detik waktu nonton yang benar-benar terhitung (batas harian WATCH_DAY_CAP)
//   komik   : COMIC_REWARD fragment tiap chapter baru yang dibaca sampai habis   (batas harian COMIC_DAY_CAP)
// Dompet disimpan di fragments/{uid}. Barang yang dibeli disimpan di users/{uid}/inventory/{kind_id} (sekali beli, tanpa refund).

export const WATCH_SEC = 300;        // detik nonton per 1 fragment
export const WATCH_MAX_DELTA = 5;    // maksimal fragment per sekali tulis
export const WATCH_DAY_CAP = 60;     // fragment dari nonton per hari (= 5 jam)
export const COMIC_REWARD = 2;       // fragment per chapter baru
export const COMIC_DAY_CAP = 30;     // fragment dari komik per hari (= 15 chapter)
export const COMIC_MIN_GAP = 40;     // detik minimum antar klaim komik
export const WATCH_GAP_PER_FRAGMENT = 240; // detik minimum per fragment antar tulis (toleransi 20% dari WATCH_SEC)
export const DAILY_REWARDS = [5, 5, 10, 10, 15, 15, 30]; // hadiah hari ke-1..7 berturut-turut, lalu kembali ke hari ke-1
export const TZ = 7;                 // WIB, sama dengan rules

export const KINDS = [
  { id: 'frame', label: 'Border', short: 'BORDER' },
  { id: 'fx', label: 'Efek profil', short: 'EFEK' },
  { id: 'plate', label: 'Nameplate', short: 'NAMEPLATE' },
];
export const DEFAULT_PRICE = { frame: 300, fx: 500, plate: 200 };
export const MAX_PRICE = 999999;
export const NOT_FOR_SALE = -1;

export const itemKey = (kind, id) => kind + '_' + id;
const ID_RE = /^[a-z0-9-]{1,40}$/;
export const validId = id => typeof id === 'string' && ID_RE.test(id);
export const validKind = k => KINDS.some(x => x.id === k);
export const validKey = key => {
  const i = typeof key === 'string' ? key.indexOf('_') : -1;
  return i > 0 && validKind(key.slice(0, i)) && validId(key.slice(i + 1));
};

// Nomor hari WIB: 20261128. Dipakai untuk batas harian (rules menghitung hal yang sama dari request.time).
export function dayNumber(ms, tz = TZ) {
  const d = new Date(ms + tz * 3600_000);
  return d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
}

const int = (v, max = 1e9) => (Number.isInteger(v) && v >= 0 && v <= max ? v : 0);

// Dompet kosong dan pembacaan dompet yang rusak/belum ada.
export const emptyWallet = () => ({ bal: 0, earned: 0, spent: 0, ch: 0, dn: 0, dw: 0, dc: 0, dr: 0, st: 0 });
export function readWallet(d) {
  if (!d || typeof d !== 'object') return emptyWallet();
  return { bal: int(d.bal), earned: int(d.earned), spent: int(d.spent), ch: int(d.ch), dn: int(d.dn, 99991231), dw: int(d.dw), dc: int(d.dc), dr: int(d.dr, 99991231), st: int(d.st, 7) };
}
// Hitungan harian dianggap nol kalau harinya sudah ganti.
const today = (w, now) => { const dn = dayNumber(now); return w.dn === dn ? { dn, dw: w.dw, dc: w.dc } : { dn, dw: 0, dc: 0 }; };

// Sisa kuota hari ini.
export const watchLeft = (w, now) => WATCH_DAY_CAP - today(w, now).dw;
export const comicLeft = (w, now) => COMIC_DAY_CAP - today(w, now).dc;

// Menambah fragment dari nonton: `sec` = detik yang sudah menumpuk. Mengembalikan dompet baru, jumlah yang didapat,
// dan sisa detik yang belum cukup jadi 1 fragment. gained = 0 berarti tidak perlu menulis ke server.
export function earnWatch(w, sec, now) {
  const t = today(w, now);
  const whole = Math.floor(Math.max(0, sec) / WATCH_SEC);
  const gained = Math.max(0, Math.min(whole, WATCH_MAX_DELTA, WATCH_DAY_CAP - t.dw));
  if (!gained) return { wallet: w, gained: 0, rest: watchLeft(w, now) <= 0 ? 0 : sec };
  return { wallet: { ...w, ...t, bal: w.bal + gained, earned: w.earned + gained, dw: t.dw + gained }, gained, rest: sec - gained * WATCH_SEC };
}

// Menambah fragment dari satu chapter komik.
export function earnComic(w, now) {
  const t = today(w, now);
  if (t.dc + COMIC_REWARD > COMIC_DAY_CAP) return { wallet: w, gained: 0 };
  return { wallet: { ...w, ...t, bal: w.bal + COMIC_REWARD, earned: w.earned + COMIC_REWARD, dc: t.dc + COMIC_REWARD, ch: w.ch + 1 }, gained: COMIC_REWARD };
}

// ---------- hadiah harian ----------
// dr = nomor hari klaim terakhir, st = urutan beruntun (1..7). Klaim di hari berikutnya melanjutkan, lompat hari mengulang dari 1.
export function dailyStatus(w, now) {
  const dn = dayNumber(now), yday = dayNumber(now - 86400_000);
  const claimed = w.dr === dn;
  const next = claimed ? w.st : (w.dr === yday ? (w.st >= 7 ? 1 : w.st + 1) : 1);
  return { claimed, canClaim: !claimed, streak: next, reward: DAILY_REWARDS[next - 1] };
}
export function claimDaily(w, now) {
  const s = dailyStatus(w, now);
  if (!s.canClaim) return { wallet: w, gained: 0 };
  return { wallet: { ...w, bal: w.bal + s.reward, earned: w.earned + s.reward, dr: dayNumber(now), st: s.streak }, gained: s.reward, streak: s.streak };
}

// ---------- harga ----------
// cfg = dokumen config/shop: { prices: { "frame_cat-heart": 250, ... } }. Harga yang tidak ada = harga bawaan per jenis.
// Harga -1 = tidak dijual. Harga 0 = gratis (tag FREE).
export function priceOf(cfg, kind, id) {
  const p = cfg && cfg.prices && typeof cfg.prices === 'object' ? cfg.prices[itemKey(kind, id)] : undefined;
  if (p === NOT_FOR_SALE) return NOT_FOR_SALE;
  if (Number.isInteger(p) && p >= 0 && p <= MAX_PRICE) return p;
  return DEFAULT_PRICE[kind] ?? 0;
}
export const forSale = price => price !== NOT_FOR_SALE;
// Harga 0 = barang gratis (tag FREE di Shop). Tetap dicatat di inventory supaya "dimiliki", tanpa memotong saldo.
export const isFree = price => price === 0;

// Masukan dari panel founder ("" = pakai harga bawaan, -1 / "x" = tidak dijual) -> peta harga yang bersih.
// Hanya harga yang berbeda dari bawaan yang disimpan, supaya dokumen kecil.
export function cleanPrices(raw, catalog) {
  const out = {};
  for (const it of catalog) {
    const v = raw ? raw[it.key] : undefined;
    if (v === undefined || v === null || v === '') continue;
    const t = typeof v === 'string' ? v.trim().toLowerCase() : '';
    const n = t === 'x' ? NOT_FOR_SALE : (t === 'free' || t === 'gratis') ? 0 : Number(v);
    if (!Number.isInteger(n) || n < NOT_FOR_SALE || n > MAX_PRICE) continue;
    if (n === DEFAULT_PRICE[it.kind]) continue;
    out[it.key] = n;
  }
  return out;
}

// ---------- katalog barang ----------
// frames = daftar border (setting.js), fx = IMG_FX (profile-fx/registry.mjs).
// plates = nameplate buatan founder saja (yang bawaan tetap gratis dan tidak masuk Shop).
export function buildCatalog(frames, fx, plates) {
  const out = [];
  for (const f of frames || []) if (validId(f.id)) out.push({ kind: 'frame', id: f.id, name: f.name || f.id, img: f.img || '', key: itemKey('frame', f.id) });
  for (const f of fx || []) if (validId(f.id)) out.push({ kind: 'fx', id: f.id, name: f.name || f.id, desc: f.desc || '', img: f.poster || '', key: itemKey('fx', f.id) });
  for (const f of plates || []) if (f.custom && validId(f.id)) out.push({ kind: 'plate', id: f.id, name: f.name || f.id, img: f.src || '', key: itemKey('plate', f.id) });
  return out;
}

// ---------- beli ----------
export const canBuy = (w, price) => forSale(price) && Number.isInteger(price) && price >= 0 && w.bal >= price;
export function spend(w, price) {
  if (!canBuy(w, price)) return null;
  return { ...w, bal: w.bal - price, spent: w.spent + price };
}

// ---------- profil stream ----------
// Dokumen streamProfiles/{uid}: { bio, frame, fx, fxo }. Hanya barang yang dimiliki yang boleh dipasang.
export function cleanProfile(p, owned, founder = false) {
  const has = (kind, id) => !!id && (founder === true ? validId(id) : owned instanceof Set && owned.has(itemKey(kind, id)));
  const bio = typeof p?.bio === 'string' ? p.bio.replace(/\s+/g, ' ').trim().slice(0, 120) : '';
  const frame = has('frame', p?.frame) ? p.frame : '';
  const fx = has('fx', p?.fx) ? p.fx : '';
  const fxo = typeof p?.fxo === 'number' && p.fxo >= 0 && p.fxo <= 1 ? p.fxo : 1;
  return { bio, frame, fx, fxo };
}

// ---------- kunci border/efek ----------
// Member: terbuka hanya kalau sudah dibeli (owned = Set kunci inventory). Founder: semua terbuka.
export const isUnlocked = (owned, kind, id, founder = false) => founder === true || (owned instanceof Set && owned.has(itemKey(kind, id)));

// ---------- barang kustom buatan founder (border GIF / efek GIF) ----------
// Dokumen customItems/{id}: { kind: 'frame'|'fx', name, src, still?, scale?, desc? }. id = c-xxxxxxxx.
export const CUSTOM_ID_RE = /^c-[a-z0-9]{3,20}$/;
export const SCALE_MIN = 0.8, SCALE_MAX = 3, SCALE_DEFAULT = 1.5;
export const clampScale = v => { const n = Number(v); return Number.isFinite(n) ? Math.min(SCALE_MAX, Math.max(SCALE_MIN, Math.round(n * 100) / 100)) : SCALE_DEFAULT; };
export const newCustomId = (rand = Math.random) => 'c-' + Array.from({ length: 8 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(rand() * 36)]).join('');
// Mengubah dokumen mentah jadi entri yang siap dimasukkan ke daftar frames / IMG_FX. null = dokumen rusak (dilewati).
export function customEntry(id, d) {
  if (!CUSTOM_ID_RE.test(id || '') || !d || typeof d !== 'object') return null;
  const name = typeof d.name === 'string' ? d.name.trim().slice(0, 24) : '';
  const src = typeof d.src === 'string' && d.src ? d.src : '';
  if (!name || !src || (d.kind !== 'frame' && d.kind !== 'fx')) return null;
  const still = typeof d.still === 'string' && d.still ? d.still : '';
  if (d.kind === 'frame') return { kind: 'frame', entry: { id, name, img: src, still: still || undefined, scale: clampScale(d.scale ?? SCALE_DEFAULT), custom: true } };
  return { kind: 'fx', entry: { id, name, desc: typeof d.desc === 'string' ? d.desc.slice(0, 120) : '', src, still: still || src, poster: still || src, custom: true } };
}

export const fmt = n => {
  n = Number(n) || 0;
  return n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'jt' : n >= 1e4 ? (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'rb' : String(n);
};
