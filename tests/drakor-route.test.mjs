import './_env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { GET } from '../app/api/anime/route.js';

process.env.APIKEY_THERESAV = 'uji-theresav';
const HOST = 'api.theresav.eu';
const seen = [];
const okJson = b => ({ ok: true, json: async () => b });
const notFound = { ok: false, status: 404, json: async () => ({}) };
const rec = (id, catId, name, ep, extra = {}) => ({ id, catId, title: `${name} Eps ${String(ep).padStart(2, '0')}`, categoryName: name, episode: ep, urlSd: 'http://durian.whatbox.ca:28835/Hajar/Complete/x/04.mp4', urlHd: null, urlEng: null,
  thumbnail: 'https://i.mydramalist.com/72wOLm.jpg', landscape: 'https://i.mydramalist.com/vgdRe_3f.jpg', trailer: 'https://v.mydramalist.com/b2a/t.mp4', genre: 'Psychological, Romance, Youth, Drama', year: 2018, rating: 7.9, status: 'Complete', videoCount: 16, ...extra });
const SYN = '<p><strong>Alternative Titles</strong><br />\r\nNative Title: 내 아이디는 강남미인<br />\r\nAlso Known As: ID: Gangnam Beauty</p>\r\n<p>Seorang gadis &amp; operasi plastik.</p>';
const mock = (u, init = {}) => {
  const url = new URL(u), path = url.pathname.replace('/api/drama/drakorku', ''), q = url.searchParams;
  if (url.hostname !== HOST) return okJson({ status: 200, data: [] });
  seen.push({ path, query: Object.fromEntries(q), key: (init.headers || {})['x-apikey'] });
  if (path === '/latest') {
    if (q.get('page') === '2') return okJson({ status: true, result: { total: 1, items: [rec(100, 900, 'Halaman Dua', 1)] } });
    return okJson({ status: true, creator: 'x', result: { total: 20, items: [rec(59069, 3767, 'Notes of DNA Appraiser', 48, { title: 'Notes of DNA Appraiser Eps 48 (END)', videoCount: 48, genre: 'Thriller, Mystery', year: 2026 }),
      rec(59068, 3767, 'Notes of DNA Appraiser', 47), rec(440, 15, 'My ID is Gangnam Beauty', 4, { thumbnail: '//img.example/gb.jpg' })] } });
  }
  if (path === '/tv') return okJson({ status: true, result: [{ id: 13, name: 'TiPi G4rUda', url: 'https://hgmtv.com:19360/garudatvlivestreaming/garudatvlivestreaming.m3u8', image: 'livestrem.jpg', description: 'Untukmu Indonesia', type: 'Url' }, { id: 8, name: 'TiPi Doho', url: 'https://dhohotv.siar.us/dhohotv/live/playlist.m3u8', image: 'livestrem.jpg', description: 'Bersatu Menginspirasi', type: 'Url' }] });
  if (path === '/search') return okJson({ status: true, result: { total: 1, items: q.get('query') === 'Ceo' ? [rec(7, 77, 'CEO Jatuh Cinta', 1)] : [] } });
  if (path === '/category') return okJson({ status: true, result: { total: 1, items: [rec(8, 88, 'Drama ' + q.get('category'), 2)] } });
  if (path === '/detail') return q.get('id') === '7887' ? okJson({ status: true, result: rec(7887, 440, 'Toki wo Kakeruna, Koibitotachi', 4, { videoCount: 11 }) }) : notFound;
  if (path === '/stream') {
    const id = q.get('id'), ep = q.get('episode'), quality = q.get('quality');
    if (id === '440') {
      const base = { title: `Toki wo Kakeruna, Koibitotachi Eps 0${ep}`, series: 'Toki wo Kakeruna, Koibitotachi', episode: Number(ep), categoryId: 440, videoId: 7887, genre: 'Comedy, Romance, Sci-Fi', year: 2023, rating: 8.1, status: 'Complete', synopsis: SYN, thumbnail: 'https://i.mydramalist.com/1w00ry_3m.jpg' };
      if (quality === 'hd') return okJson({ status: true, result: { ...base, quality: 'hd', url: 'http://durian.whatbox.ca:28835/Hajar/Complete/Toki/HD/04.mp4', downloadUrl: 'http://durian.whatbox.ca:28835/Hajar/Complete/Toki/HD/04.mp4' } });
      if (quality === 'sd') return okJson({ status: true, result: { ...base, quality: 'sd', url: 'http://durian.whatbox.ca:28835/Hajar/Complete/Toki/04.mp4', downloadUrl: 'http://durian.whatbox.ca:28835/Hajar/Complete/Toki/04.mp4' } });
      return notFound;
    }
    if (id === '3767' && quality === 'sd') return okJson({ status: true, result: { title: 'Notes of DNA Appraiser Eps 48', series: 'Notes of DNA Appraiser', episode: 48, videoCount: 48, quality: 'sd', url: 'https://cdn.example/dna/48.mp4' } });
    return notFound;
  }
  return notFound;
};
const callApi = async q => (await GET(new Request('https://alya.test/api/anime?' + q))).json();
const withMock = fn => async () => { const saved = global.fetch; global.fetch = async (u, init) => mock(u, init); seen.length = 0; try { await fn(); } finally { global.fetch = saved; } };

