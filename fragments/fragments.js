// Fragment, Shop, dan Profil Stream.
//   dompet        : fragments/{uid}                  (dibaca semua anggota, ditulis pemilik dalam batas rules)
//   barang dibeli : users/{uid}/inventory/{kind_id}  (dibuat sekali, tanpa refund)
//   profil stream : streamProfiles/{uid}             (bio + border + efek yang dipasang; terpisah dari profil publik)
//   harga         : config/shop                      (diatur founder di Panel Founder -> Shop)
// Aturan Firestore-nya ada di firestore.txt (blok "Fragment").
import {
  WATCH_SEC, WATCH_DAY_CAP, COMIC_DAY_CAP, COMIC_REWARD, COMIC_MIN_GAP, KINDS, DEFAULT_PRICE, NOT_FOR_SALE,
  itemKey, emptyWallet, readWallet, earnWatch, earnComic, priceOf, forSale, cleanPrices, buildCatalog,
  canBuy, spend, isFree, cleanProfile, fmt, watchLeft, comicLeft, dailyStatus, claimDaily, DAILY_REWARDS, isUnlocked
} from './model.mjs';
import { fmtDuration } from '../lib/anime-watch.mjs';

export const BANNER_GIF = '/stream/fragment-banner.gif';
export const BANNER_STILL = '/stream/fragment-banner-still.png';

