/* Pemutar video layar penuh bergaya WhatsApp: bilah atas (kembali, judul, simpan), tombol putar besar di tengah,
   bilah geser dengan durasi, putar/jeda, mundur/maju 10 detik, bisukan, kecepatan, layar penuh.
   Ketuk = tampil/sembunyi kontrol. Ketuk dua kali di kiri/kanan = mundur/maju 10 detik. Geser ke bawah = tutup. */

const I = {
  play: '<path d="M7 4.5v15l13-7.5z" fill="currentColor" stroke="none"/>',
  pause: '<rect x="6" y="4.5" width="4" height="15" rx="1.2" fill="currentColor" stroke="none"/><rect x="14" y="4.5" width="4" height="15" rx="1.2" fill="currentColor" stroke="none"/>',
  back: '<path d="M15 5 8 12l7 7"/>',
  save: '<path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 19.5h14"/>',
  vol: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
  mute: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/><path d="m16 9.5 5 5m0-5-5 5"/>',
  fs: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  fsx: '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>',
  r10: '<path d="M4.5 12a7.5 7.5 0 1 0 2.4-5.5M4.5 4v4h4"/><text x="12" y="15.2" font-size="7.5" font-weight="700" text-anchor="middle" fill="currentColor" stroke="none" font-family="system-ui,sans-serif">10</text>',
  f10: '<path d="M19.5 12a7.5 7.5 0 1 1-2.4-5.5M19.5 4v4h-4"/><text x="12" y="15.2" font-size="7.5" font-weight="700" text-anchor="middle" fill="currentColor" stroke="none" font-family="system-ui,sans-serif">10</text>'
};
const svg = (n, s = 22) => { const t = document.createElement("template"); t.innerHTML = `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n]}</svg>`; return t.content.firstChild };
export const fmtTime = s => { if (!isFinite(s) || s < 0) s = 0; s = Math.floor(s); const m = Math.floor(s / 60), h = Math.floor(m / 60); return h ? `${h}:${String(m % 60).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}` : `${m}:${String(s % 60).padStart(2, "0")}` };

let current = null;
export function closePlayer() { if (current) current.close() }

