import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as G from '../gacha/model.mjs';

const mk = (rarity, i, extra = {}) => ({ id: 'k-' + rarity.replace('+', 'p').toLowerCase() + i, name: rarity + i, series: 'Uji', rarity, img: '', up: false, ...extra });
const full = () => G.RARITY_IDS.flatMap(r => [mk(r, 1), mk(r, 2)]);
// pembangkit acak deterministik (mulberry32)
const seeded = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

test('rate berjumlah 1000 per mil dan urut naik', () => {
  assert.equal(G.RARITIES.reduce((a, r) => a + r.rate, 0), 1000);
  assert.deepEqual(G.RARITY_IDS, ['N', 'R', 'SR', 'S', 'SS', 'SSS+']);
});

test('biaya tarik = 1 tiket per tarikan, maksimal 10x', () => {
  assert.equal(G.costOf(1), 1); assert.equal(G.costOf(10), 10);
  assert.equal(G.costOf(0), -1); assert.equal(G.costOf(11), -1); assert.equal(G.costOf(1.5), -1);
});

test('pool kosong atau n tidak valid -> null', () => {
  assert.equal(G.roll(G.emptyState(), [], 1), null);
  assert.equal(G.roll(G.emptyState(), full(), 11), null);
});

test('sebaran 200k tarikan mendekati rate (toleransi 0,5 poin)', () => {
  const rand = seeded(7), pool = full(), cnt = {}; let st = G.emptyState();
  for (let i = 0; i < 200000; i++) {
    // pity dimatikan untuk uji sebaran murni: state selalu dinolkan
    const r = G.rollOne({ pulls: 0, ps: 0, pt: 0 }, pool, rand); cnt[r.rarity] = (cnt[r.rarity] || 0) + 1;
  }
  for (const r of G.RARITIES) assert.ok(Math.abs(cnt[r.id] / 200000 * 1000 - r.rate) < 5, r.id + ' ' + cnt[r.id]);
});

test('10x tarik: slot terakhir minimal SR walau 9 sebelumnya N', () => {
  const pool = full(); let hit = 0;
  for (let s = 1; s <= 300; s++) {
    const r = G.roll(G.emptyState(), pool, 10, seeded(s)); assert.equal(r.results.length, 10);
    assert.ok(r.results.some(x => G.rarityIndex(x.rarity) >= G.rarityIndex('SR')));
    hit++;
  }
  assert.equal(hit, 300);
  // acak yang selalu 0 -> semua N, kecuali slot terakhir yang dipaksa SR
  const r = G.roll(G.emptyState(), pool, 10, () => 0);
  assert.deepEqual(r.results.map(x => x.rarity), ['N', 'N', 'N', 'N', 'N', 'N', 'N', 'N', 'N', 'SR']);
});

test('pity: tarikan ke-40 tanpa S dijamin S ke atas, ke-200 tanpa SSS+ dijamin SSS+', () => {
  const pool = full();
  let st = { pulls: 0, ps: 0, pt: 0 };
  for (let i = 1; i < G.PITY_S; i++) { const r = G.rollOne(st, pool, () => 0); assert.equal(r.rarity, 'N'); st = r.state; }
  const hit = G.rollOne(st, pool, () => 0);
  assert.equal(hit.pity, 'S'); assert.ok(G.rarityIndex(hit.rarity) >= G.S_INDEX);
  assert.equal(hit.state.ps, 0);
  const top = G.rollOne({ pulls: 199, ps: 3, pt: G.PITY_TOP - 1 }, pool, () => 0);
  assert.equal(top.rarity, 'SSS+'); assert.equal(top.pity, 'top'); assert.equal(top.state.pt, 0);
});

test('pool kecil: rarity tanpa kartu dilewati, peluang dibagi ke yang ada', () => {
  const pool = [mk('N', 1), mk('S', 1)];
  const rand = seeded(3); const seen = new Set();
  for (let i = 0; i < 2000; i++) seen.add(G.rollOne(G.emptyState(), pool, rand).rarity);
  assert.deepEqual([...seen].sort(), ['N', 'S']);
  // pity tidak macet bila tidak ada kartu S ke atas
  const onlyN = [mk('N', 1)];
  assert.equal(G.rollOne({ pulls: 99, ps: 99, pt: 99 }, onlyN, () => 0.5).rarity, 'N');
});

