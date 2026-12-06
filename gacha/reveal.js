// Animasi tarik gacha. Adegan piksel digambar di canvas beresolusi rendah (diperbesar tepat 3x/4x supaya pikselnya tegas),
// kartu memakai DOM biasa (balik kartu bertahap, bukan mulus, supaya senada dengan banner piksel).
//
//   kapsul jatuh -> bergetar (cahaya merembes sesuai rarity) -> pecah + kilatan -> kartu naik dan terbuka
//   rarity SS dan SSS+ ditambah kembang api. 10x tarik: adegan memakai kartu terbaik, lalu kelima-kartu-per-baris dibuka berurutan.
//
// Semua pewaktuan lewat requestAnimationFrame, jadi tidak terpengaruh app/no-motion.css. Ketuk layar untuk melompat ke hasil.
// "Kurangi gerak" (prefers-reduced-motion) langsung menampilkan hasil tanpa adegan.
import { rarityOf, rarityIndex, best } from './model.mjs';
import { play, unlock, isMuted, setMuted } from './sfx.js';

const RAIN = ['#ff5c8a', '#ffc93c', '#36d6e7', '#a37bff', '#fff1d6'];
const INK = '#0e0a1f', CREAM = '#fff1d6', CAPTOP = '#ff5c8a';
const BURST = [14, 22, 34, 58, 96, 160];            // jumlah serpihan per rarity (N..SSS+)
const SHAKE = [0, 0, 1, 2, 3, 4];                   // goyangan layar (px) per rarity

// Nomor seri kartu: stabil dari id kartu (bukan acak tiap render), 001..999.
const serialOf = id => { let n = 7; for (const ch of String(id || '')) n = (n * 31 + ch.charCodeAt(0)) % 999; return String(n + 1).padStart(3, '0'); };

export function cardEl(h, { card, rarity, surl, count = 0, isNew = false, badge = '', flipped = true, size = '' }) {
  const r = rarityOf(rarity || card.rarity) || rarityOf('N');
  const src = card.img ? (card.raw ? card.img : (surl ? surl(card.img) : null)) : null;   // raw = gambar item Shop (jalur lokal), sudah tepercaya
  const art = src
    ? h('img', { src, alt: '', draggable: 'false', decoding: 'async' })
    : h('span', { class: 'gx-ph', 'aria-hidden': 'true' }, h('b', {}, r.id));
  const tagEl = isNew ? h('i', { class: 'gx-new' }, 'BARU') : (badge ? h('i', { class: 'gx-new dup' }, badge) : (count > 1 ? h('i', { class: 'gx-new dup' }, 'x' + count) : null));
  const ri = rarityIndex(r.id), serial = serialOf(card.id);
  const front = h('div', { class: 'gx-face gx-front' },
    h('div', { class: 'gx-art' }, art),
    h('span', { class: 'gx-tag' }, r.id),
    tagEl,
    h('span', { class: 'gx-pips', 'aria-hidden': 'true' }, Array.from({ length: ri + 1 }, () => h('i', {}))),
    h('span', { class: 'gx-no', 'aria-hidden': 'true' }, 'No.' + serial),
    ri >= 2 ? h('span', { class: 'gx-cn', 'aria-hidden': 'true' }, h('i', {}), h('i', {}), h('i', {}), h('i', {})) : null,
    ri >= 4 ? h('span', { class: 'gx-spk', 'aria-hidden': 'true' }, h('i', {}), h('i', {}), h('i', {})) : null,
    h('div', { class: 'gx-nm' }, h('b', {}, card.name), card.series ? h('small', {}, card.series) : null),
    h('i', { class: 'gx-foil', 'aria-hidden': 'true' }));
  const back = h('div', { class: 'gx-face gx-back', 'aria-hidden': 'true' }, h('span', {}, '?'), h('em', {}, r.id));
  return h('div', { class: 'gx-card' + (size ? ' ' + size : '') + (r.rainbow ? ' gx-rbw' : ''), 'data-r': r.id, style: '--rc:' + r.color + ';--ri:' + r.ink },
    h('div', { class: 'gx-in' + (flipped ? ' up' : '') }, back, front));
}

