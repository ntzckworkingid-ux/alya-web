// Gacha kartu anime (event tahun baru). Fungsi murni: tanpa DOM, tanpa Firebase, supaya bisa dites.
// Angka biaya dan batas di sini DICERMINKAN oleh firestore.txt (blok "Gacha"). Ubah di dua tempat sekaligus;
// tests/gacha.test.mjs menjaga keduanya.
//
// Alur: Fragment -> beli Tiket -> tarik Kartu atau Item. Kartu yang dimiliki menghasilkan Koin per hari (diatur founder),
// Koin ditukar lagi jadi Tiket (ada batas per hari). Semua saldo gacha ada di gachaState/{uid}; kartu di users/{uid}/cards/{id};
// item hasil gacha masuk users/{uid}/inventory (sama dengan barang Shop). Pengaturan ekonomi: config/gacha.

export const TEN = 10;                 // 10x tarik = 10 tiket (1 tiket per tarikan)
export const PITY_S = 40;              // tarikan ke-40 tanpa S atau lebih tinggi: dijamin S ke atas
export const PITY_TOP = 200;           // tarikan ke-200 tanpa SSS+: dijamin SSS+
export const TEN_FLOOR = 'SR';         // slot terakhir 10x tarik dijamin minimal SR
export const UP_WEIGHT = 3;            // kartu "unggulan" berbobot 3x di raritasnya
export const TZ = 7;                   // WIB
export const EVENT_END_DEFAULT = Date.UTC(2027, 0, 1, 17, 0, 0);   // 2 Jan 2027 00:00 WIB. Founder bisa mengubah (config/gacha.end)
export const NEW_YEAR = Date.UTC(2026, 11, 31, 17, 0, 0);          // 1 Jan 2027 00:00 WIB

// peluang dalam per mil (jumlah = 1000). SSS+ = 0,6%.
export const RARITIES = [
  { id: 'N',    name: 'Normal',     rate: 460, color: '#aab3c5', ink: '#0e0a1f' },
  { id: 'R',    name: 'Rare',       rate: 280, color: '#4aa8ff', ink: '#0e0a1f' },
  { id: 'SR',   name: 'Super Rare', rate: 150, color: '#a37bff', ink: '#0e0a1f' },
  { id: 'S',    name: 'Special',    rate: 70,  color: '#ffc93c', ink: '#0e0a1f' },
  { id: 'SS',   name: 'Super Special', rate: 34, color: '#ff5c8a', ink: '#0e0a1f' },
  { id: 'SSS+', name: 'Legend',     rate: 6,   color: '#36d6e7', ink: '#0e0a1f', rainbow: true },
];
export const RARITY_IDS = RARITIES.map(r => r.id);
export const rarityIndex = id => RARITY_IDS.indexOf(id);
export const rarityOf = id => RARITIES[rarityIndex(id)] || null;
export const validRarity = id => rarityIndex(id) >= 0;
export const S_INDEX = rarityIndex('S'), TOP_INDEX = RARITIES.length - 1;

// Biaya tarik dalam TIKET. Tiket dibeli dengan Fragment atau ditukar dari Koin (lihat bagian ekonomi di bawah).
export const costOf = n => (Number.isInteger(n) && n >= 1 && n <= TEN ? n : -1);

// ---------- acak ----------
// Memakai crypto bila ada, supaya tidak bisa ditebak dari Math.random.
export function randomFloat() {
  const c = globalThis.crypto;
  if (c && c.getRandomValues) { const a = new Uint32Array(2); c.getRandomValues(a); return (a[0] * 2 ** 21 + (a[1] >>> 11)) / 2 ** 53; }
  return Math.random();
}