test('kartu unggulan berbobot 3x', () => {
  const pool = [mk('SS', 1, { up: true }), mk('SS', 2)]; const rand = seeded(11); let up = 0;
  for (let i = 0; i < 40000; i++) if (G.pickCard(rand, pool, 'SS').id === pool[0].id) up++;
  assert.ok(Math.abs(up / 40000 - 0.75) < 0.01, String(up / 40000));
});

test('tally dan best', () => {
  const pool = full(); const r = G.roll(G.emptyState(), pool, 10, seeded(5));
  assert.equal(Object.values(G.tally(r.results)).reduce((a, b) => a + b, 0), 10);
  assert.ok(G.rarityIndex(G.best(r.results).rarity) >= G.rarityIndex('SR'));
  assert.equal(r.state.pulls, 10);
});

test('cleanCard menolak dokumen rusak dan merapikan teks', () => {
  assert.equal(G.cleanCard('x-1', { name: 'A', rarity: 'N' }), null);
  assert.equal(G.cleanCard('k-abc123', { name: '', rarity: 'N' }), null);
  assert.equal(G.cleanCard('k-abc123', { name: 'A', rarity: 'XX' }), null);
  const c = G.cleanCard('k-abc123', { name: '  Nama   Panjang ', series: ' Seri  ', rarity: 'SSS+', up: true });
  assert.deepEqual(c, { id: 'k-abc123', name: 'Nama Panjang', series: 'Seri', rarity: 'SSS+', img: '', up: true });
  assert.match(G.newCardId(), G.CARD_ID_RE);
});

test('status event: hitung mundur, tahun baru, selesai', () => {
  const day = 86400000;
  const a = G.eventStatus(Date.UTC(2026, 10, 28, 17, 0, 0), {});         // 29 Nov 2026 00:00 WIB
  assert.equal(a.open, true); assert.equal(a.label, 'H-33');
  assert.equal(G.eventStatus(G.NEW_YEAR - 1, {}).label, 'H-1');
  assert.equal(G.eventStatus(G.NEW_YEAR + 1000, {}).label, '2027');
  assert.equal(G.eventStatus(G.EVENT_END_DEFAULT, {}).label, 'SELESAI');
  assert.equal(G.eventStatus(G.EVENT_END_DEFAULT + day, { end: G.EVENT_END_DEFAULT + 3 * day }).open, true);
  assert.deepEqual(G.cleanEventCfg({ end: 'x' }), {}); assert.deepEqual(G.cleanEventCfg({ end: 1800000000000 }), { end: 1800000000000 });
});

const day = 86400000;
test('config: nilai rusak diganti bawaan, nilai valid dipakai', () => {
  assert.deepEqual(G.readConfig({}), { ...G.CFG_DEFAULT, inc: [...G.CFG_DEFAULT.inc], dupe: [...G.CFG_DEFAULT.dupe], items: {} });
  const c = G.readConfig({ tk: 50, cpt: -3, dx: 'x', inc: [1, 2, 3, 4, 5, 6], dupe: [1, 2], items: { frame_a: 'SR', fx_b: 'ZZ', bad: 'N' } });
  assert.equal(c.tk, 50); assert.equal(c.cpt, G.CFG_DEFAULT.cpt); assert.equal(c.dx, G.CFG_DEFAULT.dx);
  assert.deepEqual(c.inc, [1, 2, 3, 4, 5, 6]); assert.deepEqual(c.dupe, G.CFG_DEFAULT.dupe); assert.deepEqual(c.items, { frame_a: 'SR' });
});

test('pendapatan kartu: per hari = jumlah x tarif rarity; menumpuk maksimal cap hari', () => {
  const cfg = G.readConfig({ inc: [5, 10, 25, 60, 150, 400], cap: 2 });
  const pool = [mk('N', 1), mk('SSS+', 1)];
  const own = { [pool[0].id]: 3, [pool[1].id]: 1, 'k-hapus': 9 };       // kartu yang sudah dihapus dari katalog diabaikan
  assert.equal(G.incomePerDay(own, pool, cfg), 3 * 5 + 400);
  const st = { ...G.emptyState(), ct: 1000 };
  assert.equal(G.pendingCoins(st, 415, cfg, 1000 + day / 2), Math.floor(415 / 2));
  assert.equal(G.pendingCoins(st, 415, cfg, 1000 + 10 * day), 415 * 2);      // dipotong cap
  assert.equal(G.pendingCoins({ ...st, ct: 0 }, 415, cfg, 5 * day), 0);       // belum pernah ada klaim
  assert.equal(G.pendingCoins(st, 0, cfg, 9 * day), 0);
});

