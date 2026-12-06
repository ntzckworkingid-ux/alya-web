import './_env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { webtoonRef, comic, listOf, sectionsOf, chapters, pages, chapterMeta, validRef } from '../komik/js/model.mjs';
import { GET } from '../app/api/komik/route.js';

test('comic() membaca nama field yang umum dan menolak data tanpa slug/judul', () => {
  const c = comic({ judul: 'Solo Leveling', endpoint: 'solo-leveling', thumbnail: 'https://x.test/c.jpg', score: '8,9', tipe: 'Manhwa', genres: [{ name: 'Action' }, 'Fantasy'] });
  assert.equal(c.title, 'Solo Leveling'); assert.equal(c.rating, 8.9); assert.equal(c.type, 'Manhwa'); assert.deepEqual(c.genres, ['Action', 'Fantasy']);
  assert.equal(comic({ title: 'tanpa slug' }), null);
  assert.equal(comic({ slug: 'a', image: 'javascript:alert(1)', title: 'x' }).image, '');
});
test('detail Webtoon membaca metadata dan episode dari wrapper API Kyzzz', () => {
  const raw = { status: true, result: { comic: { title: 'Reborn as a Hatchling', author: 'SINGSING', cover: 'https://img.test/cover.jpg' }, chapters: [{ title: 'Episode 1', url: 'https://m.webtoons.com/id/fantasy/x/episode-1/viewer?title_no=1&episode_no=1' }] } };
  const c = comic({ slug: 'https://m.webtoons.com/id/fantasy/x/list?title_no=1', ...raw.result });
  assert.equal(c.title, 'Reborn as a Hatchling');
  assert.equal(c.author, 'SINGSING');
  assert.equal(c.chapters.length, 1);
  assert.match(c.chapters[0].slug, /viewer/);
});

test('listOf/sectionsOf/chapters/pages/chapterMeta toleran terhadap bentuk respons', () => {
  assert.equal(listOf({ data: { items: [{}, {}] } }).length, 2);
  assert.equal(sectionsOf({ popular: [{ slug: 'a' }], latest: [{ slug: 'b' }] }).length, 2);
  assert.equal(chapters([{ slug: 'ch-2', title: 'Chapter 2' }, { slug: 'ch-2' }, 'ch-1']).length, 2);
  assert.deepEqual(pages({ images: ['https://a.test/1.jpg', { url: 'http://insecure/2.jpg' }, { src: 'https://a.test/3.jpg' }] }), ['https://a.test/1.jpg', 'https://a.test/3.jpg']);
  assert.equal(chapterMeta({ next: { slug: 'ch-3' } }).next, 'ch-3');
  assert.equal(validRef('../a b'), false); assert.equal(validRef('javascript:x'), false); assert.equal(validRef('https://komiku.org/ch-1/'), true);
});
test('route memvalidasi input sebelum fetch dan menyimpan apikey di server', async () => {
  const W = encodeURIComponent('https://m.webtoons.com/id/fantasy/x/list?title_no=1');
  assert.equal((await GET(new Request('http://localhost/api/komik?action=hapus'))).status, 400);
  assert.equal((await GET(new Request('http://localhost/api/komik?action=search&q='))).status, 400);
  assert.equal((await GET(new Request('http://localhost/api/komik?action=jadwal&hari=besok'))).status, 400);
  assert.equal((await GET(new Request('http://localhost/api/komik?action=detail&slug=a%20b'))).status, 400);
  assert.equal((await GET(new Request('http://localhost/api/komik?action=detail&slug=' + encodeURIComponent('https://evil.test/x')))).status, 400);
  assert.equal((await GET(new Request('http://localhost/api/komik?action=chapter&slug=' + encodeURIComponent('https://webtoons.com.evil.test/x')))).status, 400);
  assert.notEqual((await GET(new Request('http://localhost/api/komik?action=detail&slug=' + W))).status, 400);
});
test('route meneruskan parameter ke API kyzzz dengan APIKEY_KYZZZ', async () => {
  const orig = global.fetch; let seen;
  global.fetch = async url => { seen = url; return Response.json({ status: true, result: [{ url: 'https://m.webtoons.com/id/fantasy/x/list?title_no=1', title: 'X' }] }); };
  try {
    const call = async q => { const r = await GET(new Request('http://localhost/api/komik?' + q)); return r.json(); };
    let b = await call('action=search&q=istri'); assert.equal(b.ok, true); assert.equal(b.data.length, 1);
    assert.equal(seen.origin + seen.pathname, 'https://api.kyzzz.xyz/api/manga/webtoon/search');
    assert.equal(seen.searchParams.get('query'), 'istri'); assert.equal(seen.searchParams.get('apikey'), 'uji-kyzzz');
    await call('action=jadwal&hari=Senin'); assert.equal(seen.pathname, '/api/manga/webtoon/jadwal'); assert.equal(seen.searchParams.get('hari'), 'senin');
    await call('action=home'); assert.equal(seen.pathname, '/api/manga/webtoon/home');
    const ep = 'https://m.webtoons.com/id/fantasy/x/ep-1/viewer?title_no=1&episode_no=1';
    await call('action=chapter&slug=' + encodeURIComponent(ep)); assert.equal(seen.pathname, '/api/manga/webtoon/download'); assert.equal(seen.searchParams.get('url'), ep);
    await call('action=detail&slug=' + encodeURIComponent(ep)); assert.equal(seen.pathname, '/api/manga/webtoon/detail');
  } finally { global.fetch = orig; }
});
test('kegagalan upstream tidak membocorkan apikey', async () => {
  const orig = global.fetch; global.fetch = async () => new Response('x', { status: 500 });
  try { const r = await GET(new Request('http://localhost/api/komik?action=home')); assert.equal(r.status, 502); assert.ok(!(await r.text()).includes('uji-kyzzz')); } finally { global.fetch = orig; }
});
test('proxy gambar hanya untuk host Webtoons', async () => {
  const { GET: img } = await import('../app/api/komik/img/route.js');
  assert.equal((await img(new Request('http://localhost/api/komik/img?u=' + encodeURIComponent('https://evil.test/a.jpg')))).status, 400);
  assert.equal((await img(new Request('http://localhost/api/komik/img?u=' + encodeURIComponent('http://webtoon-phinf.pstatic.net/a.jpg')))).status, 400);
  assert.equal((await img(new Request('http://localhost/api/komik/img?u=' + encodeURIComponent('https://pstatic.net.evil.test/a.jpg')))).status, 400);
});

