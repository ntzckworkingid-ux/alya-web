import { clock, hueOf, isYtId, track } from './model.mjs';
import { PL_MAX, TRACKS_MAX, NAME_MAX, DESC_MAX, makePlaylist, parsePlaylist, toDoc, addTracks, removeTrack, moveTrack, rename, mergePlaylists, sortPlaylists, mosaic, totalDur, durText, queueInsert, queueRemove } from './playlist.mjs';

const P = {
  play: '<path d="M7.5 4.8v14.4a.8.8 0 0 0 1.2.7l11.6-7.2a.8.8 0 0 0 0-1.4L8.7 4.1a.8.8 0 0 0-1.2.7z" fill="currentColor" stroke="none"/>',
  fwd: '<path d="M3.5 5.6v12.8a.7.7 0 0 0 1.1.6l8.2-6.4a.8.8 0 0 0 0-1.2L4.6 5a.7.7 0 0 0-1.1.6zM12 5.6v12.8a.7.7 0 0 0 1.1.6l8.2-6.4a.8.8 0 0 0 0-1.2L13.1 5a.7.7 0 0 0-1.1.6z" fill="currentColor" stroke="none"/>',
  bwd: '<path d="M20.5 5.6v12.8a.7.7 0 0 1-1.1.6l-8.2-6.4a.8.8 0 0 1 0-1.2L19.4 5a.7.7 0 0 1 1.1.6zM12 5.6v12.8a.7.7 0 0 1-1.1.6L2.7 13a.8.8 0 0 1 0-1.2L10.9 5A.7.7 0 0 1 12 5.6z" fill="currentColor" stroke="none"/>',
  x: '<circle cx="12" cy="12" r="9.5" fill="currentColor" stroke="none"/><path d="m8.8 8.8 6.4 6.4M15.2 8.8l-6.4 6.4" style="stroke:var(--bg1)" stroke-width="2"/>',
  pause: '<rect x="6" y="4.5" width="4.2" height="15" rx="1" fill="currentColor" stroke="none"/><rect x="13.8" y="4.5" width="4.2" height="15" rx="1" fill="currentColor" stroke="none"/>',
  next: '<path d="M6 5v14l10-7z" fill="currentColor" stroke="none"/><path d="M19 5v14"/>',
  prev: '<path d="M18 5v14L8 12z" fill="currentColor" stroke="none"/><path d="M5 5v14"/>',
  heart: '<path d="M12 20.5s-8-4.8-8-10.6A4.4 4.4 0 0 1 12 7a4.4 4.4 0 0 1 8 2.9c0 5.8-8 10.6-8 10.6z"/>',
  shuffle: '<path d="M3 7h3.5c5 0 5 10 10 10H21M3 17h3.5c1.6 0 2.7-.8 3.6-2M13.5 9.2C14.4 7.9 15.4 7 17 7h4M18.5 4 21 7l-2.5 3M18.5 14 21 17l-2.5 3"/>',
  repeat: '<path d="M4 11V9a3 3 0 0 1 3-3h13M17 3l3 3-3 3M20 13v2a3 3 0 0 1-3 3H4M7 21l-3-3 3-3"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
  queue: '<path d="M4 6h12M4 11h12M4 16h7M16 14v6l5-3z"/>',
  note: '<path d="M9 18V6l11-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
  more: '<circle cx="5" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.6" fill="currentColor" stroke="none"/>',
  chev: '<path d="m9 5 7 7-7 7"/>',
  quote: '<path d="M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-8l-5 4v-4H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z"/><path d="M8 9.5h8M8 13h5"/>',
  vol0: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/>',
  vol1: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.2 5.8a9 9 0 0 1 0 12.4"/>',
  eq: '<rect x="4" y="9" width="3.4" height="11" rx="1.2" fill="currentColor" stroke="none"/><rect x="10.3" y="4" width="3.4" height="16" rx="1.2" fill="currentColor" stroke="none"/><rect x="16.6" y="12" width="3.4" height="8" rx="1.2" fill="currentColor" stroke="none"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
  plist: '<path d="M4 6h12M4 11h12M4 16h6"/><path d="M19 7v9.5"/><circle cx="17" cy="17" r="2.2"/>',
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6.5H9V21H4a1 1 0 0 1-1-1z"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-12M9 7V4h6v3"/>',
  pen: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  up: '<path d="m6 15 6-6 6 6"/>',
  back: '<path d="m15 5-7 7 7 7"/>',
  addq: '<path d="M4 6h12M4 11h12M4 16h6M17 14v6M14 17h6"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  disc: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.6"/>',
  grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.9" fill="currentColor" stroke="none"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.9" fill="currentColor" stroke="none"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.9" fill="currentColor" stroke="none"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.9" fill="currentColor" stroke="none"/>',
  radio: '<circle cx="12" cy="12" r="2" fill="currentColor" stroke="none"/><path d="M8.3 8.3a5.2 5.2 0 0 0 0 7.4M15.7 8.3a5.2 5.2 0 0 1 0 7.4M5.5 5.5a9.2 9.2 0 0 0 0 13M18.5 5.5a9.2 9.2 0 0 1 0 13"/>',
  lib: '<path d="M8 3.5h8M6 6.2h12"/><rect x="4" y="9" width="16" height="12" rx="2.6" fill="currentColor" stroke="none"/><path d="M14.2 12.6v4.4a1.6 1.6 0 1 1-1-1.5V13z" style="fill:var(--bg1);stroke:none"/>',
  eqp: '<rect x="4" y="15" width="3.4" height="5" rx="1.2" fill="currentColor" stroke="none"/><rect x="10.3" y="15" width="3.4" height="5" rx="1.2" fill="currentColor" stroke="none"/><rect x="16.6" y="15" width="3.4" height="5" rx="1.2" fill="currentColor" stroke="none"/>',
};
const svg = (n, s = 22, w = 2) => { const t = document.createElement('template'); t.innerHTML = `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n]}</svg>`; return t.content.firstChild; };
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* penuh/ditolak */ } } };

const SHELVES = [['Lagu Indonesia hari ini', 'lagu indonesia terpopuler', 'Populer'], ['Opening anime', 'anime opening full', 'Anime'], ['Santai dan fokus', 'lofi chill instrumental', 'Santai']];
const TITLES = { jelajah: 'Beranda', baru: 'Baru', radio: 'Radio', perpus: 'Perpus', cari: 'Cari', playlists: 'Playlist', favorit: 'Favorit', terakhir: 'Terakhir Diputar' };
/* Navigasi bawah ala GemaMusic: Beranda, Baru, Radio, Perpus, Cari */
const NAVS = [['jelajah', 'Beranda', 'home'], ['baru', 'Baru', 'grid'], ['radio', 'Radio', 'radio'], ['perpus', 'Perpus', 'lib'], ['cari', 'Cari', 'search']];
const NAV_OF = { playlists: 'perpus', favorit: 'perpus', terakhir: 'perpus', pl: 'perpus', chart: 'baru' };
const CHARTS = [['ID', 'Indonesia', 355], ['ZZ', 'Global', 215], ['US', 'Amerika Serikat', 225], ['GB', 'Inggris', 270], ['JP', 'Jepang', 335], ['KR', 'Korea Selatan', 195], ['MY', 'Malaysia', 25]];
const STATIONS = [['Hits Indonesia', 'lagu indonesia terpopuler', 355, 'Pop & Hits'], ['Pop Global', 'pop hits global', 215, 'Pop'], ['Anime Radio', 'anime opening full', 285, 'Anime'], ['Lofi Chill', 'lofi chill instrumental', 165, 'Santai'], ['Galau Nonstop', 'lagu galau indonesia', 250, 'Galau'], ['K-Pop Hits', 'kpop hits', 320, 'K-Pop'], ['Rock Klasik', 'classic rock hits', 8, 'Rock'], ['Jazz Santai', 'smooth jazz', 42, 'Jazz'], ['Dangdut Koplo', 'dangdut koplo terbaru', 22, 'Dangdut']];
const GENRES = [['Pop', 'pop hits', 330], ['Hip-Hop', 'hip hop', 30], ['Dangdut', 'dangdut', 20], ['Indie', 'indie indonesia', 150], ['Anime', 'anime opening', 285], ['Lofi', 'lofi chill', 200], ['K-Pop', 'kpop', 310], ['Rock', 'rock', 0], ['Jazz', 'jazz', 45], ['Akustik', 'akustik indonesia', 90], ['Galau', 'lagu galau', 250], ['Religi', 'lagu religi', 120]];
const KIND_VIEW = { album: 'album', artist: 'artist', playlist: 'ytpl' };
const DETAIL = new Set(['pl', 'album', 'ytpl', 'artist', 'chart']);
const arr = v => (Array.isArray(v) ? v : []);
const ctxOf = e => ({ getBoundingClientRect: () => ({ left: e.clientX, right: e.clientX, top: e.clientY, bottom: e.clientY }) });

