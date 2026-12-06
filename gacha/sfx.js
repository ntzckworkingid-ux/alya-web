// Suara gacha. Semua disintesis dengan WebAudio (gelombang kotak/segitiga + noise), jadi tanpa file audio dan senada dengan adegan piksel.
// Peramban memblokir suara sebelum ada ketukan pengguna: unlock() HARUS dipanggil langsung dari handler klik (sebelum await apa pun).
// Bisu disimpan di localStorage ('gx-mute'); semua akses storage dibungkus try/catch.

const KEY = 'gx-mute';
let ac = null, master = null, noiseBuf = null, muted = false, out = null;   // out = bus sementara milik satu pemanggilan play() supaya bisa dihentikan
try { muted = localStorage.getItem(KEY) === '1'; } catch { /* storage tidak tersedia */ }

export const isMuted = () => muted;
export function setMuted(v) {
  muted = !!v;
  try { localStorage.setItem(KEY, muted ? '1' : '0'); } catch { /* abaikan */ }
  if (master && ac) master.gain.setTargetAtTime(muted ? 0 : .5, ac.currentTime, .02);
}

export function unlock() {
  try {
    if (!ac) {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AC) return false;
      ac = new AC();
      master = ac.createGain(); master.gain.value = muted ? 0 : .5;
      const comp = ac.createDynamicsCompressor();       // jaga supaya kembang api + fanfare tidak pecah
      master.connect(comp); comp.connect(ac.destination);
      noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ac.state === 'suspended') ac.resume();
    return true;
  } catch { return false; }
}

const ready = () => !!(ac && master && !muted && ac.state !== 'closed');
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
// 'C5' / 'F#4' -> Hz
const hz = n => { const m = /^([A-G])(#|b)?(\d)$/.exec(n); if (!m) return 440; const s = NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); return 440 * 2 ** ((s + (Number(m[3]) - 4) * 12 - 9) / 12); };

// satu nada: type, frekuensi (atau [awal, akhir] untuk meluncur), mulai (detik dari sekarang), durasi, volume
function tone({ type = 'square', f, at = 0, dur = .12, vol = .25, to = null, a = .004 }) {
  const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(typeof f === 'string' ? hz(f) : f, t);
  if (to) o.frequency.exponentialRampToValueAtTime(typeof to === 'string' ? hz(to) : to, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(out || master); o.start(t); o.stop(t + dur + .02);
}
function noise({ at = 0, dur = .2, vol = .3, from = 4000, to = 300, q = .8 }) {
  const t = ac.currentTime + at, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noiseBuf; f.type = 'bandpass'; f.Q.value = q;
  f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(Math.max(40, to), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(out || master); s.start(t, Math.random() * .5); s.stop(t + dur + .02);
}

// Arpeggio naik per rarity (N..SSS+). Makin langka makin panjang, makin tinggi, dan ada lapisan tambahan.
const REVEAL = [
  ['C5', 'E5'],
  ['C5', 'E5', 'G5'],
  ['C5', 'E5', 'G5', 'C6'],
  ['D5', 'F#5', 'A5', 'D6', 'F#6'],
  ['C5', 'E5', 'G5', 'C6', 'E6', 'G6'],
  ['C5', 'G5', 'C6', 'E6', 'G6', 'C7', 'E7', 'G7'],
];

export const SFX = {
  // kapsul jatuh dan memantul
  drop() { noise({ dur: .09, vol: .35, from: 900, to: 140, q: 1.4 }); tone({ type: 'triangle', f: 150, to: 48, dur: .16, vol: .5 }); },
  bounce() { tone({ type: 'triangle', f: 120, to: 55, dur: .1, vol: .28 }); },
  // bergetar: jarak antar tik makin rapat (dipanggil sekali, jadwal tik disusun di sini)
  rattle(total = 1.1, tier = 0) {
    let t = 0, gap = .17;
    while (t < total) { tone({ type: 'square', f: 1300 + Math.random() * 500 + tier * 90, at: t, dur: .035, vol: .1 + t / total * .1 }); noise({ at: t, dur: .04, vol: .1, from: 3500, to: 1500 }); t += gap; gap = Math.max(.045, gap * .86); }
    tone({ type: 'sawtooth', f: 180, to: 180 + 260 + tier * 70, dur: total, vol: .05, a: .3 });   // nada naik pelan = ketegangan
  },
  crack(tier = 0) {
    noise({ dur: .32 + tier * .03, vol: .55, from: 7000, to: 200, q: .5 });
    tone({ type: 'square', f: 900, to: 90, dur: .2, vol: .3 });
    tone({ type: 'triangle', f: 90, to: 38, dur: .35, vol: .6 });
  },
  reveal(tier = 0) {
    const notes = REVEAL[Math.min(tier, REVEAL.length - 1)], step = tier >= 5 ? .075 : tier >= 3 ? .09 : .1;
    notes.forEach((n, i) => { tone({ type: 'square', f: n, at: .05 + i * step, dur: .2 + i * .02, vol: .17 }); tone({ type: 'triangle', f: n, at: .05 + i * step, dur: .3, vol: .18 }); });
    const end = .05 + notes.length * step;
    if (tier >= 2) tone({ type: 'triangle', f: notes[0], at: end, dur: .7, vol: .22 });                          // nada tahan
    if (tier >= 3) ['C4', 'G4', 'C5'].forEach(n => tone({ type: 'triangle', f: n, at: end, dur: 1.1, vol: .14 })); // akor
    if (tier >= 4) for (let i = 0; i < 7; i++) tone({ type: 'square', f: 2200 + i * 320, at: end + i * .06, dur: .1, vol: .05 }); // kilau
    if (tier >= 5) { for (let i = 0; i < 12; i++) tone({ type: 'square', f: hz('C7') * (1 + (i % 4) * .25), at: end + .15 + i * .05, dur: .09, vol: .045 }); tone({ type: 'sawtooth', f: 65, to: 130, at: end, dur: 1.4, vol: .12, a: .05 }); }
  },
  pop(i = 0) { noise({ dur: .22, vol: .22, from: 5000, to: 600 }); tone({ type: 'square', f: 600 + (i % 3) * 180, to: 1500, dur: .12, vol: .07 }); },   // kembang api
  flip() { tone({ type: 'square', f: 520, to: 880, dur: .05, vol: .09 }); noise({ dur: .05, vol: .08, from: 5000, to: 2500 }); },
  newCard() { tone({ type: 'square', f: 'E6', dur: .08, vol: .1 }); tone({ type: 'square', f: 'A6', at: .08, dur: .16, vol: .1 }); },
  tap() { tone({ type: 'square', f: 660, dur: .04, vol: .08 }); },
};

// Putar satu efek dengan aman: tidak melempar galat meski audio tidak ada, bisu, atau konteks ditutup.
// Mengembalikan fungsi stop() yang memutus semua nada efek itu (termasuk yang sudah dijadwalkan ke depan, misalnya tik bergetar).
export function play(name, ...args) {
  if (!ready() || !SFX[name]) return () => {};
  const bus = ac.createGain(); bus.connect(master); out = bus;
  try { SFX[name](...args); } catch { /* suara tidak boleh merusak animasi */ } finally { out = null; }
  return () => { try { bus.disconnect(); } catch { /* sudah putus */ } };
}