test('tiket: beli, klaim, tukar koin dengan batas harian', () => {
  const cfg = G.readConfig({ cpt: 500, dx: 3 }); const now = Date.UTC(2026, 11, 1, 5, 0, 0);
  let st = { ...G.emptyState(), co: 5000, tk: 1 };
  assert.equal(G.buyTickets(st, 5).tk, 6); assert.equal(G.buyTickets(st, 0), null); assert.equal(G.buyTickets(st, 101), null);
  assert.equal(G.claimCoins(st, 0), null); assert.equal(G.claimCoins(st, 40).co, 5040);
  const a = G.exchangeCoins(st, 2, cfg, now);
  assert.equal(a.tk, 3); assert.equal(a.co, 4000); assert.equal(a.ex, 2); assert.equal(a.ed, G.dayNo(now));
  assert.equal(G.exchangeLeft(a, cfg, now), 1);
  assert.equal(G.exchangeCoins(a, 2, cfg, now), null);                       // melewati batas 3 per hari
  assert.equal(G.exchangeCoins(a, 1, cfg, now).ex, 3);
  assert.equal(G.exchangeLeft(a, cfg, now + day), 3);                         // hari berikutnya reset
  assert.equal(G.exchangeCoins({ ...st, co: 499 }, 1, cfg, now), null);       // koin kurang
  assert.equal(G.maxExchange({ ...st, co: 100000 }, G.readConfig({ dx: 999 }), now), 50);
});

test('tidak ada putaran uang tak terbatas pada pengaturan bawaan: 1 kartu butuh > 7 hari balik modal', () => {
  const cfg = G.readConfig({}); const pool = full();
  const avg = G.RARITIES.reduce((a, r) => a + r.rate / 1000 * cfg.inc[G.rarityIndex(r.id)], 0);   // koin/hari per kartu rata-rata
  const ticketCoins = cfg.cpt;                                                                   // 1 tiket = 1 tarikan = 1 kartu
  assert.ok(ticketCoins / avg > 7, 'balik modal ' + (ticketCoins / avg).toFixed(1) + ' hari');
  assert.ok(cfg.dx * cfg.cpt >= 1, pool.length > 0 ? 'ok' : 'x');
});

test('item kembar jadi koin; item baru tidak', () => {
  const cfg = G.readConfig({ dupe: [10, 25, 60, 150, 400, 1000] });
  const it = (id, r) => ({ card: { id }, rarity: r });
  assert.equal(G.dupeCoins([it('frame_a', 'N'), it('fx_b', 'SS')], ['frame_a'], cfg), 10);
  assert.equal(G.dupeCoins([it('frame_x', 'R'), it('frame_x', 'R')], [], cfg), 25);          // kembar dalam satu 10x
  const pool = G.buildItemPool([{ key: 'frame_a', kind: 'frame', id: 'a', name: 'A', img: '/a.png' }, { key: 'fx_b', kind: 'fx', id: 'b', name: 'B' }], { frame_a: 'SR', fx_zz: 'N' });
  assert.equal(pool.length, 1); assert.equal(pool[0].rarity, 'SR'); assert.equal(pool[0].raw, true); assert.equal(pool[0].itemId, 'a');
  assert.ok(G.roll({ ...G.emptyState(), ps: 0, pt: 0 }, pool, 10, seeded(1)).results.every(x => x.card.id === 'frame_a'));
});

test('angka di model sama dengan firestore.txt', () => {
  const rules = readFileSync(new URL('../firestore.txt', import.meta.url), 'utf8');
  const blk = rules.slice(rules.indexOf('---- Gacha'));
  assert.ok(blk.length > 100, 'blok Gacha tidak ada di firestore.txt');
  const d = G.CFG_DEFAULT;
  assert.ok(blk.includes("gcCfg('tk'," + d.tk + ')'), 'harga tiket');
  assert.ok(blk.includes("gcCfg('cpt'," + d.cpt + ')'), 'kurs koin');
  assert.ok(blk.includes("gcCfg('dx'," + d.dx + ')'), 'batas tukar');
  assert.ok(blk.includes("gcCfg('cap'," + d.cap + ')'), 'hari simpan');
  assert.ok(blk.includes("gcCfg('hmax'," + d.hmax + ')'), 'batas per jam');
  for (const r of G.RARITY_IDS) assert.ok(blk.includes("'" + r + "'"), 'rarity ' + r + ' tidak ada di rules');
  assert.ok(rules.includes("request.resource.data.get('src','')=='gacha'"), 'jalur inventory gacha');
});
