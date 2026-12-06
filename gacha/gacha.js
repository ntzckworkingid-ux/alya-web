// Gacha kartu + item (event tahun baru): banner di tab Stream, halaman layar penuh, tiket, koin, koleksi, dan pengaturan founder.
//   Fragment --beli--> Tiket --tarik--> Kartu / Item
//   Kartu yang dimiliki menghasilkan Koin per hari (diatur founder), Koin --tukar--> Tiket (batas per hari).
// Data:
//   gachaCards/{id}           katalog kartu (founder)
//   users/{uid}/cards/{id}    jumlah kartu yang dimiliki { n }
//   gachaState/{uid}          saldo gacha { tk tiket, co koin, ct klaim terakhir, pulls/ps/pt, ip, ex/ed }
//   users/{uid}/inventory     item hasil gacha (src: 'gacha'), sama dengan barang Shop
//   config/gacha             batas event + ekonomi + pool item (founder)
// Aturan Firestore: firestore.txt blok "Gacha". Angka bawaan ada di model.mjs (CFG_DEFAULT) dan harus sama dengan rules.
import {
  TEN, RARITIES, RARITY_IDS, rarityOf, PITY_S, PITY_TOP, TEN_FLOOR, UP_WEIGHT, CFG_DEFAULT,
  roll, tally, buildPool, buildItemPool, cleanEventCfg, eventStatus, eventEnd, NEW_YEAR, readState, emptyState, untilPity, newCardId, countByRarity,
  pct, readConfig, incomePerDay, pendingCoins, exchangeLeft, maxExchange, buyTickets, exchangeCoins, claimCoins, dupeCoins
} from './model.mjs';
import { readWallet, spend, fmt } from '../fragments/model.mjs';
import { cardEl, playReveal } from './reveal.js';
import { unlock as unlockSfx } from './sfx.js';

export const BANNER_GIF = '/stream/newyear-banner.gif';
export const BANNER_STILL = '/stream/newyear-banner-still.png';

