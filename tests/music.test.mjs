import './_env.mjs';
process.env.MUSIC_ENGINE = 'gdstudio'; // file ini menguji engine cadangan (gdstudio); engine YouTube Music ada di tests/ytmusic.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSearch, mergeTracks, pickStream, mimeOf, track, trackId, parseId, validTrackId, coverUrl, clock, hueOf, isYtId } from '../music/model.mjs';
import { GET } from '../app/api/music/route.js';

const item = (id, name, artist, extra = {}) => ({ id, name, artist: [].concat(artist), album: 'Album X', pic_id: 'p' + id, url_id: id, lyric_id: id, source: 'netease', ...extra });

test('id lagu bisa di-encode dan di-decode, termasuk karakter aneh', () => {
  for (const [s, u] of [['netease', '1901371647'], ['joox', 'Wp1d/hD+pZ=='], ['bilibili', 'BV1xx411c7mD']]) {
    const id = trackId(s, u);
    assert.match(id, /^(netease|joox|bilibili)_[A-Za-z0-9_-]+$/);
    assert.deepEqual(parseId(id), { source: s, urlId: u });
  }
  assert.equal(validTrackId('dQw4w9WgXcQ'), false);
  assert.equal(validTrackId('netease_../x'), false);
  assert.equal(validTrackId('kuwo_MTIz'), false);
  assert.equal(trackId('yt', 'dQw4w9WgXcQ'), 'yt_dQw4w9WgXcQ');
  assert.deepEqual(parseId('yt_dQw4w9WgXcQ'), { source: 'yt', urlId: 'dQw4w9WgXcQ' });
  assert.equal(isYtId('yt_dQw4w9WgXcQ'), true); assert.equal(isYtId(trackId('joox', 'a')), false);
  assert.equal(validTrackId('yt_pendek'), false); assert.equal(trackId('yt', 'bukan-11'), '');
});

test('parseSearch membaca judul, artis, album, cover dan membuang duplikat', () => {
  const l = parseSearch([item('1', 'Judul', ['A', 'B']), item('1', 'Judul', ['A', 'B']), { id: '2' }, null], 'netease');
  assert.equal(l.length, 1);
  assert.deepEqual([l[0].title, l[0].artist, l[0].album, l[0].dur], ['Judul', 'A, B', 'Album X', 0]);
  assert.equal(parseId(l[0].id).urlId, '1');
  assert.equal(l[0].image, '/api/music?action=cover&p=netease&id=p1');
  assert.equal(parseSearch([item('3', 'Tanpa Cover', 'Z', { pic_id: '' })], 'joox')[0].image, '');
});

test('mergeTracks selang-seling antar platform dan buang judul+artis kembar', () => {
  const a = parseSearch([item('1', 'Lagu A', 'X'), item('2', 'Lagu B', 'X')], 'netease');
  const b = parseSearch([item('9', 'lagu a', 'x'), item('8', 'Lagu C', 'Y')], 'joox');
  const m = mergeTracks([a, b]);
  assert.deepEqual(m.map(t => t.title), ['Lagu A', 'Lagu B', 'Lagu C']);
  assert.equal(mergeTracks([a, b], 2).length, 2);
});

test('pickStream menaikkan http ke https, menolak url kosong, menebak mime', () => {
  const ok = pickStream({ url: 'http://m701.music.126.net/x/abc.mp3?k=1', br: 320, size: 100 }, 'netease');
  assert.equal(ok.ok, true); assert.match(ok.url, /^https:\/\/m701/); assert.match(ok.alt, /^http:\/\/m701/); assert.equal(ok.mime, 'audio/mpeg');
  assert.equal(pickStream({ url: '//cdn.example.com/a.m4a' }, 'joox').url, 'https://cdn.example.com/a.m4a');
  assert.equal(pickStream({ url: '', br: -1, size: 0 }, 'netease').ok, false);
  assert.equal(pickStream({ url: 'javascript:alert(1)' }, 'joox').ok, false);
  assert.equal(mimeOf('https://x.test/a.flac', 320), 'audio/flac');
  assert.equal(mimeOf('https://x.test/a', 999), 'audio/flac');
});

test('track, waktu, cover, hue', () => {
  const id = trackId('netease', '1');
  assert.equal(track({ id: 'bad', title: 'x' }), null);
  assert.equal(track({ id, title: 'T', image: 'http://x' }).image, '');
  assert.equal(track({ id, title: 'T', image: 'https://i.example/x.jpg' }).image, 'https://i.example/x.jpg');
  assert.equal(track({ id, title: 'T', image: '/api/music?action=cover&p=joox&id=a' }).image, '/api/music?action=cover&p=joox&id=a');
  assert.equal(track({ id, title: 'T', image: '/api/other' }).image, '');
  assert.equal(coverUrl('kuwo', 'x'), '');
  assert.equal(clock(65), '1:05'); assert.equal(clock(3723), '1:02:03');
  assert.equal(hueOf('abc'), hueOf('abc'));
});

