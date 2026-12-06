import test from 'node:test';
import assert from 'node:assert/strict';
import { GET } from '../app/api/anime/route.js';
import { scheduleItems, withStatus } from '../lib/anime-schedule.mjs';

const it = (title, estimation, animeId) => ({ title, poster: 'https://v2.samehadaku.how/p/' + animeId + '.jpg', type: 'TV', score: '★ 7', estimation, genres: 'Action', animeId, href: '/x', samehadakuUrl: 'https://x/' });
const week = { status: 'success', data: { days: [
  { day: 'Senin', anime: [it('One Piece', '00:00', 'one-piece')] },
  { day: 'Rabu', anime: [it('Tantei wa Mou, Shindeiru S2', '23:00', 'tantei-s2'), it('Judul Tak Ada', '23.59', 'tak-ada')] },
  { day: 'Jumaat', anime: [it('Frieren', '21:00', 'frieren')] }
] } };
const catalog = { 'Tantei wa Mou, Shindeiru S2': [{ id_movie: '77', title: 'Tantei wa mou, Shindeiru. Season 2', image_poster: 'https://img.example.com/t.jpg' }], Frieren: [{ id_movie: '42', title: 'Frieren' }] };

test('schedule: Samehadaku -> daftar untuk tab Jadwal, dicocokkan ke katalog, "Jumaat" = JUMAT', async () => {
  const saved = global.fetch; let sourceCalls = 0;
  global.fetch = async u => {
    const url = new URL(u);
    if (url.hostname.includes('sankavollerei')) { if (url.pathname.includes('/samehadaku/schedule')) sourceCalls++; return { ok: true, json: async () => week }; }
    const data = catalog[url.searchParams.get('keyword')] || [];
    return { ok: true, json: async () => ({ status: 200, data }) };
  };
  try {
    const call = async day => (await (await GET(new Request('https://alya.test/api/anime?r=schedule&day=' + day))).json());
    const rabu = await call('RABU');
    assert.equal(rabu.ok, true);
    const items = scheduleItems(rabu.data);
    assert.deepEqual(items.map(i => i.time), ['23:00', '23:59']);
    assert.equal(items[0].id, '77'); assert.equal(items[0].matched, true); assert.equal(items[0].image, 'https://img.example.com/t.jpg');
    assert.equal(items[1].matched, false); assert.match(items[1].id, /^sh-/); assert.equal(items[1].image, 'https://v2.samehadaku.how/p/tak-ada.jpg');
    const jumat = scheduleItems((await call('JUMAT')).data);
    assert.deepEqual(jumat.map(i => i.id), ['42']);
    assert.equal(sourceCalls, 1, 'satu panggilan sumber dipakai ulang untuk semua hari');
    assert.equal(withStatus(items, true, 23 * 60 + 10)[0].aired, true);
  } finally { global.fetch = saved; }
});

test('genre, detail, dan episode dari Samehadaku; yang tidak ada di katalog memakai id sh-', async () => {
  const saved = global.fetch;
  const op = { title: 'One Piece', animeId: 'one-piece', poster: 'https://v2.samehadaku.how/op.jpg', status: 'Ongoing', type: 'TV' };
  const sokuja = { title: 'Anime Langka', animeId: 'langka.net', poster: 'https://v2.samehadaku.how/l.jpg', status: 'Completed', type: 'TV' };
  global.fetch = async u => {
    const url = new URL(u);
    if (url.hostname.includes('sankavollerei')) {
      if (url.pathname.endsWith('/genres/action')) return { ok: true, json: async () => ({ status: 'success', data: { animeList: [op, sokuja] }, pagination: { hasNextPage: true } }) };
      if (url.pathname.includes('/anime/one-piece')) return { ok: true, json: async () => ({ status: 'success', data: { title: 'One Piece', poster: 'https://v2.samehadaku.how/op.jpg', status: 'Ongoing', type: 'TV', season: 'Fall 1999', studios: 'Toei', score: { value: '8.43' }, synopsis: { paragraphs: ['Bajak laut.'] }, episodeList: [{ title: 1180, episodeId: 'one-piece-episode-1180' }, { title: 1179, episodeId: 'one-piece-episode-1179' }] } }) };
      if (url.pathname.includes('/anime/langka_net')) return { ok: false, json: async () => ({}) };
      return { ok: false, json: async () => ({}) };
    }
    const kw = url.searchParams.get('keyword');
    return { ok: true, json: async () => ({ status: 200, data: kw === 'One Piece' ? [{ id_movie: '5', title: 'One Piece' }] : [] }) };
  };
  try {
    const call = async q => (await GET(new Request('https://alya.test/api/anime?' + q))).json();
    const g = await call('r=genre&g=Action');
    assert.equal(g.ok, true); assert.equal(g.data.hasNext, true);
    assert.deepEqual(g.data.movie.map(m => m.id_movie), ['5', 'sh-langka_net']);
    assert.equal(g.data.movie[1].matched, false);
    const d = (await call('r=detail&id=sh-one-piece')).data.movie;
    assert.equal(d.title, 'One Piece'); assert.equal(d.synopsis, 'Bajak laut.'); assert.equal(d.year, 'Fall 1999');
    const e = (await call('r=episodes&id=sh-one-piece')).data.episode;
    assert.deepEqual(e.map(x => [x.id_episode, x.number]), [['sh-one-piece-episode-1180', '1180'], ['sh-one-piece-episode-1179', '1179']]);
    assert.equal((await call('r=episodes&id=sh-one-piece&page=2')).data.episode.length, 0);
  } finally { global.fetch = saved; }
});