test('webtoonRef merapikan tautan dan comic/chapters mencari URL di field mana pun', () => {
  assert.equal(webtoonRef('//www.webtoons.com/id/fantasy/x/list?title_no=1&amp;page=2'), 'https://www.webtoons.com/id/fantasy/x/list?title_no=1&page=2');
  assert.equal(webtoonRef('/id/fantasy/x/list?title_no=1'), 'https://www.webtoons.com/id/fantasy/x/list?title_no=1');
  assert.equal(webtoonRef('http://m.webtoons.com/a'), 'https://m.webtoons.com/a');
  assert.equal(webtoonRef('https://webtoons.com.evil.test/a'), ''); assert.equal(webtoonRef('10548'), '');
  const c = comic({ id: '10548', judul: 'X', tautan: 'https://m.webtoons.com/id/fantasy/x/list?title_no=10548' });
  assert.equal(c.slug, 'https://m.webtoons.com/id/fantasy/x/list?title_no=10548');
  const ch = chapters([{ title: 'Ep 1', no: 1, episodeLink: 'https://m.webtoons.com/id/fantasy/x/ep-1/viewer?title_no=1&episode_no=1' }]);
  assert.equal(ch.length, 1); assert.ok(ch[0].slug.includes('/viewer'));
});

test('chapterNo() menampilkan nomor chapter saja dan menjaga nol di depan', async () => {
  const { chapterNo } = await import('../komik/js/model.mjs');
  assert.equal(chapterNo({ title: 'Episode 198' }), '198');
  assert.equal(chapterNo({ title: 'Chapter 01' }), '01');
  assert.equal(chapterNo({ title: '#70' }), '70');
  assert.equal(chapterNo({ title: 'Ep. 70 - Awal Mula' }), '70');
  assert.equal(chapterNo({ title: '01' }), '01');
  assert.equal(chapterNo({ title: 'Chapter 12,5' }), '12.5');
  assert.equal(chapterNo({ title: 'Prolog', slug: 'https://www.webtoons.com/id/x/y/prolog/viewer?title_no=1&episode_no=1' }), '1');
  assert.equal(chapterNo('Season 2 Episode 5'), '5');
});
