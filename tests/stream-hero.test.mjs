import test from 'node:test';
import assert from 'node:assert/strict';
import { createStreamHero } from '../stream-hero/stream-hero.js';

// DOM tiruan secukupnya: cukup untuk membangun pohon, mengetuk tombol, dan memicu animationend.
class El {
  constructor(tag) { this.tag = tag; this.children = []; this.attrs = {}; this.listeners = {}; this.dataset = {}; this.offsetWidth = 1; this.parent = null; this.cls = new Set(); this.className = ''; this.style = {}; }
  get classList() { const s = this.cls; return { add: (...c) => c.forEach(x => s.add(x)), remove: (...c) => c.forEach(x => s.delete(x)), toggle: (c, on) => (on ? s.add(c) : s.delete(c)), contains: c => s.has(c) }; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  append(...k) { for (const c of k) { if (c == null) throw new Error('append(null) akan menulis teks "null"'); if (c instanceof El) c.parent = this; this.children.push(c); } }
  addEventListener(t, f) { (this.listeners[t] ||= []).push(f); }
  fire(t, e = {}) { (this.listeners[t] || []).forEach(f => f(e)); if (this['on' + t]) this['on' + t](e); }
  replaceWith(n) { const i = this.parent.children.indexOf(this); this.parent.children[i] = n; n.parent = this.parent; }
  get isConnected() { return true; }
  querySelectorAll() { return []; }
  walk(fn) { fn(this); this.children.forEach(c => c instanceof El && c.walk(fn)); }
  find(pred) { let r = null; this.walk(n => { if (!r && pred(n)) r = n; }); return r; }
  all(pred) { const r = []; this.walk(n => pred(n) && r.push(n)); return r; }
  text() { return this.children.map(c => (c instanceof El ? c.text() : String(c))).join(''); }
}
const h = (tag, attrs = {}, ...kids) => {
  const e = new El(tag);
  for (const [k, v] of Object.entries(attrs)) { if (v === false || v == null) continue; if (k === 'class') { e.className = v; String(v).split(' ').forEach(c => c && e.cls.add(c)); } else if (k.startsWith('on')) e[k] = v; else e.setAttribute(k, v); }
  kids.flat(9).forEach(c => { if (c != null && c !== false) e.append(c); });
  return e;
};
const icon = () => h('svg');
globalThis.matchMedia = () => ({ matches: false });

const mk = n => Array.from({ length: n }, (_, i) => ({ title: 'Judul ' + i, kind: 'Anime', chips: ['Ongoing'], score: '8.4', genres: ['Action', 'Drama'], synopsis: 'Sinopsis ' + i }));
const art = s => h('span', { class: 'anime-poster' }, h('img', { alt: s.title }));

test('banner: satu sorotan aktif, penanda sesuai jumlah, tombol memanggil onOpen', () => {
  const { hero } = createStreamHero({ h, icon });
  let opened = null;
  const root = hero(mk(8), { art, onOpen: s => { opened = s.title; } });
  assert.equal(root.all(n => n.cls.has('sh-slide')).length, 6); // maksimal 6
  assert.equal(root.all(n => n.cls.has('sh-slide') && n.cls.has('on')).length, 1);
  assert.equal(root.all(n => n.cls.has('sh-bar')).length, 6);
  root.find(n => n.cls.has('sh-btn')).fire('click');
  assert.equal(opened, 'Judul 0');
});

test('banner: timer memindah sorotan, tombol berikutnya/sebelumnya berputar', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { hero } = createStreamHero({ h, icon });
  const root = hero(mk(3), { art, onOpen() {} });
  const bars = root.find(n => n.cls.has('sh-bars'));
  const active = () => root.all(n => n.cls.has('sh-slide')).findIndex(n => n.cls.has('on'));
  t.mock.timers.tick(6500);
  assert.equal(active(), 1);
  t.mock.timers.tick(100);
  assert.equal(active(), 1);
  root.find(n => n.cls.has('prev')).fire('click'); root.find(n => n.cls.has('prev')).fire('click');
  assert.equal(active(), 2); // 1 -> 0 -> 2 (berputar)
  const done = root.all(n => n.cls.has('sh-bar') && n.cls.has('done')).length;
  assert.equal(done, 2);
});

test('banner: satu judul tidak berputar sendiri; daftar kosong menghasilkan null', () => {
  const { hero } = createStreamHero({ h, icon });
  assert.ok(hero(mk(1), { art, onOpen() {} }).cls.has('still'));
  assert.equal(hero([], { art }), null);
  assert.equal(hero([{ title: '' }], { art }), null);
});

test('banner: patch mengisi skor/sinopsis susulan tanpa menggeser sorotan', () => {
  const { hero } = createStreamHero({ h, icon });
  const s = mk(2); s[0].score = ''; s[0].synopsis = '';
  const root = hero(s, { art, onOpen() {} });
  assert.ok(!root.text().includes('9.1'));
  root.patch(0, { score: '9.1', synopsis: 'Cerita baru' });
  assert.ok(root.text().includes('9.1') && root.text().includes('Cerita baru'));
  assert.equal(root.all(n => n.cls.has('sh-slide')).length, 2);
});

test('rail peringkat: nomor 1..n, maksimal 10, kosong -> null', () => {
  const { topRail } = createStreamHero({ h, icon });
  const nodes = Array.from({ length: 14 }, (_, i) => h('button', {}, 'k' + i));
  const rail = topRail('Paling banyak ditonton', nodes);
  const nums = rail.all(n => n.cls.has('sh-num')).map(n => n.text());
  assert.deepEqual(nums, ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10']);
  assert.equal(topRail('x', []), null);
  assert.equal(topRail('x', [null, undefined]), null);
});