test('stream episode Samehadaku: server bawaan + server tambahan + unduhan, bisa diputar di pemutar situs', async () => {
  const saved = global.fetch;
  const ep = { title: 'One Piece Episode 1141', hasNextEpisode: true, nextEpisode: { episodeId: 'one-piece-episode-1142' }, hasPrevEpisode: true,
    defaultStreamingUrl: 'https://www.blogger.com/video.g?token=AAA',
    server: { qualities: [{ title: '360p', serverList: [{ title: 'Blogspot 360p', serverId: 's360' }] }, { title: '720p', serverList: [{ title: 'Premium 720p', serverId: 's720' }, { title: 'Rusak 720p', serverId: 'bad' }] }, { title: '4k', serverList: [{ title: 'Mega 4K', serverId: 's4k' }] }] },
    downloadUrl: { formats: [{ title: 'MKV', qualities: [{ title: '720p', urls: [{ title: 'Pixeldrain', url: 'https://pixeldrain.com/u/x' }, { title: 'Http', url: 'http://insecure.example/x' }] }] }] } };
  global.fetch = async u => {
    const url = new URL(u), path = url.pathname;
    if (path.endsWith('/episode/one-piece-episode-1141')) return { ok: true, json: async () => ({ status: 'success', data: ep }) };
    if (path.endsWith('/server/s720')) return { ok: true, json: async () => ({ status: 'success', data: { url: 'https://cdn.example.com/v/720.mp4' } }) };
    if (path.endsWith('/server/s360')) return { ok: true, json: async () => ({ status: 'success', data: '<iframe src="https://embed.example.com/e/360"></iframe>' }) };
    if (path.endsWith('/server/s4k')) return { ok: true, json: async () => ({ status: 'success', data: { embed: 'javascript:alert(1)' } }) };
    return { ok: false, json: async () => ({}) };
  };
  try {
    const r = await (await GET(new Request('https://alya.test/api/anime?r=stream&id=sh-one-piece-episode-1141'))).json();
    assert.equal(r.ok, true);
    const d = r.data;
    assert.equal(d.all[0].url, 'https://www.blogger.com/video.g?token=AAA'); assert.equal(d.all[0].main, true); assert.equal(d.all[0].type, 'semi');
    const by = Object.fromEntries(d.all.map(x => [x.name, x]));
    assert.equal(by['Premium 720p'].type, 'direct'); assert.equal(by['Premium 720p'].quality, '720p');
    assert.equal(by['Blogspot 360p'].url, 'https://embed.example.com/e/360');
    assert.equal(d.all.length, 3, 'server rusak dan URL non-https dibuang');
    assert.ok(d.all.every(x => x.url.startsWith('https://')));
    assert.equal(d.episode.number, '1141'); assert.equal(d.next.id_episode, 'sh-one-piece-episode-1142');
    assert.deepEqual(d.downloads, [{ name: 'MKV · Pixeldrain', quality: '720p', url: 'https://pixeldrain.com/u/x' }]);
  } finally { global.fetch = saved; }
});

test('search gabungan: katalog dulu, lalu Samehadaku (hanya halaman anime, tanpa duplikat); satu sumber gagal tetap jalan', async () => {
  const saved = global.fetch; let shDown = false;
  global.fetch = async u => {
    const url = new URL(u);
    if (url.hostname.includes('sankavollerei')) {
      if (shDown) return { ok: false, json: async () => ({}) };
      const it = (title, animeId, kind) => ({ title, poster: 'https://v2.samehadaku.how/' + animeId + '.jpg', type: 'TV', status: 'Ongoing', animeId, samehadakuUrl: 'https://v2.samehadaku.how/' + kind + '/' + animeId + '/' });
      return { ok: true, json: async () => ({ status: 'success', data: { animeList: [it('One Piece [BATCH] Part 2', 'one-piece-batch-part-2', 'batch'), it('One Piece Episode 1180', 'one-piece-episode-1180', 'x'), it('One Piece', 'one-piece', 'anime'), it('One Piece Film Red', 'one-piece-film-red', 'anime'), it('One Piece Film Red', 'one-piece-film-red', 'anime')] }, pagination: { hasNextPage: true } }) };
    }
    return { ok: true, json: async () => ({ status: 200, data: [{ id_movie: '5', title: 'One Piece Subtitle Indonesia', image_poster: 'https://img.example.com/op.jpg' }] }) };
  };
  try {
    const call = async q => (await GET(new Request('https://alya.test/api/anime?r=search&q=' + q))).json();
    const r = await call('one%20piece');
    assert.deepEqual(r.data.movie.map(m => m.id_movie), ['5', 'sh-one-piece-film-red']);
    shDown = true;
    assert.deepEqual((await call('one%20piece')).data.movie.map(m => m.id_movie), ['5']);
  } finally { global.fetch = saved; }
});