// ---------- kartu ----------
export const CARD_ID_RE = /^k-[a-z0-9]{3,20}$/;
export const newCardId = (rand = Math.random) => 'k-' + Array.from({ length: 8 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(rand() * 36)]).join('');
// Dokumen gachaCards/{id}: { name, series, rarity, img?, up?, at }. null = dokumen rusak (dilewati).
export function cleanCard(id, d) {
  if (!CARD_ID_RE.test(id || '') || !d || typeof d !== 'object') return null;
  const name = typeof d.name === 'string' ? d.name.replace(/\s+/g, ' ').trim().slice(0, 28) : '';
  if (!name || !validRarity(d.rarity)) return null;
  const series = typeof d.series === 'string' ? d.series.replace(/\s+/g, ' ').trim().slice(0, 32) : '';
  return { id, name, series, rarity: d.rarity, img: typeof d.img === 'string' ? d.img : '', up: d.up === true };
}
export function buildPool(docs) {
  const out = [];
  for (const [id, d] of Object.entries(docs || {})) { const c = cleanCard(id, d); if (c) out.push(c); }
  return out.sort((a, b) => rarityIndex(b.rarity) - rarityIndex(a.rarity) || a.name.localeCompare(b.name));
}
export const countByRarity = pool => { const o = Object.fromEntries(RARITY_IDS.map(r => [r, 0])); for (const c of pool) o[c.rarity]++; return o; };

// ---------- status (pity) ----------
// pulls = total tarikan, ps = tarikan berturut-turut tanpa S ke atas, pt = berturut-turut tanpa SSS+.
const int = (v, max = 1e9) => (Number.isInteger(v) && v >= 0 && v <= max ? v : 0);
// pulls = tarikan kartu, ip = tarikan item, tk = tiket, co = koin, ct = waktu klaim koin terakhir (ms), ex/ed = tiket yang sudah ditukar hari ini / nomor harinya.
export const emptyState = () => ({ pulls: 0, ps: 0, pt: 0, ip: 0, tk: 0, co: 0, ct: 0, ex: 0, ed: 0 });
export const readState = d => {
  if (!d || typeof d !== 'object') return emptyState();
  const ct = d.ct && typeof d.ct.toMillis === 'function' ? d.ct.toMillis() : (Number.isFinite(d.ct) ? d.ct : 0);
  return { pulls: int(d.pulls), ps: int(d.ps, 9999), pt: int(d.pt, 9999), ip: int(d.ip), tk: int(d.tk, 1e6), co: int(d.co, 1e8), ct, ex: int(d.ex, 999), ed: int(d.ed, 99991231) };
};

// ---------- memilih rarity ----------
// avail = Set rarity yang punya minimal 1 kartu. min = indeks rarity terendah yang boleh keluar. Bobot = rate bawaan.
// Rarity tanpa kartu dilewati dan peluangnya dibagi ke yang ada, jadi pool kecil tetap bisa ditarik.
export function pickRarity(rand, avail, min = 0) {
  let list = RARITIES.filter((r, i) => i >= min && avail.has(r.id));
  if (!list.length) list = RARITIES.filter(r => avail.has(r.id));          // tidak ada di atas batas: ambil yang ada
  if (!list.length) return null;
  const total = list.reduce((a, r) => a + r.rate, 0);
  let x = rand() * total;
  for (const r of list) { if ((x -= r.rate) < 0) return r.id; }
  return list[list.length - 1].id;
}
export function pickCard(rand, pool, rarity) {
  const list = pool.filter(c => c.rarity === rarity);
  if (!list.length) return null;
  const total = list.reduce((a, c) => a + (c.up ? UP_WEIGHT : 1), 0);
  let x = rand() * total;
  for (const c of list) { if ((x -= c.up ? UP_WEIGHT : 1) < 0) return c; }
  return list[list.length - 1];
}

// Satu tarikan. batchHasSR dan last dipakai untuk jaminan 10x.
export function rollOne(state, pool, rand, { guaranteeSR = false } = {}) {
  const avail = new Set(pool.map(c => c.rarity));
  let min = 0, pity = '';
  if (avail.has('SSS+') && state.pt + 1 >= PITY_TOP) { min = TOP_INDEX; pity = 'top'; }
  else if (state.ps + 1 >= PITY_S && RARITIES.some((r, i) => i >= S_INDEX && avail.has(r.id))) { min = S_INDEX; pity = 'S'; }
  else if (guaranteeSR) { min = rarityIndex(TEN_FLOOR); pity = 'SR'; }
  const rarity = pickRarity(rand, avail, min);
  const card = rarity && pickCard(rand, pool, rarity);
  if (!card) return null;
  const idx = rarityIndex(rarity);
  return { card, rarity, pity, state: { ...state, pulls: state.pulls + 1, ps: idx >= S_INDEX ? 0 : state.ps + 1, pt: idx === TOP_INDEX ? 0 : state.pt + 1 } };
}

