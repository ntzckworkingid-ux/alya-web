import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  WATCH_SEC, WATCH_MAX_DELTA, WATCH_DAY_CAP, COMIC_REWARD, COMIC_DAY_CAP, DEFAULT_PRICE, NOT_FOR_SALE,
  dayNumber, emptyWallet, readWallet, earnWatch, earnComic, watchLeft, comicLeft,
  dailyStatus, claimDaily, DAILY_REWARDS, itemKey, validKey, priceOf, cleanPrices, buildCatalog, canBuy, spend, cleanProfile, fmt,
  isUnlocked, customEntry, clampScale, newCustomId, CUSTOM_ID_RE, SCALE_MIN, SCALE_MAX
} from '../fragments/model.mjs';

const NOW = Date.UTC(2026, 10, 28, 15, 0, 0);          // 28 Nov 2026 22:00 WIB
const w0 = () => ({ ...emptyWallet(), dn: dayNumber(NOW) });

test('dayNumber memakai WIB (UTC+7), ganti hari tepat tengah malam WIB', () => {
  assert.equal(dayNumber(NOW), 20261128);
  assert.equal(dayNumber(Date.UTC(2026, 10, 28, 16, 59, 59)), 20261128);
  assert.equal(dayNumber(Date.UTC(2026, 10, 28, 17, 0, 0)), 20261129);
  assert.equal(dayNumber(Date.UTC(2026, 11, 31, 17, 0, 0)), 20270101);
});

test('readWallet membersihkan data rusak', () => {
  assert.deepEqual(readWallet(null), emptyWallet());
  assert.deepEqual(readWallet({ bal: -5, earned: 'x', spent: 1.5, ch: NaN }), emptyWallet());
  assert.equal(readWallet({ bal: 12 }).bal, 12);
});

test('earnWatch: 300 detik = 1 fragment, sisa detik dibawa', () => {
  const r = earnWatch(w0(), 650, NOW);
  assert.equal(r.gained, 2); assert.equal(r.rest, 50);
  assert.equal(r.wallet.bal, 2); assert.equal(r.wallet.earned, 2); assert.equal(r.wallet.dw, 2);
  assert.equal(earnWatch(w0(), 299, NOW).gained, 0);
});

test('earnWatch: maksimal 5 per tulis dan batas harian 60', () => {
  assert.equal(earnWatch(w0(), WATCH_SEC * 20, NOW).gained, WATCH_MAX_DELTA);
  const near = { ...w0(), dw: WATCH_DAY_CAP - 2 };
  const r = earnWatch(near, WATCH_SEC * 5, NOW);
  assert.equal(r.gained, 2); assert.equal(r.wallet.dw, WATCH_DAY_CAP);
  const full = { ...w0(), dw: WATCH_DAY_CAP };
  const f = earnWatch(full, WATCH_SEC * 5, NOW);
  assert.equal(f.gained, 0); assert.equal(f.rest, 0);
  assert.equal(watchLeft(full, NOW), 0);
});

test('hitungan harian di-reset saat hari berganti', () => {
  const kemarin = { ...w0(), dn: 20261127, dw: WATCH_DAY_CAP, dc: COMIC_DAY_CAP, bal: 9, earned: 9 };
  const r = earnWatch(kemarin, WATCH_SEC, NOW);
  assert.equal(r.gained, 1); assert.equal(r.wallet.dn, 20261128); assert.equal(r.wallet.dw, 1); assert.equal(r.wallet.dc, 0);
  assert.equal(comicLeft(kemarin, NOW), COMIC_DAY_CAP);
});

test('earnComic: 2 fragment per chapter, hitung chapter, batas harian 30', () => {
  let w = w0();
  for (let i = 0; i < COMIC_DAY_CAP / COMIC_REWARD; i++) { const r = earnComic(w, NOW); assert.equal(r.gained, COMIC_REWARD); w = r.wallet; }
  assert.equal(w.dc, COMIC_DAY_CAP); assert.equal(w.ch, COMIC_DAY_CAP / COMIC_REWARD); assert.equal(w.bal, COMIC_DAY_CAP);
  assert.equal(earnComic(w, NOW).gained, 0);
});

test('invarian dompet: bal = earned - spent setelah earn dan beli', () => {
  let w = earnWatch(w0(), WATCH_SEC * 5, NOW).wallet;
  w = earnComic(w, NOW).wallet;
  w = spend(w, 4);
  assert.equal(w.bal, w.earned - w.spent);
  assert.equal(w.bal, 3);
});