export function createMusic({ h, db, ts, state, toast, sheet }) {
  const au = new Audio(); au.preload = 'auto';
  const favCol = uid => db.collection('users').doc(uid).collection('musicFavorites');
  const plCol = uid => db.collection('users').doc(uid).collection('musicPlaylists');
  const S = { queue: [], i: -1, pane: 'art', vol: 1, shuffle: false, repeat: 'off', favs: new Map(), favsReady: false, recent: [], full: false, seeking: false, loadingMore: false,
    sim: null, pl: [], plReady: false, plUid: null, plLoading: null, plFail: 0, plWarned: false, edit: false };
  const cache = new Map();
  const heroes = new Set(); // kartu lagu di profil yang sedang terbuka
  let root = null, mini = null, pillEl = null, full = null, timer = 0, favUid = null, inputEl = null, tabsFn = null, sideEl = null, homePl = null, pop = null;
  let nav = { k: 'jelajah' }, hist = [], q = '', sf = 'songs', renderId = 0; // nav = tampilan aktif, hist = tumpukan untuk tombol Kembali
  const IOS = typeof navigator !== 'undefined' && /iPhone|iPad|iPod/.test(navigator.userAgent); // volume audio di iOS tidak bisa diatur lewat JS
  const wide = () => typeof matchMedia === 'function' && matchMedia('(min-width:700px)').matches;
  const cur = () => S.queue[S.i] || null;
  const uid = () => state()?.uid;

  try { S.recent = JSON.parse(store.get('musicRecent') || '[]').map(track).filter(Boolean).slice(0, 20); } catch { S.recent = []; }

  async function call(params) {
    const key = new URLSearchParams(params).toString();
    const hit = cache.get(key);
    if (hit && Date.now() - hit.at < 20 * 60_000) return hit.j;
    const r = await fetch('/api/music?' + key, { credentials: 'same-origin' });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.ok) throw new Error(j.error || 'Gagal memuat musik');
    cache.set(key, { at: Date.now(), j });
    return j;
  }
  const api = async params => arr((await call(params)).items);

  // ---------- favorit (users/{uid}/musicFavorites/{videoId}) ----------
  async function loadFavs() {
    const me = uid(); if (!me || (S.favsReady && favUid === me)) return;
    try {
      const snap = await favCol(me).orderBy('savedAt', 'desc').limit(300).get();
      S.favs = new Map(snap.docs.map(d => [d.id, track(d.data())]).filter(([, t]) => t));
      S.favsReady = true; favUid = me;
    } catch (e) { toast('Favorit musik gagal dimuat'); }
  }
  async function toggleFav(t) {
    const me = uid(); if (!me) return;
    const on = S.favs.has(t.id);
    on ? S.favs.delete(t.id) : S.favs.set(t.id, t); paintAll();
    try {
      if (on) await favCol(me).doc(t.id).delete();
      else await favCol(me).doc(t.id).set({ id: t.id, title: t.title, artist: t.artist, dur: t.dur, image: t.image, savedAt: ts() });
    } catch (e) {
      on ? S.favs.set(t.id, t) : S.favs.delete(t.id); paintAll();
      toast('Gagal menyimpan favorit');
    }
  }
  const isFav = id => S.favs.has(id);

  // ---------- pemutaran ----------
  function load(i, auto = true) {
    const t = S.queue[i]; if (!t) return;
    S.i = i; au.src = '/api/music?action=stream&id=' + t.id; if (S.pane === 'lyrics' && S.full) loadLyrics(t);
    if (auto) au.play().catch(() => {});
    S.recent = [t, ...S.recent.filter(x => x.id !== t.id)].slice(0, 20);
    store.set('musicRecent', JSON.stringify(S.recent));
    mediaSession(t); paintAll(); topUp();
  }
  function playList(list, i = 0) { S.queue = list.slice(); load(i); }
  function next(manual) {
    if (!S.queue.length) return;
    if (S.repeat === 'one' && !manual) { au.currentTime = 0; au.play().catch(() => {}); return; }
    let n = S.shuffle && S.queue.length > 1 ? Math.floor(Math.random() * (S.queue.length - 1)) : S.i + 1;
    if (S.shuffle && n >= S.i) n++;
    if (n >= S.queue.length) { if (S.repeat === 'all') n = 0; else { au.pause(); return; } }
    load(n);
  }
  function prev() {
    if (au.currentTime > 4 || S.i <= 0) { au.currentTime = 0; return; }
    load(S.i - 1);
  }
  // Antrean hampir habis: tambahkan lagu terkait (radio) dari lagu terakhir.
  async function topUp() {
    if (S.loadingMore || S.queue.length - S.i > 2 || S.repeat === 'all') return;
    const last = S.queue[S.queue.length - 1]; if (!last) return;
    S.loadingMore = true;
    try {
      // Lagu YouTube: antrean radio dari YouTube Music. Lagu dari gdstudio (cadangan) tidak punya radio: cari lagu lain dari artis yang sama.
      let list;
      if (isYtId(last.id)) { try { list = await api({ action: 'related', id: last.id }); } catch { list = null; } }
      if (!list || !list.length) { const q = (last.artist.split(',')[0] || last.title).trim(); list = await api({ action: 'search', q }); }
      const more = list.map(track).filter(t => t && !S.queue.some(x => x.id === t.id));
      S.queue.push(...more.slice(0, 20)); if (S.full) paintFull();
    } catch { /* radio opsional */ } finally { S.loadingMore = false; }
  }
  // Lirik: id YouTube lewat id, lagu cadangan (gdstudio) dicari lewat judul + artis.
  async function loadLyrics(t) {
    if (S.ly && S.ly.id === t.id) return;
    S.ly = { id: t.id, state: 'load' }; if (S.full) paintFull();
    let text = '', source = '';
    try {
      const p = isYtId(t.id) ? { action: 'lyrics', id: t.id } : { action: 'lyrics', q: (t.title + ' ' + t.artist).trim().slice(0, 120) };
      const r = await fetch('/api/music?' + new URLSearchParams(p), { credentials: 'same-origin' });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.ok && j.lyrics) { text = j.lyrics; source = j.source || ''; }
    } catch { /* lirik opsional */ }
    S.ly = { id: t.id, state: 'done', text, source };
    if (S.full && cur()?.id === t.id) paintFull();
  }
  function mediaSession(t) {
    if (!('mediaSession' in navigator)) return;
    navigator.mediaSession.metadata = new MediaMetadata({ title: t.title, artist: t.artist, album: t.album || '', artwork: t.image ? [{ src: t.image, sizes: '544x544', type: 'image/jpeg' }] : [] });
    const set = (a, f) => { try { navigator.mediaSession.setActionHandler(a, f); } catch { /* tidak didukung */ } };
    set('play', () => au.play()); set('pause', () => au.pause()); set('previoustrack', prev); set('nexttrack', () => next(true));
    set('seekto', e => { if (e.seekTime != null) au.currentTime = e.seekTime; });
  }
  const toggle = () => { if (!cur()) return; au.paused ? au.play().catch(() => {}) : au.pause(); };

  au.addEventListener('ended', () => next(false));
  au.addEventListener('play', () => paintAll());
  au.addEventListener('pause', () => paintAll());
  au.addEventListener('timeupdate', () => { if (!S.seeking) paintTime(); });
  au.addEventListener('playing', () => { S.fails = 0; });
  // Hasil gdstudio (cadangan) tidak membawa durasi, jadi diisi dari audio begitu metadata terbaca.
  au.addEventListener('durationchange', () => { const t = cur(); if (t && !t.dur && isFinite(au.duration) && au.duration > 0) { t.dur = Math.round(au.duration); paintAll(); } });
  au.addEventListener('error', async () => {
    const t = cur(); let msg = 'Lagu ini tidak bisa diputar';
    if (t) { try { const r = await fetch('/api/music?action=stream&id=' + t.id, { headers: { Range: 'bytes=0-1' } }); if (!r.ok) { const j = await r.json().catch(() => null); msg = (j && j.error) || 'Server membalas ' + r.status; } } catch { /* jaringan */ } }
    toast(msg); S.fails = (S.fails || 0) + 1;
    if (S.fails < 3 && S.i < S.queue.length - 1) setTimeout(() => next(true), 600);
  });

  // ---------- playlist (users/{uid}/musicPlaylists/{id}; cadangan di localStorage supaya tetap jalan sebelum rules dipublish) ----------
  const plKey = () => 'musicPl:' + (uid() || '');
  const tombKey = () => 'musicPlDel:' + (uid() || '');
  const plById = id => S.pl.find(p => p.id === id);
  const plSaveLocal = () => store.set(plKey(), JSON.stringify(S.pl));
  const plTimers = new Map();
  const readTomb = () => { try { const a = JSON.parse(store.get(tombKey()) || '[]'); return Array.isArray(a) ? a : []; } catch { return []; } };
  function plChanged() {
    S.pl = sortPlaylists(S.pl); plSaveLocal(); paintSide(); homePl?.();
    if (root && !q && (nav.k === 'pl' || nav.k === 'playlists')) body();
  }
  async function loadPlaylists() {
    const me = uid(); if (!me) return;
    if (S.plUid !== me) { // ganti akun: mulai dari cadangan lokal akun ini
      try { S.pl = JSON.parse(store.get(plKey()) || '[]').map(p => parsePlaylist(p)).filter(Boolean); } catch { S.pl = []; }
      S.pl = sortPlaylists(S.pl); S.plUid = me; S.plReady = false; paintSide(); homePl?.();
    }
    if (S.plReady) return;
    if (S.plLoading) return S.plLoading;
    if (Date.now() - S.plFail < 60_000) return; // server menolak/offline: jangan ulang terus
    S.plLoading = (async () => {
      try {
        const snap = await plCol(me).orderBy('updatedAt', 'desc').limit(PL_MAX).get();
        const tomb = readTomb(), remote = snap.docs.map(d => parsePlaylist(d.data(), d.id)).filter(p => p && !tomb.includes(p.id));
        S.pl = mergePlaylists(remote, S.pl); S.plReady = true; S.plFail = 0;
        tomb.forEach(id => plCol(me).doc(id).delete().then(() => store.set(tombKey(), JSON.stringify(readTomb().filter(x => x !== id)))).catch(() => {}));
        S.pl.filter(p => p._local).forEach(syncPl); // unggah yang tertunda
      } catch { S.plFail = Date.now(); }
      finally { S.plLoading = null; }
      plSaveLocal(); paintSide(); homePl?.();
    })();
    return S.plLoading;
  }
  function syncPl(p) {
    const me = uid(); if (!me) return;
    clearTimeout(plTimers.get(p.id));
    plTimers.set(p.id, setTimeout(async () => {
      plTimers.delete(p.id);
      const c = plById(p.id); if (!c) return;
      try { await plCol(me).doc(c.id).set(toDoc(c)); c._local = false; S.plFail = 0; plSaveLocal(); }
      catch { c._local = true; plSaveLocal(); if (!S.plWarned) { S.plWarned = true; toast('Playlist tersimpan di perangkat ini, belum tersinkron ke server'); } }
    }, 450));
  }
  function createPlaylist(name, desc, list = []) {
    if (!uid()) { toast('Masuk dulu untuk membuat playlist'); return null; }
    if (S.pl.length >= PL_MAX) { toast('Maksimal ' + PL_MAX + ' playlist'); return null; }
    const p = makePlaylist({ name, desc, tracks: list }); p._local = true;
    S.pl = [p, ...S.pl]; plChanged(); syncPl(p); return p;
  }
  function updatePl(id, fn) {
    const p = plById(id); if (!p) return null;
    const n = fn(p); if (n === p) return p;
    n._local = true; S.pl = S.pl.map(x => (x.id === id ? n : x)); plChanged(); syncPl(n); return n;
  }
  function addToPl(id, list) { let r = null; updatePl(id, p => { r = addTracks(p, list); return r.pl; }); return r; }
  async function deletePl(id) {
    const me = uid(); clearTimeout(plTimers.get(id)); plTimers.delete(id);
    const p = plById(id); S.pl = S.pl.filter(x => x.id !== id);
    if (nav.k === 'pl' && nav.id === id) { hist = []; nav = { k: 'playlists' }; }
    plChanged(); tabsFn?.();
    if (!me || !p) return;
    try { await plCol(me).doc(id).delete(); } catch { if (!p._local) store.set(tombKey(), JSON.stringify([...new Set([...readTomb(), id])])); }
  }

  // ---------- antrean ----------
  function queueAdd(list, next) {
    list = arr(list).filter(Boolean); if (!list.length) return;
    if (!cur()) { playList(list, 0); toast(list.length > 1 ? list.length + ' lagu diputar' : 'Memutar lagu'); return; }
    S.queue = queueInsert(S.queue, S.i, list, next);
    toast(next ? 'Diputar berikutnya' : 'Ditambahkan ke antrean'); if (S.full) paintFull();
  }
  function queueDrop(at) { const r = queueRemove(S.queue, S.i, at); S.queue = r.queue; S.i = r.index; paintFull(); }

  // ---------- tampilan (gaya Apple Music) ----------
  const cover = (t, cls = '') => h('span', { class: 'mu-cv ' + cls, style: `--hue:${hueOf(t.id)}` }, t.image ? h('img', { src: t.image, alt: '', loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer' }) : svg('note', 20, 1.6));
  function plCover(p, cls = '') {
    const imgs = mosaic(p);
    return h('span', { class: 'mu-cv mu-mos ' + cls + (imgs.length === 4 ? ' m4' : ''), style: `--hue:${hueOf(p.id)}` },
      imgs.length ? imgs.map(src => h('img', { src, alt: '', loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer' })) : svg('plist', 22, 1.6));
  }
  const heartBtn = (t, cls = '') => h('button', { type: 'button', class: 'mu-ib mu-heart ' + cls + (isFav(t.id) ? ' on' : ''), 'data-fav': t.id, 'aria-pressed': String(isFav(t.id)), 'aria-label': isFav(t.id) ? 'Hapus dari favorit' : 'Tambah ke favorit', onclick: e => { e.stopPropagation(); toggleFav(t); } }, svg('heart', 20, 1.9));
  const moreBtn = (t, ctx, cls = '') => h('button', { type: 'button', class: 'mu-ib mu-more ' + cls, 'aria-label': 'Opsi lagu', 'aria-haspopup': 'menu', onclick: e => { e.stopPropagation(); trackMenu(t, e.currentTarget, ctx); } }, svg('more', 22, 0));
  function row(t, list, i, o = {}) {
    const on = cur()?.id === t.id, go = () => playList(list, i), ed = o.edit;
    const end = ed
      ? [h('button', { type: 'button', class: 'mu-ib mu-ed', 'aria-label': 'Naikkan', disabled: i === 0, onclick: e => { e.stopPropagation(); ed.move(i, i - 1); } }, svg('up', 18, 2.2)),
        h('button', { type: 'button', class: 'mu-ib mu-ed', 'aria-label': 'Turunkan', disabled: i === list.length - 1, onclick: e => { e.stopPropagation(); ed.move(i, i + 1); } }, svg('down', 18, 2.2)),
        h('button', { type: 'button', class: 'mu-ib mu-ed rm', 'aria-label': 'Hapus dari playlist', onclick: e => { e.stopPropagation(); ed.remove(t); } }, svg('trash', 18, 1.9))]
      : [heartBtn(t), moreBtn(t, o.ctx)];
    return h('div', { class: 'mu-row' + (o.num ? ' num' : '') + (on ? ' on' : '') + (on && !au.paused ? ' mu-pl' : '') + (ed ? ' editing' : ''), role: 'button', tabindex: '0', 'data-id': t.id, onclick: go,
      onkeydown: e => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); go(); } },
      oncontextmenu: e => { e.preventDefault(); trackMenu(t, ctxOf(e), o.ctx, e.currentTarget); } },
      o.num ? h('span', { class: 'mu-no' }, String(i + 1)) : null,
      h('span', { class: 'mu-cvw' }, cover(t), h('span', { class: 'mu-eqi' }, svg('eq', 18, 0), svg('eqp', 18, 0))),
      h('span', { class: 'mu-tx' }, h('b', {}, t.title), h('small', {}, t.artist || 'Artis tidak diketahui')),
      h('span', { class: 'mu-du' }, t.dur ? clock(t.dur) : ''), ...end);
  }
  const card = (t, list, i) => h('button', { type: 'button', class: 'mu-card', 'data-id': t.id, onclick: () => playList(list, i), oncontextmenu: e => { e.preventDefault(); trackMenu(t, ctxOf(e)); } }, cover(t, 'lg'), h('b', {}, t.title), h('small', {}, t.artist));
  const big = (t, list, i, eye) => h('button', { type: 'button', class: 'mu-big', 'data-id': t.id, onclick: () => playList(list, i), oncontextmenu: e => { e.preventDefault(); trackMenu(t, ctxOf(e)); } }, h('span', { class: 'mu-eye' }, eye), h('b', {}, t.title), h('span', { class: 'mu-sub' }, t.artist), cover(t, 'lg'));
  const plCard = p => h('button', { type: 'button', class: 'mu-card', 'data-pl': p.id, onclick: () => goView('pl', { id: p.id }) }, plCover(p, 'lg'), h('b', {}, p.name), h('small', {}, p.tracks.length + ' lagu'));
  const kindCard = c => h('button', { type: 'button', class: 'mu-card ' + c.kind, onclick: () => open({ k: KIND_VIEW[c.kind], b: c.b, title: c.title }) }, cover({ id: c.b, image: c.image }, 'lg' + (c.kind === 'artist' ? ' rd' : '')), h('b', {}, c.title), h('small', {}, c.subtitle || ''));
  const kindBig = c => h('button', { type: 'button', class: 'mu-big', onclick: () => open({ k: KIND_VIEW[c.kind], b: c.b, title: c.title }) }, h('span', { class: 'mu-eye' }, { album: 'ALBUM', artist: 'ARTIS', playlist: 'PLAYLIST' }[c.kind] || ''), h('b', {}, c.title), h('span', { class: 'mu-sub' }, c.subtitle || ''), cover({ id: c.b, image: c.image }, 'lg'));
  const cards = l => arr(l).filter(c => c && c.b && KIND_VIEW[c.kind]);
  const note = (msg, retry, title, label = 'Coba lagi') => h('div', { class: 'mu-note' }, title ? h('b', {}, title) : null, h('p', {}, msg), retry ? h('button', { type: 'button', class: 'mu-link', onclick: retry }, label) : null);
  const skeleton = n => h('div', { class: 'mu-list' }, Array.from({ length: n }, () => h('div', { class: 'mu-row sk' }, h('span', { class: 'mu-cv' }), h('span', { class: 'mu-tx' }, h('b', {}), h('small', {})))));
  const arrow = (rail, d) => h('button', { type: 'button', class: 'mu-ar', 'aria-label': d < 0 ? 'Geser ke kiri' : 'Geser ke kanan', onclick: () => rail.scrollBy({ left: d * rail.clientWidth * 0.85, behavior: 'smooth' }) }, svg(d < 0 ? 'back' : 'chev', 16, 2.6));
  const secHead = (title, go, rail) => h('div', { class: 'mu-sh' },
    go ? h('button', { type: 'button', class: 'mu-sh-b', onclick: go }, h('h3', {}, title), svg('chev', 15, 2.6)) : h('h3', {}, title),
    rail ? h('span', { class: 'mu-ars' }, arrow(rail, -1), arrow(rail, 1)) : null);
  const mark = el => el.querySelectorAll('.mu-sh').forEach((s, i) => s.classList.toggle('nb', i === 0));
  const rail = (l, mk, cls = '') => h('div', { class: 'mu-rail ' + cls }, l.map(mk));
  const playBtn = l => h('button', { type: 'button', class: 'mu-act', disabled: !l.length, onclick: () => { S.shuffle = false; playList(l, 0); } }, svg('play', 18), 'Putar');
  const shuffleBtn = l => h('button', { type: 'button', class: 'mu-act', disabled: !l.length, onclick: () => { S.shuffle = true; playList(l, Math.floor(Math.random() * l.length)); } }, svg('shuffle', 18), 'Acak');
  const iconBtn = (label, ic, fn, on) => h('button', { type: 'button', class: 'mu-ib mu-ab' + (on ? ' on' : ''), 'aria-label': label, title: label, onclick: fn }, svg(ic, 22, ic === 'more' ? 0 : 2));
  const scrollTop = () => { const sc = root?.closest('.wa-panel'); if (sc) sc.scrollTop = 0; };

  // ---------- navigasi ----------
  function sync() { if (inputEl) inputEl.value = q; tabsFn?.(); body(); }
  function goView(k, extra = {}) { nav = { k, ...extra }; hist = []; q = ''; sf = 'songs'; S.edit = false; sync(); scrollTop(); }
  function open(v) { hist.push({ nav, q, sf }); nav = v; q = ''; S.edit = false; sync(); scrollTop(); }
  function back() { const p = hist.pop(); if (!p) return goView('jelajah'); nav = p.nav; q = p.q; sf = p.sf; S.edit = false; sync(); }
  const runSearch = text => { q = text; sf = 'songs'; nav = { k: 'cari' }; hist = []; S.edit = false; sync(); scrollTop(); };

  // ---------- menu dan dialog ----------
  function closePop() { if (!pop) return; const p = pop; pop = null; document.removeEventListener('keydown', p.key, true); p.ov.remove(); try { p.back?.focus({ preventScroll: true }); } catch { /* elemen sudah hilang */ } }
  function openPop(panel, { anchor = null, mode = 'dlg' } = {}) {
    const back = pop ? pop.back : document.activeElement; closePop();
    const ov = h('div', { class: 'mu-pop ' + (mode === 'menu' ? 'mnu' : 'mdl'), onclick: e => { if (e.target === ov) closePop(); } }, panel);
    const key = e => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); closePop(); return; }
      const fs = [...panel.querySelectorAll('button:not([disabled]),input,textarea')].filter(x => x.offsetParent !== null);
      if (!fs.length) return;
      if (e.key === 'Tab') { const a = document.activeElement, i = fs.indexOf(a); if (e.shiftKey && (i <= 0)) { e.preventDefault(); fs[fs.length - 1].focus(); } else if (!e.shiftKey && (i === fs.length - 1 || i < 0)) { e.preventDefault(); fs[0].focus(); } }
      else if (mode === 'menu' && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); const i = fs.indexOf(document.activeElement); fs[(i + (e.key === 'ArrowDown' ? 1 : fs.length - 1)) % fs.length].focus(); }
    };
    document.addEventListener('keydown', key, true);
    pop = { ov, key, back }; document.body.append(ov);
    if (mode === 'menu' && anchor && wide()) { // popover dekat tombol; di HP berupa lembar dari bawah (lewat CSS)
      ov.classList.add('pos');
      const a = anchor.getBoundingClientRect(), w = panel.offsetWidth, hh = panel.offsetHeight, vw = (document.documentElement.clientWidth||window.innerWidth), vh = (document.documentElement.clientHeight||window.innerHeight);
      let left = Math.min(Math.max(8, a.right - w), vw - w - 8), top = a.bottom + 4; if (top + hh > vh - 8) top = Math.max(8, a.top - hh - 4);
      panel.style.left = left + 'px'; panel.style.top = top + 'px';
    }
    return ov;
  }
  function openMenu(anchor, items, head) {
    const list = items.filter(Boolean);
    const panel = h('div', { class: 'mu-menu', role: 'menu' },
      head ? h('div', { class: 'mu-mh' }, cover(head), h('span', { class: 'mu-tx' }, h('b', {}, head.title || head.name), h('small', {}, head.artist || head.sub || ''))) : null,
      list.map(it => h('button', { type: 'button', role: 'menuitem', class: 'mu-mi' + (it.danger ? ' danger' : ''), onclick: () => { closePop(); it.fn(); } }, svg(it.icon, 20, 1.8), h('span', {}, it.label))));
    openPop(panel, { anchor, mode: 'menu' });
    panel.querySelector('.mu-mi')?.focus({ preventScroll: true });
  }
  function trackMenu(t, anchor, ctx = {}) {
    openMenu(anchor, [
      { label: 'Putar Berikutnya', icon: 'queue', fn: () => queueAdd([t], true) },
      { label: 'Putar Terakhir', icon: 'addq', fn: () => queueAdd([t], false) },
      { label: 'Tambah ke Playlist…', icon: 'plist', fn: () => pickPlaylist([t]) },
      { label: isFav(t.id) ? 'Hapus dari Favorit' : 'Tambah ke Favorit', icon: 'heart', fn: () => toggleFav(t) },
      ctx.plId ? { label: 'Hapus dari Playlist', icon: 'trash', danger: true, fn: () => { updatePl(ctx.plId, p => removeTrack(p, t.id)); toast('Dihapus dari playlist'); } } : null,
      isYtId(t.id) ? { label: 'Salin Tautan', icon: 'link', fn: () => copyLink(t) } : null,
    ], t);
  }
  async function copyLink(t) {
    const url = 'https://music.youtube.com/watch?v=' + t.id.slice(3);
    try { await navigator.clipboard.writeText(url); toast('Tautan disalin'); } catch { toast(url); }
  }
  const dlgBtns = (ok, onOk, danger) => h('div', { class: 'mu-dr' }, h('button', { type: 'button', class: 'mu-btn', onclick: closePop }, 'Batal'), h('button', { type: onOk ? 'button' : 'submit', class: 'mu-btn ' + (danger ? 'danger' : 'pri'), onclick: onOk }, ok));
  function formDlg({ title, name = '', desc = '', ok, onOk }) {
    const nm = h('input', { type: 'text', class: 'mu-in', maxlength: NAME_MAX, placeholder: 'Nama playlist', 'aria-label': 'Nama playlist', autocomplete: 'off', enterkeyhint: 'done' });
    const ds = h('textarea', { class: 'mu-in', rows: 3, maxlength: DESC_MAX, placeholder: 'Deskripsi (opsional)', 'aria-label': 'Deskripsi playlist' });
    nm.value = name; ds.value = desc;
    const form = h('form', { class: 'mu-dlg', role: 'dialog', 'aria-label': title, onsubmit: e => { e.preventDefault(); closePop(); onOk(nm.value, ds.value); } }, h('h3', {}, title), nm, ds, dlgBtns(ok));
    openPop(form, { mode: 'dlg' }); nm.focus(); nm.select();
  }
  function confirmDlg({ title, msg, ok, fn }) {
    const d = h('div', { class: 'mu-dlg', role: 'alertdialog', 'aria-label': title }, h('h3', {}, title), msg ? h('p', { class: 'mu-dm' }, msg) : null, dlgBtns(ok, () => { closePop(); fn(); }, true));
    openPop(d, { mode: 'dlg' }); d.querySelector('.mu-btn').focus();
  }
  // Buat playlist baru (opsional langsung berisi lagu).
  function newPlaylistDlg(list = [], after) {
    formDlg({ title: 'Playlist Baru', ok: 'Buat', onOk: (name, desc) => {
      const p = createPlaylist(name, desc, list); if (!p) return;
      toast(list.length ? '“' + p.name + '” dibuat, ' + p.tracks.length + ' lagu ditambahkan' : 'Playlist “' + p.name + '” dibuat');
      after ? after(p) : (list.length ? null : goView('pl', { id: p.id }));
    } });
  }
  function editPlDlg(p) { formDlg({ title: 'Ubah Playlist', name: p.name, desc: p.desc, ok: 'Simpan', onOk: (name, desc) => { updatePl(p.id, x => rename(x, name, desc)); toast('Playlist diperbarui'); } }); }
  function plMenu(p, anchor) {
    openMenu(anchor, [
      { label: 'Putar Berikutnya', icon: 'queue', fn: () => queueAdd(p.tracks, true) },
      { label: 'Putar Terakhir', icon: 'addq', fn: () => queueAdd(p.tracks, false) },
      { label: 'Ubah Nama dan Deskripsi', icon: 'pen', fn: () => editPlDlg(p) },
      { label: 'Hapus Playlist', icon: 'trash', danger: true, fn: () => confirmDlg({ title: 'Hapus “' + p.name + '”?', msg: 'Playlist dan isinya akan dihapus. Lagu aslinya tidak terpengaruh.', ok: 'Hapus', fn: () => { deletePl(p.id); toast('Playlist dihapus'); } }) },
    ], { id: p.id, name: p.name, sub: p.tracks.length + ' lagu', image: mosaic(p)[0] || '' });
  }
  // Dialog "Tambah ke Playlist": satu atau banyak lagu.
  async function pickPlaylist(list) {
    list = arr(list).map(track).filter(Boolean); if (!list.length) return;
    const box = h('div', { class: 'mu-pk-l' });
    const draw = () => box.replaceChildren(
      h('button', { type: 'button', class: 'mu-pk new', onclick: () => { closePop(); newPlaylistDlg(list); } }, h('span', { class: 'mu-cv sm mu-plus' }, svg('plus', 22, 2)), h('span', { class: 'mu-tx' }, h('b', {}, 'Playlist Baru'))),
      ...S.pl.map(p => {
        const has = list.every(t => p.tracks.some(x => x.id === t.id));
        return h('button', { type: 'button', class: 'mu-pk' + (has ? ' has' : ''), onclick: () => {
          const r = addToPl(p.id, list); closePop(); if (!r) return;
          toast(r.added ? (r.added === 1 ? 'Ditambahkan ke “' + p.name + '”' : r.added + ' lagu ditambahkan ke “' + p.name + '”') + (r.dup ? ', ' + r.dup + ' sudah ada' : '') : r.full ? 'Playlist penuh (maks. ' + TRACKS_MAX + ' lagu)' : 'Sudah ada di “' + p.name + '”');
        } }, plCover(p, 'sm'), h('span', { class: 'mu-tx' }, h('b', {}, p.name), h('small', {}, p.tracks.length + ' lagu')), has ? h('span', { class: 'mu-ck', 'aria-label': 'Sudah ada' }, svg('check', 18, 2.6)) : null);
      }));
    const panel = h('div', { class: 'mu-dlg pick', role: 'dialog', 'aria-label': 'Tambah ke Playlist' },
      h('div', { class: 'mu-dh2' }, h('h3', {}, 'Tambah ke Playlist'), h('button', { type: 'button', class: 'mu-ib', 'aria-label': 'Tutup', onclick: closePop }, svg('x', 22, 0))),
      list.length === 1 ? h('p', { class: 'mu-dm' }, list[0].title + (list[0].artist ? ' · ' + list[0].artist : '')) : h('p', { class: 'mu-dm' }, list.length + ' lagu'), box);
    draw(); openPop(panel, { mode: 'dlg' }); panel.querySelector('.mu-pk')?.focus({ preventScroll: true });
    await loadPlaylists(); if (pop && pop.ov.contains(panel)) draw();
  }

  // ---------- halaman ----------
  async function shelf(el, [title, query, eye], k, live) {
    const r = h('div', { class: 'mu-rail' + (k === 0 ? ' big' : '') }), head = secHead(title, () => runSearch(query), r); el.append(head, r);
    try {
      const l = (await api({ action: 'search', q: query })).slice(0, 12); if (!l.length) throw new Error('Hasil kosong');
      if (!live()) return null;
      r.replaceChildren(...l.map((t, i) => k === 0 ? big(t, l, i, eye) : card(t, l, i))); return null;
    } catch (e) { head.remove(); r.remove(); return e.message || 'Gagal memuat'; }
  }
  function homeView(el, live) {
    const recent = h('div', { class: 'mu-box' }), plb = h('div', { class: 'mu-box' }), fav = h('div', { class: 'mu-box' }), wrap = h('div', { class: 'mu-shelf' });
    el.append(recent, plb, fav, wrap);
    if (S.recent.length) { const r = rail(S.recent.slice(0, 12), (t, i) => card(t, S.recent, i)); recent.append(secHead('Dengarkan lagi', () => goView('terakhir'), r), r); }
    homePl = () => { if (!live()) return; plb.replaceChildren(); if (S.pl.length) { const r = rail(S.pl.slice(0, 12), plCard); plb.append(secHead('Playlist-mu', () => goView('playlists'), r), r); } mark(el); };
    homePl(); loadPlaylists();
    loadFavs().then(() => { if (!live() || !S.favs.size) return; const l = [...S.favs.values()].slice(0, 12), r = rail(l, (t, i) => card(t, l, i)); fav.append(secHead('Favoritmu', () => goView('favorit'), r), r); mark(el); });
    Promise.all(SHELVES.map((s, k) => shelf(wrap, s, k, live))).then(errs => { if (!live()) return; if (errs.every(Boolean)) wrap.replaceChildren(note('Musik gagal dimuat: ' + errs[0], body, 'Tidak tersambung')); mark(el); });
    mark(el);
  }
  async function favView(el, live) {
    el.append(skeleton(5)); await loadFavs(); if (!live()) return;
    const l = [...S.favs.values()];
    el.replaceChildren(...(l.length ? [
      h('div', { class: 'mu-acts' }, playBtn(l), shuffleBtn(l)),
      h('p', { class: 'mu-count' }, l.length + ' lagu'),
      h('div', { class: 'mu-list' }, l.map((t, i) => row(t, l, i)))]
      : [note('Ketuk ikon hati di lagu mana pun, nanti tampil di sini dan di profilmu.', null, 'Belum ada favorit')]));
  }
  async function plLibrary(el, live) {
    const box = h('div');
    el.append(h('div', { class: 'mu-acts one' }, h('button', { type: 'button', class: 'mu-act', onclick: () => newPlaylistDlg() }, svg('plus', 18, 2.2), 'Playlist Baru')), box);
    const draw = () => { if (live()) box.replaceChildren(S.pl.length ? h('div', { class: 'mu-grid' }, S.pl.map(plCard)) : note('Kumpulkan lagu favoritmu dalam satu tempat. Tambahkan lagu lewat tombol ⋯ di lagu mana pun.', () => newPlaylistDlg(), 'Belum ada playlist', 'Buat playlist pertama')); };
    draw(); await loadPlaylists(); draw();
  }
  async function searchView(el, live) {
    const chips = h('div', { class: 'mu-chips', role: 'tablist', 'aria-label': 'Jenis hasil' }, [['songs', 'Lagu'], ['albums', 'Album'], ['artists', 'Artis'], ['playlists', 'Playlist']].map(([k, n]) =>
      h('button', { type: 'button', role: 'tab', class: 'mu-chip' + (sf === k ? ' on' : ''), 'aria-selected': String(sf === k), onclick: () => { sf = k; body(); } }, n)));
    const out = h('div'); el.append(chips, out); out.append(skeleton(7));
    try {
      if (sf === 'songs') {
        const l = await api({ action: 'search', q }); if (!live()) return;
        out.replaceChildren(l.length ? h('div', { class: 'mu-list' }, l.map((t, i) => row(t, l, i))) : note('Coba kata kunci lain atau periksa ejaannya.', null, 'Tidak ada hasil untuk "' + q + '"'));
      } else {
        const l = cards(await api({ action: 'search', q, filter: sf })); if (!live()) return;
        out.replaceChildren(l.length ? h('div', { class: 'mu-grid' }, l.map(kindCard)) : note('Tidak ada ' + { albums: 'album', artists: 'artis', playlists: 'playlist' }[sf] + ' untuk "' + q + '". Jenis ini hanya tersedia dari YouTube Music.', null, 'Tidak ada hasil'));
      }
    } catch (e) { if (live()) out.replaceChildren(note(e.message, body, 'Pencarian gagal')); }
  }
  // Kepala halaman detail: sampul, judul, tombol.
  const hero = ({ img, eye, title, sub, desc, id }, acts) => h('div', { class: 'mu-dh', style: `--hue:${hueOf(String(id || title || 'x'))}` }, h('div', { class: 'mu-dcv' }, img),
    h('div', { class: 'mu-di' }, h('small', { class: 'mu-eye' }, eye), h('h2', {}, title), sub ? h('p', { class: 'mu-dsub' }, sub) : null, desc ? h('p', { class: 'mu-ddesc' }, desc) : null, acts));
  const trackList = (l, ctx, edit, num) => h('div', { class: 'mu-list one' }, l.map((t, i) => row(t, l, i, { ctx, edit, num })));
  const subOf = l => l.length + ' lagu' + (totalDur(l) ? ' • ' + durText(totalDur(l)) : '');
  function plDetail(p) {
    const l = p.tracks, ctx = { plId: p.id };
    const edit = S.edit ? { move: (a, b) => updatePl(p.id, x => moveTrack(x, a, b)), remove: t => { updatePl(p.id, x => removeTrack(x, t.id)); toast('Dihapus dari playlist'); } } : null;
    const acts = h('div', { class: 'mu-acts dh' }, playBtn(l), shuffleBtn(l), l.length ? iconBtn(S.edit ? 'Selesai mengubah urutan' : 'Ubah urutan', S.edit ? 'check' : 'pen', () => { S.edit = !S.edit; body(); }, S.edit) : null, iconBtn('Opsi playlist', 'more', e => plMenu(p, e.currentTarget)));
    return [hero({ id: p.id, img: plCover(p, 'xl2'), eye: 'Playlist', title: p.name, sub: subOf(l), desc: p.desc }, acts),
      l.length ? trackList(l, ctx, edit) : note('Cari lagu, lalu ketuk ⋯ di lagunya dan pilih “Tambah ke Playlist”.', () => { inputEl?.focus(); }, 'Playlist masih kosong', 'Cari lagu')];
  }
  async function detailView(el, live) {
    el.append(skeleton(6));
    try {
      let out;
      if (nav.k === 'pl') {
        await loadPlaylists(); if (!live()) return;
        const p = plById(nav.id);
        out = p ? plDetail(p) : [note('Playlist ini sudah dihapus.', () => goView('playlists'), 'Tidak ditemukan', 'Ke Playlist')];
      } else if (nav.k === 'chart') {
        const j = await call({ action: 'charts', country: nav.cc }); if (!live()) return;
        const l = arr(j.songs).map(track).filter(Boolean).slice(0, 100);
        const acts = h('div', { class: 'mu-acts dh' }, playBtn(l), shuffleBtn(l), l.length ? iconBtn('Tambah semua ke playlist', 'plus', () => pickPlaylist(l)) : null);
        out = [hero({ id: 'chart' + nav.cc, img: chartArt(nav.cc, nav.name, nav.hue, 'xl2'), eye: 'Peringkat', title: nav.title, sub: l.length ? l.length + ' lagu • Diperbarui berkala' : '', desc: 'Lagu-lagu yang paling sering diputar di ' + nav.name + '. Daftar ini diperbarui secara berkala.' }, acts),
          l.length ? trackList(l, undefined, null, true) : note('Peringkat belum tersedia saat ini.', null, 'Kosong')];
      } else if (nav.k === 'album' || nav.k === 'ytpl') {
        const j = await call({ action: nav.k === 'album' ? 'album' : 'playlist', b: nav.b }); if (!live()) return;
        const a = (nav.k === 'album' ? j.album : j.playlist) || {}, l = arr(a.items).map(track).filter(Boolean).map(t => ({ ...t, image: t.image || a.image || '' }));
        const acts = h('div', { class: 'mu-acts dh' }, playBtn(l), shuffleBtn(l), l.length ? iconBtn('Tambah semua ke playlist', 'plus', () => pickPlaylist(l)) : null, l.length ? iconBtn('Putar terakhir', 'addq', () => queueAdd(l, false)) : null);
        out = [hero({ id: nav.b, img: cover({ id: nav.b, image: a.image }, 'xl2'), eye: nav.k === 'album' ? 'Album' : 'Playlist', title: a.title || nav.title || '', sub: [a.subtitle || a.artists, l.length ? subOf(l) : ''].filter(Boolean).join(' • '), desc: (a.description || '').slice(0, 280) }, acts),
          l.length ? trackList(l, undefined, null, true) : note('Isi ini tidak punya lagu yang bisa diputar.', null, 'Kosong')];
      } else {
        const a = (await call({ action: 'artist', b: nav.b })).artist || {}; if (!live()) return;
        const top = arr(a.topSongs).map(track).filter(Boolean), alb = cards(a.albums), sg = cards(a.singles), pls = cards(a.playlists), sim = cards(a.similar);
        const acts = h('div', { class: 'mu-acts dh' }, playBtn(top), shuffleBtn(top), top.length ? iconBtn('Tambah ke playlist', 'plus', () => pickPlaylist(top)) : null);
        const sect = (title, l) => { if (!l.length) return null; const r = rail(l, kindCard); return h('div', { class: 'mu-box' }, secHead(title, null, r), r); };
        out = [hero({ id: nav.b, img: cover({ id: nav.b, image: a.image }, 'xl2 rd'), eye: 'Artis', title: a.name || nav.title || '', sub: a.subscribers ? a.subscribers + ' pelanggan' : '', desc: (a.description || '').slice(0, 280) }, acts),
          top.length ? h('div', { class: 'mu-box' }, secHead('Lagu Teratas'), trackList(top)) : null, sect('Album', alb), sect('Single & EP', sg), sect('Playlist', pls), sect('Artis Serupa', sim)].filter(Boolean);
      }
      if (live()) { el.replaceChildren(...out); mark(el); }
    } catch (e) { if (live()) el.replaceChildren(note(e.message || 'Gagal memuat', body, 'Gagal memuat')); }
  }

  // ---------- tampilan ala GemaMusic: Baru, Radio, Perpus, Cari ----------
  const chartArt = (cc, name, hue, cls = '') => h('span', { class: 'mu-ch-art ' + cls, style: `--hue:${hue}` }, h('small', {}, 'Top 100'), h('b', {}, name), h('i', { class: 'mu-ch-g' }));
  const chartCard = ([cc, name, hue]) => h('button', { type: 'button', class: 'mu-card mu-chart', onclick: () => open({ k: 'chart', cc, name, hue, title: 'Top 100: ' + name }) }, chartArt(cc, name, hue), h('b', {}, 'Top 100: ' + name), h('small', {}, 'Peringkat'));
  async function baruView(el, live) {
    const top = h('div'), wrap = h('div'); el.append(top, wrap); wrap.append(skeleton(6));
    try {
      const j = await call({ action: 'explore' }); if (!live()) return;
      const out = [];
      arr(j.sections).forEach((s, k) => {
        const cs = cards(s.cards), tr = arr(s.tracks).map(track).filter(Boolean);
        if (cs.length) { const r = rail(cs.slice(0, 14), k === 0 ? kindBig : kindCard, k === 0 ? 'big' : ''); out.push(h('div', { class: 'mu-box' }, secHead(s.title, null, r), r)); }
        else if (tr.length) { const l = tr.slice(0, 8); out.push(h('div', { class: 'mu-box' }, secHead(s.title), h('div', { class: 'mu-list' }, l.map((t, i) => row(t, l, i))))); }
      });
      const cr = rail(CHARTS, chartCard);
      out.splice(Math.min(2, out.length), 0, h('div', { class: 'mu-box' }, secHead('Top 100 Harian', null, cr), cr));
      wrap.replaceChildren(...out); mark(el);
    } catch (e) {
      if (!live()) return;
      const cr = rail(CHARTS, chartCard);
      wrap.replaceChildren(h('div', { class: 'mu-box' }, secHead('Top 100 Harian', null, cr), cr), note(e.message || 'Gagal memuat', body, 'Rak baru belum bisa dimuat')); mark(el);
    }
  }
  function radioView(el) {
    const go = async e => {
      const b = e.currentTarget, [, query] = STATIONS[Number(b.dataset.i)]; if (b.classList.contains('ld')) return;
      b.classList.add('ld');
      try { const l = await api({ action: 'search', q: query }); if (!l.length) throw new Error('Hasil kosong'); S.shuffle = true; playList(l, Math.floor(Math.random() * l.length)); }
      catch (err) { toast('Radio gagal dimuat: ' + (err.message || '')); } finally { b.classList.remove('ld'); }
    };
    el.append(h('p', { class: 'mu-lead' }, 'Stasiun tanpa henti. Lagu serupa diputar otomatis setelah lagu habis.'),
      h('div', { class: 'mu-grid mu-radio' }, STATIONS.map(([name, , hue, sub], i) => h('button', { type: 'button', class: 'mu-card mu-st', 'data-i': String(i), style: `--hue:${hue}`, onclick: go },
        h('span', { class: 'mu-st-a' }, h('small', {}, 'RADIO'), h('b', {}, name), svg('radio', 34, 1.7)), h('b', {}, sub), h('small', {}, 'Dengarkan Sekarang')))));
  }
  function perpusView(el, live) {
    const item = (k, label, ic, n) => h('button', { type: 'button', class: 'mu-lib', onclick: () => goView(k) }, h('span', { class: 'mu-lib-i' }, svg(ic, 22, 1.9)), h('b', {}, label), n ? h('small', {}, String(n)) : null, svg('chev', 16, 2.4));
    loadFavs().then(() => { const c = el.querySelector('.mu-lib[data-k=favorit] small'); if (c && !S.favs.size) c.remove(); });
    const f = item('favorit', 'Favorit', 'heart', S.favs.size), t = item('terakhir', 'Terakhir Diputar', 'clock', S.recent.length); f.dataset.k = 'favorit';
    const box = h('div'); el.append(h('div', { class: 'mu-libs' }, f, t), h('div', { class: 'mu-sh nb' }, h('h3', {}, 'Playlist')), box);
    plLibrary(box, live);
  }
  function cariView(el) {
    el.append(h('div', { class: 'mu-sh nb' }, h('h3', {}, 'Jelajahi Semua')),
      h('div', { class: 'mu-genres' }, GENRES.map(([n, qq, hue]) => h('button', { type: 'button', class: 'mu-gn', style: `--hue:${hue}`, onclick: () => runSearch(qq) }, n))));
  }
  async function body() {
    if (!root) return; const my = ++renderId, live = () => !!root && my === renderId;
    const el = root.querySelector('.mu-body'); el.replaceChildren(); homePl = null;
    if (q) return searchView(el, live);
    switch (nav.k) {
      case 'baru': return baruView(el, live);
      case 'radio': return radioView(el, live);
      case 'perpus': return perpusView(el, live);
      case 'cari': return cariView(el);
      case 'favorit': return favView(el, live);
      case 'terakhir': el.append(S.recent.length ? h('div', { class: 'mu-list' }, S.recent.map((t, i) => row(t, S.recent, i))) : note('Lagu yang kamu putar akan muncul di sini.', null, 'Belum ada yang diputar')); return;
      case 'playlists': return plLibrary(el, live);
      case 'pl': case 'album': case 'ytpl': case 'artist': case 'chart': return detailView(el, live);
      default: return homeView(el, live);
    }
  }
  function paintSide() {
    if (!sideEl) return;
    const item = (k, label, ic) => h('button', { type: 'button', class: 'mu-sn' + (!q && nav.k === k ? ' on' : ''), 'aria-current': !q && nav.k === k ? 'page' : null, onclick: () => goView(k) }, svg(ic, 20, 1.9), h('span', {}, label));
    sideEl.replaceChildren(
      h('div', { class: 'mu-sn-g' }, item('jelajah', 'Beranda', 'home'), item('baru', 'Baru', 'grid'), item('radio', 'Radio', 'radio'), item('cari', 'Cari', 'search'), item('perpus', 'Perpus', 'lib'), item('favorit', 'Favorit', 'heart'), item('terakhir', 'Terakhir Diputar', 'clock'), item('playlists', 'Semua Playlist', 'plist')),
      h('div', { class: 'mu-sn-h' }, h('span', {}, 'Playlist'), h('button', { type: 'button', class: 'mu-ib mu-sn-add', 'aria-label': 'Playlist baru', title: 'Playlist baru', onclick: () => newPlaylistDlg() }, svg('plus', 18, 2.2))),
      h('div', { class: 'mu-sn-g' }, S.pl.length ? S.pl.map(p => h('button', { type: 'button', class: 'mu-sn mu-sn-pl' + (!q && nav.k === 'pl' && nav.id === p.id ? ' on' : ''), onclick: () => goView('pl', { id: p.id }) }, plCover(p, 'sm'), h('span', {}, p.name))) : [h('p', { class: 'mu-hint' }, 'Belum ada playlist.')]));
  }
  const onKey = e => { // Esc di halaman detail = kembali (bukan keluar ke Beranda)
    if (!root || pop || e.key !== 'Escape' || !hist.length || /INPUT|TEXTAREA/.test(document.activeElement?.tagName || '')) return;
    e.preventDefault(); e.stopImmediatePropagation(); back();
  };

  function catalog(content) {
    if (DETAIL.has(nav.k)) nav = { k: 'jelajah' }; hist = [];
    root = h('section', { class: 'mu' });
    document.getElementById('app')?.classList.add('mu-on');
    const titleEl = h('h1', { class: 'mu-title' });
    pillEl?.remove(); pillEl = h('nav', { class: 'mu-pill', 'aria-label': 'Navigasi musik' }); (document.getElementById('app') || document.body).append(pillEl);
    const backEl = h('button', { type: 'button', class: 'mu-back', hidden: true, onclick: back }, svg('back', 20, 2.4), h('span', {}, 'Kembali'));
    const clear = h('button', { type: 'button', class: 'mu-clear', 'aria-label': 'Hapus pencarian', hidden: true, onclick: () => { q = ''; input.value = ''; if (!DETAIL.has(nav.k)) nav = { k: 'cari' }; input.focus(); tabs(); body(); } }, svg('x', 18, 0));
    const input = inputEl = h('input', { type: 'search', placeholder: 'Artis, Lagu, dan Lainnya', 'aria-label': 'Cari lagu', enterkeyhint: 'search', autocomplete: 'off', value: q,
      oninput: e => { clear.hidden = !e.target.value; clearTimeout(timer); timer = setTimeout(() => { q = e.target.value.trim(); if (q) { if (DETAIL.has(nav.k) || nav.k !== 'cari') { nav = { k: 'cari' }; hist = []; } sf = 'songs'; } tabs(); body(); }, 380); } });
    const tabs = tabsFn = () => {
      const detail = DETAIL.has(nav.k) && !q, act = q ? 'cari' : NAV_OF[nav.k] || (DETAIL.has(nav.k) ? 'jelajah' : nav.k);
      titleEl.textContent = q ? 'Cari' : TITLES[nav.k] || ''; titleEl.hidden = detail; backEl.hidden = !detail; root.classList.toggle('is-detail', detail);
      root.classList.toggle('on-search', !detail && (nav.k === 'cari' || !!q));
      clear.hidden = !input.value;
      pillEl.replaceChildren(...NAVS.map(([k, n, ic]) => h('button', { type: 'button', class: 'mu-pn' + (act === k ? ' on' : ''), 'aria-current': act === k ? 'page' : null, onclick: () => { if (act === k && nav.k === k && !q) return scrollTop(); goView(k); } }, svg(ic, 26, 1.9), h('span', {}, n))));
      paintSide();
    };
    sideEl = h('aside', { class: 'mu-side', 'aria-label': 'Pustaka musik' });
    root.append(sideEl, h('div', { class: 'mu-main' }, h('header', { class: 'mu-hd' }, backEl, titleEl), h('div', { class: 'mu-top' }, h('label', { class: 'mu-search' }, svg('search', 17, 2.2), input, clear)), h('div', { class: 'mu-body' })));
    content.append(root); tabs(); body(); ensureMini(); paintAll(); loadPlaylists();
    document.addEventListener('keydown', onKey, true);
  }
  function destroy() {
    if (root) document.getElementById('app')?.classList.remove('mu-on');
    pillEl?.remove(); pillEl = null;
    root = null; inputEl = null; tabsFn = null; sideEl = null; homePl = null; clearTimeout(timer); closePop(); document.removeEventListener('keydown', onKey, true);
  }

  // ---------- mini player + pemutar penuh ----------
  function ensureMini() {
    if (mini) return;
    mini = h('div', { class: 'mu-mini', hidden: true },
      h('button', { type: 'button', class: 'mu-mini-main', 'aria-label': 'Buka pemutar', onclick: openFull }, h('span', { class: 'mu-mini-cv' }), h('span', { class: 'mu-tx' }, h('b'), h('small'))),
      h('button', { type: 'button', class: 'mu-ib mu-mini-prev', 'aria-label': 'Sebelumnya', onclick: prev }, svg('bwd', 26)),
      h('button', { type: 'button', class: 'mu-ib mu-mini-pp', 'aria-label': 'Putar atau jeda', onclick: toggle }),
      h('button', { type: 'button', class: 'mu-ib', 'aria-label': 'Berikutnya', onclick: () => next(true) }, svg('fwd', 26)),
      h('i', { class: 'mu-mini-bar', 'aria-hidden': 'true' }));
    (document.getElementById('app') || document.body).append(mini);
    dragMini(mini);
  }
  // Mini player bisa digeser bebas dengan jari atau mouse. Posisi disimpan sebagai pecahan layar (tetap pas saat layar diputar).
  // Ketuk dua kali pegangan di atas = kembali ke posisi awal. Pegangan juga bisa digeser dengan tombol panah.
  function dragMini(el) {
    const KEY = 'musicMiniPos', M = 8;
    let pos = null, drag = null, swallow = false;
    try { pos = JSON.parse(store.get(KEY) || 'null'); if (!pos || !isFinite(pos.x) || !isFinite(pos.y)) pos = null; } catch { pos = null; }
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const area = () => (el.offsetParent || document.body).getBoundingClientRect();
    const widthFor = pr => Math.min(wide() ? 460 : 332, pr.width - 2 * M);
    const range = () => { const pr = area(), w = widthFor(pr), hh = el.offsetHeight || 60; return { pr, w, mx: Math.max(0, pr.width - w - 2 * M), my: Math.max(0, pr.height - hh - 2 * M) }; };
    const put = (r, fx, fy) => { el.classList.add('free'); el.style.width = r.w + 'px'; el.style.left = (M + fx * r.mx) + 'px'; el.style.top = (M + fy * r.my) + 'px'; };
    function place() { if (!pos || el.hidden || !el.offsetHeight) return; put(range(), clamp(pos.x, 0, 1), clamp(pos.y, 0, 1)); }
    function reset() { pos = null; el.classList.remove('free', 'dragging'); el.style.width = el.style.left = el.style.top = ''; store.set(KEY, ''); }
    el._place = place;

    const grip = h('button', { type: 'button', class: 'mu-mini-grip', 'aria-label': 'Geser pemutar. Panah untuk memindah, ketuk dua kali untuk mengembalikan', title: 'Geser untuk memindah, ketuk dua kali untuk mengembalikan',
      ondblclick: e => { e.stopPropagation(); reset(); },
      onkeydown: e => {
        const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
        if (e.key === 'Home') { e.preventDefault(); return reset(); }
        if (!d) return; e.preventDefault();
        const r = range(), cx = el.classList.contains('free') ? el.offsetLeft - M : (el.getBoundingClientRect().left - r.pr.left - M), cy = el.classList.contains('free') ? el.offsetTop - M : (el.getBoundingClientRect().top - r.pr.top - M);
        const x = clamp(cx + d[0] * 24, 0, r.mx), y = clamp(cy + d[1] * 24, 0, r.my);
        pos = { x: r.mx ? x / r.mx : 0, y: r.my ? y / r.my : 0 }; put(r, pos.x, pos.y); store.set(KEY, JSON.stringify(pos));
      } }, h('i'));
    el.append(grip);

    el.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const r = el.getBoundingClientRect();
      drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, rx: e.clientX - r.left, ry: e.clientY - r.top, rw: r.width, on: false };
    });
    el.addEventListener('pointermove', e => {
      if (!drag || e.pointerId !== drag.id) return;
      if (!drag.on) {
        if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 8) return;
        drag.on = true; try { el.setPointerCapture(e.pointerId); } catch { /* tidak didukung */ }
        const w = widthFor(area()); el.classList.add('free', 'dragging'); el.style.width = w + 'px'; drag.rx *= w / drag.rw;
      }
      e.preventDefault();
      const r = range(), x = clamp(e.clientX - r.pr.left - drag.rx, M, M + r.mx), y = clamp(e.clientY - r.pr.top - drag.ry, M, M + r.my);
      el.style.left = x + 'px'; el.style.top = y + 'px';
      pos = { x: r.mx ? (x - M) / r.mx : 0, y: r.my ? (y - M) / r.my : 0 };
    });
    const end = e => {
      if (!drag || e.pointerId !== drag.id) return;
      const moved = drag.on; drag = null; el.classList.remove('dragging');
      if (moved) { store.set(KEY, JSON.stringify(pos)); swallow = true; setTimeout(() => { swallow = false; }, 0); }
    };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
    el.addEventListener('click', e => { if (swallow) { e.stopPropagation(); e.preventDefault(); } }, true);
    addEventListener('resize', place); addEventListener('orientationchange', () => setTimeout(place, 250));
    place();
  }
  function paintMini() {
    const t = cur(); if (!mini) return; mini.hidden = !t; if (!t) return; mini._place?.();
    mini.querySelector('.mu-mini-cv').replaceChildren(cover(t));
    mini.querySelector('.mu-tx b').textContent = t.title; mini.querySelector('.mu-tx small').textContent = t.artist || '';
    mini.querySelector('.mu-mini-pp').replaceChildren(svg(au.paused ? 'play' : 'pause', 26));
  }
  function paintTime() {
    heroes.forEach(x => x.el.isConnected ? x.tick() : heroes.delete(x));
    const d = au.duration && isFinite(au.duration) ? au.duration : cur()?.dur || 0, p = d ? Math.min(100, au.currentTime / d * 100) : 0;
    if (mini) mini.style.setProperty('--p', p + '%');
    if (full) { full.style.setProperty('--p', p + '%'); const r = full.querySelector('.mu-seek'), a = full.querySelector('.mu-t0'), b = full.querySelector('.mu-t1'); if (!S.seeking && r) { r.max = d || 1; r.value = au.currentTime; } if (a) a.textContent = clock(au.currentTime); if (b) b.textContent = d ? '-' + clock(Math.max(0, d - au.currentTime)) : '-:--'; }
  }
  function openFull() { if (!cur() || full) return; S.full = true; S.pane = 'art'; full = h('div', { class: 'mu-full', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Sedang diputar' }); document.body.append(full); paintFull(); requestAnimationFrame(() => full?.classList.add('in')); }
  function closeFull() { if (!full) return; const f = full; f.classList.remove('in'); full = null; S.full = false; setTimeout(() => f.remove(), 260); }
  const setPane = k => { S.pane = S.pane === k ? 'art' : k; if (S.pane === 'lyrics' && cur()) loadLyrics(cur()); if (S.pane === 'similar' && cur()) loadSimilar(cur()); paintFull(); };
  // Serupa: lagu terkait dari YouTube Music (action=related), seperti tab Serupa di GemaMusic.
  async function loadSimilar(t) {
    if (S.sim && S.sim.id === t.id && S.sim.state !== 'err') return;
    S.sim = { id: t.id, state: 'load', list: [] }; paintFull();
    try {
      let l = isYtId(t.id) ? await api({ action: 'related', id: t.id }).catch(() => []) : [];
      if (!l.length) l = await api({ action: 'search', q: (t.artist.split(',')[0] || t.title).trim() });
      const list = l.map(track).filter(x => x && x.id !== t.id);
      if (S.sim?.id === t.id) { S.sim = { id: t.id, state: 'ok', list }; if (S.pane === 'similar') paintFull(); }
    } catch { if (S.sim?.id === t.id) { S.sim.state = 'err'; if (S.pane === 'similar') paintFull(); } }
  }
  function similarPanel(t) {
    const s = S.sim && S.sim.id === t.id ? S.sim : null;
    if (!s || s.state === 'load') return h('p', { class: 'mu-hint' }, 'Mencari lagu serupa…');
    if (s.state === 'err' || !s.list.length) return h('p', { class: 'mu-hint' }, 'Belum ada lagu serupa');
    return [h('div', { class: 'mu-qh' }, h('h4', {}, 'Serupa')), ...s.list.slice(0, 25).map((x, k) => h('div', { class: 'mu-qrow', role: 'button', tabindex: '0', onclick: () => playList(s.list, k), onkeydown: e => { if (e.key === 'Enter') playList(s.list, k); } },
      cover(x), h('span', { class: 'mu-tx' }, h('b', {}, x.title), h('small', {}, x.artist)), h('span', { class: 'mu-du' }, x.dur ? clock(x.dur) : '')))];
  }
  function lyricsPanel(t) {
    const ly = S.ly && S.ly.id === t.id ? S.ly : null;
    if (!ly || ly.state === 'load') return h('p', { class: 'mu-hint' }, 'Memuat lirik…');
    return ly.text ? [h('pre', { class: 'mu-ly-t' }, ly.text), ly.source ? h('small', { class: 'mu-ly-s' }, ly.source) : null] : h('p', { class: 'mu-hint' }, 'Lirik tidak ditemukan untuk lagu ini');
  }
  function queuePanel() {
    const upcoming = S.queue.slice(S.i + 1, S.i + 21);
    return [h('div', { class: 'mu-qh' }, h('h4', {}, 'Berikutnya'), h('div', {},
        h('button', { type: 'button', class: 'mu-qb' + (S.shuffle ? ' on' : ''), 'aria-label': 'Acak', 'aria-pressed': String(S.shuffle), onclick: () => { S.shuffle = !S.shuffle; paintFull(); } }, svg('shuffle', 18, 2)),
        h('button', { type: 'button', class: 'mu-qb' + (S.repeat !== 'off' ? ' on' : ''), 'aria-label': 'Ulangi: ' + S.repeat, onclick: () => { S.repeat = { off: 'all', all: 'one', one: 'off' }[S.repeat]; paintFull(); } }, svg('repeat', 18, 2), S.repeat === 'one' ? h('sup', {}, '1') : null))),
      upcoming.length ? upcoming.map((x, k) => h('div', { class: 'mu-qrow', role: 'button', tabindex: '0', onclick: () => load(S.i + 1 + k), onkeydown: e => { if (e.key === 'Enter') load(S.i + 1 + k); } },
        cover(x), h('span', { class: 'mu-tx' }, h('b', {}, x.title), h('small', {}, x.artist)), h('span', { class: 'mu-du' }, x.dur ? clock(x.dur) : ''),
          h('button', { type: 'button', class: 'mu-ib mu-qx', 'aria-label': 'Hapus dari antrean', onclick: e => { e.stopPropagation(); queueDrop(S.i + 1 + k); } }, svg('x', 18, 0))))
        : h('p', { class: 'mu-hint' }, 'Mencari lagu serupa…')];
  }
  function paintFull() {
    const t = cur(); if (!full) return; if (!t) return closeFull();
    full.style.setProperty('--hue', hueOf(t.id)); full.dataset.id = t.id; full.dataset.pane = S.pane;
    const seek = h('input', { type: 'range', class: 'mu-seek', min: 0, max: t.dur || 1, step: 'any', value: au.currentTime || 0, 'aria-label': 'Posisi lagu',
      oninput: e => { S.seeking = true; full.querySelector('.mu-t0').textContent = clock(e.target.value); full.style.setProperty('--p', (e.target.value / (e.target.max || 1) * 100) + '%'); },
      onchange: e => { au.currentTime = Number(e.target.value); S.seeking = false; } });
    const vol = IOS ? null : h('div', { class: 'mu-volr' }, svg('vol0', 18, 0), h('input', { type: 'range', class: 'mu-vol', min: 0, max: 1, step: 0.01, value: S.vol, 'aria-label': 'Volume', style: `--v:${S.vol * 100}%`,
      oninput: e => { S.vol = Number(e.target.value); au.volume = S.vol; e.target.style.setProperty('--v', S.vol * 100 + '%'); } }), svg('vol1', 18, 2));
    const panel = h('div', { class: 'mu-panel' }, S.pane === 'lyrics' ? lyricsPanel(t) : S.pane === 'similar' ? similarPanel(t) : queuePanel());
    full.replaceChildren(
      h('div', { class: 'mu-fbg' }, t.image ? h('img', { src: t.image, alt: '', referrerpolicy: 'no-referrer' }) : null),
      h('button', { type: 'button', class: 'mu-grab', 'aria-label': 'Tutup pemutar', onclick: closeFull }, h('i')),
      h('div', { class: 'mu-fhead' }, cover(t), h('span', { class: 'mu-tx' }, h('b', {}, t.title), h('small', {}, t.artist)), heartBtn(t), moreBtn(t)),
      h('div', { class: 'mu-aw' }, h('div', { class: 'mu-art' + (au.paused ? ' paused' : '') }, cover(t, 'xl'))),
      h('div', { class: 'mu-meta' }, h('span', { class: 'mu-tx' }, h('b', {}, t.title), h('small', {}, t.artist)), heartBtn(t), moreBtn(t)),
      panel,
      h('div', { class: 'mu-prog' }, seek, h('div', { class: 'mu-times' }, h('span', { class: 'mu-t0' }, clock(au.currentTime)), h('span', { class: 'mu-t1' }, t.dur ? '-' + clock(t.dur) : '-:--'))),
      h('div', { class: 'mu-ctl' },
        h('button', { type: 'button', class: 'mu-ib', 'aria-label': 'Sebelumnya', onclick: prev }, svg('bwd', 38, 0)),
        h('button', { type: 'button', class: 'mu-pp', 'aria-label': au.paused ? 'Putar' : 'Jeda', onclick: toggle }, svg(au.paused ? 'play' : 'pause', 40, 0)),
        h('button', { type: 'button', class: 'mu-ib', 'aria-label': 'Berikutnya', onclick: () => next(true) }, svg('fwd', 38, 0))),
      vol,
      h('div', { class: 'mu-foot' },
        h('button', { type: 'button', class: 'mu-ft' + (S.pane === 'lyrics' ? ' on' : ''), 'aria-pressed': String(S.pane === 'lyrics'), onclick: () => setPane('lyrics') }, svg('quote', 18, 1.8), h('span', {}, 'Lirik')),
        h('button', { type: 'button', class: 'mu-ft' + (S.pane === 'queue' ? ' on' : ''), 'aria-pressed': String(S.pane === 'queue'), onclick: () => setPane('queue') }, svg('queue', 18, 1.8), h('span', {}, 'Antrean (' + Math.max(0, S.queue.length - S.i - 1) + ')')),
        h('button', { type: 'button', class: 'mu-ft' + (S.pane === 'similar' ? ' on' : ''), 'aria-pressed': String(S.pane === 'similar'), onclick: () => setPane('similar') }, svg('disc', 18, 1.8), h('span', {}, 'Serupa'))));
    paintTime();
  }
  function paintAll() {
    heroes.forEach(x => x.el.isConnected ? x.paint() : heroes.delete(x));
    paintMini(); paintTime();
    if (full) {
      if (cur() && full.dataset.id !== cur().id) paintFull();
      else { full.querySelector('.mu-pp')?.replaceChildren(svg(au.paused ? 'play' : 'pause', 40, 0)); full.querySelector('.mu-art')?.classList.toggle('paused', au.paused); }
    }
    document.querySelectorAll('.mu [data-id], .mu-profile [data-id]').forEach(el => { if (!el.classList.contains('mu-row')) return; const on = el.dataset.id === cur()?.id; el.classList.toggle('on', on); el.classList.toggle('mu-pl', on && !au.paused); });
    document.querySelectorAll('.mu [data-fav], .mu-profile [data-fav], .mu-full [data-fav]').forEach(syncFav);
    if (root && nav.k === 'favorit' && !q && S.favsReady) { const n = root.querySelector('.mu-body'); if (n && n.querySelectorAll('.mu-row').length !== S.favs.size) body(); }
  }
  function syncFav(b) { const on = isFav(b.dataset.fav); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-label', on ? 'Hapus dari favorit' : 'Tambah ke favorit'); }

  // ---------- bagian di profil: poster + pemutar lagu favorit anggota ----------
  // Kartu atas: poster besar, judul, tombol putar, bilah progres yang bisa digeser. Di bawahnya daftar favorit (poster kecil, hati).
  // Memakai mesin audio yang sama dengan tab Musik, jadi mini player dan Media Session ikut jalan.
  function profile(userId) {
    ensureMini();
    let l = [], sel = 0;
    const hero = h('div', { class: 'mu-pf-hero', hidden: true });
    const list = h('div', { class: 'mu-list' }, h('p', { class: 'mu-hint' }, 'Memuat lagu favorit…'));
    const sec = h('section', { class: 'mu-profile' }, h('h3', {}, 'Lagu favorit'), hero, list);
    const here = () => { const c = cur(); return c && l[sel] && c.id === l[sel].id; };
    const dur = () => { const t = l[sel]; return here() && au.duration && isFinite(au.duration) ? au.duration : t?.dur || 0; };
    const tick = () => {
      const bar = hero.querySelector('.mu-pf-bar'); if (!bar) return;
      const d = dur(), at = here() ? au.currentTime : 0;
      hero.style.setProperty('--p', (d ? Math.min(100, at / d * 100) : 0) + '%');
      hero.querySelector('.mu-pf-t0').textContent = clock(at); hero.querySelector('.mu-pf-t1').textContent = d ? clock(d) : '--:--';
      bar.setAttribute('aria-valuenow', String(Math.round(at)));
    };
    const paint = () => {
      const ci = l.findIndex(x => x.id === cur()?.id); if (ci >= 0) sel = ci;
      const t = l[sel]; if (!t) return;
      const playing = here() && !au.paused;
      hero.style.setProperty('--hue', hueOf(t.id));
      hero.classList.toggle('playing', playing);
      const bar = h('div', { class: 'mu-pf-bar', role: 'slider', tabindex: '0', 'aria-label': 'Posisi lagu', 'aria-valuemin': '0', 'aria-valuemax': String(Math.round(dur())), 'aria-valuenow': '0',
        onclick: e => { if (!here() || !au.duration) return; const r = e.currentTarget.getBoundingClientRect(); au.currentTime = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * au.duration; },
        onkeydown: e => { if (!here()) return; if (e.key === 'ArrowRight') au.currentTime += 5; else if (e.key === 'ArrowLeft') au.currentTime -= 5; else return; e.preventDefault(); } }, h('i'));
      hero.replaceChildren(
        h('div', { class: 'mu-pf-top' }, cover(t, 'pf'),
          h('span', { class: 'mu-tx' }, h('small', { class: 'mu-pf-eye' }, playing ? 'Sedang diputar' : 'Lagu pilihan'), h('b', {}, t.title), h('small', {}, t.artist || 'Artis tidak diketahui')),
          heartBtn(t)),
        h('div', { class: 'mu-pf-ctl' },
          h('button', { type: 'button', class: 'mu-ib', 'aria-label': 'Sebelumnya', disabled: l.length < 2, onclick: () => playList(l, (sel - 1 + l.length) % l.length) }, svg('bwd', 22, 0)),
          h('button', { type: 'button', class: 'mu-pf-pp', 'aria-label': playing ? 'Jeda' : 'Putar', onclick: () => here() ? toggle() : playList(l, sel) }, svg(playing ? 'pause' : 'play', 24)),
          h('button', { type: 'button', class: 'mu-ib', 'aria-label': 'Berikutnya', disabled: l.length < 2, onclick: () => playList(l, (sel + 1) % l.length) }, svg('fwd', 22, 0)),
          h('div', { class: 'mu-pf-prog' }, bar, h('div', { class: 'mu-pf-times' }, h('span', { class: 'mu-pf-t0' }, '0:00'), h('span', { class: 'mu-pf-t1' }, '--:--')))));
      tick();
    };
    (async () => {
      try {
        const [snap] = await Promise.all([favCol(userId).orderBy('savedAt', 'desc').limit(30).get(), loadFavs()]);
        l = snap.docs.map(d => track(d.data())).filter(Boolean);
        if (!l.length) { list.replaceChildren(h('p', { class: 'mu-hint' }, userId === uid() ? 'Belum ada lagu favorit. Ketuk ikon hati di tab Musik, nanti tampil di profilmu.' : 'Belum ada lagu favorit.')); return; }
        heroes.add({ el: hero, paint, tick });
        hero.hidden = false; paint();
        list.replaceChildren(...l.map((t, i) => row(t, l, i)));
        paintAll();
      } catch { list.replaceChildren(h('p', { class: 'mu-hint' }, 'Lagu favorit tidak bisa dimuat.')); }
    })();
    return sec;
  }

  return { catalog, destroy, profile, stop() { au.pause(); } };
}