// n tarikan (1..10). Mengembalikan { results: [{card, rarity, pity}], state } atau null bila pool kosong / n tidak valid.
export function roll(state, pool, n, rand = randomFloat) {
  if (costOf(n) < 0 || !Array.isArray(pool) || !pool.length) return null;
  let st = state, hasSR = false; const results = [];
  for (let i = 0; i < n; i++) {
    const r = rollOne(st, pool, rand, { guaranteeSR: n === TEN && i === n - 1 && !hasSR });
    if (!r) return null;
    st = r.state; results.push({ card: r.card, rarity: r.rarity, pity: r.pity });
    if (rarityIndex(r.rarity) >= rarityIndex(TEN_FLOOR)) hasSR = true;
  }
  return { results, state: st };
}
// Jumlah per kartu dari hasil tarikan: { cardId: n }
export function tally(results) { const o = {}; for (const r of results) o[r.card.id] = (o[r.card.id] || 0) + 1; return o; }
export const best = results => results.reduce((a, r) => (!a || rarityIndex(r.rarity) > rarityIndex(a.rarity) ? r : a), null);
// Berapa tarikan lagi sampai jaminan.
export const untilPity = st => ({ s: Math.max(0, PITY_S - st.ps), top: Math.max(0, PITY_TOP - st.pt) });

// ---------- event ----------
export function eventEnd(cfg) { const e = cfg && Number.isFinite(cfg.end) ? cfg.end : EVENT_END_DEFAULT; return e; }
// Label hitung mundur untuk pil di banner: "H-33" sebelum tahun baru, "2027" setelahnya, "SELESAI" saat event habis.
export function eventStatus(now, cfg) {
  const end = eventEnd(cfg);
  if (now >= end) return { open: false, label: 'SELESAI', daysToNewYear: 0, daysLeft: 0 };
  const dn = Math.max(0, Math.ceil((NEW_YEAR - now) / dayMs)), dl = Math.max(0, Math.ceil((end - now) / dayMs));
  return { open: true, label: now >= NEW_YEAR ? '2027' : 'H-' + dn, daysToNewYear: dn, daysLeft: dl };
}
export const cleanEventCfg = d => (d && Number.isFinite(d.end) && d.end > 0 && d.end < 4102444800000 ? { end: Math.floor(d.end) } : {});

