import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cleanItem, ordered, layout, add, remove, move, makeBanner, imageSrc, fromAnimeSearch, fromDracinSearch, fromKomikSearch, SLOTS, MAX, KINDS } from '../profile-showcase/model.mjs';

const it = (n, o = {}) => ({ kind: 'anime', id: 'a' + n, title: 'Judul ' + n, image: 'https://img.test/' + n + '.jpg', ...o });

test('cleanItem menerima bentuk valid dan menolak yang rusak', () => {
  assert.deepEqual(cleanItem(it(1)), it(1));
  assert.equal(cleanItem({ ...it(1), kind: 'game' }), null);
  assert.equal(cleanItem({ ...it(1), title: '   ' }), null);
  assert.equal(cleanItem({ ...it(1), title: 'x'.repeat(201) }), null);
  assert.equal(cleanItem({ ...it(1), image: 'http://img.test/a.jpg' }), null);
  assert.equal(cleanItem({ ...it(1), image: 'javascript:alert(1)' }), null);
  assert.equal(cleanItem({ ...it(1), image: '' }).image, '');
  assert.ok(cleanItem({ ...it(1), kind: 'dracin', image: '/api/dracin/img?u=abc' }));
  assert.equal(cleanItem({ ...it(1), image: '/api/other/img?u=abc' }), null);
  assert.ok(cleanItem({ kind: 'lain', id: 'x1', title: 'Film', image: 'data:image/jpeg;base64,/9j/AAAA' }));
});

test('ordered mengurutkan slot s1..s5 dan membuang entri rusak atau slot liar', () => {
  const docs = [{ slot: 's3', data: it(3) }, { slot: 's1', data: it(1) }, { slot: 's9', data: it(9) }, { slot: 's2', data: { kind: 'x' } }];
  assert.deepEqual(ordered(docs).map(x => x.id), ['a1', 'a3']);
});

test('layout: item pertama jadi banner, sisanya poster', () => {
  const l = [1, 2, 3, 4, 5, 6].map(it);
  const r = layout(l);
  assert.equal(r.banner.id, 'a1'); assert.equal(r.rest.length, MAX - 1);
  assert.deepEqual(layout([]), { banner: null, rest: [] });
});

test('add/remove/move/makeBanner tidak mengubah daftar asli dan menjaga batas 5', () => {
  let l = [1, 2, 3].map(it);
  const before = JSON.stringify(l);
  assert.equal(add(l, it(4)).length, 4);
  assert.equal(add(l, it(1)).length, 3, 'duplikat ditolak');
  assert.equal(add([1, 2, 3, 4, 5].map(it), it(6)).length, 5, 'maksimal 5');
  assert.deepEqual(remove(l, 1).map(x => x.id), ['a1', 'a3']);
  assert.deepEqual(move(l, 0, 2).map(x => x.id), ['a2', 'a3', 'a1']);
  assert.deepEqual(move(l, 2, 99).map(x => x.id), ['a1', 'a2', 'a3']);
  assert.deepEqual(makeBanner(l, 2).map(x => x.id), ['a3', 'a1', 'a2']);
  assert.equal(JSON.stringify(l), before);
});

test('imageSrc memproxy sampul komik saja', () => {
  assert.match(imageSrc(it(1, { kind: 'komik' })), /^\/api\/komik\/img\?u=https%3A/);
  assert.equal(imageSrc(it(1)), 'https://img.test/1.jpg');
  assert.equal(imageSrc(it(1, { image: '' })), '');
});

test('parser hasil pencarian tiap sumber', () => {
  const anime = fromAnimeSearch({ movie: [{ id_movie: '12', title: 'Naruto', image_poster: 'https://x.test/n.jpg' }, { id_movie: '12', title: 'Naruto dobel' }] }, 'donghua');
  assert.ok(anime.length >= 1); assert.equal(anime[0].kind, 'donghua'); assert.equal(anime[0].id, '12');
  const dracin = fromDracinSearch({ data: [{ drama_id: '123456789', title: 'Drama A', cover: 'https://c.test/a.jpg', intro: 'x' }] });
  assert.equal(dracin[0]?.kind, 'dracin'); assert.equal(dracin[0]?.id, '123456789');
  const komik = fromKomikSearch({ comics: [{ title: 'Komik A', slug: 'https://www.webtoons.com/id/x/y/list?title_no=1', cover: 'https://c.test/k.jpg' }] });
  assert.equal(komik[0]?.kind, 'komik'); assert.equal(komik[0]?.title, 'Komik A');
});

test('SLOTS dan KINDS konsisten dengan aturan firestore.txt', () => {
  const rules = readFileSync(new URL('../firestore.txt', import.meta.url), 'utf8');
  for (const s of SLOTS) assert.ok(rules.includes(`'${s}'`), s);
  for (const k of KINDS) assert.ok(rules.includes(`'${k.id}'`), k.id);
  assert.match(rules, /match \/users\/\{u\}\/showcase\/\{slot\}/);
});