const reducedMotion = () => !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/* results: [{card, rarity, isNew, count, badge}]  opsi: h, surl, again(n) (ulang dengan n tiket), canAgain(n), onClose
   Mengembalikan fungsi close(). */
export function playReveal({ h, results, surl, again, canAgain, onClose, demo = false }) {
  const n = results.length, top = best(results), ti = rarityIndex(top.rarity), tr = rarityOf(top.rarity);
  const still = reducedMotion();
  const cv = h('canvas', { class: 'gx-cv', 'aria-hidden': 'true' });
  const wrap = h('div', { class: 'gx-wrap' });
  const skip = h('button', { type: 'button', class: 'gx-skip' }, 'Lewati');
  // Suara: dibuka lewat ketukan terakhir (handler klik pemanggil), tombol ini hanya bisu / nyala.
  unlock();
  const stops = [], timers = [];
  const sfx = (name, ...a) => { stops.push(play(name, ...a)); };
  const later = (fn, ms) => { const id = setTimeout(() => { if (!closed) fn(); }, ms); timers.push(id); return id; };
  const snd = h('button', { type: 'button', class: 'gx-snd', 'aria-label': 'Suara', 'aria-pressed': String(!isMuted()) });
  const paintSnd = () => { snd.textContent = isMuted() ? 'SUARA OFF' : 'SUARA ON'; snd.setAttribute('aria-pressed', String(!isMuted())); };
  paintSnd();
  snd.addEventListener('click', e => { e.stopPropagation(); setMuted(!isMuted()); unlock(); paintSnd(); if (!isMuted()) sfx('tap'); });
  const stage = h('div', { class: 'gx-stage' });
  const bar = h('div', { class: 'gx-bar', hidden: true });
  const root = h('div', { class: 'gx gx-r' + ti, role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Hasil gacha' }, cv, wrap, skip, snd);
  wrap.append(stage, bar);
  document.body.append(root); document.body.classList.add('gx-open');

  // ---------- kanvas ----------
  const ctx = cv.getContext('2d');
  let scale = 3, LW = 120, LH = 200;
  function fit() {
    const vw = (document.documentElement.clientWidth||window.innerWidth), vh = (document.documentElement.clientHeight||window.innerHeight);
    scale = Math.max(3, Math.round(vw / 130));
    LW = Math.ceil(vw / scale); LH = Math.ceil(vh / scale);
    cv.width = LW; cv.height = LH; cv.style.width = LW * scale + 'px'; cv.style.height = LH * scale + 'px';
  }
  fit(); addEventListener('resize', fit);
  const rect = (x, y, w, hh, c, a = 1) => { ctx.globalAlpha = a; ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, hh); ctx.globalAlpha = 1; };
  const col = (i = 0, t = 0) => (tr.rainbow ? RAIN[(Math.floor(t / 90) + i) % 5] : tr.color);
  const rnd = (a, b) => a + Math.random() * (b - a);

  const stars = Array.from({ length: 46 }, () => ({ x: Math.random(), y: Math.random(), p: Math.random() * 1000, s: Math.random() < .2 ? 2 : 1 }));
  let parts = [], rockets = [], halves = [], ring = [];

  function capsule(cx, cy, r, c1, c2, half) {
    // kapsul bulat: separuh atas warna rarity, separuh bawah krem. half: 'top' | 'bot' | undefined
    for (let y = -r; y <= r; y++) {
      const w = Math.floor(Math.sqrt(r * r - y * y));
      const isTop = y < 0;
      if (half === 'top' && !isTop) continue;
      if (half === 'bot' && isTop) continue;
      rect(cx - w, cy + y, w * 2 + 1, 1, isTop ? c1 : c2);
      rect(cx - w, cy + y, 1, 1, INK); rect(cx + w, cy + y, 1, 1, INK);
    }
    if (!half) { rect(cx - r, cy, r * 2 + 1, 1, INK); rect(cx - r + 3, cy - r + 4, 3, 2, CREAM); rect(cx - r + 3, cy - r + 6, 2, 1, CREAM); }
  }
  function burst(x, y, cnt, c, speed = 60) {
    for (let k = 0; k < cnt; k++) {
      const a = Math.PI * 2 * k / cnt + rnd(-.12, .12), v = rnd(speed * .45, speed);
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rnd(700, 1200), age: 0, c: Array.isArray(c) ? c[k % c.length] : c, s: Math.random() < .5 ? 2 : 1 });
    }
  }

  // ---------- jalannya adegan ----------
  const T_DROP = 560, T_BOUNCE = 880, T_SHAKE = 2000;
  let phase = still ? 'result' : 'scene', t0 = performance.now(), last = t0, burstDone = false, raf = 0, shakeUntil = 0, flashT = -1, closed = false;

  function spawnFireworks(now) {
    const cnt = ti >= 5 ? 8 : ti === 4 ? 3 : 0;
    for (let i = 0; i < cnt; i++) rockets.push({ at: now + 250 + i * (ti >= 5 ? 280 : 420), x: rnd(.15, .85) * LW, tx: 0, ty: rnd(.12, .38) * LH, y: LH, i, up: 0, done: false });
    rockets.forEach(r => { r.tx = r.x + rnd(-6, 6); });
  }

  function draw(now) {
    const t = now - t0, dt = Math.min(50, now - last); last = now;
    ctx.globalAlpha = 1; ctx.fillStyle = INK; ctx.fillRect(0, 0, LW, LH);
    for (const s of stars) {
      const v = Math.floor((now + s.p) / 420) % 4;
      rect(s.x * LW, s.y * LH, s.s, s.s, v === 0 ? '#5a4d96' : v === 1 ? CREAM : '#8f83c8');
    }
    const cx = Math.round(LW / 2), cy = Math.round(LH * .46), R = 12;
    if (!burstDone) {
      // lantai bayangan kapsul
      let y = cy, off = 0;
      if (t < T_DROP) { const k = t / T_DROP; y = -14 + (cy + 14) * k * k; }
      else if (t < T_BOUNCE) { const u = (t - T_DROP) / (T_BOUNCE - T_DROP); y = cy - Math.abs(Math.sin(u * Math.PI * 2)) * 11 * (1 - u); }
      else if (t < T_SHAKE) {
        const u = (t - T_BOUNCE) / (T_SHAKE - T_BOUNCE);
        off = Math.round(Math.sin(t / 38) * (1 + u * 3.2));
        // cahaya merembes: cincin menyebar tiap 230 ms, makin padat mendekati akhir
        if (Math.floor(t / 230) !== Math.floor((t - dt) / 230)) ring.push({ r: R + 1, born: t });
        for (const g of ring) {
          const k = (t - g.born) / 700; if (k >= 1) continue;
          const rr = Math.round(R + 2 + k * (16 + ti * 3)), c = col(Math.floor(k * 4), t);
          for (let a = 0; a < 28; a++) { const an = a / 28 * Math.PI * 2; rect(cx + Math.cos(an) * rr, cy + Math.sin(an) * rr, 1, 1, c, 1 - k); }
        }
        const rays = 4 + ti * 2;
        for (let k = 0; k < rays; k++) {
          const an = k / rays * Math.PI * 2 + t / 900, len = R + 3 + u * (8 + ti * 4);
          for (let d = R; d < len; d += 2) rect(cx + Math.cos(an) * d, cy + Math.sin(an) * d, 1, 1, col(k, t));
        }
      }
      if (t < T_SHAKE) {
        // jatuhnya bayangan dan kapsul
        rect(cx - 11, cy + R + 3, 23, 1, '#2a2050');
        capsule(cx + off, Math.round(y), R, CAPTOP, CREAM);
        if (t >= T_BOUNCE) {
          const u = (t - T_BOUNCE) / (T_SHAKE - T_BOUNCE), seg = Math.floor(u * 7);
          let px_ = cx + off - 1, py_ = cy - R;
          for (let k = 0; k < seg; k++) { rect(px_, py_, 1, 2, k % 2 ? INK : col(0, t)); px_ += k % 2 ? -1 : 1; py_ += 2; }
        }
      }
      if (t >= T_SHAKE) triggerBurst(now);
    }
    // kilatan
    if (flashT >= 0) {
      const k = (now - flashT) / 260;
      if (k < 1) { ctx.globalAlpha = k < .35 ? 1 : (1 - k) * .9; ctx.fillStyle = k < .35 ? CREAM : (tr.rainbow ? RAIN[Math.floor(now / 70) % 5] : tr.color); ctx.fillRect(0, 0, LW, LH); ctx.globalAlpha = 1; }
    }
    // pecahan kapsul
    for (const p of halves) {
      p.age += dt; p.x += p.vx * dt / 1000; p.y += p.vy * dt / 1000; p.vy += 140 * dt / 1000;
      if (p.age < 700) capsule(Math.round(p.x), Math.round(p.y), R, p.c1, CREAM, p.half);
    }
    // serpihan
    parts = parts.filter(p => p.age < p.life);
    for (const p of parts) {
      p.age += dt; p.x += p.vx * dt / 1000; p.y += p.vy * dt / 1000; p.vy += 55 * dt / 1000; p.vx *= .992;
      const k = p.age / p.life;
      rect(p.x, p.y, k < .65 ? p.s : 1, k < .65 ? p.s : 1, k < .12 ? CREAM : p.c, k < .8 ? 1 : 1 - (k - .8) * 5);
    }
    // kembang api
    for (const r of rockets) {
      if (r.done || now < r.at) continue;
      r.up += dt / 520; const k = Math.min(1, r.up);
      const y = LH + (r.ty - LH) * (1 - (1 - k) * (1 - k)), x = r.x + (r.tx - r.x) * k;
      if (k < 1) { rect(x, y, 1, 2, CREAM); rect(x, y + 3, 1, 2, '#ffc93c'); rect(x, y + 6, 1, 1, '#a0722a'); }
      else { r.done = true; sfx('pop', r.i); burst(x, y, 22, tr.rainbow ? RAIN : [r.i % 2 ? '#ff5c8a' : '#ffc93c', CREAM], 42); }
    }
    // goyang layar
    if (now < shakeUntil) {
      const a = SHAKE[ti] || 0, k = (shakeUntil - now) / 520;
      wrap.style.transform = cv.style.transform = 'translate(' + Math.round(rnd(-a, a) * k) * 2 + 'px,' + Math.round(rnd(-a, a) * k) * 2 + 'px)';
    } else if (wrap.style.transform) wrap.style.transform = cv.style.transform = '';
  }

  function triggerBurst(now) {
    if (burstDone) return; burstDone = true;
    const cx = Math.round(LW / 2), cy = Math.round(LH * .46), c = tr.rainbow ? RAIN : [tr.color, CREAM];
    flashT = now; shakeUntil = now + (SHAKE[ti] ? 520 : 0);
    sfx('crack', ti); later(() => sfx('reveal', ti), 380);
    halves.push({ x: cx, y: cy, vx: -34, vy: -52, age: 0, c1: CAPTOP, half: 'top' }, { x: cx, y: cy, vx: 30, vy: 20, age: 0, c1: CAPTOP, half: 'bot' });
    burst(cx, cy, BURST[ti], c, 70 + ti * 10);
    if (ti >= 3) burst(cx, cy, Math.round(BURST[ti] / 3), CREAM, 110);
    spawnFireworks(now);
    try { navigator.vibrate?.(ti >= 4 ? [40, 50, 40, 50, 120] : ti >= 2 ? [30, 40, 60] : [20]); } catch { /* perangkat tanpa getar */ }
    setTimeout(() => { if (!closed) showResult(false); }, 380);
  }

  // jadwal suara adegan (searah dengan T_DROP / T_BOUNCE / T_SHAKE di atas)
  let stopRattle = null;
  function scheduleScene() {
    later(() => sfx('drop'), T_DROP);
    later(() => sfx('bounce'), T_DROP + 300);
    later(() => { stopRattle = play('rattle', (T_SHAKE - T_BOUNCE) / 1000, ti); stops.push(stopRattle); }, T_BOUNCE);
  }

  function loop(now) { if (closed) return; draw(now); raf = requestAnimationFrame(loop); }

  // ---------- hasil ----------
  function showResult(instant) {
    if (phase === 'result' && stage.childElementCount) return;
    phase = 'result'; skip.hidden = true;
    stage.replaceChildren();
    if (n === 1) {
      const r = results[0];
      const label = h('div', { class: 'gx-rar', style: '--rc:' + tr.color + ';--ri:' + tr.ink }, h('b', {}, r.rarity), h('small', {}, rarityOf(r.rarity).name));
      const card = cardEl(h, { card: r.card, rarity: r.rarity, surl, count: r.count, isNew: r.isNew, badge: r.badge, flipped: instant, size: 'big' });
      stage.append(label, card);
      if (!instant) setTimeout(() => { if (closed) return; card.firstChild.classList.add('up'); sfx('flip'); if (r.isNew) later(() => sfx('newCard'), 140); }, 450);
      stage.classList.add('one');
    } else {
      const grid = h('div', { class: 'gx-grid' });
      results.forEach((r, i) => {
        const c = cardEl(h, { card: r.card, rarity: r.rarity, surl, count: r.count, isNew: r.isNew, badge: r.badge, flipped: instant, size: 'sm' });
        if (r === top) c.classList.add('best');
        c.addEventListener('click', () => {      // ketuk kartu untuk melihat besar
          if (!c.firstChild.classList.contains('up')) return;
          const big = cardEl(h, { card: r.card, rarity: r.rarity, surl, count: r.count, isNew: r.isNew, badge: r.badge, flipped: true, size: 'big' });
          const z = h('div', { class: 'gx-zoom', onclick: () => z.remove() }, big); root.append(z);
        });
        grid.append(c);
        if (!instant) setTimeout(() => { if (closed) return; c.firstChild.classList.add('up'); if (r === top || r.isNew) sfx('newCard'); else sfx('flip'); }, 350 + i * 170);
      });
      const tally = {}; results.forEach(r => { tally[r.rarity] = (tally[r.rarity] || 0) + 1; });
      const sum = h('div', { class: 'gx-sum' }, Object.keys(tally).sort((a, b) => rarityIndex(b) - rarityIndex(a)).map(id =>
        h('span', { class: 'gx-chip', style: '--rc:' + rarityOf(id).color + ';--ri:' + rarityOf(id).ink }, id, h('b', {}, 'x' + tally[id]))));
      stage.append(sum, grid);
      stage.classList.add('many');
    }
    const close = h('button', { type: 'button', class: 'btn wide', onclick: () => finish() }, 'Tutup');
    const nextN = n === 10 ? 10 : 1;
    const more = !demo && again ? h('button', { type: 'button', class: 'btn pri wide', disabled: canAgain && !canAgain(nextN), onclick: () => { finish(); again(nextN); } }, 'Tarik lagi ' + nextN + 'x', h('i', { class: 'gp-tk', 'aria-hidden': 'true' }), String(nextN)) : null;
    bar.replaceChildren(...[close, more].filter(Boolean)); bar.hidden = false;
    if (demo) stage.prepend(h('p', { class: 'gx-demo' }, 'MODE UJI: tidak memakai Fragment dan tidak disimpan'));
  }

  function finish() {
    if (closed) return; closed = true; cancelAnimationFrame(raf); removeEventListener('resize', fit); removeEventListener('keydown', key);
    timers.forEach(clearTimeout); stops.forEach(fn => fn());
    root.remove(); document.body.classList.remove('gx-open'); onClose?.();
  }
  const key = e => { if (e.key === 'Escape') finish(); };
  addEventListener('keydown', key);

  // ketuk di mana saja saat adegan berjalan: langsung ke hasil (serpihan tetap jatuh)
  root.addEventListener('click', e => {
    if (phase !== 'scene' || e.target.closest('.gx-bar')) return;
    sfx('tap');
    if (!burstDone) { burstDone = true; timers.forEach(clearTimeout); timers.length = 0; if (stopRattle) stopRattle(); sfx('crack', ti); later(() => sfx('reveal', ti), 300); flashT = performance.now(); spawnFireworks(performance.now()); burst(Math.round(LW / 2), Math.round(LH * .46), BURST[ti], tr.rainbow ? RAIN : [tr.color, CREAM], 70 + ti * 10); }
    showResult(false);
  });

  if (still) { cv.hidden = true; showResult(true); later(() => sfx('reveal', ti), 120); }
  else { scheduleScene(); raf = requestAnimationFrame(now => { t0 = last = now; loop(now); }); }
  return finish;
}
