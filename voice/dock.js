// Ikon voice melayang (gaya Discord) yang tampil saat kamu masih di saluran tapi sedang di halaman lain.
// Bisa diseret ke mana saja (posisi diingat), ketuk untuk membuka panel kecil: mic, buka Voice, keluar.
const KEY = 'voiceDockPos', SIZE = 56, GAP = 8;
const store = {
  get() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } },
  set(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* penyimpanan diblokir */ } }
};
const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), Math.max(lo, hi));

export function createDock({ h, ico, onOpen, onMute, onLeave }) {
  let el = null, open = false, pos = null, info = { name: '', count: 0, muted: false, speaking: false };
  const bounds = () => ({ w: (document.documentElement.clientWidth||window.innerWidth), h: (document.documentElement.clientHeight||window.innerHeight) });
  const place = () => {
    if (!el) return;
    const b = bounds();
    if (!pos) pos = store.get() || { x: b.w - SIZE - 12, y: Math.round(b.h * 0.55) };
    pos = { x: clamp(pos.x, GAP, b.w - SIZE - GAP), y: clamp(pos.y, GAP, b.h - SIZE - GAP) };
    el.style.left = pos.x + 'px'; el.style.top = pos.y + 'px';
    el.classList.toggle('left', pos.x + SIZE / 2 < b.w / 2); // panel membuka ke sisi yang masih ada ruangnya
    el.classList.toggle('up', pos.y > b.h / 2);
  };

  function draw() {
    if (!el) return;
    const orb = el.querySelector('.vd-orb');
    orb.classList.toggle('speaking', info.speaking);
    orb.classList.toggle('muted', info.muted);
    orb.replaceChildren(ico(info.muted ? 'micoff' : 'speaker', 24));
    orb.setAttribute('aria-label', 'Voice: ' + info.name + (open ? ' (tutup panel)' : ' (buka panel)'));
    orb.setAttribute('aria-expanded', String(open));
    el.classList.toggle('open', open);
    const card = el.querySelector('.vd-card');
    card.replaceChildren(
      h('div', { class: 'vd-t' }, h('b', {}, info.name), h('small', {}, info.count + ' di saluran')),
      h('div', { class: 'vd-r' },
        h('button', { type: 'button', class: 'vd-b' + (info.muted ? ' off' : ''), 'aria-label': info.muted ? 'Nyalakan mikrofon' : 'Matikan mikrofon', onclick: () => onMute() }, ico(info.muted ? 'micoff' : 'mic', 18)),
        h('button', { type: 'button', class: 'vd-b open', onclick: () => { open = false; draw(); onOpen(); } }, 'Buka Voice'),
        h('button', { type: 'button', class: 'vd-b leave', 'aria-label': 'Keluar dari voice', onclick: () => onLeave() }, ico('leave', 18))));
  }

  function build() {
    const orb = h('button', { type: 'button', class: 'vd-orb' });
    el = h('div', { class: 'vc-dock' }, orb, h('div', { class: 'vd-card' }));
    // seret dengan pointer (sentuh / mouse); gerak < 6px dianggap ketukan
    let sx = 0, sy = 0, ox = 0, oy = 0, moved = false, id = null;
    orb.addEventListener('pointerdown', e => { id = e.pointerId; sx = e.clientX; sy = e.clientY; ox = pos.x; oy = pos.y; moved = false; orb.setPointerCapture(id); });
    orb.addEventListener('pointermove', e => {
      if (e.pointerId !== id) return;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (!moved && Math.hypot(dx, dy) < 6) return;
      moved = true; el.classList.add('drag');
      pos = { x: ox + dx, y: oy + dy }; place();
    });
    const end = e => {
      if (e.pointerId !== id) return;
      id = null; el.classList.remove('drag');
      if (moved) { const b = bounds(); pos.x = pos.x + SIZE / 2 < b.w / 2 ? GAP : b.w - SIZE - GAP; place(); store.set(pos); }
      else { open = !open; draw(); }
    };
    orb.addEventListener('pointerup', end); orb.addEventListener('pointercancel', e => { moved = false; end(e); });
    orb.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open = !open; draw(); } });
    window.addEventListener('resize', place);
    document.body.append(el); place(); draw();
  }

  return {
    // info: {name, count, muted, speaking}; visible=false menyembunyikan tanpa membuang posisi
    update(next, visible) {
      info = { ...info, ...next };
      if (!visible) { if (el) { el.hidden = true; open = false; } return; }
      if (!el) build();
      el.hidden = false; draw(); place();
    },
    destroy() { window.removeEventListener('resize', place); el?.remove(); el = null; open = false; }
  };
}