test('hadiah harian: sekali per hari, beruntun naik, lompat hari mengulang, siklus 7 hari', () => {
  let w = w0();
  let s = dailyStatus(w, NOW); assert.ok(s.canClaim); assert.equal(s.streak, 1); assert.equal(s.reward, 5);
  let r = claimDaily(w, NOW); assert.equal(r.gained, 5); w = r.wallet;
  assert.equal(w.bal, 5); assert.equal(w.bal, w.earned - w.spent);
  assert.equal(claimDaily(w, NOW).gained, 0); assert.ok(!dailyStatus(w, NOW).canClaim);
  const day = 86400_000; let t = NOW;
  for (let i = 2; i <= 7; i++) { t += day; r = claimDaily(w, t); assert.equal(r.streak, i); assert.equal(r.gained, DAILY_REWARDS[i - 1]); w = r.wallet; }
  t += day; r = claimDaily(w, t); assert.equal(r.streak, 1);            // setelah hari ke-7 kembali ke 1
  w = r.wallet; t += 3 * day; assert.equal(dailyStatus(w, t).streak, 1); // lompat hari = putus
});

test('priceOf: bawaan per jenis, custom founder, tidak dijual, input rusak', () => {
  assert.equal(priceOf({}, 'frame', 'cat-heart'), DEFAULT_PRICE.frame);
  assert.equal(priceOf(null, 'fx', 'solar-seraph'), DEFAULT_PRICE.fx);
  const cfg = { prices: { 'frame_cat-heart': 250, 'fx_solar-seraph': -1, 'frame_rose': 'murah', 'fx_moon-scales': 0 } };
  assert.equal(priceOf(cfg, 'frame', 'cat-heart'), 250);
  assert.equal(priceOf(cfg, 'fx', 'solar-seraph'), NOT_FOR_SALE);
  assert.equal(priceOf(cfg, 'frame', 'rose'), DEFAULT_PRICE.frame);
  assert.equal(priceOf(cfg, 'fx', 'moon-scales'), 0);
});

test('cleanPrices menyimpan hanya harga yang beda dari bawaan dan membuang yang tidak valid', () => {
  const cat = buildCatalog([{ id: 'rose', name: 'Rose', img: '/a' }, { id: 'cat-heart', name: 'Cat', img: '/b' }], [{ id: 'solar-seraph', name: 'Fajar', poster: '/c' }]);
  const out = cleanPrices({ 'frame_rose': '120', 'frame_cat-heart': '300', 'fx_solar-seraph': 'x', 'zzz': '5' }, cat);
  assert.deepEqual(out, { 'frame_rose': 120, 'fx_solar-seraph': -1 });
  assert.deepEqual(cleanPrices({ 'frame_rose': 'free', 'frame_cat-heart': '0', 'fx_solar-seraph': 'GRATIS' }, cat), { 'frame_rose': 0, 'frame_cat-heart': 0, 'fx_solar-seraph': 0 });
  assert.deepEqual(cleanPrices({ 'frame_rose': '-5', 'frame_cat-heart': '1.5', 'fx_solar-seraph': '9999999' }, cat), {});
  assert.deepEqual(cleanPrices({ 'frame_rose': '0' }, cat), { 'frame_rose': 0 });
});

test('buildCatalog dan validKey', () => {
  const cat = buildCatalog([{ id: 'rose', name: 'Rose', img: '/f.webp' }, { id: 'Bad Id', name: 'x' }], [{ id: 'moon-scales', name: 'Bulan', poster: '/p.webp', desc: 'd' }]);
  assert.deepEqual(cat.map(i => i.key), ['frame_rose', 'fx_moon-scales']);
  assert.equal(itemKey('fx', 'a'), 'fx_a');
  assert.ok(validKey('frame_cat-heart')); assert.ok(validKey('fx_moon-scales'));
  assert.ok(!validKey('hat_x')); assert.ok(!validKey('frame_')); assert.ok(!validKey('frame_A'));
});

test('canBuy dan spend', () => {
  const w = { ...emptyWallet(), bal: 300, earned: 300 };
  assert.ok(canBuy(w, 300)); assert.ok(!canBuy(w, 301)); assert.ok(!canBuy(w, NOT_FOR_SALE)); assert.ok(!canBuy(w, 1.5));
  assert.equal(spend(w, 301), null);
  const n = spend(w, 120); assert.equal(n.bal, 180); assert.equal(n.spent, 120); assert.equal(w.bal, 300);
});