export function createFragments(ctx) {
  const { h, db, ts, state, toast, sheet, ask } = ctx;
  // Katalog dibangun ulang saat founder menambah/menghapus barang kustom (ctx.frames / ctx.fx diubah di tempat oleh chat.js).
  // Array `catalog` dan Map `byKey` dipertahankan identitasnya supaya referensi lama tetap valid.
  let owned = new Set();
  const catalog = [], byKey = new Map();
  function refreshCatalog() {
    const next = buildCatalog(ctx.frames, ctx.fx, ctx.plates);
    catalog.length = 0; catalog.push(...next);
    byKey.clear(); next.forEach(i => byKey.set(i.key, i));
    owned = new Set([...owned].filter(k => byKey.has(k)));
  }
  // Founder: semua border dan efek otomatis terbuka tanpa beli.
  const isFounder = () => !!(ctx.isFounder && ctx.isFounder());
  const unlocked = (kind, id) => isUnlocked(owned, kind, id, isFounder());
  const me = () => state().uid;
  const wallets = uid => db.collection('fragments').doc(uid);
  const inventory = uid => db.collection('users').doc(uid).collection('inventory');
  const profiles = uid => db.collection('streamProfiles').doc(uid);

  let wallet = emptyWallet(), walletReady = false, shop = {}, mineRaw = {};
  let invRaw = [];
  const subs = new Set();
  const emit = () => subs.forEach(fn => { try { fn(); } catch { /* satu tampilan rusak tidak boleh menghentikan yang lain */ } });
  const sub = fn => { subs.add(fn); return () => subs.delete(fn); };
  let started = false;

  // ---------- berlangganan data milik sendiri ----------
  function start() {
    if (started || !me()) return; started = true;
    const uid = me(); refreshCatalog();
    wallets(uid).onSnapshot(s => {
      if (!s.exists) { wallets(uid).set({ ...emptyWallet(), at: ts() }).catch(() => {}); return; }
      wallet = readWallet(s.data()); walletReady = true; emit(); syncTop();
    }, () => {});
    db.doc('config/shop').onSnapshot(s => { shop = s.exists ? s.data() : {}; emit(); }, () => {});
    inventory(uid).onSnapshot(s => { invRaw = s.docs.map(d => d.id); owned = new Set(invRaw.filter(k => byKey.has(k))); emit(); }, () => {});
    profiles(uid).onSnapshot(s => { mineRaw = s.exists ? s.data() : {}; emit(); }, () => {});
  }
  // saldo publik untuk leaderboard Tajir (fragmentTop/{uid}); rules mencocokkan angkanya dengan dompet asli, jadi tidak bisa dipalsukan
  let topSent = null, topTimer = null;
  function syncTop() {
    clearTimeout(topTimer);
    topTimer = setTimeout(() => {
      const uid = me(), bal = wallet.bal;
      if (!uid || !walletReady || topSent === bal) return;
      db.collection('fragmentTop').doc(uid).set({ bal, at: ts() }).then(() => { topSent = bal; }).catch(() => { topSent = null; });
    }, 2500);
  }
  // founder: isi saldo semua member sekali per sesi (yang belum pernah membuka aplikasi sejak fitur ini ada)
  async function backfillTop() {
    if (!isFounder()) return 0;
    try {
      const snap = await db.collection('fragments').limit(200).get(), b = db.batch(); let n = 0;
      snap.forEach(d => { const bal = Number((d.data() || {}).bal); if (Number.isInteger(bal) && bal >= 0 && n < 400) { b.set(db.collection('fragmentTop').doc(d.id), { bal, at: ts() }); n++; } });
      if (n) await b.commit();
      return n;
    } catch (e) { console.warn('Sinkron Top Tajir gagal:', e.message); return 0; }
  }
  // profil yang dipasang disaring ulang tiap kali kepemilikan berubah
  const equipped = () => cleanProfile(mineRaw, owned, isFounder());

  // ---------- dapat fragment ----------
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  function commit(compute) {
    const ref = wallets(me());
    return db.runTransaction(async t => {
      const s = await t.get(ref);
      if (!s.exists) return { gained: 0 };
      const r = compute(readWallet(s.data()), Date.now());
      if (r.gained) t.set(ref, { ...r.wallet, at: ts() });
      return r;
    });
  }
  // Nonton: dipanggil sekali per detik waktu nonton yang terhitung (lihat watchTimer di anime-social.js).
  let pendSec = 0, watchBusy = false, watchRetryAt = 0;
  function watchSecond() {
    if (!walletReady) return;
    pendSec = Math.min(pendSec + 1, WATCH_SEC * 6);
    if (pendSec >= WATCH_SEC && !watchBusy && Date.now() >= watchRetryAt) flushWatch();
  }
  async function flushWatch() {
    watchBusy = true;
    try {
      const r = await commit((w, now) => earnWatch(w, pendSec, now));
      if (r.gained) { pendSec = r.rest; toast('+' + r.gained + ' Fragment dari nonton'); }
      else if (r.rest !== undefined) pendSec = Math.min(r.rest, WATCH_SEC - 1);   // batas harian tercapai: sisa detik dibuang
      else watchRetryAt = Date.now() + 60_000;                                    // dompet belum siap
    } catch { watchRetryAt = Date.now() + 60_000; }
    finally { watchBusy = false; }
  }
  // Komik: satu panggilan per chapter BARU yang selesai dibaca.
  let comicQueue = 0, comicBusy = false, nextComicAt = 0;
  function chapterDone() {
    if (!walletReady) return;
    comicQueue = Math.min(comicQueue + 1, 5);
    kickComic();
  }
  async function kickComic() {
    if (comicBusy) return; comicBusy = true;
    try {
      while (comicQueue > 0) {
        const wait = nextComicAt - Date.now(); if (wait > 0) await sleep(wait);
        const r = await commit((w, now) => earnComic(w, now));
        comicQueue--;
        if (!r.gained) { comicQueue = 0; break; }          // batas harian tercapai: sisanya dibuang
        nextComicAt = Date.now() + (COMIC_MIN_GAP + 2) * 1000;
        toast('+' + r.gained + ' Fragment dari baca komik');
      }
    } catch {
      nextComicAt = Date.now() + 45_000;                    // ditolak (terlalu cepat setelah tulis lain): coba lagi sekali
      if (comicQueue > 0) setTimeout(() => { comicBusy = false; kickComic(); }, 46_000);
      return;
    }
    comicBusy = false;
  }

  // ---------- hadiah harian ----------
  // Muncul sekali per sesi saat tab Stream dibuka dan hadiah hari ini belum diambil.
  let dailyShown = false, dailyBusy = false;
  function maybeDaily() {
    if (dailyShown || !me()) return;
    if (!walletReady) { const off = sub(() => { if (walletReady) { off(); maybeDaily(); } }); return; }
    if (!dailyStatus(wallet, Date.now()).canClaim) return;
    dailyShown = true;
    const st = dailyStatus(wallet, Date.now());
    const days = h('div', { class: 'fdr-days' }, DAILY_REWARDS.map((v, i) => h('div', { class: 'fdr-day' + (i + 1 < st.streak ? ' done' : '') + (i + 1 === st.streak ? ' now' : '') + (i === 6 ? ' big' : '') },
      h('small', {}, 'Hari ' + (i + 1)), gem(), h('b', {}, '+' + v))));
    const btn = h('button', { type: 'button', class: 'btn pri wide', onclick: async () => {
      if (dailyBusy) return; dailyBusy = true; btn.disabled = true;
      try {
        const r = await commit((w, now) => claimDaily(w, now));
        if (r.gained) { toast('+' + r.gained + ' Fragment hadiah harian'); ctx.closeSheet(); }
        else { toast('Hadiah hari ini sudah diambil'); ctx.closeSheet(); }
      } catch (e) { toast('Klaim gagal: ' + (e.message || e)); btn.disabled = false; }
      finally { dailyBusy = false; }
    } }, 'Klaim +' + st.reward + ' Fragment');
    sheet(h('div', { class: 'fdr' },
      h('div', { class: 'fdr-top' }, gem('pulse big'), h('h2', { class: 't' }, 'Hadiah Harian'),
        h('p', { class: 'hint' }, st.streak > 1 ? 'Hari ke-' + st.streak + ' berturut-turut. Jangan putus ya!' : 'Masuk tiap hari untuk hadiah yang makin besar.')),
      days, btn, h('button', { type: 'button', class: 'btn wide', onclick: () => ctx.closeSheet() }, 'Nanti saja')));
  }

  // ---------- beli dan pasang ----------
  const priceFor = item => priceOf(shop, item.kind, item.id);
  // quick = true: dari tombol Beli di Shop, langsung dibeli tanpa dialog konfirmasi.
  async function buy(item, quick = false) {
    const price = priceFor(item);
    if (!forSale(price)) return toast('Barang ini tidak dijual');
    if (unlocked(item.kind, item.id)) return toast('Sudah terbuka');
    if (!canBuy(wallet, price)) return toast('Fragment belum cukup. Kurang ' + (price - wallet.bal));
    const free = isFree(price);
    if (!quick && !await ask(free ? 'Ambil ' + item.name + ' GRATIS?' : 'Beli ' + item.name + ' seharga ' + price + ' fragment?', free ? 'Ambil' : 'Beli')) return false;
    const uid = me();
    try {
      await db.runTransaction(async t => {
        const wref = wallets(uid), iref = inventory(uid).doc(item.key);
        const [ws, is] = await Promise.all([t.get(wref), t.get(iref)]);
        if (is.exists) throw Error('Sudah dimiliki');
        // Barang gratis: dompet tidak ditulis sama sekali (rules mewajibkan spent naik untuk tulis dompet), hanya inventory.
        if (!free) {
          const nw = spend(readWallet(ws.exists ? ws.data() : null), price);
          if (!nw) throw Error('Fragment tidak cukup');
          t.set(wref, { ...nw, at: ts() });
        } else if (!ws.exists) throw Error('Dompet belum siap, coba lagi sebentar');
        t.set(iref, { kind: item.kind, id: item.id, price, at: ts() });
      });
      toast(free ? item.name + ' gratis, ditambahkan ke koleksimu' : item.name + ' ditambahkan ke koleksimu');
      return true;
    } catch (e) { toast('Pembelian gagal: ' + (e.message || e)); return false; }
  }
  async function saveProfile(patch) {
    const next = cleanProfile({ ...equipped(), ...patch }, owned, isFounder());
    try { await profiles(me()).set({ ...next, at: ts() }); mineRaw = next; emit(); return true; }
    catch (e) { toast('Profil stream gagal disimpan: ' + (e.message || e)); return false; }
  }

  // ---------- potongan tampilan ----------
  const gem = (cls = '') => h('i', { class: 'fr-gem ' + cls, 'aria-hidden': 'true' });
  const priceChip = item => {
    const p = priceFor(item);
    return !forSale(p) ? h('span', { class: 'fr-price off' }, 'Tidak dijual') : isFree(p) ? h('span', { class: 'fr-price free' }, 'FREE') : h('span', { class: 'fr-price' }, gem(), fmt(p));
  };
  const stat = (label, val) => h('div', { class: 'pfs' }, h('b', {}, val), h('small', {}, label));

  // Banner GIF di atas tab Stream. Angka di pojok kanan atas menimpa angka bawaan gambar dengan saldo asli.
  function banner() {
    const num = h('b', {}, 'X' + fmt(wallet.bal));
    const pill = h('span', { class: 'fgb-pill', role: 'status', 'aria-label': 'Fragment kamu' }, gem('pulse'), num);
    const img = h('img', { src: BANNER_GIF, alt: 'Kumpulkan Fragment. Beli profile effect dan barang lain di Shop.', width: 640, height: 360, decoding: 'async', draggable: 'false' });
    const pic = h('picture', {}, h('source', { media: '(prefers-reduced-motion: reduce)', srcset: BANNER_STILL }), img);
    const main = h('button', { type: 'button', class: 'fgb-main', 'aria-label': 'Buka Shop Fragment', onclick: () => openProfile(me(), 'shop') }, pic, pill);
    const info = h('span', { class: 'fgb-hint' });
    const paint = () => {
      num.textContent = 'X' + fmt(wallet.bal);
      info.textContent = 'Nonton ' + Math.round(WATCH_SEC / 60) + ' menit = 1 fragment · Baca 1 chapter = ' + COMIC_REWARD;
    };
    const root = h('section', { class: 'fgb', 'aria-label': 'Fragment' }, main,
      h('div', { class: 'fgb-row' },
        h('button', { type: 'button', class: 'btn sm', onclick: () => openProfile(me(), 'profil') }, 'Profil Stream'),
        h('button', { type: 'button', class: 'btn sm pri', onclick: () => openProfile(me(), 'shop') }, 'Shop'),
        info));
    paint();
    const off = sub(() => { if (!root.isConnected) return off(); paint(); });
    setTimeout(maybeDaily, 600);
    return root;
  }

  // Kartu profil stream (dipakai untuk diri sendiri dan orang lain).
  function card(uid, d) {
    const u = (ctx.users() || {})[uid] || {}, name = u.name || 'Anggota', w = d.wallet, p = d.profile;
    const fxo = p.fx ? ctx.fxOverlay({ profileEffect: p.fx, profileEffectOpacity: p.fxo }) : null;
    return h('div', { class: 'pf pf-clean fr-pf' + (fxo ? ' has-fx' : '') },
      h('div', { class: 'pf-b fr-cover' }),
      h('div', { class: 'pf-a' }, ctx.avatarFramed(uid, name, 96, p.frame)),
      h('h2', { class: 'profile-tag-heading' }, ctx.tag(uid)),
      h('div', { class: 'pf-chips' }, h('span', { class: 'fr-chip' }, gem(), 'PROFIL STREAM')),
      h('p', { class: 'pf-bio' + (p.bio ? '' : ' empty') }, p.bio || 'Belum ada bio stream'),
      h('div', { class: 'pf-stats' }, stat('Fragment', fmt(w.bal)), stat('Chapter', fmt(w.ch)), stat('Nonton', d.watch ? fmtDuration(d.watch) : '0m')),
      fxo);
  }

  async function loadOther(uid) {
    const [ws, ps, st] = await Promise.all([wallets(uid).get(), profiles(uid).get(), db.collection('watchStats').doc(uid).get().catch(() => null)]);
    // Profil orang lain: pemilik barang tidak bisa dibaca, jadi pasangan yang tersimpan dipercaya (rules sudah menjaganya).
    const raw = ps.exists ? ps.data() : {};
    const ok = (kind, id) => (kind === 'frame' ? ctx.frames : ctx.fx).some(x => x.id === id) ? id : '';
    const profile = { bio: String(raw.bio || '').slice(0, 120), frame: ok('frame', raw.frame), fx: ok('fx', raw.fx), fxo: typeof raw.fxo === 'number' ? raw.fxo : 1 };
    return { wallet: readWallet(ws.exists ? ws.data() : null), profile, watch: st && st.exists ? Number(st.data().sec) || 0 : 0 };
  }

  // ---------- sheet: Profil Stream + Shop ----------
  let watchSec = 0;
  function openProfile(uid = me(), tab = 'profil') {
    if (!uid) return;
    const mineView = uid === me();
    const body = h('div', { class: 'fr-body' });
    const head = h('div', { class: 'tabs fr-tabs' });
    let cur = mineView ? tab : 'profil', other = null, off = null, filter = 'all';
    const setTab = t => { cur = t; draw(); };

    const tabs = () => head.replaceChildren(...[['profil', 'Profil Stream'], ['shop', 'Shop']].map(([k, n]) =>
      h('button', { type: 'button', class: 'btn sm' + (cur === k ? ' on' : ''), onclick: () => setTab(k) }, n)));

    function profileTab() {
      const p = equipped();
      const bio = h('input', { value: p.bio, maxlength: 120, placeholder: 'Bio khusus profil stream', 'aria-label': 'Bio stream' });
      const frameOwned = catalog.filter(i => i.kind === 'frame' && unlocked(i.kind, i.id)), fxOwned = catalog.filter(i => i.kind === 'fx' && unlocked(i.kind, i.id));
      const eq = it => h('button', { type: 'button', class: 'frb' + (it.on ? ' on' : ''), onclick: () => saveProfile({ [it.kind]: it.on ? '' : it.id }) },
        it.kind === 'frame' ? h('img', { src: it.img, alt: '' }) : h('span', { class: 'fr-fxth' }, h('img', { src: it.img, alt: '' })), it.name);
      const slider = p.fx ? h('label', {}, 'Intensitas efek', h('input', { type: 'range', min: 0, max: 100, value: Math.round(p.fxo * 100), onchange: e => saveProfile({ fxo: e.target.value / 100 }) })) : null;
      return [
        card(uid, { wallet, profile: p, watch: watchSec }),
        h('div', { class: 'fr-stats2' },
          h('span', {}, 'Total didapat ', h('b', {}, fmt(wallet.earned))), h('span', {}, 'Terpakai ', h('b', {}, fmt(wallet.spent)))),
        h('p', { class: 'hint' }, 'Hari ini: nonton ' + (WATCH_DAY_CAP - watchLeft(wallet, Date.now())) + '/' + WATCH_DAY_CAP + ' · komik ' + (COMIC_DAY_CAP - comicLeft(wallet, Date.now())) + '/' + COMIC_DAY_CAP + ' fragment.'),
        h('label', {}, 'Bio stream', bio),
        h('button', { type: 'button', class: 'btn pri wide', onclick: async () => { if (await saveProfile({ bio: bio.value })) toast('Profil stream disimpan'); } }, 'Simpan bio'),
        h('h3', { class: 'lbs' }, 'Border dipasang'),
        frameOwned.length ? h('div', { class: 'frg' }, frameOwned.map(i => eq({ ...i, on: p.frame === i.id }))) : h('p', { class: 'hint' }, 'Belum punya border. Beli di Shop.'),
        h('h3', { class: 'lbs' }, 'Efek profil dipasang'),
        fxOwned.length ? h('div', { class: 'frg' }, fxOwned.map(i => eq({ ...i, on: p.fx === i.id }))) : h('p', { class: 'hint' }, 'Belum punya efek profil. Beli di Shop.'),
        slider
      ];
    }

    function shopTab() {
      const chips = h('div', { class: 'tabs' }, [['all', 'Semua'], ...KINDS.map(k => [k.id, k.label])].map(([k, n]) =>
        h('button', { type: 'button', class: 'btn sm' + (filter === k ? ' on' : ''), onclick: () => { filter = k; draw(); } }, n)));
      const p = equipped();
      const items = catalog.filter(i => (filter === 'all' || i.kind === filter) && (forSale(priceFor(i)) || unlocked(i.kind, i.id)));
      const tile = it => {
        const plate = it.kind === 'plate';
        const has = unlocked(it.kind, it.id), on = plate ? ctx.plateOn(it.id) : it.kind === 'frame' ? p.frame === it.id : p.fx === it.id, price = priceFor(it);
        const thumb = plate
          ? h('span', { class: 'fr-th plate' }, h('span', { class: 'np-th', style: it.img ? 'background-image:url("' + String(it.img).replace(/["\\\n\r]/g, '') + '")' : '' }))
          : it.kind === 'frame'
            ? h('span', { class: 'fr-th frame' }, ctx.avatarFramed(me(), (ctx.users()[me()] || {}).name || 'Aku', 64, it.id))
            : h('span', { class: 'fr-th fx' }, h('img', { src: it.img, alt: '', loading: 'lazy', decoding: 'async' }));
        const act = has
          ? h('button', { type: 'button', class: 'btn sm' + (on ? '' : ' pri'), onclick: async () => { if (plate) { await ctx.setPlate(on ? '' : it.id); draw(); } else saveProfile({ [it.kind]: on ? '' : it.id }); } }, on ? 'Lepas' : 'Pasang')
          : h('button', { type: 'button', class: 'btn sm pri', disabled: !canBuy(wallet, price), onclick: async () => { if (await buy(it, true)) draw(); } }, isFree(price) ? 'Ambil' : 'Beli');
        return h('div', { class: 'fr-it' + (on ? ' on' : '') + (!has && isFree(price) ? ' is-free' : '') }, !has && isFree(price) ? h('span', { class: 'fr-free-tag' }, 'FREE') : null, thumb,
          h('b', {}, it.name), has ? h('span', { class: 'fr-price own' }, on ? 'Dipakai' : (isFounder() ? 'Terbuka (founder)' : 'Dimiliki')) : priceChip(it), act);
      };
      return [
        h('div', { class: 'fr-bal' }, h('span', {}, 'Fragment kamu'), h('b', {}, gem('pulse'), fmt(wallet.bal))),
        chips,
        items.length ? h('div', { class: 'fr-grid' }, items.map(tile)) : h('p', { class: 'hint' }, 'Belum ada barang di Shop.'),
        h('p', { class: 'hint' }, 'Barang yang dibeli dipakai di Profil Stream. Pembelian tidak bisa dibatalkan.')
      ];
    }

    function draw() {
      tabs();
      if (!mineView) { body.replaceChildren(other ? card(uid, other) : h('p', { class: 'hint' }, 'Memuat…')); return; }
      body.replaceChildren(...(cur === 'shop' ? shopTab() : profileTab()).filter(Boolean));
    }

    sheet(h('div', { class: 'fr-sheet' }, h('h2', { class: 't' }, mineView ? 'Fragment' : 'Profil Stream'), mineView ? head : null, body), true);
    draw();
    if (mineView) {
      db.collection('watchStats').doc(uid).get().then(s => { watchSec = s.exists ? Number(s.data().sec) || 0 : 0; if (body.isConnected && cur === 'profil') draw(); }).catch(() => {});
      off = sub(() => { if (!body.isConnected) return off(); draw(); });
    } else {
      loadOther(uid).then(d => { other = d; if (body.isConnected) draw(); }).catch(() => body.replaceChildren(h('p', { class: 'hint' }, 'Profil stream gagal dimuat.')));
    }
  }

  // ---------- Panel Founder ----------
  // Tab "Shop": atur harga tiap barang. Kosong = harga bawaan, "x" = tidak dijual.
  function adminShop(onSaved) {
    const rows = [], inputs = new Map();
    const saved = (shop && shop.prices) || {};
    for (const k of KINDS) {
      rows.push(h('h3', { class: 'lbs' }, k.label + ' (bawaan ' + DEFAULT_PRICE[k.id] + ')'));
      for (const it of catalog.filter(i => i.kind === k.id)) {
        const cur = saved[it.key];
        const inp = h('input', { class: 'fr-pin', inputmode: 'numeric', placeholder: String(DEFAULT_PRICE[it.kind]), value: cur === undefined ? '' : (cur === NOT_FOR_SALE ? 'x' : String(cur)), 'aria-label': 'Harga ' + it.name });
        inputs.set(it.key, inp);
        const tag = h('span', { class: 'fr-free-tag in' }, 'FREE');
        const paintTag = () => { const v = inp.value.trim().toLowerCase(); tag.hidden = !(v === '0' || v === 'free' || v === 'gratis'); };
        inp.addEventListener('input', paintTag); paintTag();
        rows.push(h('div', { class: 'row fr-prow' },
          h('span', { class: 'fr-pth' }, h('img', { src: it.img, alt: '', loading: 'lazy' })),
          h('span', { class: 'nm' }, it.name, tag), inp,
          h('button', { type: 'button', class: 'btn sm', title: 'Jadikan gratis', onclick: () => { inp.value = '0'; paintTag(); } }, 'Free')));
      }
    }
    const save = h('button', { type: 'button', class: 'btn pri wide', onclick: async () => {
      const raw = {}; inputs.forEach((el, key) => { raw[key] = el.value.trim(); });
      const prices = cleanPrices(raw, catalog);
      try { await db.doc('config/shop').set({ prices, at: ts() }); toast('Harga Shop disimpan'); onSaved && onSaved(); }
      catch (e) { toast('Harga gagal disimpan: ' + e.message); }
    } }, 'Simpan harga');
    return h('div', {}, h('p', { class: 'hint' }, 'Kosongkan kolom untuk memakai harga bawaan. Isi "x" supaya barang tidak dijual (yang sudah dibeli tetap dimiliki). Harga berlaku langsung untuk semua anggota.'), ...rows, save);
  }
  // Beri / kurangi fragment anggota (founder).
  function grant(uid, name) {
    const n = h('input', { type: 'number', step: '1', value: '100', min: '-100000', max: '100000' });
    sheet(h('div', {}, h('h2', { class: 't' }, 'Fragment — ' + (name || 'Anggota')), h('label', {}, 'Jumlah (negatif = kurangi)', n),
      h('button', { type: 'button', class: 'btn pri wide', onclick: async () => {
        const d = Math.trunc(Number(n.value)); if (!Number.isInteger(d) || d === 0) return toast('Isi jumlah');
        try {
          await db.runTransaction(async t => {
            const ref = wallets(uid), s = await t.get(ref), w = readWallet(s.exists ? s.data() : null);
            const bal = Math.max(0, w.bal + d), earned = w.earned + (bal - w.bal);
            t.set(ref, { ...w, bal, earned, at: ts() });
          });
          toast('Fragment diperbarui'); ctx.closeSheet();
        } catch (e) { toast('Gagal: ' + e.message); }
      } }, 'Simpan')));
  }

  // dipanggil chat.js setelah daftar barang kustom (customItems) berubah
  function itemsChanged() { refreshCatalog(); owned = new Set(invRaw.filter(k => byKey.has(k))); emit(); }
  const findItem = (kind, id) => byKey.get(kind + '_' + id) || null;
  return {
    start, banner, openProfile, watchSecond, chapterDone, adminShop, grant, backfillTop, balance: () => wallet.bal, wallet: () => ({ ...wallet }), sub, catalog,
    // kunci border/efek
    unlocked, isFounder, itemsChanged, findItem,
    owns: (kind, id) => owned.has(itemKey(kind, id)),   // benar-benar dimiliki (founder tidak otomatis), dipakai gacha item
    price: (kind, id) => { const it = findItem(kind, id); return it ? priceFor(it) : DEFAULT_PRICE[kind]; },
    forSale: (kind, id) => { const it = findItem(kind, id); return !it || forSale(priceFor(it)); },
    canAfford: (kind, id) => { const it = findItem(kind, id); return !!it && canBuy(wallet, priceFor(it)); },
    buyItem: async (kind, id, quick = false) => { const it = findItem(kind, id); return it ? buy(it, quick) : false; },
    fmt
  };
}
