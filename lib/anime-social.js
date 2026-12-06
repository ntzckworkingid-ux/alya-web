// Lapisan sosial untuk anime: komentar, like episode, progres tonton, penghitung waktu nonton, leaderboard.
// Semua tampilan orang (avatar, border, nametag, role, level) memakai fungsi Alya yang sama dengan chat,
// jadi dikirim dari lib/chat.js lewat `ctx`. Tanpa ctx ini, anime.js tetap jalan tanpa fitur sosial.
import { icon } from './anime-icons.js';
import { rankLevels, tierOf, TIER_NAME } from './level-board.mjs';
import {
  MAX_FLUSH, COMMENT_MAX, periodKeys, periodSeconds, nextWatchStats, fmtDuration, fmtCount, ago,
  threads, cleanComment, progressRatio
} from './anime-watch.mjs';

export function createAnimeSocial(ctx) {
  const { h, db, fv, state, users, avatar, badge, displayTag, levelBadge, unEl, rich, profile, toast, ask, sheet, canDelete, ts, surl } = ctx;
  const tz = ctx.tzOffset ?? 7;
  const me = () => state().uid;
  const epRef = id => db.collection(ctx.episodeCollection || 'animeEps').doc(id);
  const progressCol = uid => db.collection('users').doc(uid).collection(ctx.progressCollection || 'animeProgress');
  const ms = v => v?.toMillis ? v.toMillis() : v?.toDate ? v.toDate().getTime() : typeof v === 'number' ? v : Date.now();
  const bannerStyle = () => ''; /* banner hanya tampil di profil */
  /* Nameplate tampil di komentar dan semua leaderboard (watch, level, tajir), tidak di chat. Aman bila ctx lama tanpa helper. */
  /* durasi nonton lengkap dengan satuan: detik, menit, jam, hari */
  const durLong = sec => {
    sec = Math.max(0, Math.floor(Number(sec) || 0));
    const d = Math.floor(sec / 86400), j = Math.floor(sec % 86400 / 3600), m = Math.floor(sec % 3600 / 60);
    if (d) return d + ' hari' + (j ? ' ' + j + ' jam' : '');
    if (j) return j + ' jam' + (m ? ' ' + m + ' menit' : '');
    if (m) return m + ' menit';
    return sec + ' detik';
  };
  const plateCls = ctx.plateCls || (() => ''), plateStyle = ctx.plateStyle || (() => ''), plateHost = ctx.plateHost || (() => ''), plateEl = ctx.plateEl || (() => null);

  /* ---------- like, dislike, jumlah penonton per episode ---------- */
  const emptyEp = () => ({ likes: [], dislikes: [], viewers: [] });
  const readEp = s => { const d = s && s.exists ? s.data() : null; return { likes: d?.likes || [], dislikes: d?.dislikes || [], viewers: d?.viewers || [] }; };

  async function episodeInfo(epId) {
    try { return readEp(await epRef(epId).get()); } catch { return emptyEp(); }
  }
  // Satu query untuk semua episode satu anime: dipakai grid episode (jumlah penonton).
  async function animeEpisodes(animeId) {
    const out = new Map();
    try {
      const snap = await db.collection(ctx.episodeCollection || 'animeEps').where('anime', '==', animeId).limit(100).get();
      snap.forEach(d => out.set(d.id, readEp(d)));
    } catch { /* jumlah penonton tidak tampil kalau rules belum dipublish */ }
    return out;
  }
  async function vote(epId, animeId, kind, info) {
    const uid = me(), key = kind === 'like' ? 'likes' : 'dislikes', other = kind === 'like' ? 'dislikes' : 'likes';
    const had = info[key].includes(uid);
    const patch = { anime: animeId, [key]: had ? fv.arrayRemove(uid) : fv.arrayUnion(uid) };
    if (!had) patch[other] = fv.arrayRemove(uid);
    await epRef(epId).set(patch, { merge: true });
    info[key] = had ? info[key].filter(x => x !== uid) : [...info[key], uid];
    if (!had) info[other] = info[other].filter(x => x !== uid);
    return info;
  }
  const markViewed = (epId, animeId) => epRef(epId).set({ anime: animeId, viewers: fv.arrayUnion(me()) }, { merge: true });

  /* ---------- progres tonton per akun ---------- */
  const readProgress = d => { const x = d.data(); return { epId: d.id, anime: x.anime, title: x.title, image: x.image, ep: x.ep, pos: x.pos || 0, dur: x.dur || 0, at: ms(x.at) }; };
  async function progressOf(animeId) {
    const out = new Map();
    try { (await progressCol(me()).where('anime', '==', animeId).get()).forEach(d => out.set(d.id, readProgress(d))); } catch { /* tanpa progres */ }
    return out;
  }
  async function recent(limit = 12) {
    try {
      const snap = await progressCol(me()).orderBy('at', 'desc').limit(30).get();
      const seen = new Set(), out = [];
      snap.forEach(d => { const p = readProgress(d); if (!seen.has(p.anime) && out.length < limit) { seen.add(p.anime); out.push(p); } });
      return out;
    } catch { return []; }
  }
  // Hapus semua progres satu judul (riwayat nonton).
  async function removeProgress(animeId) {
    const snap = await progressCol(me()).where('anime', '==', animeId).get();
    if (snap.empty) return 0;
    const batch = db.batch();
    snap.forEach(d => batch.delete(d.ref));
    await batch.commit();
    return snap.size;
  }
  const saveProgress = (epId, anime, label, pos, dur) => progressCol(me()).doc(epId).set({
    anime: anime.id, title: anime.title, image: anime.image || '', ep: String(label).slice(0, 30),
    pos: Math.max(0, Math.floor(pos)), dur: Math.max(0, Math.floor(dur)), at: ts()
  }).catch(() => {});

  /* ---------- waktu nonton (leaderboard) ----------
     Video langsung / HLS: dihitung hanya saat benar-benar diputar.
     Pemutar iframe tidak bisa dibaca dari luar, jadi dihitung selama halaman terbuka dan tab terlihat. */
  function watchTimer(isActive) {
    let pending = 0, busy = false;
    async function flush() {
      if (busy || pending < 1 || !me()) return;
      busy = true; const delta = Math.min(pending, MAX_FLUSH); pending -= delta;
      try {
        await db.runTransaction(async t => {
          const r = db.collection('watchStats').doc(me()), s = await t.get(r);
          t.set(r, { ...nextWatchStats(s.exists ? s.data() : null, delta, periodKeys(Date.now(), tz)), at: ts() });
        });
      } catch { pending += delta; } finally { busy = false; }
    }
    const timer = setInterval(() => {
      if (document.hidden || !isActive()) return;
      pending = Math.min(pending + 1, MAX_FLUSH * 3);
      if (ctx.onWatchSecond) { try { ctx.onWatchSecond(); } catch { /* fragment tidak boleh mengganggu pemutar */ } }
      if (pending >= 30) flush();
    }, 1000);
    const onHide = () => { if (document.hidden) flush(); };
    document.addEventListener('visibilitychange', onHide);
    return { stop() { clearInterval(timer); document.removeEventListener('visibilitychange', onHide); return flush(); } };
  }

  /* ---------- komentar ---------- */
  function comments(epId, anime) {
    const col = epRef(epId).collection('comments');
    let items = [], mode = 'pop', reply = null, unsub = null, ready = false, error = '';
    const expanded = new Set();
    const list = h('div', { class: 'aw-cl' });
    const count = h('span', { class: 'aw-cn' }, '');
    const SORTS = [['pop', 'Populer'], ['new', 'Terbaru']];
    const sortLbl = h('span', {}, 'Populer');
    const menu = h('div', { class: 'aw-smenu', role: 'menu', hidden: true },
      ...SORTS.map(([k, t]) => h('button', { type: 'button', role: 'menuitemradio', 'data-k': k, class: k === mode ? 'on' : '', onclick: () => { mode = k; sortLbl.textContent = t; menu.hidden = true; menu.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.k === k)); draw(); } }, t)));
    const sortBtn = h('button', { type: 'button', class: 'aw-sortchip', 'aria-haspopup': 'menu', 'aria-label': 'Urutkan komentar', onclick: () => { menu.hidden = !menu.hidden; } }, sortLbl, icon('chev', 16, 2.4));
    const seg = h('div', { class: 'aw-sortw' }, sortBtn, menu);

    const input = h('input', { class: 'aw-in', maxlength: COMMENT_MAX, placeholder: 'Tulis komentar…', autocomplete: 'off', 'aria-label': 'Tulis komentar', enterkeyhint: 'send' });
    const sendBtn = h('button', { class: 'aw-send', type: 'submit', 'aria-label': 'Kirim komentar', disabled: true }, icon('send', 20));
    const replyBar = h('div', { class: 'aw-rbar', hidden: true });
    const me0 = users()[me()] || {};
    const form = h('form', { class: 'aw-comp', autocomplete: 'off', onsubmit: e => { e.preventDefault(); post(); } },
      h('span', { class: 'aw-cav' }, avatar(me(), me0.name || 'Aku', 38, false, false)), input, sendBtn);
    input.addEventListener('input', () => { sendBtn.disabled = !cleanComment(input.value); });

    function setReply(r) {
      reply = r;
      if (!r) { replyBar.hidden = true; replyBar.replaceChildren(); return; }
      const name = users()[r.uid]?.name || 'Anggota';
      replyBar.hidden = false;
      replyBar.replaceChildren(h('span', {}, 'Membalas ', h('b', {}, name)), h('button', { type: 'button', class: 'aw-x', 'aria-label': 'Batal membalas', onclick: () => setReply(null) }, icon('x', 16, 2.4)));
    }
    function startReply(c, rootId) {
      const u = users()[c.uid] || {};
      setReply({ uid: c.uid, parent: rootId });
      expanded.add(rootId);
      const tag = u.username ? '@' + u.username : u.name ? '@' + u.name : '';
      if (tag && c.uid !== me() && !input.value.startsWith(tag)) input.value = tag + ' ' + input.value;
      input.dispatchEvent(new Event('input'));
      draw(); input.focus();
    }
    async function post() {
      const text = cleanComment(input.value);
      if (!text || !me()) return;
      sendBtn.disabled = true;
      try {
        await col.add({ uid: me(), anime: anime.id, text, parent: reply ? reply.parent : null, t: ts(), likes: [] });
        input.value = ''; setReply(null);
      } catch (e) { toast('Komentar gagal dikirim: ' + e.message); }
      finally { sendBtn.disabled = !cleanComment(input.value); }
    }
    async function toggleLike(c) {
      const uid = me();
      try { await col.doc(c.id).update({ likes: c.likes.includes(uid) ? fv.arrayRemove(uid) : fv.arrayUnion(uid) }); }
      catch (e) { toast('Gagal: ' + e.message); }
    }
    async function remove(c, kids) {
      if (!await ask(kids.length ? 'Hapus komentar ini beserta ' + kids.length + ' balasan?' : 'Hapus komentar ini?', 'Hapus')) return;
      try { const b = db.batch(); b.delete(col.doc(c.id)); kids.forEach(k => b.delete(col.doc(k.id))); await b.commit(); }
      catch (e) { toast('Gagal menghapus: ' + e.message); }
    }

    function card(c, rootId, kids, isReply) {
      const u = users()[c.uid] || {}, name = u.name || 'Anggota', mine = c.uid === me(), liked = c.likes.includes(me());
      const bn = bannerStyle(u);
      const acts = h('div', { class: 'aw-ca' },
        h('button', { type: 'button', class: 'aw-act' + (liked ? ' on' : ''), 'aria-pressed': String(liked), 'aria-label': liked ? 'Batal suka' : 'Suka', onclick: () => toggleLike(c) }, icon('heart', 17), h('span', {}, String(c.likes.length))),
        isReply ? null : h('button', { type: 'button', class: 'aw-act', 'aria-expanded': String(expanded.has(c.id)), 'aria-label': 'Balasan', onclick: () => { expanded.has(c.id) ? expanded.delete(c.id) : expanded.add(c.id); draw(); } }, icon('bubble', 17), h('span', {}, String(kids.length))),
        h('button', { type: 'button', class: 'aw-act txt', onclick: () => startReply(c, rootId) }, 'Balas'),
        canDelete() || mine ? h('button', { type: 'button', class: 'aw-act', 'aria-label': 'Hapus komentar', onclick: () => remove(c, kids) }, icon('trash', 16)) : null,
        h('time', { class: 'aw-time' }, ago(c.ms)));
      const npc = plateCls(u);
      return h('article', { class: 'aw-c' + (isReply ? ' re' : '') + (bn ? ' bn' : '') + (npc ? ' np-full' : ''), style: bn + plateStyle(u) },
        h('span', { class: 'aw-cav' }, avatar(c.uid, name, isReply ? 38 : 46, false, true)),
        h('div', { class: 'aw-cm' },
          h('div', { class: 'aw-who', onclick: () => profile(c.uid) }, h('div', { class: 'aw-w1' }, displayTag(name, { ...u, uid: c.uid }), unEl(u)), h('div', { class: 'aw-w2' }, badge(u.role || 'member'), h('span', { class: 'lv' }, levelBadge(c.uid, true)))),
          h('p', { class: 'aw-ct' }, rich(c.text)), acts));
    }
    function draw() {
      count.textContent = items.length ? '(' + fmtCount(items.length) + ')' : '';
      if (error) return list.replaceChildren(h('p', { class: 'hint', role: 'alert' }, error));
      if (!ready) return list.replaceChildren(h('p', { class: 'hint', role: 'status' }, 'Memuat komentar…'));
      const th = threads(items, mode);
      if (!th.length) return list.replaceChildren(h('p', { class: 'hint aw-empty' }, 'Belum ada komentar. Jadilah yang pertama.'));
      list.replaceChildren(...th.map(({ c, replies }) => h('div', { class: 'aw-th' }, card(c, c.id, replies, false),
        expanded.has(c.id) && replies.length ? h('div', { class: 'aw-replies' }, replies.map(r => card(r, c.id, [], true))) : null)));
    }

    unsub = col.orderBy('t', 'desc').limit(200).onSnapshot(snap => {
      items = snap.docs.map(d => { const x = d.data(); return { id: d.id, uid: x.uid, text: String(x.text || ''), parent: x.parent || null, ms: ms(x.t), likes: Array.isArray(x.likes) ? x.likes : [] }; });
      ready = true; error = ''; draw();
    }, e => { error = /permission|insufficient/i.test(e.message) ? 'Komentar belum aktif: Firestore Rules terbaru belum dipublish.' : 'Komentar gagal dimuat: ' + e.message; draw(); });
    draw();

    const el = h('section', { class: 'aw-comments', 'aria-label': 'Komentar' },
      h('div', { class: 'aw-ch' }, h('h3', {}, 'Komentar ', count), seg), replyBar, form, list);
    return { el, destroy() { if (unsub) { unsub(); unsub = null; } } };
  }

  /* ---------- leaderboard nonton ---------- */
  const LB = [['d', 'Hari ini'], ['w', 'Minggu'], ['m', 'Bulan'], ['all', 'Semua']];
  function leaderboard(initial = 'watch') {
    let period = 'w', stats = {}, unsub = null, failed = '', mode = 'watch', rich = {}, richFail = '', richUnsub = null, richOn = false;
    const body = h('div', { class: 'aw-lbb' });
    const seg = h('div', { class: 'seg s4', role: 'tablist', 'data-i': String(LB.findIndex(x => x[0] === period)) }, h('i', { class: 'segp' }),
      ...LB.map(([k, t]) => h('button', { type: 'button', role: 'tab', class: k === period ? 'on' : '', onclick: e => { period = k; seg.dataset.i = String(LB.findIndex(x => x[0] === k)); seg.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === e.currentTarget)); draw(); } }, t)));
    const title = h('h2', {}, 'Leaderboard nonton'), sub = h('p', { class: 'hint' }, 'Berdasarkan lama waktu nonton di Alya Community');
    const MODES = [['watch', 'Nonton', 'play'], ['level', 'Level', 'flame'], ['rich', 'Tajir', 'trophy']];
    const MODE_T = { watch: ['Leaderboard nonton', 'Berdasarkan lama waktu nonton di Alya Community'], level: ['Leaderboard level', 'Berdasarkan level akun di Alya Community'], rich: ['Top Orang Tajir', 'Saldo Fragment terbanyak di Alya Community'] };
    const modes = typeof ctx.levelInfo === 'function' ? h('div', { class: 'lvm', role: 'tablist', 'aria-label': 'Jenis leaderboard', 'data-i': '0' }, h('i', { class: 'lvm-p' }),
      ...MODES.map(([k, t, ic], i) => h('button', { type: 'button', role: 'tab', class: 'lvm-b' + (i ? '' : ' on'), 'aria-selected': String(!i), onclick: e => {
        mode = k; modes.dataset.i = String(i);
        modes.querySelectorAll('button').forEach(b => { const on = b === e.currentTarget; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); });
        seg.style.display = k === 'watch' ? '' : 'none';
        title.textContent = MODE_T[k][0]; sub.textContent = MODE_T[k][1];
        if (k === 'rich') startRich();
        draw();
      } }, icon(ic, 18, 2), t))) : null;
    const root = h('div', { class: 'anime-view aw-lb' },
      h('header', { class: 'aw-lbh' }, title, sub), modes, seg, body);
    root._animeCleanup = () => { if (unsub) { unsub(); unsub = null; } if (richUnsub) { richUnsub(); richUnsub = null; } };

    function rank() {
      const keys = periodKeys(Date.now(), tz), u = users();
      return Object.entries(stats).map(([id, s]) => ({ id, n: periodSeconds(s, period, keys), all: s.sec || 0 })).filter(x => x.n > 0 && u[x.id]).sort((a, b) => b.n - a.n || b.all - a.all).slice(0, 50);
    }
    /* ---------- pilihan Level: kartu level kamu, podium, dan daftar dengan bar progres ---------- */
    function drawLevel() {
      const u = users(), L = rankLevels(Object.keys(u), id => ctx.levelInfo(id)), mineIdx = L.findIndex(x => x.id === me());
      const mineInfo = mineIdx >= 0 ? L[mineIdx] : { id: me(), ...ctx.levelInfo(me()) };
      if (!L.length) return body.replaceChildren(h('div', { class: 'empty aw-lbe' }, icon('flame', 44, 1.6), h('b', { style: 'font-family:Fredoka' }, 'Belum ada level'), h('span', {}, 'Kirim pesan di chat dan levelmu naik.')));
      const bar = x => h('div', { class: 'lvb', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(Math.round(x.pct * 100)) }, h('i', { style: 'width:' + Math.max(x.pct * 100, x.msgs || x.override ? 4 : 0).toFixed(1) + '%' }));
      const cap = x => x.override ? 'Level khusus' : fmtCount(x.toNext) + ' pesan lagi ke Lv. ' + (x.level + 1);
      const mv = u[mineInfo.id] || {}, mt = tierOf(mineInfo.level);
      const hero = h('div', { class: 'lvme t-' + mt, style: bannerStyle(mv) },
        h('div', { class: 'lvme-top' }, avatar(me(), mv.name || 'Kamu', 56, false),
          h('div', { class: 'lvme-t' }, h('small', {}, 'LEVEL KAMU'), h('b', {}, 'Lv. ' + mineInfo.level), h('span', { class: 'lvt' }, TIER_NAME[mt])),
          h('div', { class: 'lvme-r' }, h('small', {}, 'PERINGKAT'), h('b', {}, mineIdx >= 0 ? '#' + (mineIdx + 1) : '-'))),
        bar(mineInfo), h('p', {}, cap(mineInfo) + ' · ' + fmtCount(mineInfo.msgs) + ' pesan'));
      const first = u[L[0].id], bg = surl(first.banner || first.photo);
      const slot = i => {
        const x = L[i]; if (!x) return h('div', { class: 'ps p' + (i + 1) + ' vac' }, h('div', { class: 'ring' }));
        const v = u[x.id];
        return h('button', { type: 'button', class: 'ps p' + (i + 1), onclick: () => profile(x.id) }, i === 0 ? h('span', { class: 'crown' }, icon('crown', 22, 1.8)) : null,
          h('div', { class: 'ring' }, avatar(x.id, v.name, i ? 66 : 86, false, true), h('b', { class: 'rk' }, '#' + (i + 1))), h('span', { class: 'pn' }, displayTag(v.name, { ...v, uid: x.id })), h('span', { class: 'pc lvpc' }, 'Lv. ' + x.level));
      };
      const row = (x, i) => {
        const v = u[x.id], t = tierOf(x.level);
        return h('button', { type: 'button', class: 'lvr t-' + t + ' r' + (i + 1) + (x.id === me() ? ' me' : ''), style: bannerStyle(v), onclick: () => profile(x.id) },
          h('div', { class: 'lvr-h' + plateHost(v) }, plateEl(v), h('span', { class: 'rn' }, '#' + (i + 1)), avatar(x.id, v.name, 44, false, true),
            h('div', { class: 'lc2' }, h('span', { class: 'nm' }, displayTag(v.name, { ...v, uid: x.id })), unEl(v), h('div', { class: 'tg2' }, badge(v.role || 'member'), h('span', { class: 'lvt' }, TIER_NAME[t]))),
            h('div', { class: 'lvr-lv' }, h('small', {}, 'LV'), h('b', {}, String(x.level)))),
          bar(x), h('div', { class: 'lvr-c' }, cap(x)));
      };
      body.replaceChildren(hero, h('div', { class: 'podium', style: bg ? `--pb:url("${bg}")` : '' }, slot(1), slot(0), slot(2)),
        h('h3', { class: 'lbs' }, 'Peringkat'), h('div', { class: 'lbl' }, L.map(row)));
    }

    /* ---------- pilihan Tajir: saldo Fragment terbanyak (koleksi fragmentTop, ditulis pemilik dompet, divalidasi rules) ---------- */
    const GEM = '<svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true"><path d="M6 3h12l4 6-10 12L2 9z" fill="url(#rg)"/><path d="M2 9h20M9 3 7 9l5 12 5-12-2-6" fill="none" stroke="rgba(255,255,255,.7)" stroke-width="1.1" stroke-linejoin="round"/><defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7ff0ff"/><stop offset="1" stop-color="#a06bff"/></linearGradient></defs></svg>';
    const gemEl = () => { const e = h('span', { class: 'rgem', 'aria-hidden': 'true' }); e.innerHTML = GEM; return e; };
    const fullNum = n => Number(n || 0).toLocaleString('id-ID');
    const RICH_TIERS = [[10000, 'Sultan'], [5000, 'Konglomerat'], [1000, 'Juragan'], [300, 'Berada'], [0, 'Perintis']];
    const richTier = n => (RICH_TIERS.find(x => n >= x[0]) || RICH_TIERS[4])[1];
    function startRich() {
      if (typeof ctx.fragTopSync === 'function') ctx.fragTopSync();
      if (richOn) return; richOn = true;
      richUnsub = db.collection('fragmentTop').orderBy('bal', 'desc').limit(50).onSnapshot(sn => {
        rich = {}; sn.forEach(d => { rich[d.id] = Number(d.data().bal) || 0; }); richFail = ''; if (mode === 'rich') draw();
      }, e => { richFail = /permission|insufficient/i.test(e.message) ? 'Top Tajir belum aktif: Firestore Rules terbaru belum dipublish.' : 'Top Tajir gagal dimuat: ' + e.message; if (mode === 'rich') draw(); });
    }
    function drawRich() {
      if (richFail) return body.replaceChildren(h('p', { class: 'hint', role: 'alert' }, richFail));
      const u = users();
      const L = Object.entries(rich).filter(([id, n]) => n > 0 && u[id]).map(([id, n]) => ({ id, n })).sort((a, b) => b.n - a.n).slice(0, 50);
      if (!L.length) return body.replaceChildren(h('div', { class: 'empty aw-lbe' }, icon('trophy', 44, 1.6), h('b', { style: 'font-family:Fredoka' }, 'Belum ada yang tajir'), h('span', {}, 'Kumpulkan Fragment dari nonton, komik, dan misi harian.')));
      const top = L[0].n, mineIdx = L.findIndex(x => x.id === me()), mv = u[me()] || {};
      const hero = h('div', { class: 'rch' },
        h('div', { class: 'rch-g' }, gemEl(), gemEl(), gemEl()),
        h('div', { class: 'rch-t' }, h('small', {}, 'HARTA KAMU'), h('b', {}, gemEl(), mineIdx >= 0 ? fullNum(L[mineIdx].n) : (rich[me()] != null ? fullNum(rich[me()]) : '0'))),
        h('div', { class: 'rch-r' }, h('small', {}, 'PERINGKAT'), h('b', {}, mineIdx >= 0 ? '#' + (mineIdx + 1) : '-')),
        h('p', {}, mineIdx >= 0 ? richTier(L[mineIdx].n) + ' · ' + (mineIdx ? fullNum(L[mineIdx - 1].n - L[mineIdx].n) + ' Fragment lagi untuk naik peringkat' : 'Orang paling tajir di sini') : 'Dompetmu tampil di sini setelah kamu punya Fragment dan membuka aplikasi.'),
        h('p', { class: 'hint' }, 'Member lain muncul setelah mereka membuka aplikasi versi terbaru.'));
      const first = u[L[0].id], bg = surl(first.banner || first.photo);
      const slot = i => {
        const x = L[i]; if (!x) return h('div', { class: 'ps p' + (i + 1) + ' vac' }, h('div', { class: 'ring' }));
        const v = u[x.id];
        return h('button', { type: 'button', class: 'ps p' + (i + 1), onclick: () => profile(x.id) }, i === 0 ? h('span', { class: 'crown' }, icon('crown', 22, 1.8)) : null,
          h('div', { class: 'ring' }, avatar(x.id, v.name, i ? 66 : 86, false, true), h('b', { class: 'rk' }, '#' + (i + 1))), h('span', { class: 'pn' }, displayTag(v.name, { ...v, uid: x.id })), h('span', { class: 'pc rcpc' }, gemEl(), fmtCount(x.n)));
      };
      const row = (x, i) => {
        const v = u[x.id];
        return h('button', { type: 'button', class: 'rcr r' + (i + 1) + (x.id === me() ? ' me' : ''), style: bannerStyle(v), onclick: () => profile(x.id) },
          h('div', { class: 'rcr-h' + plateHost(v) }, plateEl(v), h('span', { class: 'rn' }, '#' + (i + 1)), avatar(x.id, v.name, 44, false, true),
            h('div', { class: 'lc2' }, h('span', { class: 'nm' }, displayTag(v.name, { ...v, uid: x.id })), h('div', { class: 'tg2' }, badge(v.role || 'member'), h('span', { class: 'rct' }, richTier(x.n)))),
            h('div', { class: 'rcr-v' }, h('small', {}, 'FRAGMENT'), h('b', {}, gemEl(), fullNum(x.n)))),
          h('div', { class: 'rcb', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(Math.round(x.n / top * 100)) }, h('i', { style: 'width:' + Math.max(4, x.n / top * 100).toFixed(1) + '%' })));
      };
      body.replaceChildren(hero, h('div', { class: 'podium rich-pod', style: bg ? `--pb:url("${bg}")` : '' }, slot(1), slot(0), slot(2)),
        h('h3', { class: 'lbs' }, 'Orang tajir'), h('div', { class: 'lbl' }, L.map(row)));
    }
    function draw() {
      if (mode === 'level') return drawLevel();
      if (mode === 'rich') return drawRich();
      if (failed) return body.replaceChildren(h('p', { class: 'hint', role: 'alert' }, failed));
      const L = rank(), u = users(), mine = L.findIndex(x => x.id === me());
      if (!L.length) return body.replaceChildren(h('div', { class: 'empty aw-lbe' }, icon('trophy', 44, 1.6), h('b', { style: 'font-family:Fredoka' }, 'Belum ada yang nonton'), h('span', {}, 'Putar satu episode dan namamu muncul di sini.')));
      const first = u[L[0].id], bg = surl(first.banner || first.photo);
      const slot = i => {
        const x = L[i]; if (!x) return h('div', { class: 'ps p' + (i + 1) + ' vac' }, h('div', { class: 'ring' }));
        const v = u[x.id];
        return h('button', { type: 'button', class: 'ps p' + (i + 1), onclick: () => profile(x.id) }, i === 0 ? h('span', { class: 'crown' }, icon('crown', 22, 1.8)) : null,
          h('div', { class: 'ring' }, avatar(x.id, v.name, i ? 66 : 86, false, true), h('b', { class: 'rk' }, '#' + (i + 1))), h('span', { class: 'pn' }, displayTag(v.name, { ...v, uid: x.id })), h('span', { class: 'pc' }, durLong(x.n)));
      };
      const row = (x, i) => {
        const v = u[x.id], bn = bannerStyle(v);
        return h('button', { type: 'button', class: 'lbr r' + (i + 1) + (x.id === me() ? ' me' : '') + plateCls(v), style: bn + plateStyle(v), onclick: () => profile(x.id) },
          h('span', { class: 'rn' }, '#' + (i + 1)), avatar(x.id, v.name, 44, false, true),
          h('div', { class: 'lc2' }, h('span', { class: 'nm' }, displayTag(v.name, { ...v, uid: x.id })), unEl(v), h('div', { class: 'tg2' }, badge(v.role || 'member'))),
          h('div', { class: 'ct' }, h('b', {}, durLong(x.n)), h('small', {}, 'nonton')));
      };
      body.replaceChildren(h('div', { class: 'podium', style: bg ? `--pb:url("${bg}")` : '' }, slot(1), slot(0), slot(2)),
        h('h3', { class: 'lbs' }, 'Peringkat'), h('div', { class: 'lbl' }, L.map(row)),
        h('p', { class: 'aw-me hint' }, mine >= 0 ? 'Kamu di peringkat #' + (mine + 1) + ' dengan ' + durLong(L[mine].n) : 'Kamu belum menonton di periode ini'));
    }
    unsub = db.collection('watchStats').limit(100).onSnapshot(s => { stats = {}; s.forEach(d => { stats[d.id] = d.data(); }); failed = ''; draw(); },
      e => { failed = /permission|insufficient/i.test(e.message) ? 'Leaderboard belum aktif: Firestore Rules terbaru belum dipublish.' : 'Leaderboard gagal dimuat: ' + e.message; draw(); });
    draw();
    sheet(root, true);
    if (initial !== 'watch' && modes) modes.querySelectorAll('button')[MODES.findIndex(m => m[0] === initial)]?.click();
  }

  /* ---------- kartu "Top Penonton" di beranda Stream: podium 3 teratas + deretan peringkat, tab Today / Month / All Time ----------
     Memakai data watchStats yang sama dengan leaderboard nonton. Berlangganan hanya selama kartu terpasang di halaman. */
  const TOPB = [['d', 'Today'], ['m', 'Month'], ['all', 'All Time']];
  const durShort = sec => {
    sec = Math.max(0, Math.floor(Number(sec) || 0));
    const d = Math.floor(sec / 86400), j = Math.floor(sec % 86400 / 3600), m = Math.floor(sec % 3600 / 60);
    if (d) return d + 'h ' + j + 'j';
    if (j) return j + 'j ' + m + 'm';
    return Math.max(m, sec ? 1 : 0) + 'm';
  };
  /* kind: 'watch' (waktu nonton, tab Today / Month / All Time), 'level' (level akun), 'rich' (saldo Fragment terbanyak) */
  const TOPB_TITLE = { watch: 'Top Penonton', level: 'Top Level', rich: 'Top Tajir' };
  function topBoard(kind = 'watch') {
    let period = 'm', stats = {}, rich = {}, failed = '', unsubs = [], seen = false, sig = '';
    const podium = h('div', { class: 'tb-pod' }), rows = h('div', { class: 'tb-rows' });
    const seg = kind === 'watch' ? h('div', { class: 'tb-seg', role: 'tablist', 'aria-label': 'Periode peringkat' },
      ...TOPB.map(([k, t]) => h('button', { type: 'button', role: 'tab', class: 'tb-t' + (k === period ? ' on' : ''), 'aria-selected': String(k === period), onclick: e => {
        period = k; seg.querySelectorAll('button').forEach(b => { const on = b === e.currentTarget; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); }); draw(true);
      } }, t))) : null;
    const open = () => leaderboard(kind);
    const head = h('div', { class: 'tb-h' },
      h('button', { type: 'button', class: 'tb-title', onclick: open }, h('b', {}, TOPB_TITLE[kind]), icon('chevr', 18, 2.4)), seg);
    const root = h('section', { class: 'tb tb-' + kind, 'aria-label': TOPB_TITLE[kind] }, head, podium, rows);
    function rank() {
      const u = users();
      if (kind === 'level') return typeof ctx.levelInfo === 'function'
        ? rankLevels(Object.keys(u), id => ctx.levelInfo(id)).slice(0, 20).map(x => ({ id: x.id, n: x.level, text: 'Lv. ' + x.level })) : [];
      if (kind === 'rich') return Object.entries(rich).filter(([id, n]) => n > 0 && u[id]).map(([id, n]) => ({ id, n, text: fmtCount(n) })).sort((a, b) => b.n - a.n).slice(0, 20);
      const keys = periodKeys(Date.now(), tz);
      return Object.entries(stats).map(([id, s]) => ({ id, n: periodSeconds(s, period, keys), all: s.sec || 0 })).filter(x => x.n > 0 && u[x.id]).sort((a, b) => b.n - a.n || b.all - a.all).slice(0, 20).map(x => ({ ...x, text: durShort(x.n) }));
    }
    const tick = () => h('span', { class: 'tb-v', 'aria-label': 'Terverifikasi' }, icon('check', 11, 3.4));
    const isV = v => !!v && v.role && v.role !== 'member';
    const EMPTY = { watch: 'Belum ada yang nonton di periode ini.', level: 'Belum ada level. Kirim pesan di chat dan levelmu naik.', rich: 'Belum ada yang tajir. Kumpulkan Fragment dari nonton dan komik.' };
    function draw(force) {
      if (failed) { podium.replaceChildren(); sig = ''; return rows.replaceChildren(h('p', { class: 'tb-empty', role: 'alert' }, failed)); }
      const L = rank(), u = users(), key = kind + period + L.map(x => x.id + ':' + x.text + ':' + (u[x.id]?.name || '')).join('|');
      if (!force && key === sig) return; sig = key;
      // Podium: avatar + nama + nilai di atas alas bertingkat (#1 paling tinggi, bermahkota).
      const slot = i => {
        const x = L[i], n = i + 1;
        if (!x) return h('div', { class: 'tb-s s' + n + ' vac' }, h('div', { class: 'tb-ring' }), h('span', { class: 'tb-pn' }, '-'), h('span', { class: 'tb-ped' }, h('b', {}, String(n))));
        const v = u[x.id];
        return h('button', { type: 'button', class: 'tb-s s' + n, 'aria-label': 'Peringkat ' + n + ': ' + (v.name || 'Anggota') + ', ' + x.text, onclick: () => profile(x.id) },
          i === 0 ? h('span', { class: 'tb-crown', 'aria-hidden': 'true' }, icon('crown', 26, 1.8)) : null,
          h('div', { class: 'tb-ring' }, avatar(x.id, v.name, i === 0 ? 84 : 58, false, true)),
          h('span', { class: 'tb-pn' }, displayTag(v.name, { ...v, uid: x.id })),
          h('span', { class: 'tb-pv' }, x.text),
          h('span', { class: 'tb-ped' }, h('b', {}, String(n))));
      };
      podium.replaceChildren(slot(1), slot(0), slot(2));
      if (!L.length) return rows.replaceChildren(h('p', { class: 'tb-empty' }, kind === 'watch' && period === 'd' ? 'Belum ada yang nonton hari ini.' : EMPTY[kind]));
      // Deretan di bawah podium: peringkat 4 dst. Posisimu ditaruh paling depan bila di luar tiga besar.
      const pill = (x, i) => {
        const v = u[x.id];
        return h('button', { type: 'button', class: 'tb-r' + (x.id === me() ? ' me' : ''), onclick: () => profile(x.id) },
          h('b', { class: 'tb-n' }, '#' + (i + 1)), avatar(x.id, v.name, 34, false, false),
          h('span', { class: 'tb-nm' }, displayTag(v.name, { ...v, uid: x.id })), isV(v) ? tick() : null, h('span', { class: 'tb-val' }, x.text));
      };
      const mi = L.findIndex(x => x.id === me()), rest = L.map((x, i) => [x, i]).filter(([, i]) => i >= 3);
      if (mi >= 3) rest.sort((a, b) => (b[1] === mi) - (a[1] === mi));
      rows.hidden = !rest.length;
      rows.replaceChildren(...rest.map(([x, i]) => pill(x, i)));
    }
    if (kind === 'watch') unsubs.push(db.collection('watchStats').limit(100).onSnapshot(s => { stats = {}; s.forEach(d => { stats[d.id] = d.data(); }); failed = ''; draw(); },
      e => { failed = /permission|insufficient/i.test(e.message) ? 'Peringkat belum aktif: Firestore Rules terbaru belum dipublish.' : 'Peringkat gagal dimuat.'; draw(); }));
    if (kind === 'rich') {
      if (typeof ctx.fragTopSync === 'function') ctx.fragTopSync();
      unsubs.push(db.collection('fragmentTop').orderBy('bal', 'desc').limit(50).onSnapshot(sn => { rich = {}; sn.forEach(d => { rich[d.id] = Number(d.data().bal) || 0; }); failed = ''; draw(); },
        e => { failed = /permission|insufficient/i.test(e.message) ? 'Top Tajir belum aktif: Firestore Rules terbaru belum dipublish.' : 'Top Tajir gagal dimuat.'; draw(); }));
    }
    // Daftar pengguna dan level datang dari chat dan bisa berubah; gambar ulang hanya bila isinya berbeda. Lepas langganan setelah kartu hilang.
    const watch = setInterval(() => {
      if (root.isConnected) { seen = true; if (kind !== 'watch') draw(); return; }
      if (seen) { clearInterval(watch); unsubs.forEach(f => f()); unsubs = []; }
    }, 2500);
    draw(true);
    return root;
  }

  return { comments, leaderboard, topBoard, watchTimer, episodeInfo, animeEpisodes, vote, markViewed, progressOf, recent, saveProgress, removeProgress, fmtCount, progressRatio };
}