test('cleanProfile: hanya barang milik yang boleh terpasang, bio dirapikan', () => {
  const owned = new Set(['frame_rose', 'fx_moon-scales']);
  const p = cleanProfile({ bio: '  halo   dunia  ', frame: 'rose', fx: 'solar-seraph', fxo: 0.4 }, owned);
  assert.deepEqual(p, { bio: 'halo dunia', frame: 'rose', fx: '', fxo: 0.4 });
  assert.equal(cleanProfile({ frame: 'rose' }, new Set()).frame, '');
  assert.equal(cleanProfile({ bio: 'x'.repeat(300) }, owned).bio.length, 120);
  assert.equal(cleanProfile({ fxo: 7 }, owned).fxo, 1);
});

test('fmt meringkas angka besar', () => {
  assert.equal(fmt(120), '120'); assert.equal(fmt(12500), '12.5rb'); assert.equal(fmt(2_000_000), '2jt'); assert.equal(fmt('x'), '0');
});

// ---- Rules harus sejalan dengan model (angka dicermin manual, jadi dijaga di sini) ----
const flat = x => x.replace(/[ \t]*(&&|\|\||==|!=|<=|>=|\+|\*|,|:)[ \t]*/g, '$1');   // rules baru berspasi; rapatkan agar cocok dengan pola ringkas
const rules = flat(readFileSync(new URL('../firestore.txt', import.meta.url), 'utf8'));
test('firestore.txt mencerminkan konstanta fragments/model.mjs', () => {
  assert.match(rules, /d<=5/);                                                  // WATCH_MAX_DELTA
  assert.match(rules, new RegExp('n\\.dw<=' + WATCH_DAY_CAP));
  assert.match(rules, new RegExp('n\\.dc<=' + COMIC_DAY_CAP));
  assert.match(rules, new RegExp('d\\*240'));                                   // WATCH_GAP_PER_FRAGMENT
  assert.match(rules, new RegExp('n\\.earned==o\\.earned\\+' + COMIC_REWARD));
  assert.match(rules, new RegExp("kind=='frame'&&p==" + DEFAULT_PRICE.frame));
  assert.match(rules, new RegExp("kind=='fx'&&p==" + DEFAULT_PRICE.fx));
  assert.match(rules, new RegExp("kind=='plate'&&p==" + DEFAULT_PRICE.plate));
  assert.match(rules, /duration\.value\(7,'h'\)/);                              // TZ WIB
  assert.match(rules, /match \/users\/\{u\}\/inventory\/\{key\}/);
  assert.match(rules, /allow update,delete:if false;/);                       // barang tidak bisa diubah/refund
  assert.match(rules, /getAfter\(fgRef\(u\)\)\.data\.spent==get\(fgRef\(u\)\)\.data\.spent\+request\.resource\.data\.price/);
  assert.match(rules, /d=='shop'&&f\(\)&&shopShape\(\)/);
  assert.match(rules, /match \/streamProfiles\/\{u\}/);
  assert.match(rules, /fgSpend\(\)\|\|fgWatch\(\)\|\|fgComic\(\)\|\|fgDaily\(\)/);
  assert.match(rules, /ns in \[1,2\]&&d==5/); assert.match(rules, /ns in \[3,4\]&&d==10/); assert.match(rules, /ns in \[5,6\]&&d==15/); assert.match(rules, /ns==7&&d==30/);
  assert.deepEqual(DAILY_REWARDS, [5, 5, 10, 10, 15, 15, 30]);
});
test('rules: blok Fragment seimbang kurung dan kurawalnya', () => {
  const block = rules.slice(rules.indexOf('// ---- Fragment'), rules.search(/match \/watchStats\/\{u\}\s*\{/));
  assert.ok(block.length > 1000);
  const strip = block.replace(/'(?:\\.|[^'\\])*'/g, "''").replace(/\/\/.*$/gm, '');
  for (const [o, c] of [['(', ')'], ['{', '}'], ['[', ']']]) assert.equal(strip.split(o).length, strip.split(c).length, o + c);
});
test('banner GIF dan versi diamnya ada, GIF benar-benar animasi', () => {
  const gif = readFileSync(new URL('../public/stream/fragment-banner.gif', import.meta.url));
  assert.equal(gif.subarray(0, 6).toString(), 'GIF89a');
  assert.ok(gif.readUInt16LE(6) === 640 && gif.readUInt16LE(8) === 360);
  // lebih dari satu blok gambar (0x2C) = beberapa frame; hitung kasar lewat Graphic Control Extension (21 F9 04)
  let n = 0; for (let i = 0; i < gif.length - 3; i++) if (gif[i] === 0x21 && gif[i + 1] === 0xf9 && gif[i + 2] === 0x04) n++;
  assert.ok(n > 10, 'frame ' + n);
  assert.ok(readFileSync(new URL('../public/stream/fragment-banner-still.png', import.meta.url)).length > 500);
});