test('drakor: beranda = terbaru (satu kartu per drama) + TV live + kategori, kunci lewat header x-apikey', withMock(async () => {
  const d = (await callApi('r=drakor')).data;
  assert.deepEqual(Object.keys(d), ['Drakor Terbaru', 'Drakor TV Live', 'Drakor Romance', 'Drakor Action', 'Drakor Comedy', 'Drakor Fantasy']);
  const t = d['Drakor Terbaru'];
  assert.equal(t.length, 2); // dua episode Notes of DNA Appraiser jadi satu drama
  assert.equal(t[0].id_movie, 'dk-3767'); assert.equal(t[0].title, 'Notes of DNA Appraiser'); // "Eps 48 (END)" dibuang
  assert.equal(t[0].image_poster, 'https://i.mydramalist.com/72wOLm.jpg'); assert.equal(t[0].year, '2026'); assert.equal(t[0].score, '7.9');
  assert.deepEqual(t[0].genres, ['Thriller', 'Mystery']); assert.equal(t[0].status, 'Complete');
  assert.equal(t[1].id_movie, 'dk-15'); assert.equal(t[1].image_poster, 'https://img.example/gb.jpg');
  assert.equal(d['Drakor TV Live'][0].id_movie, 'dk-tv13'); assert.equal(d['Drakor TV Live'][0].image_poster, ''); // "livestrem.jpg" bukan URL poster
  assert.equal(d['Drakor Romance'][0].id_movie, 'dk-88');
  assert.ok(seen.length >= 6 && seen.every(s => s.key === 'uji-theresav' && !('apikey' in s.query)), JSON.stringify(seen));
}));

test('drakor: terbaru berhalaman, halaman yang mengulang halaman 1 dianggap habis; TV live', withMock(async () => {
  const p1 = (await callApi('r=drakor&kind=latest&page=1')).data;
  assert.equal(p1.movie.length, 2); assert.equal(p1.hasNext, true);
  assert.equal((await callApi('r=drakor&kind=latest&page=2')).data.movie[0].id_movie, 'dk-900');
  const tv = (await callApi('r=drakor&kind=tv')).data;
  assert.deepEqual(tv.movie.map(m => m.title), ['TiPi G4rUda', 'TiPi Doho']); assert.equal(tv.hasNext, false);
  assert.equal((await callApi('r=drakor&kind=bukan')).ok, false);
}));

test('drakor: kategori dan daftar kategori', withMock(async () => {
  const d = (await callApi('r=drakor&category=Romance')).data;
  assert.equal(d.movie[0].title, 'Drama Romance');
  assert.ok(seen.some(s => s.path === '/category' && s.query.category === 'Romance'));
  assert.equal((await callApi('r=drakor&category=' + encodeURIComponent('<x>'))).ok, false);
  const g = (await callApi('r=drakorgenres')).data.items;
  assert.ok(g.includes('Romance') && g.includes('Mystery') && g.includes('Psychological') && g.length === new Set(g.map(x => x.toLowerCase())).size);
}));

test('drakor: pencarian sendiri dan masuk ke pencarian gabungan', withMock(async () => {
  const d = (await callApi('r=drakor&q=Ceo')).data;
  assert.equal(d.movie[0].id_movie, 'dk-77'); assert.equal(d.movie[0].title, 'CEO Jatuh Cinta');
  assert.ok(seen.some(s => s.path === '/search' && s.query.query === 'Ceo'));
  const all = (await callApi('r=search&q=Ceo')).data.movie;
  assert.ok(all.some(x => x.id_movie === 'dk-77' && x.image_poster === 'https://i.mydramalist.com/72wOLm.jpg'));
}));