export function createGacha(ctx) {
  const { h, db, ts, fv, state, toast, closeSheet, ask, fragments, isFounder, surl, pickImage, openAdmin } = ctx;
  const me = () => state().uid;
  const int = v => (Number.isInteger(v) && v >= 0 ? v : 0);

  let docs = {}, pool = [], own = {}, st = emptyState(), cfgRaw = {}, cfg = readConfig({}), evCfg = {}, itemPool = [];
  let started = false, busy = false;
  const subs = new Set();
  const emit = () => subs.forEach(fn => { try { fn(); } catch { /* satu tampilan rusak tidak boleh menghentikan yang lain */ } });
  const sub = fn => { subs.add(fn); return () => subs.delete(fn); };

  const cardsRef = uid => db.collection('users').doc(uid).collection('cards');
  const invRef = uid => db.collection('users').doc(uid).collection('inventory');
  const stateRef = uid => db.collection('gachaState').doc(uid);
  const walletRef = uid => db.collection('fragments').doc(uid);
  const rebuildItems = () => { itemPool = buildItemPool(fragments.catalog, cfg.items); };

  function start() {
    if (started || !me()) return; started = true;
    const uid = me();
    db.collection('gachaCards').limit(300).onSnapshot(s => { docs = {}; s.forEach(d => { docs[d.id] = d.data(); }); pool = buildPool(docs); emit(); }, () => {});
    cardsRef(uid).limit(300).onSnapshot(s => { own = {}; s.forEach(d => { own[d.id] = int(d.data().n); }); emit(); }, () => {});
    stateRef(uid).onSnapshot(s => { st = readState(s.exists ? s.data() : null); emit(); }, () => {});
    db.doc('config/gacha').onSnapshot(s => { cfgRaw = s.exists ? s.data() : {}; cfg = readConfig(cfgRaw); evCfg = cleanEventCfg(cfgRaw); rebuildItems(); emit(); }, () => {});
    fragments.sub(() => { rebuildItems(); emit(); });
  }

  // ---------- potongan umum ----------
  const put = (el, ...k) => el.replaceChildren(...k.flat(9).filter(x => x != null && x !== false));
  const ev = () => eventStatus(Date.now(), evCfg);
  const gem = () => h('i', { class: 'fr-gem', 'aria-hidden': 'true' });
  const tkIco = () => h('i', { class: 'gp-tk', 'aria-hidden': 'true' });
  const coinIco = () => h('i', { class: 'gp-coin', 'aria-hidden': 'true' });
  const dateText = ms => new Date(ms).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' });
  // hitung mundur asli yang menimpa piring kosong di banner: menuju tahun baru, lalu menuju akhir event
  const cdParts = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return [Math.floor(s / 86400), Math.floor(s % 86400 / 3600), Math.floor(s % 3600 / 60), s % 60]; };
  const countdown = () => {
    const cap = h('small', { class: 'gcb-cap' }, '');
    const cells = ['Hari', 'Jam', 'Menit', 'Detik'].map(n => { const b = h('b', {}, '00'); return { b, el: h('span', { class: 'gcb-cell' }, b, h('i', {}, n)) }; });
    const root = h('div', { class: 'gcb-cd', role: 'timer', 'aria-label': 'Hitung mundur event tahun baru' }, cap, h('div', { class: 'gcb-cells' }, ...cells.map(c => c.el)));
    const tick = () => {
      const now = Date.now(), e = ev();
      cap.textContent = !e.open ? 'Event sudah selesai' : now < NEW_YEAR ? 'Menuju Tahun Baru 2027' : 'Event berakhir dalam';
      const p = e.open ? cdParts((now < NEW_YEAR ? NEW_YEAR : eventEnd(evCfg)) - now) : [0, 0, 0, 0];
      p.forEach((v, i) => { cells[i].b.textContent = String(v).padStart(2, '0'); });
    };
    tick();
    return { root, tick };
  };
  const rchip = id => { const r = rarityOf(id); return h('span', { class: 'gx-chip' + (r.rainbow ? ' gx-rbw' : ''), style: '--rc:' + r.color + ';--ri:' + r.ink }, id); };
  const perDay = () => incomePerDay(own, pool, cfg);
  const pending = () => pendingCoins(st, perDay(), cfg, Date.now());
  const cardTotal = () => pool.reduce((a, c) => a + (own[c.id] > 0 ? own[c.id] : 0), 0);
  const msg = e => (e && e.message ? e.message : String(e));

  // ---------- transaksi ----------
  // state ditulis utuh; ct (waktu klaim) dipertahankan kecuali saat membuat dokumen atau klaim koin
  const stateDoc = (next, raw, ctNow) => ({ pulls: next.pulls, ps: next.ps, pt: next.pt, ip: next.ip, tk: next.tk, co: next.co, ex: next.ex, ed: next.ed, ct: ctNow || !raw ? ts() : raw, at: ts() });
  async function guard(label, fn) {
    if (busy) return null;
    if (!me()) { toast('Masuk dulu untuk gacha'); return null; }
    busy = true; emit();
    try { return await fn(); } catch (e) { toast(label + ' gagal: ' + msg(e)); return null; } finally { busy = false; emit(); }
  }

  const buyTicketOp = qty => guard('Beli tiket', async () => {
    const total = qty * cfg.tk;
    if (fragments.balance() < total) { toast('Fragment belum cukup. Kurang ' + fmt(total - fragments.balance())); return null; }
    const uid = me();
    await db.runTransaction(async t => {
      const [ws, ss] = await Promise.all([t.get(walletRef(uid)), t.get(stateRef(uid))]);
      const nw = spend(readWallet(ws.exists ? ws.data() : null), total); if (!nw) throw Error('Fragment tidak cukup');
      const base = readState(ss.exists ? ss.data() : null), next = buyTickets(base, qty); if (!next) throw Error('Jumlah tidak valid');
      t.set(walletRef(uid), { ...nw, at: ts() });
      t.set(stateRef(uid), stateDoc(next, ss.exists ? ss.data().ct : null, false));
    });
    toast('+' + qty + ' tiket'); return true;
  });

  const claimOp = () => guard('Klaim koin', async () => {
    const uid = me(), coins = pending();
    if (coins < 1) { toast('Belum ada koin yang bisa diklaim'); return null; }
    await db.runTransaction(async t => {
      const ss = await t.get(stateRef(uid)); if (!ss.exists) throw Error('Belum ada tiket atau kartu');
      const base = readState(ss.data()), c = pendingCoins(base, perDay(), cfg, Date.now());
      const next = claimCoins(base, c); if (!next) throw Error('Belum ada koin');
      t.set(stateRef(uid), stateDoc(next, ss.data().ct, true));
    });
    toast('+' + fmt(coins) + ' koin diklaim'); return true;
  });

  const exchangeOp = qty => guard('Tukar koin', async () => {
    const uid = me();
    await db.runTransaction(async t => {
      const ss = await t.get(stateRef(uid)); if (!ss.exists) throw Error('Belum ada saldo koin');
      const base = readState(ss.data()), next = exchangeCoins(base, qty, cfg, Date.now());
      if (!next) throw Error('Koin kurang atau batas tukar hari ini habis');
      t.set(stateRef(uid), stateDoc(next, ss.data().ct, false));
    });
    toast('+' + qty + ' tiket dari ' + fmt(qty * cfg.cpt) + ' koin'); return true;
  });

  // Tarik kartu atau item. Membayar n tiket dalam satu transaksi dengan hasilnya.
  async function pull(kind, n) {
    unlockSfx();   // izin suara harus diminta langsung dari ketukan, sebelum await pertama
    if (busy) return;
    const items = kind === 'item', src = items ? itemPool : pool;
    if (!ev().open) return toast('Event gacha sudah selesai');
    if (!src.length) return toast(isFounder() ? (items ? 'Pool item kosong. Pilih item di Panel Founder, tab Kartu.' : 'Belum ada kartu. Tambah di Panel Founder, tab Kartu.') : (items ? 'Item gacha belum disiapkan founder.' : 'Kartu belum tersedia. Founder sedang menyiapkan karakter.'));
    if (st.tk < n) { toast('Tiket kurang ' + (n - st.tk) + '. Beli atau tukar koin dulu.'); openPage('tiket'); return; }
    let rolled = null, owned = [], gain = 0;
    const before = { ...own };
    const ok = await guard('Gacha', async () => {
      const uid = me();
      await db.runTransaction(async t => {
        const ss = await t.get(stateRef(uid)); if (!ss.exists) throw Error('Tiket belum ada');
        const base = readState(ss.data()); if (base.tk < n) throw Error('Tiket tidak cukup');
        rolled = roll(items ? { ...base, ps: 0, pt: 0 } : base, src, n); if (!rolled) throw Error('Hadiah belum tersedia');
        const tl = tally(rolled.results), ids = Object.keys(tl);
        if (items) {
          const cur = await Promise.all(ids.map(id => t.get(invRef(uid).doc(id))));            // semua baca dulu, baru tulis
          owned = ids.filter((id, i) => cur[i].exists);
          gain = dupeCoins(rolled.results, owned, cfg);
          const next = { ...base, tk: base.tk - n, ip: base.ip + n, co: base.co + gain };
          t.set(stateRef(uid), stateDoc(next, ss.data().ct, false));
          const byId = new Map(rolled.results.map(r => [r.card.id, r.card]));
          ids.filter(id => !owned.includes(id)).forEach(id => { const c = byId.get(id); t.set(invRef(uid).doc(id), { kind: c.kind, id: c.itemId, price: 0, src: 'gacha', at: ts() }); });
        } else {
          const cur = await Promise.all(ids.map(id => t.get(cardsRef(uid).doc(id))));
          const next = { ...rolled.state, tk: base.tk - n };
          t.set(stateRef(uid), stateDoc(next, ss.data().ct, false));
          ids.forEach((id, i) => t.set(cardsRef(uid).doc(id), { n: (cur[i].exists ? int(cur[i].data().n) : 0) + tl[id], at: ts() }));
        }
      });
      return true;
    });
    if (!ok || !rolled) return;
    const seen = new Set(items ? owned : Object.keys(before).filter(k => before[k] > 0));
    const results = rolled.results.map(r => {
      const isNew = !seen.has(r.card.id); seen.add(r.card.id);
      if (items) return { ...r, isNew, badge: isNew ? '' : '+' + cfg.dupe[RARITY_IDS.indexOf(r.rarity)] + ' KOIN' };
      return { ...r, isNew, count: isNew ? 1 : (before[r.card.id] || 0) + 1 };
    });
    if (items && gain) toast('+' + fmt(gain) + ' koin dari item kembar');
    playReveal({ h, results, surl, again: x => pull(kind, x), canAgain: x => st.tk >= x });
  }

  // Uji animasi untuk founder: kartu palsu, tanpa tiket, tanpa tulis ke database.
  function preview(rarity, n = 1) {
    unlockSfx();
    const mk = (id, i) => ({ id: 'k-uji' + i, name: 'Kartu Uji ' + id, series: 'Contoh', rarity: id, img: '', up: false });
    const ids = n === 1 ? [rarity] : [...Array(9).fill('N'), rarity].map((x, i) => (i % 3 === 1 ? 'R' : x));
    playReveal({ h, results: ids.map((id, i) => ({ card: mk(id, i), rarity: id, isNew: i % 4 === 0, count: 1 })), surl, demo: true });
  }

  // ---------- banner di tab Stream (setelah banner Fragment) ----------
  function banner() {
    start();
    const cd = countdown();
    const img = h('img', { src: BANNER_GIF, alt: 'Event gacha kartu anime menuju tahun baru 2027. Ketuk untuk membuka gacha layar penuh.', width: 800, height: 450, decoding: 'async', draggable: 'false' });
    const pic = h('picture', {}, h('source', { media: '(prefers-reduced-motion: reduce)', srcset: BANNER_STILL }), img);
    const main = h('button', { type: 'button', class: 'gcb-main', 'aria-label': 'Buka Gacha layar penuh', onclick: () => openPage('kartu') }, pic, cd.root);
    const b1 = h('button', { type: 'button', class: 'btn sm pri', onclick: () => pull('card', 1) }, 'Tarik 1x', tkIco(), '1');
    const b10 = h('button', { type: 'button', class: 'btn sm pri', onclick: () => pull('card', TEN) }, 'Tarik 10x', tkIco(), String(TEN));
    const open = h('button', { type: 'button', class: 'btn sm', onclick: () => openPage('kartu') }, 'Buka Gacha');
    const info = h('span', { class: 'gcb-hint' });
    const root = h('section', { class: 'gcb', 'aria-label': 'Gacha kartu anime' }, main, h('div', { class: 'gcb-row' }, b1, b10, open, info));
    const paint = () => {
      const e = ev(); cd.tick();
      b1.disabled = b10.disabled = busy || !e.open || !pool.length;
      const pc = pending();
      info.textContent = !e.open ? 'Event selesai. Koleksi dan koinmu tetap aman.'
        : !pool.length ? 'Kartu sedang disiapkan founder.'
        : st.tk + ' tiket' + (pc ? ' · ' + fmt(pc) + ' koin siap klaim' : '') + ' · sampai ' + dateText(eventEnd(evCfg));
    };
    paint();
    const off = sub(() => { if (!root.isConnected) return off(); paint(); });
    let seen = false;
    const tick = setInterval(() => { if (root.isConnected) { seen = true; cd.tick(); } else if (seen) clearInterval(tick); }, 1000);
    return root;
  }

  // ---------- halaman layar penuh ----------
  let page = null;
  function openPage(tab = 'kartu') {
    start();
    if (page && page.root.isConnected) { page.tab = tab; page.draw(); return; }
    closeSheet && closeSheet();
    const root = h('div', { class: 'gp', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Gacha Kartu Anime' });
    const body = h('div', { class: 'gp-body' }), bal = h('div', { class: 'gp-bal' }), tabs = h('div', { class: 'gp-tabs', role: 'tablist' });
    const cd = countdown();
    const pic = h('picture', {}, h('source', { media: '(prefers-reduced-motion: reduce)', srcset: BANNER_STILL }),
      h('img', { src: BANNER_GIF, alt: 'Event gacha kartu anime menuju tahun baru 2027', width: 800, height: 450, decoding: 'async', draggable: 'false' }));
    const hero = h('div', { class: 'gp-hero' }, pic, cd.root);
    const close = () => { off(); clearInterval(tm); removeEventListener('keydown', key); root.remove(); document.body.classList.remove('gp-open'); page = null; };
    const key = e => { if (e.key === 'Escape' && !document.querySelector('.gx')) close(); };
    const top = h('div', { class: 'gp-top' }, h('button', { type: 'button', class: 'gp-back', 'aria-label': 'Tutup gacha', onclick: close }, '‹'), h('h2', {}, 'Gacha Tahun Baru'), bal);
    root.append(top, h('div', { class: 'gp-scroll' }, hero, tabs, body));
    document.body.append(root); document.body.classList.add('gp-open'); addEventListener('keydown', key);

    const obj = { root, tab, draw: () => {} }; page = obj;
    let pendEl = null;
    const TABS = [['kartu', 'Kartu'], ['item', 'Item'], ['koleksi', 'Koleksi'], ['tiket', 'Tiket & Koin']];

    // tombol tarik + tabel peluang, dipakai tab Kartu dan Item
    const pullPanel = (kind, list) => {
      const items = kind === 'item', e = ev(), cnt = countByRarity(list), off2 = busy || !e.open || !list.length;
      const rows = RARITIES.map((r, i) => h('div', { class: 'gx-rate' }, rchip(r.id), h('span', { class: 'nm' }, r.name), h('b', {}, pct(r)),
        h('small', {}, cnt[r.id] + (items ? ' item' : ' kartu')), h('small', { class: 'gp-inc' }, coinIco(), items ? '+' + fmt(cfg.dupe[i]) : fmt(cfg.inc[i]) + '/hari')));
      return [
        h('p', { class: 'hint' }, e.open ? 'Event berakhir ' + dateText(eventEnd(evCfg)) + '. Tiap tarikan memakai 1 tiket.' : 'Event sudah selesai. Koleksi dan koinmu tetap tersimpan.'),
        h('div', { class: 'gx-pull' },
          h('button', { type: 'button', class: 'btn pri', disabled: off2, onclick: () => pull(kind, 1) }, 'Tarik 1x', tkIco(), '1'),
          h('button', { type: 'button', class: 'btn pri', disabled: off2, onclick: () => pull(kind, TEN) }, 'Tarik 10x', tkIco(), String(TEN))),
        !list.length ? h('p', { class: 'hint' }, isFounder() ? 'Belum ada ' + (items ? 'item di pool. Pilih di Panel Founder, tab Kartu, bagian Pool item.' : 'kartu. Buka Panel Founder, tab Kartu.') : (items ? 'Item gacha belum disiapkan founder.' : 'Kartu belum ditambahkan founder.')) : null,
        h('h3', { class: 'lbs' }, 'Peluang' + (items ? ' dan koin item kembar' : ' dan pendapatan koin')), h('div', { class: 'gx-rates' }, rows),
        h('p', { class: 'hint' }, 'Slot terakhir 10x tarik dijamin minimal ' + TEN_FLOOR + '.' + (items ? ' Item yang sudah kamu punya berubah jadi koin.' : ' Kartu unggulan berpeluang ' + UP_WEIGHT + 'x di rarity-nya. Kartu kembar menambah pendapatan koin.')),
        items ? null : h('p', { class: 'hint' }, 'Jaminan: ' + untilPity(st).s + ' tarikan lagi dapat S ke atas (pity ' + PITY_S + '), ' + untilPity(st).top + ' tarikan lagi dapat SSS+ (pity ' + PITY_TOP + '). Total tarikan kartu ' + fmt(st.pulls) + '.'),
        isFounder() ? h('div', { class: 'gx-fnd' }, h('button', { type: 'button', class: 'btn sm', onclick: () => { close(); openAdmin && openAdmin(); } }, 'Kelola'),
          h('span', { class: 'hint' }, 'Uji animasi: '), ...RARITY_IDS.map(id => h('button', { type: 'button', class: 'btn sm', onclick: () => preview(id) }, id)),
          h('button', { type: 'button', class: 'btn sm', onclick: () => preview('SSS+', TEN) }, '10x')) : null
      ];
    };

    const tabKartu = () => pullPanel('card', pool);
    const tabItem = () => {
      const tiles = itemPool.length ? h('div', { class: 'gp-items' }, itemPool.map(it => {
        const has = fragments.owns ? fragments.owns(it.kind, it.itemId) : false, r = rarityOf(it.rarity);
        return h('div', { class: 'gp-it' + (has ? ' has' : ''), style: '--rc:' + r.color }, h('span', { class: 'gp-ith' }, it.img ? h('img', { src: it.img, alt: '', loading: 'lazy' }) : null),
          h('b', {}, it.name), h('small', {}, it.series), rchip(it.rarity), has ? h('i', { class: 'gp-own' }, 'DIMILIKI') : null);
      })) : null;
      return [...pullPanel('item', itemPool), itemPool.length ? h('h3', { class: 'lbs' }, 'Hadiah item (' + itemPool.length + ')') : null, tiles];
    };
    let filter = 'all';
    const tabKoleksi = () => {
      const list = pool.filter(c => filter === 'all' || c.rarity === filter), have = pool.filter(c => own[c.id] > 0).length;
      const chips = h('div', { class: 'tabs' }, ['all', ...RARITY_IDS].map(k => h('button', { type: 'button', class: 'btn sm' + (filter === k ? ' on' : ''), onclick: () => { filter = k; obj.draw(); } }, k === 'all' ? 'Semua' : k)));
      return [
        h('div', { class: 'gp-sum' }, h('span', {}, h('b', {}, have + '/' + pool.length), ' kartu terkumpul'), h('span', {}, coinIco(), h('b', {}, fmt(perDay())), ' koin per hari')),
        chips,
        list.length ? h('div', { class: 'gx-col' }, list.map(c => {
          const n = own[c.id] || 0, el = cardEl(h, { card: c, surl, count: n, flipped: n > 0, size: 'sm' });
          el.classList.toggle('lock', n === 0); return el;
        })) : h('p', { class: 'hint' }, pool.length ? 'Tidak ada kartu di rarity ini.' : 'Belum ada kartu di katalog.')
      ];
    };

    const tabTiket = () => {
      const pc = pending(), pd = perDay(), left = exchangeLeft(st, cfg, Date.now()), maxQ = maxExchange(st, cfg, Date.now());
      pendEl = h('b', {}, fmt(pc));
      const capCoins = Math.floor(pd * cfg.cap);
      const buy = q => h('button', { type: 'button', class: 'btn pri', disabled: busy || fragments.balance() < q * cfg.tk, onclick: () => buyTicketOp(q) }, 'Beli ' + q, tkIco(), h('small', {}, fmt(q * cfg.tk) + ' fragment'));
      let qty = Math.min(1, maxQ) || 1;
      const qv = h('b', { class: 'gp-qv' }, String(qty)), cost = h('small', {});
      const showQ = () => { qv.textContent = String(qty); cost.textContent = fmt(qty * cfg.cpt) + ' koin'; };
      const step = d => () => { qty = Math.max(1, Math.min(Math.max(1, maxQ), qty + d)); showQ(); };
      showQ();
      return [
        h('h3', { class: 'lbs' }, 'Beli tiket dengan Fragment'),
        h('p', { class: 'hint' }, '1 tiket = ' + fmt(cfg.tk) + ' fragment. Fragment kamu: ' + fmt(fragments.balance()) + '.'),
        h('div', { class: 'gx-pull gp-buy' }, buy(1), buy(5), buy(10)),
        h('h3', { class: 'lbs' }, 'Pendapatan koin dari kartu'),
        h('p', { class: 'hint' }, cardTotal() + ' kartu menghasilkan ' + fmt(pd) + ' koin per hari. Koin menumpuk maksimal ' + cfg.cap + ' hari (' + fmt(capCoins) + ' koin), klaim sebelum penuh.'),
        h('div', { class: 'gp-claim' }, h('span', {}, coinIco(), pendEl, h('small', {}, ' koin siap klaim')),
          h('button', { type: 'button', class: 'btn pri', disabled: busy || pc < 1, onclick: () => claimOp() }, 'Klaim')),
        h('h3', { class: 'lbs' }, 'Tukar koin jadi tiket'),
        h('p', { class: 'hint' }, fmt(cfg.cpt) + ' koin = 1 tiket. Sisa batas tukar hari ini: ' + left + ' tiket (batas ' + cfg.dx + ' per hari, reset 00:00 WIB). Koinmu: ' + fmt(st.co) + '.'),
        h('div', { class: 'gp-ex' }, h('button', { type: 'button', class: 'btn sm', 'aria-label': 'Kurangi', onclick: step(-1) }, '-'), qv, h('button', { type: 'button', class: 'btn sm', 'aria-label': 'Tambah', onclick: step(1) }, '+'), cost,
          h('button', { type: 'button', class: 'btn pri', disabled: busy || maxQ < 1, onclick: () => exchangeOp(qty) }, 'Tukar', tkIco())),
        maxQ < 1 ? h('p', { class: 'hint' }, st.co < cfg.cpt ? 'Koin belum cukup untuk 1 tiket.' : 'Batas tukar hari ini sudah habis.') : null
      ];
    };

    obj.draw = () => {
      pendEl = null;
      cd.tick();
      put(bal, h('span', { class: 'gp-pill' }, tkIco(), h('b', {}, fmt(st.tk))), h('span', { class: 'gp-pill' }, coinIco(), h('b', {}, fmt(st.co))), h('span', { class: 'gp-pill' }, gem(), h('b', {}, fmt(fragments.balance()))));
      put(tabs, TABS.map(([k, n]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(obj.tab === k), class: 'gp-tab' + (obj.tab === k ? ' on' : ''), onclick: () => { obj.tab = k; obj.draw(); } }, n)));
      put(body, obj.tab === 'item' ? tabItem() : obj.tab === 'koleksi' ? tabKoleksi() : obj.tab === 'tiket' ? tabTiket() : tabKartu());
    };
    // koin menumpuk tiap detik: perbarui angkanya saja, tanpa menggambar ulang halaman
    const tm = setInterval(() => { cd.tick(); if (pendEl && pendEl.isConnected) pendEl.textContent = fmt(pending()); }, 1000);
    const off = sub(() => { if (!root.isConnected) return off(); obj.draw(); });
    obj.draw();
  }
  const openCollection = () => openPage('koleksi');
  const openInfo = () => openPage('kartu');

  // ---------- Panel Founder -> Kartu ----------
  function adminCards() {
    let name = '', series = '', rarity = 'N', up = false, img = '';
    const wrap = h('div', { class: 'gx-adm' });
    const prev = h('div', { class: 'gx-prev' });
    const nameIn = h('input', { maxlength: 28, placeholder: 'Nama karakter', 'aria-label': 'Nama karakter', oninput: e => { name = e.target.value; drawPrev(); } });
    const seriesIn = h('input', { maxlength: 32, placeholder: 'Judul anime / seri (opsional)', 'aria-label': 'Seri', oninput: e => { series = e.target.value; drawPrev(); } });
    const rar = h('div', { class: 'tabs' });
    const upBox = h('input', { type: 'checkbox', onchange: e => { up = e.target.checked; } });
    const file = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/gif,image/apng,.gif,.png,.apng,.webp,.jpg,.jpeg', hidden: true, onchange: async e => {
      const f = e.target.files[0]; e.target.value = ''; if (!f) return;
      try { toast('Memproses gambar...'); img = await pickImage(f); drawPrev(); toast('Gambar siap'); } catch (x) { toast('Gagal: ' + x.message); }
    } });
    const drawRar = () => rar.replaceChildren(...RARITY_IDS.map(id => h('button', { type: 'button', class: 'btn sm' + (rarity === id ? ' on' : ''), onclick: () => { rarity = id; drawRar(); drawPrev(); } }, id)));
    function drawPrev() {
      prev.replaceChildren(cardEl(h, { card: { name: name.trim() || 'Nama Karakter', series: series.trim(), img, rarity }, rarity, surl, flipped: true, size: 'sm' }));
    }
    const add = h('button', { type: 'button', class: 'btn pri wide', onclick: async () => {
      const n = name.trim(); if (!n) return toast('Isi nama karakter');
      const doc = { name: n, rarity, up, at: ts() }; if (series.trim()) doc.series = series.trim(); if (img) doc.img = img;
      try {
        await db.doc('gachaCards/' + newCardId()).set(doc); toast('Kartu ditambahkan');
        name = series = img = ''; up = false; upBox.checked = false; nameIn.value = seriesIn.value = ''; drawPrev();
      } catch (x) { toast('Gagal menyimpan: ' + x.message); }
    } }, 'Tambah kartu');
    drawRar(); drawPrev();

    // ---- ekonomi: harga tiket, kurs koin, pendapatan kartu ----
    const num = (v, ph, w) => h('input', { type: 'number', inputmode: 'numeric', min: '0', value: String(v), placeholder: String(ph), class: 'gp-num', style: w ? 'width:' + w : '', 'aria-label': ph });
    const fTk = num(cfg.tk, CFG_DEFAULT.tk), fCpt = num(cfg.cpt, CFG_DEFAULT.cpt), fDx = num(cfg.dx, CFG_DEFAULT.dx), fCap = num(cfg.cap, CFG_DEFAULT.cap), fHmax = num(cfg.hmax, CFG_DEFAULT.hmax);
    const fInc = RARITIES.map((r, i) => num(cfg.inc[i], CFG_DEFAULT.inc[i], '72px')), fDupe = RARITIES.map((r, i) => num(cfg.dupe[i], CFG_DEFAULT.dupe[i], '72px'));
    const rowOf = (label, inputs) => h('div', { class: 'gp-frow' }, h('span', {}, label), inputs);
    const endIn = h('input', { type: 'date', 'aria-label': 'Event berakhir' });
    endIn.value = new Date(eventEnd(evCfg) + 7 * 3600000).toISOString().slice(0, 10);
    const eco = h('div', { class: 'gp-eco' },
      h('p', { class: 'hint' }, 'Kartu menghasilkan koin per hari, koin ditukar jadi tiket. Atur supaya satu kartu butuh waktu lama untuk "balik modal" (1 tiket = harga tiket x fragment).'),
      rowOf('Harga 1 tiket (fragment)', fTk), rowOf('Koin untuk 1 tiket', fCpt), rowOf('Batas tukar tiket per hari', fDx), rowOf('Koin menumpuk maksimal (hari)', fCap), rowOf('Batas aman koin per jam (anti-curang)', fHmax),
      h('h3', { class: 'lbs' }, 'Pendapatan koin per hari per kartu'),
      h('div', { class: 'gp-rar6' }, RARITIES.map((r, i) => h('label', {}, rchip(r.id), fInc[i]))),
      h('h3', { class: 'lbs' }, 'Koin dari item kembar'),
      h('div', { class: 'gp-rar6' }, RARITIES.map((r, i) => h('label', {}, rchip(r.id), fDupe[i]))),
      rowOf('Event berakhir (00:00 WIB)', endIn));
    const read = (el, lo, hi, d) => { const v = Math.trunc(Number(el.value)); return Number.isFinite(v) && v >= lo && v <= hi ? v : d; };
    const saveEco = h('button', { type: 'button', class: 'btn pri wide', onclick: async () => {
      const doc = { tk: read(fTk, 1, 9999, CFG_DEFAULT.tk), cpt: read(fCpt, 1, 999999, CFG_DEFAULT.cpt), dx: read(fDx, 1, 999, CFG_DEFAULT.dx), cap: read(fCap, 1, 30, CFG_DEFAULT.cap), hmax: read(fHmax, 1, 1e7, CFG_DEFAULT.hmax),
        inc: fInc.map((el, i) => read(el, 0, 99999, CFG_DEFAULT.inc[i])), dupe: fDupe.map((el, i) => read(el, 0, 10000, CFG_DEFAULT.dupe[i])), at: ts() };
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(endIn.value); if (m) doc.end = Date.UTC(+m[1], +m[2] - 1, +m[3]) - 7 * 3600000;
      try { await db.doc('config/gacha').set(doc, { merge: true }); toast('Pengaturan gacha disimpan'); } catch (x) { toast('Gagal: ' + x.message); }
    } }, 'Simpan pengaturan');
    const resetEco = h('button', { type: 'button', class: 'btn wide', onclick: async () => {
      if (!await ask('Kembalikan harga, koin, dan batas event ke bawaan? Pool item tidak berubah.', 'Kembalikan')) return;
      const D = fv.delete();
      try { await db.doc('config/gacha').set({ tk: D, cpt: D, dx: D, cap: D, hmax: D, inc: D, dupe: D, end: D, at: ts() }, { merge: true }); toast('Kembali ke bawaan'); } catch (x) { toast('Gagal: ' + x.message); }
    } }, 'Kembalikan ke bawaan');

    // ---- pool item (border / efek profil dari Shop yang ikut gacha) ----
    const poolBox = h('div', {});
    const sel = new Map();
    const drawPool = () => {
      poolBox.replaceChildren(...(fragments.catalog.length ? fragments.catalog.map(it => {
        const cur = (cfg.items || {})[it.key] || '';
        const s = h('select', { 'aria-label': 'Rarity ' + it.name }, h('option', { value: '' }, 'tidak ikut'), RARITY_IDS.map(id => h('option', { value: id, selected: id === cur }, id)));
        sel.set(it.key, s);
        return h('div', { class: 'row gx-arow' }, h('span', { class: 'gx-pth', style: '--rc:#aab3c5' }, it.img ? h('img', { src: it.img, alt: '', loading: 'lazy' }) : null),
          h('span', { class: 'nm' }, it.name, h('small', { class: 'hint' }, it.kind === 'frame' ? 'Border' : 'Efek profil')), s);
      }) : [h('p', { class: 'hint' }, 'Belum ada barang di Shop.')]));
    };
    drawPool();
    const savePool = h('button', { type: 'button', class: 'btn pri wide', onclick: async () => {
      const items = {}, D = fv.delete();
      sel.forEach((s, key) => { if (s.value) items[key] = s.value; else if ((cfg.items || {})[key]) items[key] = D; });
      try { await db.doc('config/gacha').set({ items, at: ts() }, { merge: true }); toast('Pool item disimpan'); } catch (x) { toast('Gagal: ' + x.message); }
    } }, 'Simpan pool item');

    const list = h('div', {});
    function drawList() {
      const cnt = countByRarity(pool);
      list.replaceChildren(
        h('h3', { class: 'lbs' }, 'Katalog kartu (' + pool.length + ')'),
        h('p', { class: 'hint' }, RARITY_IDS.map(id => id + ' ' + cnt[id]).join(' · ')),
        ...(pool.length ? pool.map(c => {
          const r = rarityOf(c.rarity);
          const s2 = h('select', { 'aria-label': 'Rarity ' + c.name, onchange: e => db.doc('gachaCards/' + c.id).update({ rarity: e.target.value }).then(() => toast('Rarity diubah')).catch(x => toast('Gagal: ' + x.message)) },
            RARITY_IDS.map(id => h('option', { value: id, selected: id === c.rarity }, id)));
          const thumb = c.img && surl(c.img) ? h('img', { src: surl(c.img), alt: '', loading: 'lazy' }) : h('span', { class: 'gx-pth-ph' }, r.id);
          return h('div', { class: 'row gx-arow' },
            h('span', { class: 'gx-pth', style: '--rc:' + r.color }, thumb),
            h('span', { class: 'nm' }, c.name, h('small', { class: 'hint' }, (c.series || 'tanpa seri') + (c.up ? ' · unggulan' : ''))),
            s2,
            h('button', { type: 'button', class: 'btn sm', title: 'Unggulan', onclick: () => db.doc('gachaCards/' + c.id).update({ up: !c.up }).then(() => toast(c.up ? 'Unggulan dilepas' : 'Jadi unggulan')).catch(x => toast('Gagal: ' + x.message)) }, c.up ? 'Lepas' : 'Unggul'),
            h('button', { type: 'button', class: 'btn sm', onclick: async () => { if (await ask('Hapus kartu ' + c.name + '? Kartu yang sudah dimiliki anggota tidak muncul lagi.', 'Hapus')) db.doc('gachaCards/' + c.id).delete().then(() => toast('Kartu dihapus')).catch(x => toast('Gagal: ' + x.message)); } }, 'Hapus'));
        }) : [h('p', { class: 'hint' }, 'Belum ada kartu. Tambahkan karakter di atas.')]));
    }
    drawList();
    const off = sub(() => { if (!wrap.isConnected) return off(); drawList(); });

    wrap.append(
      h('h3', { class: 'lbs' }, 'Tambah karakter kartu'),
      h('p', { class: 'hint' }, 'Gambar rasio 5:7 (potret) paling pas. Tanpa gambar, kartu tampil dengan pola bawaan.'),
      prev, file, h('button', { type: 'button', class: 'btn wide', onclick: () => file.click() }, 'Pilih gambar karakter'),
      h('label', {}, 'Nama', nameIn), h('label', {}, 'Seri / anime', seriesIn),
      h('label', {}, 'Rarity'), rar,
      h('label', { class: 'gx-chk' }, upBox, 'Kartu unggulan (peluang ' + UP_WEIGHT + 'x di rarity-nya)'),
      add,
      h('h3', { class: 'lbs' }, 'Ekonomi: tiket, koin, pendapatan kartu'), eco, saveEco, resetEco,
      h('h3', { class: 'lbs' }, 'Pool item untuk gacha item'),
      h('p', { class: 'hint' }, 'Pilih border / efek profil dari Shop yang bisa keluar di gacha item dan tentukan rarity-nya. "tidak ikut" = tidak masuk gacha.'), poolBox, savePool,
      h('h3', { class: 'lbs' }, 'Uji animasi (tanpa tiket)'),
      h('div', { class: 'tabs' }, ...RARITY_IDS.map(id => h('button', { type: 'button', class: 'btn sm', onclick: () => preview(id) }, id)), h('button', { type: 'button', class: 'btn sm', onclick: () => preview('SSS+', TEN) }, '10x')),
      list);
    return wrap;
  }

  return { start, banner, openPage, openInfo, openCollection, adminCards, pull, preview, sub, pool: () => pool };
}