// ---------- ekonomi: tiket, koin, pendapatan kartu ----------
export const dayMs = 86400000;
export const CFG_DEFAULT = Object.freeze({
  tk: 30,                              // harga 1 tiket (fragment)
  cpt: 500,                            // koin yang ditukar jadi 1 tiket
  dx: 10,                              // maksimal tiket hasil tukar koin per hari (WIB)
  cap: 2,                              // pendapatan koin menumpuk maksimal sekian hari sebelum diklaim
  hmax: 5000,                          // batas aman koin per jam per akun (hanya untuk rules anti-curang)
  inc: [5, 10, 25, 60, 150, 400],      // koin per hari per kartu, urut N, R, SR, S, SS, SSS+
  dupe: [10, 25, 60, 150, 400, 1000],  // koin dari item kembar, urut rarity
  items: {},                           // pool gacha item: { "frame_cat-heart": "SR" }
});
export const MAX_ITEM_POOL = 200;
const ci = (v, lo, hi, d) => (Number.isInteger(v) && v >= lo && v <= hi ? v : d);
const list6 = (v, d, hi) => (Array.isArray(v) && v.length === RARITIES.length ? v.map((x, i) => ci(x, 0, hi, d[i])) : [...d]);
// config/gacha mentah -> pengaturan bersih (nilai rusak diganti bawaan).
export function readConfig(d) {
  const o = d && typeof d === 'object' ? d : {}, df = CFG_DEFAULT, items = {};
  if (o.items && typeof o.items === 'object') for (const [k, v] of Object.entries(o.items)) { if (/^(frame|fx)_[a-z0-9-]{1,40}$/.test(k) && validRarity(v) && Object.keys(items).length < MAX_ITEM_POOL) items[k] = v; }
  return { tk: ci(o.tk, 1, 9999, df.tk), cpt: ci(o.cpt, 1, 999999, df.cpt), dx: ci(o.dx, 1, 999, df.dx), cap: ci(o.cap, 1, 30, df.cap), hmax: ci(o.hmax, 1, 1e7, df.hmax),
    inc: list6(o.inc, df.inc, 99999), dupe: list6(o.dupe, df.dupe, 10000), items };
}
// Pendapatan koin per hari dari semua kartu yang dimiliki. own = { cardId: jumlah }, pool = katalog kartu.
export function incomePerDay(own, pool, cfg) {
  let sum = 0;
  for (const c of pool) { const n = own && own[c.id] > 0 ? own[c.id] : 0; if (n) sum += n * cfg.inc[rarityIndex(c.rarity)]; }
  return sum;
}
// Koin yang sudah menumpuk sejak klaim terakhir (maksimal cap hari).
export function pendingCoins(st, perDay, cfg, now) {
  if (!st.ct || perDay <= 0) return 0;
  const el = Math.min(Math.max(0, now - st.ct), cfg.cap * dayMs);
  return Math.floor(perDay * el / dayMs);
}
export const dayNo = (ms, tz = TZ) => { const d = new Date(ms + tz * 3600_000); return d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate(); };
// Sisa tiket yang boleh ditukar dari koin hari ini.
export const exchangeLeft = (st, cfg, now) => Math.max(0, cfg.dx - (st.ed === dayNo(now) ? st.ex : 0));
export const maxExchange = (st, cfg, now) => Math.max(0, Math.min(exchangeLeft(st, cfg, now), Math.floor(st.co / cfg.cpt), 50));
// Operasi saldo (murni). Mengembalikan status baru, atau null bila tidak boleh.
export function buyTickets(st, qty) { return Number.isInteger(qty) && qty >= 1 && qty <= 100 ? { ...st, tk: st.tk + qty } : null; }
export function exchangeCoins(st, qty, cfg, now) {
  if (!Number.isInteger(qty) || qty < 1 || qty > 50 || qty > exchangeLeft(st, cfg, now) || st.co < qty * cfg.cpt) return null;
  const day = dayNo(now);
  return { ...st, tk: st.tk + qty, co: st.co - qty * cfg.cpt, ed: day, ex: (st.ed === day ? st.ex : 0) + qty };
}
export const claimCoins = (st, coins) => (coins >= 1 ? { ...st, co: st.co + coins } : null);
// Koin dari item kembar pada hasil tarikan item: hanya yang sudah dimiliki sebelum tarikan atau muncul lebih dari sekali.
export const dupeCoins = (results, ownedKeys, cfg) => {
  const seen = new Set(ownedKeys); let sum = 0;
  for (const r of results) { if (seen.has(r.card.id)) sum += cfg.dupe[rarityIndex(r.rarity)]; else seen.add(r.card.id); }
  return sum;
};
// Pool gacha item dari katalog barang Shop (catalog = fragments.catalog) dan peta rarity founder.
export function buildItemPool(catalog, items) {
  const out = [];
  for (const it of catalog || []) { const r = items && items[it.key]; if (validRarity(r)) out.push({ id: it.key, name: it.name, series: it.kind === 'frame' ? 'Border' : 'Efek profil', rarity: r, img: it.img || '', up: false, raw: true, kind: it.kind, itemId: it.id }); }
  return out.sort((a, b) => rarityIndex(b.rarity) - rarityIndex(a.rarity) || a.name.localeCompare(b.name));
}

export const pct = r => (r.rate / 10).toFixed(r.rate % 10 ? 1 : 0).replace('.', ',') + '%';
