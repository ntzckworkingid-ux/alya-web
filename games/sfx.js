// Mesin suara ringan berbasis Web Audio API (tanpa unduh aset MP3/WAV).
// Otomatis terbuka saat interaksi pertama pengguna (pointerdown / keydown) sehingga suara selalu bekerja di Chrome, Safari, dan HP.

const MUTE_KEY = "alya-sfx-mute";
const TTS_KEY = "alya-donate-tts";

let ac = null;
let master = null;
let muted = false;
let donateTts = true;

try {
  muted = localStorage.getItem(MUTE_KEY) === "1";
  donateTts = localStorage.getItem(TTS_KEY) !== "0";
} catch {
  // storage tidak tersedia
}

export const isSfxMuted = () => muted;
export const isDonateTtsOn = () => donateTts;

export function setSfxMuted(v) {
  muted = !!v;
  try {
    localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
  } catch {}
  if (master && ac) {
    master.gain.setTargetAtTime(muted ? 0 : 0.45, ac.currentTime, 0.02);
  }
}

export function setDonateTts(v) {
  donateTts = !!v;
  try {
    localStorage.setItem(TTS_KEY, donateTts ? "1" : "0");
  } catch {}
}

export function unlockAudio() {
  try {
    if (!ac) {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AC) return false;
      ac = new AC();
      master = ac.createGain();
      master.gain.value = muted ? 0 : 0.45;
      const comp = ac.createDynamicsCompressor();
      master.connect(comp);
      comp.connect(ac.destination);
    }
    if (ac.state === "suspended") {
      ac.resume().catch(() => {});
    }
    return true;
  } catch {
    return false;
  }
}

// Otomatis unlock audio begitu user mengetuk/menekan tombol pertama kali di halaman
if (typeof window !== "undefined" && !window.__alyaAudioUnlockBound) {
  window.__alyaAudioUnlockBound = true;
  const wake = () => {
    unlockAudio();
  };
  window.addEventListener("pointerdown", wake, { passive: true });
  window.addEventListener("keydown", wake, { passive: true });
  window.addEventListener("touchstart", wake, { passive: true });
}

function tone({ type = "triangle", f = 440, to = null, at = 0, dur = 0.12, vol = 0.24, a = 0.005 }) {
  if (!unlockAudio() || !ac || !master || muted || ac.state === "closed") return;
  try {
    const t = ac.currentTime + at;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(25, f), t);
    if (to) osc.frequency.exponentialRampToValueAtTime(Math.max(25, to), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  } catch {}
}

export const GAME_SFX = {
  tap() {
    tone({ type: "sine", f: 620, to: 760, dur: 0.045, vol: 0.14 });
  },
  card() {
    tone({ type: "triangle", f: 340, to: 680, dur: 0.07, vol: 0.2 });
    tone({ type: "sine", f: 980, at: 0.03, dur: 0.04, vol: 0.08 });
  },
  uno() {
    tone({ type: "square", f: 523.25, at: 0, dur: 0.09, vol: 0.2 });
    tone({ type: "square", f: 659.25, at: 0.09, dur: 0.09, vol: 0.2 });
    tone({ type: "square", f: 1046.5, at: 0.18, dur: 0.22, vol: 0.25 });
  },
  move() {
    tone({ type: "triangle", f: 210, to: 130, dur: 0.06, vol: 0.26 });
  },
  capture() {
    tone({ type: "sawtooth", f: 300, to: 95, dur: 0.12, vol: 0.25 });
    tone({ type: "triangle", f: 520, to: 220, at: 0.03, dur: 0.09, vol: 0.18 });
  },
  check() {
    tone({ type: "square", f: 740, dur: 0.08, vol: 0.2 });
    tone({ type: "square", f: 988, at: 0.09, dur: 0.16, vol: 0.22 });
  },
  correct() {
    tone({ type: "triangle", f: 523.25, at: 0, dur: 0.09, vol: 0.22 });
    tone({ type: "triangle", f: 659.25, at: 0.08, dur: 0.09, vol: 0.22 });
    tone({ type: "triangle", f: 783.99, at: 0.16, dur: 0.18, vol: 0.24 });
  },
  wrong() {
    tone({ type: "sawtooth", f: 220, to: 140, dur: 0.16, vol: 0.18 });
  },
  win() {
    [523.25, 659.25, 783.99, 1046.5].forEach((n, i) => {
      tone({ type: "triangle", f: n, at: i * 0.09, dur: 0.22, vol: 0.24 });
      tone({ type: "sine", f: n * 2, at: i * 0.09, dur: 0.16, vol: 0.08 });
    });
  },
  khodam(rarityTier = 0) {
    // Gong mistis + reveal aura
    tone({ type: "sine", f: 110, to: 82, dur: 0.55, vol: 0.34, a: 0.015 });
    tone({ type: "triangle", f: 220, to: 196, at: 0.04, dur: 0.45, vol: 0.2 });
    const base = rarityTier >= 3 ? [440, 554.37, 659.25, 880, 1108.73] : [392, 493.88, 587.33];
    base.forEach((n, i) => tone({ type: "triangle", f: n, at: 0.16 + i * 0.075, dur: 0.26, vol: 0.18 }));
  },
  nitro() {
    tone({ type: "sawtooth", f: 140, to: 680, dur: 0.28, vol: 0.2 });
    tone({ type: "triangle", f: 260, to: 920, at: 0.05, dur: 0.25, vol: 0.15 });
  },
  crash() {
    tone({ type: "sawtooth", f: 160, to: 42, dur: 0.24, vol: 0.32 });
    tone({ type: "square", f: 95, to: 36, at: 0.04, dur: 0.2, vol: 0.22 });
  },
  countdown(go = false) {
    tone({ type: "square", f: go ? 880 : 440, dur: go ? 0.24 : 0.1, vol: 0.2 });
  },
  voiceJoin() {
    tone({ type: "sine", f: 440, at: 0, dur: 0.08, vol: 0.18 });
    tone({ type: "sine", f: 659.25, at: 0.08, dur: 0.12, vol: 0.2 });
  },
  voiceLeave() {
    tone({ type: "sine", f: 523.25, at: 0, dur: 0.08, vol: 0.18 });
    tone({ type: "sine", f: 349.23, at: 0.08, dur: 0.12, vol: 0.18 });
  },
  donate() {
    // Chime khas notifikasi donasi Saweria
    const notes = [587.33, 739.99, 880, 1174.66];
    notes.forEach((n, i) => {
      tone({ type: "triangle", f: n, at: i * 0.08, dur: 0.28, vol: 0.26 });
      tone({ type: "sine", f: n * 1.5, at: i * 0.08 + 0.02, dur: 0.18, vol: 0.1 });
    });
  },
};

export function playSfx(name, ...args) {
  if (muted) return;
  const fn = GAME_SFX[name];
  if (fn) fn(...args);
}

export function speakDonation(donor, amountFormatted, message) {
  if (muted || !donateTts || typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
    const parts = [`${donor} baru saja berdonasi ${amountFormatted}.`];
    if (message) parts.push(String(message).slice(0, 160));
    const u = new SpeechSynthesisUtterance(parts.join(" "));
    u.lang = "id-ID";
    u.rate = 1.02;
    u.pitch = 1.05;
    window.speechSynthesis.speak(u);
  } catch {}
}