test('drakor: detail drama lengkap (judul seri, poster, sinopsis tanpa HTML, genre, rating) dan detail TV', withMock(async () => {
  const m = (await callApi('r=detail&id=dk-440')).data.movie;
  assert.equal(m.id_movie, 'dk-440'); assert.equal(m.title, 'Toki wo Kakeruna, Koibitotachi'); assert.equal(m.image_poster, 'https://i.mydramalist.com/1w00ry_3m.jpg');
  assert.ok(m.synopsis.includes('Seorang gadis & operasi plastik.') && !/[<>]|&amp;/.test(m.synopsis), m.synopsis);
  assert.deepEqual(m.genres, ['Comedy', 'Romance', 'Sci-Fi']); assert.equal(m.score, '8.1'); assert.equal(m.year, '2023'); assert.equal(m.status, 'Complete');
  assert.equal((await callApi('r=detail&id=dk-999')).ok, false);
  const tv = (await callApi('r=detail&id=dk-tv8')).data.movie;
  assert.equal(tv.title, 'TiPi Doho'); assert.equal(tv.synopsis, 'Bersatu Menginspirasi'); assert.equal(tv.type, 'TV Live');
}));

test('drakor: jumlah episode dari videoCount (daftar, atau stream -> videoId -> detail)', withMock(async () => {
  await callApi('r=drakor&kind=latest&page=1'); // mengisi videoCount 48 untuk drama 3767
  const a = (await callApi('r=episodes&id=dk-3767')).data.episode;
  assert.equal(a.length, 48); assert.equal(a[47].id_episode, 'dk-3767_e48'); assert.equal(a[47].number, '48');
  const b = (await callApi('r=episodes&id=dk-440')).data.episode; // tidak ada di daftar: lewat stream -> videoId 7887 -> detail
  assert.equal(b.length, 11); assert.equal(b[0].id_episode, 'dk-440_e1');
  assert.ok(seen.some(s => s.path === '/detail' && s.query.id === '7887'));
  assert.equal((await callApi('r=episodes&id=dk-tv13')).data.episode.length, 1);
}));

test('drakor: stream hd + sd lewat proxy bertanda tangan (http:// + port tidak bocor ke browser), unduhan, episode berikutnya', withMock(async () => {
  const d = (await callApi('r=stream&id=dk-440_e4')).data;
  assert.equal(d.episode.id_episode, 'dk-440_e4'); assert.equal(d.episode.number, '4');
  assert.deepEqual(d.all.map(x => x.quality), ['HD', 'SD']);
  assert.ok(d.all.every(x => x.type === 'direct' && x.url.startsWith('/api/aio/media?') && !x.url.includes('whatbox')));
  const hdUrl = Buffer.from(new URL('https://x' + d.all[0].url).searchParams.get('u'), 'base64url').toString();
  assert.equal(hdUrl, 'http://durian.whatbox.ca:28835/Hajar/Complete/Toki/HD/04.mp4');
  assert.equal(d.downloads.length, 2); assert.ok(d.downloads[0].url.includes('&dl=') && d.downloads[0].url.includes('Toki-wo-Kakeruna-Koibitotachi-E4-HD.mp4'));
  assert.equal(d.next.id_episode, 'dk-440_e5'); // videoCount 11
  const call = seen.filter(s => s.path === '/stream');
  assert.ok(call.some(s => s.query.quality === 'hd' && s.query.episode === '4' && s.query.id === '440') && call.every(s => s.key === 'uji-theresav'));
  assert.equal((await callApi('r=stream&id=dk-123_e1')).ok, false);
}));

test('drakor: stream hanya sd (hd tidak ada) dan link https dipakai langsung; siaran TV live memakai HLS', withMock(async () => {
  const d = (await callApi('r=stream&id=dk-3767_e48')).data;
  assert.deepEqual(d.all.map(x => [x.quality, x.url]), [['SD', 'https://cdn.example/dna/48.mp4']]);
  assert.equal(d.next, null); // episode terakhir (videoCount 48)
  const tv = (await callApi('r=stream&id=dk-tv13')).data;
  assert.equal(tv.all[0].hls, true); assert.equal(tv.all[0].url, 'https://hgmtv.com:19360/garudatvlivestreaming/garudatvlivestreaming.m3u8');
  assert.equal(tv.episode.title, 'TiPi G4rUda');
}));
