// Voice chat + nobar bergaya Discord. Suara: WebRTC mesh (maks. beberapa orang per channel), sinyal lewat Firestore.
// Nobar: tontonan dipilih dari katalog stream (anime/donghua/drakor), video langsung (mp4/HLS) disinkronkan lewat dokumen status; berbagi layar (desktop) lewat track video WebRTC.
import firebase from 'firebase/compat/app';
import 'firebase/compat/firestore';
import Hls from 'hls.js';
import SETTING from '../lib/setting';
import { createNobarPicker } from './picker.js';
import { createDock } from './dock.js';
import { isActive, sortMembers, shouldInitiate, isPolite, watchMedia, syncTarget, needsSeek, clockOffset, rms, isSpeaking, fmtTime, readSignal, canJoin } from './model.mjs';
import { playSfx, unlockAudio } from '../games/sfx.js';

const P = {
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  micoff: '<path d="M9 9v2a3 3 0 0 0 5 2.2M15 9.3V6a3 3 0 0 0-5.8-1M5 11a7 7 0 0 0 11.2 5.6M19 11a7 7 0 0 1-.6 2.8M12 18v3M3 3l18 18"/>',
  head: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/>',
  headoff: '<path d="M4 15v-3a8 8 0 0 1 12-6.9M20 12v3"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/><path d="M3 3l18 18"/>',
  leave: '<path d="M4 15c4-4 12-4 16 0l-2 3-3.5-1.5V14a9 9 0 0 0-5 0v2.5L6 18z"/>',
  screen: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
  play: '<path d="M8 5v14l11-7z"/>',
  speaker: '<path d="M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',
  film: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M3 15h18M8 4v16M16 4v16"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>'
};