test('kunci: member harus punya barang, founder terbuka semua', () => {
  const owned = new Set(['frame_rose']);
  assert.equal(isUnlocked(owned, 'frame', 'rose'), true);
  assert.equal(isUnlocked(owned, 'frame', 'cat-heart'), false);
  assert.equal(isUnlocked(owned, 'fx', 'rose'), false);        // jenis beda tidak ikut terbuka
  assert.equal(isUnlocked(new Set(), 'fx', 'solar-seraph'), false);
  assert.equal(isUnlocked(new Set(), 'fx', 'solar-seraph', true), true);
  assert.equal(isUnlocked(undefined, 'fx', 'x'), false);
  // cleanProfile: founder boleh memasang barang yang belum dibeli, member tidak
  assert.equal(cleanProfile({ frame: 'cat-heart' }, new Set(), true).frame, 'cat-heart');
  assert.equal(cleanProfile({ frame: 'cat-heart' }, new Set(), false).frame, '');
  assert.equal(cleanProfile({ frame: 'BAD ID!' }, new Set(), true).frame, '');
});

test('item kustom: id, ukuran, dan dokumen rusak', () => {
  assert.ok(CUSTOM_ID_RE.test(newCustomId()));
  assert.equal(clampScale(99), SCALE_MAX); assert.equal(clampScale(0.1), SCALE_MIN); assert.equal(clampScale('abc'), 1.5); assert.equal(clampScale(1.234), 1.23);
  const f = customEntry('c-abc123', { kind: 'frame', name: ' GIF Api ', src: 'https://x/y.gif', scale: 2.2 });
  assert.equal(f.kind, 'frame'); assert.equal(f.entry.name, 'GIF Api'); assert.equal(f.entry.img, 'https://x/y.gif'); assert.equal(f.entry.scale, 2.2); assert.equal(f.entry.custom, true);
  const x = customEntry('c-abc123', { kind: 'fx', name: 'Efek', src: 'https://x/e.gif' });
  assert.equal(x.entry.poster, 'https://x/e.gif'); assert.equal(x.entry.still, 'https://x/e.gif');
  assert.equal(customEntry('rose', { kind: 'frame', name: 'a', src: 'b' }), null);       // id harus c-...
  assert.equal(customEntry('c-abc123', { kind: 'hack', name: 'a', src: 'b' }), null);
  assert.equal(customEntry('c-abc123', { kind: 'frame', name: '', src: 'b' }), null);
  assert.equal(customEntry('c-abc123', { kind: 'frame', name: 'a', src: '' }), null);     // src tersaring surl -> kosong
  assert.equal(buildCatalog([{ id: f.entry.id, name: f.entry.name, img: f.entry.img }], [x.entry]).length, 2);
});

test('firestore.txt: kunci border/efek dan customItems terpasang', () => {
  const t = flat(readFileSync(new URL('../firestore.txt', import.meta.url), 'utf8'));
  assert.ok(t.includes('function lockOk()'));
  assert.ok(/&&userVals\(\)&&lockOk\(\)/.test(t));
  assert.ok(t.includes('match /customItems/{id}'));
  assert.ok(t.includes("matches('c-[a-z0-9]{3,20}')"));
});

test('nameplate: masuk katalog Shop hanya yang buatan founder, terkunci di rules', () => {
  const cat = buildCatalog([], [], [{ id: 'purple-eye', name: 'Mata Ungu', src: '/n.png', builtin: true }, { id: 'c-abc123', name: 'Neon', src: 'https://x/y.webp', custom: true }, { id: 'Bad Id', name: 'x', src: '/z', custom: true }]);
  assert.deepEqual(cat.map(i => i.key), ['plate_c-abc123']);
  assert.equal(cat[0].kind, 'plate'); assert.equal(cat[0].img, 'https://x/y.webp');
  assert.ok(validKey('plate_c-abc123'));
  assert.equal(priceOf({}, 'plate', 'c-abc123'), DEFAULT_PRICE.plate);
  assert.equal(priceOf({ prices: { 'plate_c-abc123': 0 } }, 'plate', 'c-abc123'), 0);
  assert.deepEqual(cleanPrices({ 'plate_c-abc123': '150' }, cat), { 'plate_c-abc123': 150 });
  assert.match(rules, /function lockPlate\(\)/);
  assert.match(rules, /lockOne\('nameplate','plate_'\)/);
  assert.match(rules, /key\.matches\('\(frame\|fx\|plate\)_/);
});