/** @param {{src:string, poster?:string, title?:string, sub?:string, saveUrl?:string, saveName?:string, toast?:(t:string)=>void, renew?:()=>Promise<{src:string,saveUrl?:string}|null>}} o */
export function openPlayer(o) {
  closePlayer();
  const el = (t, c, ...k) => { const e = document.createElement(t); if (c) e.className = c; e.append(...k.filter(Boolean)); return e };
  const btn = (c, label, icon, fn, size) => { const b = el("button", c); b.type = "button"; b.setAttribute("aria-label", label); b.append(svg(icon, size)); b.onclick = e => { e.stopPropagation(); fn(e) }; return b };

  const v = el("video", "pl-v"); v.src = o.src; v.playsInline = true; v.preload = "auto"; v.setAttribute("playsinline", ""); v.setAttribute("webkit-playsinline", ""); v.disablePictureInPicture = false;
  if (o.poster) v.poster = o.poster;
  const root = el("div", "pl show"); root.setAttribute("role", "dialog"); root.setAttribute("aria-modal", "true"); root.setAttribute("aria-label", "Pemutar video"); root.tabIndex = -1;

  /* atas */
  const back = btn("pl-ib", "Tutup", "back", () => close(), 24);
  const top = el("div", "pl-top", back, el("div", "pl-ttl", el("b", "", o.title || "Video"), o.sub ? el("span", "", o.sub) : null));
  if (o.saveUrl) top.append(btn("pl-ib", "Simpan video", "save", save, 22));

  /* tengah */
  const big = btn("pl-big", "Putar", "play", () => toggle(), 34);
  const spin = el("div", "pl-spin"); const tip = el("div", "pl-tip"); const err = el("div", "pl-err");

  /* bawah */
  const bar = el("div", "pl-bar"), fillB = el("i", "pl-buf"), fillP = el("i", "pl-pg"), knob = el("i", "pl-kn"); bar.append(fillB, fillP, knob);
  bar.setAttribute("role", "slider"); bar.setAttribute("aria-label", "Posisi video"); bar.tabIndex = 0;
  const tCur = el("span", "pl-t", "0:00"), tDur = el("span", "pl-t pl-d", "-:--");
  const bPlay = btn("pl-cb main", "Putar", "play", () => toggle(), 26);
  const bBack = btn("pl-cb", "Mundur 10 detik", "r10", () => seek(-10), 26), bFwd = btn("pl-cb", "Maju 10 detik", "f10", () => seek(10), 26);
  const bMute = btn("pl-cb", "Bisukan", "vol", () => { v.muted = !v.muted; sync() }, 22);
  const speeds = [1, 1.5, 2, .5]; let si = 0; const bSpd = el("button", "pl-cb pl-sp", "1x"); bSpd.type = "button"; bSpd.setAttribute("aria-label", "Kecepatan"); bSpd.onclick = e => { e.stopPropagation(); si = (si + 1) % speeds.length; v.playbackRate = speeds[si]; bSpd.textContent = speeds[si] + "x"; wake() };
  const canFs = !!(root.requestFullscreen || root.webkitRequestFullscreen);
  const bFs = canFs ? btn("pl-cb", "Layar penuh", "fs", toggleFs, 22) : null;
  const bot = el("div", "pl-bot", el("div", "pl-seek", tCur, bar, tDur), el("div", "pl-row", bMute, el("span", "pl-gap"), bBack, bPlay, bFwd, el("span", "pl-gap"), bSpd, bFs));

  root.append(v, el("div", "pl-shade t"), el("div", "pl-shade b"), spin, tip, err, big, top, bot);
  document.body.append(root); document.documentElement.classList.add("pl-lock"); root.focus({ preventScroll: true });

  /* ---- logika ---- */
  let hideT = 0, dragging = false, closed = false, lastTap = 0, tapT = 0;
  const dur = () => (isFinite(v.duration) && v.duration > 0 ? v.duration : 0);
  const setIcon = (b, n, size) => { b.replaceChildren(svg(n, size)) };
  function sync() {
    const p = v.paused || v.ended;
    setIcon(bPlay, p ? "play" : "pause", 26); bPlay.setAttribute("aria-label", p ? "Putar" : "Jeda"); setIcon(big, "play", 34);
    root.classList.toggle("paused", p); setIcon(bMute, v.muted ? "mute" : "vol", 22); bMute.setAttribute("aria-label", v.muted ? "Suarakan" : "Bisukan");
  }
  function paint() {
    const d = dur(), t = v.currentTime || 0, pc = d ? Math.min(100, t / d * 100) : 0;
    fillP.style.width = pc + "%"; knob.style.left = pc + "%"; tCur.textContent = fmtTime(t); tDur.textContent = d ? fmtTime(d) : "-:--";
    if (d && v.buffered.length) { let e = 0; for (let i = 0; i < v.buffered.length; i++) if (v.buffered.start(i) <= t + .5) e = Math.max(e, v.buffered.end(i)); fillB.style.width = Math.min(100, e / d * 100) + "%" }
    bar.setAttribute("aria-valuenow", String(Math.round(pc)));
  }
  function wake() { root.classList.remove("nb"); clearTimeout(hideT); if (!v.paused && !dragging) hideT = setTimeout(() => root.classList.add("nb"), 2800) }
  function toggle() { if (v.ended) v.currentTime = 0; if (v.paused || v.ended) v.play().catch(() => {}); else v.pause(); wake() }
  function seek(dt) { const d = dur(); v.currentTime = Math.max(0, Math.min(d || 1e9, (v.currentTime || 0) + dt)); flash((dt < 0 ? "−" : "+") + Math.abs(dt) + " dtk", dt < 0 ? "l" : "r"); paint(); wake() }
  function flash(t, side) { tip.textContent = t; tip.className = "pl-tip on " + side; clearTimeout(flash.t); flash.t = setTimeout(() => { tip.className = "pl-tip" }, 650) }
  function toggleFs() {
    const d = document; const on = d.fullscreenElement || d.webkitFullscreenElement;
    if (on) (d.exitFullscreen || d.webkitExitFullscreen).call(d); else (root.requestFullscreen || root.webkitRequestFullscreen).call(root);
  }
  function fsChange() { if (bFs) setIcon(bFs, (document.fullscreenElement || document.webkitFullscreenElement) ? "fsx" : "fs", 22) }
  function save() {
    const a = document.createElement("a"); a.href = o.saveUrl; a.rel = "noopener"; a.download = o.saveName || "video.mp4"; document.body.append(a); a.click(); a.remove();
    (o.toast || (() => {}))("Menyimpan video"); wake();
  }
  function close() {
    if (closed) return; closed = true; current = null; clearTimeout(hideT);
    document.removeEventListener("keydown", key, true); document.removeEventListener("fullscreenchange", fsChange); document.removeEventListener("webkitfullscreenchange", fsChange);
    try { if (document.fullscreenElement) document.exitFullscreen() } catch {}
    v.pause(); v.removeAttribute("src"); v.load(); root.classList.add("out"); document.documentElement.classList.remove("pl-lock"); setTimeout(() => root.remove(), 220);
  }
  function key(e) {
    if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
    const k = e.key; let used = true;
    if (k === "Escape") close(); else if (k === " " || k === "k" || k === "K") toggle();
    else if (k === "ArrowLeft") seek(-5); else if (k === "ArrowRight") seek(5); else if (k === "m" || k === "M") { v.muted = !v.muted; sync() }
    else if ((k === "f" || k === "F") && canFs) toggleFs(); else used = false;
    if (used) { e.preventDefault(); e.stopPropagation(); wake() }
  }
  document.addEventListener("keydown", key, true); document.addEventListener("fullscreenchange", fsChange); document.addEventListener("webkitfullscreenchange", fsChange);

  /* geser bilah (pointer capture, jari atau mouse) */
  const at = e => { const r = bar.getBoundingClientRect(); return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) };
  bar.addEventListener("pointerdown", e => { e.stopPropagation(); if (!dur()) return; dragging = true; bar.setPointerCapture(e.pointerId); root.classList.add("drag"); v.currentTime = at(e) * dur(); paint(); wake() });
  bar.addEventListener("pointermove", e => { if (dragging) { v.currentTime = at(e) * dur(); paint() } });
  const endDrag = () => { dragging = false; root.classList.remove("drag"); wake() };
  bar.addEventListener("pointerup", endDrag); bar.addEventListener("pointercancel", endDrag);
  bar.addEventListener("keydown", e => { if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); e.stopPropagation(); seek(e.key === "ArrowLeft" ? -5 : 5) } });

  /* ketuk / ketuk dua kali / geser turun */
  let sy = null;
  root.addEventListener("pointerdown", e => { if (e.target.closest("button,.pl-bar,.pl-seek")) { sy = null; return } sy = { y: e.clientY, x: e.clientX, id: e.pointerId, moved: false } });
  root.addEventListener("pointermove", e => {
    if (!sy || e.pointerId !== sy.id) return; const dy = e.clientY - sy.y;
    if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(e.clientX - sy.x)) sy.moved = true;
    if (sy.moved && dy > 0) { v.style.transition = "none"; v.style.transform = `translateY(${dy}px) scale(${1 - Math.min(.25, dy / 1200)})`; root.style.background = `rgba(0,0,0,${Math.max(.3, 1 - dy / 520)})` }
  });
  const endSwipe = e => {
    if (!sy) return; const s = sy; sy = null; const dy = e.clientY - s.y;
    v.style.transition = ""; if (s.moved && dy > 120) return close();
    v.style.transform = ""; root.style.background = ""; if (s.moved) return;
    const now = Date.now(), w = root.clientWidth, x = e.clientX;
    if (now - lastTap < 280 && (x < w * .38 || x > w * .62)) { clearTimeout(tapT); lastTap = 0; seek(x < w / 2 ? -10 : 10); return }
    lastTap = now; clearTimeout(tapT);
    tapT = setTimeout(() => { if (root.classList.contains("nb") || v.paused) wake(); else { clearTimeout(hideT); root.classList.add("nb") } }, 240);
  };
  root.addEventListener("pointerup", endSwipe); root.addEventListener("pointercancel", () => { sy = null; v.style.transform = ""; root.style.background = "" });

  v.addEventListener("loadedmetadata", () => { paint(); root.classList.add("ready") });
  v.addEventListener("durationchange", paint); v.addEventListener("timeupdate", paint); v.addEventListener("progress", paint);
  v.addEventListener("play", () => { sync(); wake() }); v.addEventListener("pause", () => { sync(); wake() }); v.addEventListener("ended", () => { sync(); wake() });
  v.addEventListener("volumechange", sync);
  v.addEventListener("waiting", () => root.classList.add("busy")); v.addEventListener("playing", () => { root.classList.remove("busy"); root.classList.add("ready") }); v.addEventListener("canplay", () => root.classList.remove("busy"));
  let renewed = false;
  v.addEventListener("error", async () => {
    /* Link CDN sudah kedaluwarsa? Ambil ulang dari link asal sekali, lalu putar lagi tanpa perlu kirim ulang perintah. */
    if (o.renew && !renewed && !closed) {
      renewed = true; root.classList.add("busy"); root.classList.remove("bad");
      let n = null; try { n = await o.renew() } catch {}
      if (closed) return;
      if (n && n.src) { o.src = n.src; if (n.saveUrl) o.saveUrl = n.saveUrl; v.src = n.src; v.load(); v.play().catch(() => { root.classList.remove("busy") }); return }
    }
    root.classList.remove("busy"); root.classList.add("bad");
    const a = el("a", "btn sm", "Buka di tab baru"); a.href = o.src; a.target = "_blank"; a.rel = "noopener";
    err.replaceChildren(el("b", "", "Video tidak bisa diputar"), el("span", "", "Link media sudah kedaluwarsa atau ditolak sumbernya. Coba kirim ulang perintahnya."), a);
  });
  v.addEventListener("dblclick", e => e.preventDefault());
  root.classList.add("busy"); sync(); paint(); wake();
  v.play().catch(() => { root.classList.remove("busy"); root.classList.remove("nb") });

  current = { close };
  return current;
}