export function createVoice({ h, state, toast, avatar, isFounder, openVoice }) {
  const cfg = SETTING.voice;
  const EST = { serverTimestamps: 'estimate' };
  const db = () => firebase.firestore();
  const roomRef = id => db().collection('voice').doc(id);
  const ns = 'http://www.w3.org/2000/svg';
  const ico = (name, size = 20) => {
    const s = document.createElementNS(ns, 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', size); s.setAttribute('height', size);
    s.setAttribute('fill', name === 'play' ? 'currentColor' : 'none'); s.setAttribute('stroke', 'currentColor');
    s.setAttribute('stroke-width', '2'); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round');
    s.setAttribute('aria-hidden', 'true'); s.innerHTML = P[name]; return s;
  };

  let root = null, lobbyOff = [], session = null;
  const rooms = {};          // id -> anggota aktif
  let offset = 0;            // jam server - jam lokal
  const serverNow = () => Date.now() + offset;
  const me = () => { const S = state(); return { uid: S.uid, name: S.users?.[S.uid]?.name || S.me?.name || 'Anggota' }; };

  // Tutup tampilan halaman Voice saja. Sesi (mic, peer, nobar) tetap hidup dan ikon melayang yang mewakilinya.
  function destroy() {
    lobbyOff.forEach(f => f()); lobbyOff = [];
    root = null;
    session?.park();
    updateDock();
  }
  // Keluar dari saluran sepenuhnya (dipakai bila aplikasi benar-benar ditutup).
  function shutdown() { destroy(); if (session) leave(true); }

  // Ikon melayang: tampil hanya bila masih di saluran tetapi halaman Voice tidak terbuka.
  const dock = createDock({ h, ico, onOpen: () => openVoice?.(), onMute: () => session?.toggleMute(), onLeave: () => leave() });
  function updateDock() {
    if (!session) { dock.destroy(); return; }
    dock.update({ name: channel(session.room)?.name || 'Voice', count: (rooms[session.room] || []).length, muted: session.muted, speaking: session.speaking.size > 0 }, !root);
  }
  const sigs = {};
  const memSig = list => list.map(m => [m.uid, m.name, m.muted ? 1 : 0, m.deaf ? 1 : 0, m.sharing ? 1 : 0].join('|')).join(',');
  // true bila daftar/status anggota berubah (detak jantung saja tidak dihitung, supaya panggung tidak digambar ulang tiap 20 detik)
  function ingest(id, snap) {
    rooms[id] = sortMembers(snap.docs.map(d => d.data(EST)).filter(m => isActive(m, serverNow())));
    const mine = snap.docs.find(d => d.id === state().uid);
    if (mine && !mine.metadata.hasPendingWrites) { const hb = mine.data(EST).hb; if (hb?.toMillis) offset = clockOffset(hb.toMillis(), Date.now()); }
    const sg = memSig(rooms[id]), changed = sigs[id] !== sg; sigs[id] = sg; return changed;
  }

  // ---------- tampilan utama ----------
  function mount(content) {
    lobbyOff.forEach(f => f()); lobbyOff = [];
    root = h('div', { class: 'vc' });
    content.append(root);
    for (const ch of cfg.channels) {
      lobbyOff.push(roomRef(ch.id).collection('members').onSnapshot(snap => {
        const ch2 = ingest(ch.id, snap);
        if (!root || !ch2) return;
        drawSide();
      }, () => {}));
    }
    drawAll();
    updateDock();
  }

  const channel = id => cfg.channels.find(c => c.id === id);
  const memberRow = (m, o = {}) => {
    const row = h('div', { class: 'vc-m' + (o.compact ? ' compact' : ''), 'data-vc-uid': m.uid },
      h('span', { class: 'vc-av', 'data-vc-ring': m.uid }, avatar(m.uid, m.name, o.compact ? 24 : 32, false, false)),
      h('span', { class: 'vc-mn' }, m.name || 'Anggota'),
      h('span', { class: 'vc-mi' }, m.sharing ? h('b', { class: 'vc-live' }, 'LIVE') : null, m.deaf ? ico('headoff', 14) : m.muted ? ico('micoff', 14) : null));
    return row;
  };

  const sideEl = h('aside', { class: 'vc-side' });
  const mainEl = h('section', { class: 'vc-main' });
  function drawAll() { root.replaceChildren(sideEl, mainEl); root.classList.toggle('in-room', !!session); drawSide(); drawMain(); }

  function drawSide() {
    if (!root) return;
    const u = me();
    const list = cfg.channels.map(ch => {
      const ms = rooms[ch.id] || [];
      const on = session?.room === ch.id;
      return h('div', { class: 'vc-ch' + (on ? ' on' : '') },
        h('button', { type: 'button', class: 'vc-chb', onclick: () => join(ch.id) }, ico('speaker', 18), h('span', {}, ch.name), h('em', {}, ms.length + '/' + cfg.max)),
        ms.length ? h('div', { class: 'vc-chm' }, ...ms.map(m => memberRow(m, { compact: true }))) : null);
    });
    sideEl.replaceChildren(
      h('div', { class: 'vc-sh' }, h('strong', {}, SETTING.appName || 'Komunitas'), h('small', {}, 'Voice & Nobar')),
      h('div', { class: 'vc-lab' }, 'SALURAN SUARA'),
      h('div', { class: 'vc-chs' }, ...list),
      h('div', { class: 'vc-user' },
        h('span', { class: 'vc-av', 'data-vc-ring': u.uid }, avatar(u.uid, u.name, 34, false, false)),
        h('div', { class: 'vc-un' }, h('b', {}, u.name), h('small', {}, session ? 'Terhubung · ' + channel(session.room).name : 'Tidak terhubung')),
        session ? h('button', { type: 'button', class: 'vc-ib', 'aria-label': session.muted ? 'Nyalakan mikrofon' : 'Matikan mikrofon', onclick: () => session.toggleMute() }, ico(session.muted ? 'micoff' : 'mic', 18)) : null,
        session ? h('button', { type: 'button', class: 'vc-ib', 'aria-label': 'Keluar dari voice', onclick: () => leave() }, ico('leave', 18)) : null));
    applySpeaking();
  }

  function drawMain() {
    if (!root) return;
    if (!session) {
      mainEl.replaceChildren(h('div', { class: 'vc-empty' }, ico('speaker', 44),
        h('h3', {}, 'Pilih saluran suara'),
        h('p', {}, 'Ketuk saluran di samping untuk masuk. Mikrofon dipakai hanya setelah kamu masuk, dan berhenti saat keluar atau pindah halaman.')));
      return;
    }
    session.draw(mainEl);
  }

  function applySpeaking() {
    updateDock();
    if (!root) return;
    const sp = session?.speaking || new Set();
    root.querySelectorAll('[data-vc-ring]').forEach(el => el.classList.toggle('speaking', sp.has(el.dataset.vcRing)));
  }

  // ---------- sesi voice ----------
  async function join(roomId) {
    const u = me();
    if (!u.uid) return toast('Masuk dulu untuk memakai voice');
    if (session?.room === roomId) { root.classList.add('in-room'); return; }
    if (!window.RTCPeerConnection || !navigator.mediaDevices) return toast('Browser ini belum mendukung voice chat (butuh HTTPS)');
    if (!canJoin(rooms[roomId] || [], u.uid, cfg.max)) return toast('Saluran penuh (maks. ' + cfg.max + ' orang)');
    // Buka AudioContext sinkron di dalam klik pengguna agar browser/HP tidak membisukan suara WebRTC
    unlockAudio();
    if (session) leave(true);
    const s = newSession(roomId, u);
    s.unlockVoiceAudio();
    session = s;
    root.classList.add('in-room');
    drawSide(); drawMain(); updateDock();
    try { await s.start(); playSfx('voiceJoin'); } catch (e) { if (session === s) { toast(e?.message || 'Gagal masuk saluran'); leave(true); } }
  }

  function leave(silent) {
    const s = session; session = null;
    if (s) s.stop();
    if (!silent) playSfx('voiceLeave');
    updateDock();
    if (root) { root.classList.remove('in-room'); drawSide(); drawMain(); }
    if (!silent) toast('Keluar dari voice');
  }

  function newSession(roomId, u) {
    const ref = roomRef(roomId);
    const members = ref.collection('members'), signals = ref.collection('signals'), watchDoc = ref.collection('watch').doc('state');
    const peers = new Map();
    const offs = [];
    const s = {
      room: roomId, muted: false, deaf: false, speaking: new Set(), sharing: false, audioBlocked: false,
      joined: false, shell: null, buffering: false, mic: null, screen: null, ctx: null, meters: new Map(), watch: null, stageSel: 'watch', gotFirstMembers: false
    };
    let mineData = null, lastSig = '', hbTimer = 0, speakTimer = 0, driftTimer = 0, applying = false;
    // PENTING: jangan pakai atribut hidden (display:none memutus audio di Safari/Android WebView)
    const els = { audioBox: h('div', { class: 'vc-audio', 'aria-hidden': 'true' }) };
    document.body.append(els.audioBox);
    let hls = null, video = null, loadedUrl = '';

    s.unlockVoiceAudio = () => {
      unlockAudio();
      try {
        if (!s.ctx) s.ctx = new (window.AudioContext || window.webkitAudioContext)();
        if (s.ctx.state === 'suspended') s.ctx.resume().catch(() => {});
      } catch {}
      let anyBlocked = false;
      for (const p of peers.values()) {
        p.extra.forEach(a => { a.muted = s.deaf; a.play?.().catch(() => {}); });
        if (p.audio) {
          p.audio.muted = s.deaf;
          p.audio.volume = 1;
          const pr = p.audio.play?.();
          if (pr && typeof pr.catch === 'function') pr.catch(() => { anyBlocked = true; s.audioBlocked = true; drawIfActive(); });
        }
      }
      if (!anyBlocked && s.audioBlocked) { s.audioBlocked = false; drawIfActive(); }
    };

    const patchSelf = extra => members.doc(u.uid).update({ hb: firebase.firestore.FieldValue.serverTimestamp(), ...extra }).catch(() => {});
    const send = (to, type, payload) => signals.add({ from: u.uid, to, type, data: JSON.stringify(payload), t: firebase.firestore.FieldValue.serverTimestamp() }).catch(() => {});

    // ----- batas bitrate -----
    // Mesh WebRTC mengirim satu salinan ke tiap orang. Tanpa batas, upload pembagi layar penuh dan semua tersendat.
    function tune(sender, kind) {
      try {
        const pr = sender.getParameters(); if (!pr.encodings || !pr.encodings.length) pr.encodings = [{}];
        if (kind === 'video') { pr.encodings[0].maxBitrate = Math.round(Math.min(2_500_000, 4_000_000 / Math.max(1, peers.size))); pr.encodings[0].maxFramerate = 30; }
        else pr.encodings[0].maxBitrate = 48_000;
        sender.setParameters(pr).catch(() => {});
      } catch { /* browser tanpa setParameters */ }
    }
    function addScreenTo(p) {
      s.screen.getTracks().forEach(t => { if (t.kind === 'video') t.contentHint = 'motion'; const sn = p.pc.addTrack(t, s.screen); tune(sn, t.kind); });
    }

    // ----- peer -----
    function ensurePeer(uid) {
      if (peers.has(uid)) return peers.get(uid);
      const pc = new RTCPeerConnection({ iceServers: cfg.iceServers, iceCandidatePoolSize: 4 });
      const p = { uid, pc, polite: isPolite(u.uid, uid), making: false, ignore: false, pending: [], audio: null, extra: new Map(), video: null, discTimer: 0 };
      peers.set(uid, p);
      if (s.mic && s.mic.getAudioTracks().length) {
        const micTrack = s.mic.getAudioTracks()[0];
        p.sender = pc.addTrack(micTrack, s.mic);
        tune(p.sender, 'audio');
      } else {
        const tr = pc.addTransceiver('audio', { direction: 'recvonly' });
        p.sender = tr.sender;
      }
      if (s.screen) addScreenTo(p);
      pc.onicecandidate = e => { if (e.candidate) send(uid, 'ice', e.candidate.toJSON()); };
      pc.onnegotiationneeded = async () => {
        try { p.making = true; await pc.setLocalDescription(); send(uid, 'desc', pc.localDescription.toJSON()); }
        catch { /* dicoba lagi saat ada perubahan berikutnya */ } finally { p.making = false; }
      };
      pc.ontrack = e => {
        if (e.track.kind === 'audio' && p.audio && e.streams && e.streams[0] && p.audio.srcObject && p.audio.srcObject.id !== e.streams[0].id) {
          // audio berbagi layar: elemen terpisah, jangan menimpa suara mic orang itu
          const st = e.streams[0];
          if (!p.extra.has(st.id)) {
            const a = h('audio', { autoplay: true, playsinline: true }); a.playsInline = true; a.muted = s.deaf; a.srcObject = st;
            els.audioBox.append(a); p.extra.set(st.id, a);
            a.play?.().catch(() => { s.audioBlocked = true; drawIfActive(); });
            const gone = () => { a.remove(); p.extra.delete(st.id); };
            st.onremovetrack = gone; e.track.onended = gone;
          }
        } else if (e.track.kind === 'audio') {
          if (!p.audio) {
            p.audio = h('audio', { autoplay: true, playsinline: true });
            p.audio.playsInline = true;
            p.audio.volume = 1;
            els.audioBox.append(p.audio);
          }
          const stream = e.streams && e.streams[0] ? e.streams[0] : new MediaStream([e.track]);
          p.audio.srcObject = stream;
          p.audio.muted = s.deaf;
          p.audio.volume = 1;
          const pr = p.audio.play?.();
          if (pr && typeof pr.then === 'function') {
            pr.then(() => { if (s.audioBlocked) { s.audioBlocked = false; drawIfActive(); } })
              .catch(() => { s.audioBlocked = true; drawIfActive(); });
          }
          meter(uid, stream);
        } else {
          p.video = e.streams[0] || new MediaStream([e.track]);
          e.track.onended = () => { p.video = null; s.stageSel = 'watch'; drawIfActive(); };
          s.stageSel = uid; drawIfActive();
        }
      };
      pc.onconnectionstatechange = () => {
        clearTimeout(p.discTimer);
        if (pc.connectionState === 'failed') pc.restartIce?.();
        else if (pc.connectionState === 'disconnected') p.discTimer = setTimeout(() => { if (pc.connectionState === 'disconnected') pc.restartIce?.(); }, 3500);
        drawIfActive();
      };
      return p;
    }
    function dropPeer(uid) {
      const p = peers.get(uid); if (!p) return;
      peers.delete(uid); p.pc.close(); p.audio?.remove(); p.extra.forEach(a => a.remove()); s.meters.delete(uid); s.speaking.delete(uid);
      if (s.stageSel === uid) s.stageSel = 'watch';
    }
    async function onSignal(doc) {
      const d = readSignal(doc.data(), u.uid);
      doc.ref.delete().catch(() => {});
      if (!d) return;
      const p = ensurePeer(d.from), pc = p.pc;
      try {
        if (d.type === 'desc') {
          const collision = d.payload.type === 'offer' && (p.making || pc.signalingState !== 'stable');
          p.ignore = !p.polite && collision;
          if (p.ignore) return;
          await pc.setRemoteDescription(d.payload);
          for (const c of p.pending.splice(0)) await pc.addIceCandidate(c).catch(() => {});
          if (d.payload.type === 'offer') { await pc.setLocalDescription(); send(d.from, 'desc', pc.localDescription.toJSON()); }
        } else if (!p.ignore) {
          if (pc.remoteDescription) await pc.addIceCandidate(d.payload).catch(() => {}); else p.pending.push(d.payload);
        }
      } catch { /* sinyal usang diabaikan */ }
    }

    // ----- pengukur suara -----
    function meter(uid, stream) {
      try {
        if (!s.ctx) s.ctx = new (window.AudioContext || window.webkitAudioContext)();
        const an = s.ctx.createAnalyser(); an.fftSize = 512;
        s.ctx.createMediaStreamSource(stream).connect(an);
        s.meters.set(uid, { an, buf: new Uint8Array(an.fftSize) });
      } catch { /* tanpa indikator bicara */ }
    }
    function tickSpeaking() {
      const now = new Set();
      for (const [uid, m] of s.meters) {
        if (uid === u.uid && s.muted) continue;
        m.an.getByteTimeDomainData(m.buf);
        if (isSpeaking(rms(m.buf))) now.add(uid);
      }
      const changed = now.size !== s.speaking.size || [...now].some(x => !s.speaking.has(x));
      s.speaking = now;
      if (changed) applySpeaking();
    }

    // ----- anggota -----
    s.onMembers = snap => {
      const active = sortMembers(snap.docs.map(d => d.data(EST)).filter(m => isActive(m, serverNow())));
      const mine = active.find(m => m.uid === u.uid);
      if (mine) mineData = mine;
      const exists = snap.docs.some(d => d.id === u.uid);
      if (exists) s.joined = true;
      else if (s.joined && s.gotFirstMembers) { toast('Kamu dikeluarkan dari saluran'); leave(true); return; }
      s.gotFirstMembers = true;
      const others = active.filter(m => m.uid !== u.uid);
      const before = peers.size;
      for (const m of others) if (mineData && !peers.has(m.uid) && shouldInitiate(mineData, m)) ensurePeer(m.uid);
      for (const uid of [...peers.keys()]) if (!others.some(m => m.uid === uid)) dropPeer(uid);
      const sg = memSig(active);
      if (sg !== lastSig || peers.size !== before || !s.shell) { lastSig = sg; drawIfActive(); }
    };

    // ----- nobar -----
    function setupVideo(url, kind) {
      if (loadedUrl === url && video) return;
      teardownVideo(); loadedUrl = url;
      video = h('video', { class: 'vc-video', playsinline: true, controls: true, preload: 'auto' });
      video.onplay = () => userWatch(); video.onpause = () => userWatch(); video.onseeked = () => userWatch();
      if (kind === 'hls' && !video.canPlayType('application/vnd.apple.mpegurl') && Hls.isSupported()) {
        hls = new Hls({ capLevelToPlayerSize: true, maxBufferLength: 40, maxMaxBufferLength: 90, backBufferLength: 30, startFragPrefetch: true, manifestLoadingMaxRetry: 4, levelLoadingMaxRetry: 4, fragLoadingMaxRetry: 6 });
        hls.loadSource(url); hls.attachMedia(video);
        hls.on(Hls.Events.ERROR, (_, d) => {
          if (!d.fatal) return;
          if (d.type === Hls.ErrorTypes.NETWORK_ERROR && d.details !== 'manifestParsingError') { hls.startLoad(); return; }
          if (d.type === Hls.ErrorTypes.MEDIA_ERROR) { hls.recoverMediaError(); return; }
          // Url tanpa ekstensi bisa saja berkas biasa: coba putar langsung sekali sebelum menyerah.
          if (d.details === 'manifestParsingError' && video && !video.src) { hls.destroy(); hls = null; video.src = url; return; }
          toast('Video gagal dimuat');
        });
      } else video.src = url;
      video.addEventListener('error', () => toast('Video tidak bisa diputar (tautan atau CORS)'));
      // indikator "Memuat…" hanya muncul bila macet lebih dari 0,7 dtk (tanpa kedip)
      const setBuf = on => { s.buffering = on; video?.parentNode?.classList?.toggle('buffering', on); };
      let bufT = 0;
      const wait = () => { clearTimeout(bufT); bufT = setTimeout(() => setBuf(true), 700); };
      const ok = () => { clearTimeout(bufT); if (s.buffering) setBuf(false); };
      video.addEventListener('waiting', wait); video.addEventListener('stalled', wait);
      ['playing', 'canplay', 'seeked', 'pause'].forEach(ev => video.addEventListener(ev, ok));
    }
    function teardownVideo() { s.buffering = false; if (hls) { hls.destroy(); hls = null; } if (video) { video.pause(); video.removeAttribute('src'); video.load?.(); } video = null; loadedUrl = ''; }
    // Jendela abaikan event pemutar akibat perintah dari orang lain (seek HLS bisa selesai >400 ms kemudian).
    let lockTimer = 0;
    const lock = fn => { applying = true; clearTimeout(lockTimer); try { fn(); } finally { lockTimer = setTimeout(() => { applying = false; }, 1500); } };
    function applyWatch(d) {
      s.watch = d;
      if (!d || !d.url) { teardownVideo(); drawIfActive(); return; }
      const m = watchMedia(d.url);
      if (!m.ok) return;
      const fresh = loadedUrl !== m.url;
      setupVideo(m.url, m.kind);
      const target = syncTarget(d, serverNow());
      lock(() => {
        if (needsSeek(video.currentTime, target, fresh ? 0.3 : 1.5)) video.currentTime = target;
        video.playbackRate = 1;
        if (d.playing) video.play().catch(() => { s.needTap = true; drawIfActive(); }); else video.pause();
      });
      if (fresh) drawIfActive();
    }
    let userTimer = 0;
    function userWatch() {
      if (applying || !video || !s.watch || s.needTap || s.parked) return;
      // Hanya kirim bila benar-benar beda dari status bersama (mencegah saling timpa antar perangkat saat buffering / autoplay diblokir).
      const want = s.watch, tgt = syncTarget(want, serverNow());
      if (!video.paused === !!want.playing && !needsSeek(video.currentTime, tgt, 1.5)) return;
      clearTimeout(userTimer);
      userTimer = setTimeout(() => pushWatch({ playing: !video.paused, pos: video.currentTime }), 150);
    }
    function pushWatch(patch) {
      const cur = s.watch || {};
      return watchDoc.set({ url: cur.url || '', title: cur.title || '', playing: false, pos: 0, ...patch, by: u.uid, at: firebase.firestore.FieldValue.serverTimestamp(), seq: (cur.seq || 0) + 1 }).catch(() => toast('Gagal menyinkronkan nobar'));
    }
    // Sumber sudah dipilih dari katalog (bukan diketik): m = {url, kind} hasil pickMedia.
    function startWatch(m, title) {
      const w = watchMedia(m?.url);
      if (!w.ok) return toast('Sumber video tidak valid');
      s.form = null;
      pushWatch({ url: w.url, title: String(title || '').trim().slice(0, 80), playing: true, pos: 0 });
      drawIfActive();
    }
    function stopWatch() { watchDoc.delete().catch(() => {}); }
    function openWatchForm() {
      s.form = createNobarPicker({ h, ico, toast, origin: location.origin,
        onPick: (m, title) => startWatch(m, title),
        onCancel: () => { s.form = null; drawIfActive(); } });
      drawIfActive();
      s.form.querySelector('input')?.focus();
    }

    // ----- layar -----
    async function toggleScreen() {
      if (s.screen) return stopScreen();
      if (!navigator.mediaDevices.getDisplayMedia) return toast('Berbagi layar hanya tersedia di browser desktop');
      try {
        s.screen = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 30, max: 30 }, width: { max: 1920 } }, audio: true });
      } catch { return; }
      s.screen.getVideoTracks()[0].onended = () => stopScreen();
      for (const p of peers.values()) addScreenTo(p);
      s.sharing = true; s.stageSel = u.uid; patchSelf({ sharing: true }); drawIfActive();
    }
    function stopScreen() {
      if (!s.screen) return;
      const tracks = s.screen.getTracks();
      for (const p of peers.values()) for (const sn of p.pc.getSenders()) if (sn.track && tracks.includes(sn.track)) p.pc.removeTrack(sn);
      tracks.forEach(t => t.stop()); s.screen = null; s.sharing = false;
      if (s.stageSel === u.uid) s.stageSel = 'watch';
      patchSelf({ sharing: false }); drawIfActive();
    }

    // ----- kontrol -----
    s.toggleMute = () => {
      s.muted = !s.muted; s.mic?.getAudioTracks().forEach(t => { t.enabled = !s.muted; });
      patchSelf({ muted: s.muted }); drawSide(); drawIfActive();
    };
    s.toggleDeaf = () => {
      s.deaf = !s.deaf; for (const p of peers.values()) { if (p.audio) p.audio.muted = s.deaf; p.extra.forEach(a => { a.muted = s.deaf; }); }
      if (s.deaf && !s.muted) s.toggleMute(); else patchSelf({ deaf: s.deaf });
      drawIfActive();
    };
    const drawIfActive = () => { if (session !== s) return; updateDock(); if (root) { s.parked = false; s.draw(mainEl); drawSide(); } };
    // Saat halaman Voice ditutup, video nobar dipindah ke wadah tersembunyi: elemen video yang keluar dari dokumen otomatis dijeda browser.
    s.park = () => { if (!video) return; s.parked = true; lock(() => els.audioBox.append(video)); };

    // ----- gambar area utama -----
    // Kerangka dibuat sekali, tiap bagian hanya diganti bila isinya benar-benar berubah.
    // Elemen video nobar tidak pernah dicabut dari DOM oleh pembaruan biasa (mencabutnya membuat video kedip, memuat ulang, dan bisa memicu "pause" ke semua orang).
    function videoBox(stream, own) {
      const v = h('video', { class: 'vc-video', autoplay: true, playsinline: true, muted: own, controls: true });
      v.srcObject = stream; if (own) v.muted = true; v.play?.().catch(() => {});
      return v;
    }
    const tileCache = new Map(), sig = {};
    const ST_TEXT = { connected: 'Terhubung', connecting: 'Menyambung…', new: 'Menyambung…', failed: 'Gagal', disconnected: 'Terputus' };
    function buildShell() {
      const sh = { top: h('header', { class: 'vc-top' }), warn: h('div', { class: 'vc-slot' }), form: h('div', { class: 'vc-slot' }), tabs: h('div', { class: 'vc-tabs' }),
        stageBox: h('div', { class: 'vc-stagebox' }), grid: h('div', { class: 'vc-grid' }), bar: h('div', { class: 'vc-bar' }), stage: null };
      sh.root = h('div', { class: 'vc-room' }, sh.top, sh.warn, sh.form, sh.tabs, sh.stageBox, sh.grid, sh.bar);
      return sh;
    }
    s.draw = host => {
      s.parked = false;
      let sh = s.shell;
      if (!sh || sh.root.parentNode !== host) {
        sh = s.shell = buildShell(); host.replaceChildren(sh.root); tileCache.clear(); for (const k in sig) delete sig[k];
      }
      const list = sortMembers(rooms[roomId] || []);
      const ch = channel(roomId);
      const sharers = [...peers.values()].filter(p => p.video).map(p => ({ uid: p.uid, stream: p.video })).concat(s.screen ? [{ uid: u.uid, stream: s.screen, own: true }] : []);
      const nameOf = uid => list.find(m => m.uid === uid)?.name || 'Anggota';

      // header
      const hk = [ch.name, list.length, !!s.mic].join('|');
      if (sig.top !== hk) {
        sig.top = hk;
        const testBtn = h('button', { type: 'button', class: 'vc-test', onclick: () => { s.unlockVoiceAudio(); playSfx('correct'); toast(s.mic ? 'Audio & mikrofon aktif' : 'Audio speaker aktif (mode pendengar)'); } }, ico('speaker', 15), h('span', {}, 'Tes Suara'));
        sh.top.replaceChildren(h('button', { type: 'button', class: 'vc-back', 'aria-label': 'Daftar saluran', onclick: () => root.classList.remove('in-room') }, ico('back', 20)),
          h('span', { class: 'vc-tico' }, ico('speaker', 18)), h('div', { class: 'vc-tt' }, h('b', {}, ch.name), h('small', {}, s.mic ? 'Mikrofon aktif' : 'Hanya mendengar')),
          h('span', { class: 'vc-cnt' }, h('i', {}), list.length + ' online'), testBtn);
      }
      // peringatan audio diblokir
      if (sig.warn !== !!s.audioBlocked) {
        sig.warn = !!s.audioBlocked;
        sh.warn.replaceChildren(...(s.audioBlocked ? [h('button', { type: 'button', class: 'vc-audio-warn', onclick: () => { s.unlockVoiceAudio(); playSfx('voiceJoin'); toast('Audio voice diaktifkan'); } },
          ico('speaker', 18), h('span', {}, 'Suara diblokir browser. Ketuk di sini untuk mengaktifkan'))] : []));
      }
      // formulir pemilih nobar
      if (sh.form.firstChild !== s.form) sh.form.replaceChildren(...(s.form ? [s.form] : []));

      // panggung
      const share = s.stageSel !== 'watch' ? sharers.find(x => x.uid === s.stageSel) : null;
      const watching = !share && s.watch && s.watch.url && video;
      let key, build;
      if (share) {
        key = 'share:' + share.uid + ':' + share.stream.id + ':' + nameOf(share.uid);
        build = () => h('div', { class: 'vc-stage' }, videoBox(share.stream, share.own), h('span', { class: 'vc-tag' }, ico('screen', 14), share.own ? 'Layarmu' : 'Layar ' + nameOf(share.uid)));
      } else if (watching) {
        const t = s.watch;
        key = 'watch:' + loadedUrl + '|' + (t.title || '') + '|' + nameOf(t.by) + '|' + (s.needTap ? 1 : 0);
        build = () => h('div', { class: 'vc-stage' }, video,
          h('span', { class: 'vc-tag' }, ico('film', 14), (t.title || 'Nobar') + ' · diatur ' + nameOf(t.by)),
          h('div', { class: 'vc-buf' }, h('i', {}), h('span', {}, 'Memuat…')),
          s.needTap ? h('button', { type: 'button', class: 'vc-tap', onclick: () => { s.needTap = false; video.play().catch(() => {}); drawIfActive(); } }, ico('play', 28), 'Ketuk untuk ikut memutar') : null);
      } else {
        key = 'idle';
        build = () => h('div', { class: 'vc-stage idle' }, h('span', { class: 'vc-idico' }, ico('film', 34)), h('b', {}, 'Belum ada tontonan'), h('small', {}, 'Mulai nobar dari tombol film di bawah, atau bagikan layar (desktop)'));
      }
      if (sig.stage !== key || (watching && !sh.stage?.contains(video))) {
        const wasParked = watching && sig.stage === key;
        sig.stage = key; sh.stage = build(); sh.stageBox.replaceChildren(sh.stage);
        if (watching) {
          sh.stage.classList.toggle('buffering', !!s.buffering);
          if (wasParked && s.watch.playing && video.paused) lock(() => { video.play().catch(() => { s.needTap = true; }); });
        }
      }
      // tab
      const tk = s.stageSel + '|' + sharers.map(x => x.uid + (x.own ? 'o' : '') + nameOf(x.uid)).join(',');
      if (sig.tabs !== tk) {
        sig.tabs = tk;
        sh.tabs.replaceChildren(h('button', { type: 'button', class: 'vc-tab' + (s.stageSel === 'watch' ? ' on' : ''), onclick: () => { s.stageSel = 'watch'; drawIfActive(); } }, ico('film', 14), 'Nobar'),
          ...sharers.map(x => h('button', { type: 'button', class: 'vc-tab' + (s.stageSel === x.uid ? ' on' : ''), onclick: () => { s.stageSel = x.uid; drawIfActive(); } }, ico('screen', 14), x.own ? 'Layarmu' : nameOf(x.uid))));
      }
      // kisi anggota (ringkas bila ada panggung)
      const compact = key !== 'idle', founder = !!isFounder?.();
      sh.grid.classList.toggle('compact', compact);
      const tiles = list.map(m => {
        const p = peers.get(m.uid), self = m.uid === u.uid;
        const cs = self ? 'me' : p ? (p.pc.connectionState || 'new') : 'wait';
        const tsig = [m.name, m.muted, m.deaf, m.sharing, cs, compact, founder && !self].join('|');
        let c = tileCache.get(m.uid);
        if (!c || c.sig !== tsig) {
          c = { sig: tsig, el: h('div', { class: 'vc-tile' + (m.muted || m.deaf ? ' muted' : ''), 'data-vc-uid': m.uid, 'data-st': cs },
            h('span', { class: 'vc-av big', 'data-vc-ring': m.uid }, avatar(m.uid, m.name, compact ? 46 : 68, false, false)),
            h('i', { class: 'vc-eq', 'aria-hidden': 'true' }, h('u', {}), h('u', {}), h('u', {})),
            h('b', {}, m.name || 'Anggota'),
            h('small', { class: 'vc-st' }, h('i', {}), self ? 'Kamu' : p ? (ST_TEXT[cs] || '…') : 'Menunggu'),
            h('span', { class: 'vc-ti' }, m.sharing ? h('b', { class: 'vc-live' }, 'LIVE') : null, m.deaf ? ico('headoff', 14) : m.muted ? ico('micoff', 14) : null),
            founder && !self ? h('button', { type: 'button', class: 'vc-kick', 'aria-label': 'Keluarkan ' + m.name, onclick: () => members.doc(m.uid).delete().catch(() => toast('Gagal mengeluarkan')) }, ico('x', 14)) : null) };
          tileCache.set(m.uid, c);
        }
        return c.el;
      });
      for (const k of [...tileCache.keys()]) if (!list.some(m => m.uid === k)) tileCache.delete(k);
      sh.grid.replaceChildren(...tiles);
      // bar kontrol
      const canShare = !!navigator.mediaDevices?.getDisplayMedia;
      const bk = [s.muted, s.deaf, !!s.screen, !!s.watch?.url, canShare].join('|');
      if (sig.bar !== bk) {
        sig.bar = bk;
        const btn = (cls, label, icon, fn, pressed) => h('button', { type: 'button', class: 'vc-cb ' + cls, title: label, 'aria-label': label, ...(pressed === undefined ? {} : { 'aria-pressed': String(pressed) }), onclick: fn }, ico(icon, 22));
        sh.bar.replaceChildren(h('div', { class: 'vc-pill' },
          btn(s.muted ? 'off' : '', s.muted ? 'Nyalakan mikrofon' : 'Matikan mikrofon', s.muted ? 'micoff' : 'mic', () => s.toggleMute(), s.muted),
          btn(s.deaf ? 'off' : '', s.deaf ? 'Aktifkan suara' : 'Tulikan suara', s.deaf ? 'headoff' : 'head', () => s.toggleDeaf(), s.deaf),
          canShare ? btn(s.screen ? 'live' : '', s.screen ? 'Hentikan berbagi layar' : 'Bagikan layar', 'screen', toggleScreen, !!s.screen) : null,
          btn(s.watch?.url ? 'live' : '', s.watch?.url ? 'Hentikan nobar' : 'Mulai nobar', 'film', () => (s.watch?.url ? stopWatch() : openWatchForm())),
          btn('leave', 'Keluar dari voice', 'leave', () => leave())));
      }
      sh.root.querySelectorAll('[data-vc-ring]').forEach(el => el.classList.toggle('speaking', s.speaking.has(el.dataset.vcRing)));
    };

    // ----- mulai / berhenti -----
    s.start = async () => {
      // 1) dengarkan sinyal dulu dan buang yang usang, baru umumkan kehadiran
      await new Promise(res => {
        let first = true;
        offs.push(signals.where('to', '==', u.uid).onSnapshot(snap => {
          if (first) { first = false; snap.docs.forEach(d => d.ref.delete().catch(() => {})); res(); return; }
          snap.docChanges().forEach(c => { if (c.type === 'added') onSignal(c.doc); });
        }, () => res()));
      });
      // 2) mikrofon (boleh gagal: masuk sebagai pendengar)
      try {
        s.mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
        meter(u.uid, s.mic);
      } catch { toast('Mikrofon tidak diizinkan: masuk sebagai pendengar'); }
      // 3) umumkan kehadiran
      const ts = firebase.firestore.FieldValue.serverTimestamp;
      await members.doc(u.uid).set({ uid: u.uid, name: String(u.name).slice(0, 40), muted: false, deaf: false, sharing: false, joinedAt: ts(), hb: ts() });
      offs.push(members.onSnapshot(snap => { const c = ingest(roomId, snap); if (c && root) drawSide(); s.onMembers(snap); }, () => {}));
      offs.push(watchDoc.onSnapshot(sn => { if (!sn.metadata.hasPendingWrites || !sn.exists) applyWatch(sn.exists ? sn.data() : null); }, () => {}));
      hbTimer = setInterval(() => patchSelf({}), cfg.heartbeatMs);
      speakTimer = setInterval(tickSpeaking, 140);
      driftTimer = setInterval(() => {
        if (!video || !s.watch?.playing || video.paused || video.seeking || video.readyState < 3 || applying) return;
        const target = syncTarget(s.watch, serverNow()); if (target == null) return;
        const drift = video.currentTime - target, ad = Math.abs(drift);
        if (ad > 4) { video.playbackRate = 1; lock(() => { video.currentTime = target; }); }
        else if (ad > 0.7) video.playbackRate = drift > 0 ? 0.94 : 1.06;   // kejar pelan tanpa seek (tidak memicu buffering)
        else if (video.playbackRate !== 1) video.playbackRate = 1;
      }, 1500);
      window.addEventListener('pagehide', s.stop);
      drawIfActive();
    };
    s.stop = () => {
      window.removeEventListener('pagehide', s.stop);
      clearInterval(hbTimer); clearInterval(speakTimer); clearInterval(driftTimer); clearTimeout(userTimer);
      offs.splice(0).forEach(f => f());
      if (s.joined || mineData) members.doc(u.uid).delete().catch(() => {});
      for (const uid of [...peers.keys()]) dropPeer(uid);
      s.screen?.getTracks().forEach(t => t.stop()); s.screen = null;
      s.mic?.getTracks().forEach(t => t.stop()); s.mic = null;
      teardownVideo();
      try { s.ctx?.close(); } catch { /* sudah tertutup */ }
      els.audioBox.remove(); s.speaking = new Set();
    };
    return s;
  }

  return { mount, destroy, shutdown };
}