const get = (q, headers = {}) => GET(new Request('http://localhost/api/music?' + q, { headers: { host: 'localhost', ...headers } }));

test('route memvalidasi input sebelum menghubungi sumber', async () => {
  assert.equal((await get('action=search&q=')).status, 400);
  assert.equal((await get('action=search&q=' + 'a'.repeat(200))).status, 400);
  assert.equal((await get('action=stream&id=../../x')).status, 400);
  assert.equal((await get('action=stream&id=dQw4w9WgXcQ')).status, 400);
  assert.equal((await get('action=cover&p=kuwo&id=1')).status, 400);
  assert.equal((await get('action=radio&id=x')).status, 400);
  assert.equal((await get('action=hapus')).status, 400);
});

// Jaringan dipalsukan: gdstudio dan CDN audio.
function mockNet(handler) {
  const real = globalThis.fetch, calls = [];
  globalThis.fetch = async (url, opts = {}) => { calls.push({ url: String(url), headers: opts.headers || {} }); return handler(String(url), opts); };
  return { calls, restore: () => { globalThis.fetch = real; } };
}
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

test('search: tiga platform dipanggil, hasil digabung, satu platform gagal tidak menggagalkan', async () => {
  const net = mockNet(url => {
    const u = new URL(url);
    if (u.searchParams.get('source') === 'joox') return json({ error: 'x' }, 500);
    const s = u.searchParams.get('source');
    return json([{ id: s === 'netease' ? '11' : 'BV1', name: 'Lagu ' + s, artist: ['Band'], album: '', pic_id: s === 'bilibili' ? 'https://i0.hdslb.com/a.jpg' : 'pic', url_id: s === 'netease' ? '11' : 'BV1', lyric_id: '1' }]);
  });
  try {
    const res = await get('action=search&q=uji+gabung');
    const j = await res.json();
    assert.equal(res.status, 200); assert.equal(j.ok, true);
    assert.deepEqual(j.items.map(t => t.title).sort(), ['Lagu bilibili', 'Lagu netease']);
    const gdCalls = net.calls.filter(c => c.url.includes('music-api.gdstudio.xyz'));
    assert.ok(gdCalls.every(c => c.headers.Referer === 'https://music.gdstudio.xyz/'));
    assert.ok(gdCalls.some(c => /types=search/.test(c.url) && /source=netease/.test(c.url) && /name=uji\+gabung/.test(c.url)));
  } finally { net.restore(); }
});

test('stream: resolve url lewat gdstudio, audio diproxy dengan Range', async () => {
  const id = trackId('netease', '777');
  const net = mockNet((url, opts) => {
    if (url.includes('music-api.gdstudio.xyz')) {
      assert.match(url, /types=url/); assert.match(url, /id=777/); assert.match(url, /br=320/);
      return json({ url: 'http://m701.music.126.net/a/song.mp3', br: 320, size: 5 });
    }
    assert.match(url, /^https:\/\/m701\.music\.126\.net\//);
    assert.equal(opts.headers.Range, 'bytes=0-1');
    return new Response('ab', { status: 206, headers: { 'content-type': 'application/octet-stream', 'content-range': 'bytes 0-1/5', 'content-length': '2' } });
  });
  try {
    const res = await get('action=stream&id=' + id, { range: 'bytes=0-1' });
    assert.equal(res.status, 206);
    assert.equal(res.headers.get('content-type'), 'audio/mpeg');
    assert.equal(res.headers.get('content-range'), 'bytes 0-1/5');
    assert.equal(await res.text(), 'ab');
  } finally { net.restore(); }
});

test('stream: host privat ditolak, lagu tanpa url memberi 502', async () => {
  const net = mockNet(() => json({ url: 'https://127.0.0.1/a.mp3', br: 320, size: 1 }));
  try {
    const res = await get('action=stream&id=' + trackId('joox', 'lokal'));
    assert.equal(res.status, 502);
    assert.match((await res.json()).error, /Host stream/);
  } finally { net.restore(); }
  const net2 = mockNet(() => json({ url: '', br: -1, size: 0 }));
  try { assert.equal((await get('action=stream&id=' + trackId('joox', 'kosong'))).status, 502); } finally { net2.restore(); }
});

test('cover: redirect ke gambar https, bilibili langsung dari pic_id', async () => {
  const net = mockNet(() => json({ url: 'http://p1.music.126.net/cover.jpg?param=500y500' }));
  try {
    const res = await get('action=cover&p=netease&id=abc');
    assert.equal(res.status, 302);
    assert.equal(res.headers.get('location'), 'https://p1.music.126.net/cover.jpg?param=500y500');
    const bili = await get('action=cover&p=bilibili&id=' + encodeURIComponent('http://i0.hdslb.com/bfs/x.jpg'));
    assert.equal(bili.headers.get('location'), 'https://i0.hdslb.com/bfs/x.jpg');
  } finally { net.restore(); }
});
