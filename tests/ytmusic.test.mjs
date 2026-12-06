import './_env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseResponsiveItem, parseTwoRow, parseSections, pickAudioFormat, parseCookies, extractVideoId, extractBrowseId } from '../lib/server/ytmusic.mjs';
import { ytTrack, ytTracks, ytCard, parseDuration, ytThumb, clock } from '../music/model.mjs';
import { GET } from '../app/api/music/route.js';

process.env.MUSIC_ENGINE = 'ytmusic';
const V = n => String(n).repeat(11).slice(0, 11); // videoId 11 karakter
const run = (text, browseId) => ({ text, ...(browseId ? { navigationEndpoint: { browseEndpoint: { browseId } } } : {}) });
const col = runs => ({ musicResponsiveListItemFlexColumnRenderer: { text: { runs } } });
const thumbs = [{ url: 'https://lh3.googleusercontent.com/a=w60-h60-l90-rj' }, { url: 'https://lh3.googleusercontent.com/a=w226-h226-l90-rj' }];
const song = (id, title, artist, album, dur, label) => ({ musicResponsiveListItemRenderer: {
  flexColumns: [col([run(title)]), col([...(label ? [run(label), run(' • ')] : []), run(artist, 'UC' + id), run(' • '), ...(album ? [run(album, 'MPREb_' + id), run(' • ')] : []), run(dur)])],
  playlistItemData: { videoId: id }, thumbnail: { musicThumbnailRenderer: { thumbnail: { thumbnails: thumbs } } },
} });
const searchBody = items => ({ contents: { tabbedSearchResultsRenderer: { tabs: [{ tabRenderer: { content: { sectionListRenderer: { contents: [{ musicShelfRenderer: { contents: items } }] } } } }] } } });

test('parser: nama artis yang mengandung "ep" pada hasil berfilter tetap lagu, label tipe dibaca persis', () => {
  const a = parseResponsiveItem(song(V('a'), 'Judul', 'Deepika', 'Album Satu', '3:45'), 'song');
  assert.equal(a.type, 'song'); assert.equal(a.artists[0].name, 'Deepika'); assert.equal(a.album.name, 'Album Satu'); assert.equal(a.duration, '3:45'); assert.equal(a.videoId, V('a'));
  assert.equal(parseResponsiveItem(song(V('b'), 'X', 'Y', '', '1:00', 'Song')).type, 'song');
  assert.equal(parseResponsiveItem(song(V('c'), 'X', 'Y', '', '1:00', 'Video')).type, 'video');
  assert.equal(parseResponsiveItem(song(V('d'), 'X', 'Y', '', '1:00', 'EP')).type, 'album');
  assert.equal(parseResponsiveItem({}), null);
});

test('parser: two-row (album/artis/playlist) dan rak', () => {
  const two = (title, sub, browseId, pageType) => ({ musicTwoRowItemRenderer: { title: { runs: [{ text: title }] }, subtitle: { runs: sub }, navigationEndpoint: { browseEndpoint: { browseId, browseEndpointContextSupportedConfigs: { browseEndpointContextMusicConfig: { pageType } } } }, thumbnailRenderer: { musicThumbnailRenderer: { thumbnail: { thumbnails: thumbs } } } } });
  assert.equal(parseTwoRow(two('Album A', [run('Album'), run(' • '), run('2024')], 'MPREb_x', 'MUSIC_PAGE_TYPE_ALBUM')).type, 'album');
  assert.equal(parseTwoRow(two('Band', [run('1M subscribers')], 'UCabc', 'MUSIC_PAGE_TYPE_ARTIST')).type, 'artist');
  assert.equal(parseTwoRow(two('Daftar', [run('Playlist')], 'VLPLx', 'MUSIC_PAGE_TYPE_PLAYLIST')).type, 'playlist');
  const secs = parseSections([{ musicCarouselShelfRenderer: { header: { musicCarouselShelfBasicHeaderRenderer: { title: { runs: [{ text: 'Albums' }] } } }, contents: [two('A', [run('Album')], 'MPREb_x', 'MUSIC_PAGE_TYPE_ALBUM')] } }, { foo: 1 }]);
  assert.deepEqual(secs.map(s => [s.title, s.items.length]), [['Albums', 1]]);
});

test('pickAudioFormat: itag 140 lebih dulu, lalu 251, lalu bitrate tertinggi; tanpa url diabaikan', () => {
  const f = (itag, extra = {}) => ({ itag, url: 'https://x/' + itag, mimeType: 'audio/mp4', bitrate: itag, ...extra });
  assert.equal(pickAudioFormat([f(251), f(140), f(139)]).itag, 140);
  assert.equal(pickAudioFormat([f(251), f(139)]).itag, 251);
  assert.equal(pickAudioFormat([f(100), f(139)]).itag, 139);
  assert.equal(pickAudioFormat([f(140, { url: '' })]), null);
  assert.equal(pickAudioFormat([f(140), f(251)], 251).itag, 251);
});

test('cookie dan id: header, Netscape, id video/browse dari URL', () => {
  assert.equal(parseCookies('a=1; b=2'), 'a=1; b=2');
  assert.equal(parseCookies('.youtube.com\tTRUE\t/\tTRUE\t0\tSID\tabc\n#HttpOnly_.youtube.com\tTRUE\t/\tTRUE\t0\tHSID\tdef'), 'SID=abc; HSID=def');
  assert.equal(parseCookies(false), '');
  assert.equal(extractVideoId('https://music.youtube.com/watch?v=dQw4w9WgXcQ&list=x'), 'dQw4w9WgXcQ');
  assert.equal(extractVideoId('UCabcdefghijk'), null);
  assert.equal(extractBrowseId('https://music.youtube.com/playlist?list=PLabc123'), 'VLPLabc123');
  assert.equal(extractBrowseId('https://music.youtube.com/channel/UCabc_123'), 'UCabc_123');
});

test('model: durasi, thumbnail, lagu & kartu dari hasil scraper', () => {
  assert.equal(parseDuration('3:45'), 225); assert.equal(parseDuration('1:02:03'), 3723); assert.equal(parseDuration('x'), 0); assert.equal(parseDuration(90), 90);
  assert.equal(ytThumb('https://lh3.googleusercontent.com/a=w60-h60-l90-rj'), 'https://lh3.googleusercontent.com/a=w544-h544-l90-rj');
  assert.equal(ytThumb('http://x/y.jpg'), '');
  const t = ytTrack({ videoId: V('a'), title: 'Judul', subtitle: 'Song • Penyanyi • Album', duration: '2:00' });
  assert.equal(t.artist, 'Penyanyi'); assert.equal(t.dur, 120); assert.equal(t.id, 'yt_' + V('a'));
  assert.equal(ytTrack({ title: 'tanpa id' }), null);
  assert.equal(ytTracks([{ videoId: V('a'), title: 'A' }, { videoId: V('a'), title: 'A' }, { type: 'album', videoId: V('b'), title: 'B' }]).length, 1);
  assert.equal(ytCard({ type: 'album', browseId: 'MPREb_abc', title: 'Alb', artists: [{ name: 'Z' }], year: '2024' }).subtitle, 'Z • 2024');
  assert.equal(ytCard({ type: 'song', browseId: 'x', title: 'y' }), null);
  assert.equal(clock(225), '3:45');
});

// ---------- jaringan palsu ----------
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
function mockNet(handler) {
  const real = globalThis.fetch, calls = [];
  globalThis.fetch = async (url, opts = {}) => {
    const u = String(url), body = opts.body ? JSON.parse(opts.body) : null;
    calls.push({ url: u, body, headers: opts.headers || {}, opts });
    if (u === 'https://music.youtube.com') return new Response('<script>"INNERTUBE_API_KEY":"KEY123","INNERTUBE_CLIENT_VERSION":"1.2026.0"</script>');
    if (u.includes('sw.js_data')) return new Response('nope');
    return handler(u, body, opts);
  };
  return { calls, restore: () => { globalThis.fetch = real; } };
}
const get = (q, headers = {}) => GET(new Request('http://localhost/api/music?' + q, { headers: { host: 'localhost', ...headers } }));
const ep = u => (/youtubei\/v1\/([\w/]+)/.exec(u) || [])[1];
const audioFmt = (extra = {}) => ({ itag: 140, url: 'https://rr1---sn-x.googlevideo.com/videoplayback?expire=9999999999&id=1', mimeType: 'audio/mp4; codecs="mp4a.40.2"', contentLength: '10', bitrate: 128000, ...extra });
const playerOk = () => ({ playabilityStatus: { status: 'OK' }, streamingData: { adaptiveFormats: [audioFmt()] }, videoDetails: { title: 'Judul', author: 'Penyanyi - Topic', lengthSeconds: '225' } });

test('search: YouTube Music dipakai lebih dulu, hasil punya durasi dan cover', async () => {
  const net = mockNet((u, body) => {
    assert.equal(ep(u), 'search'); assert.match(u, /key=KEY123/);
    assert.equal(body.context.client.clientName, 'WEB_REMIX');
    return json(searchBody([song(V('a'), 'Lagu Satu', 'Band', 'Album', '3:45'), song(V('b'), 'Lagu Dua', 'Band', '', '2:00')]));
  });
  try {
    const res = await get('action=search&q=uji+yt+satu'); const j = await res.json();
    assert.equal(res.status, 200); assert.equal(j.engine, 'ytmusic');
    assert.deepEqual(j.items.map(t => [t.id, t.title, t.artist, t.dur]), [['yt_' + V('a'), 'Lagu Satu', 'Band', 225], ['yt_' + V('b'), 'Lagu Dua', 'Band', 120]]);
    assert.equal(j.items[0].image, 'https://lh3.googleusercontent.com/a=w544-h544-l90-rj');
    assert.ok(net.calls.every(c => !c.url.includes('gdstudio')));
  } finally { net.restore(); }
});

test('search: YouTube Music error atau kosong -> jatuh ke gdstudio', async () => {
  for (const [q, ytHandler] of [['uji fb error', () => json({}, 500)], ['uji fb kosong', () => json(searchBody([]))]]) {
    const net = mockNet((u, body, opts) => {
      if (u.includes('music-api.gdstudio.xyz')) { const s = new URL(u).searchParams.get('source'); return s === 'netease' ? json([{ id: '1', name: 'Lagu GD', artist: ['Band'], album: '', pic_id: 'p', url_id: '1', lyric_id: '1' }]) : json([]); }
      return ytHandler(u, body, opts);
    });
    try {
      const j = await (await get('action=search&q=' + encodeURIComponent(q))).json();
      assert.equal(j.ok, true); assert.equal(j.engine, 'gdstudio'); assert.equal(j.items[0].title, 'Lagu GD');
    } finally { net.restore(); }
  }
});

test('search berfilter: albums mengembalikan kartu, filter tidak dikenal ditolak', async () => {
  const alb = { musicResponsiveListItemRenderer: { flexColumns: [col([run('Album Hebat', 'MPREb_zzz')]), col([run('Album'), run(' • '), run('Band', 'UCband'), run(' • '), run('2024')])], navigationEndpoint: { browseEndpoint: { browseId: 'MPREb_zzz' } }, thumbnail: { musicThumbnailRenderer: { thumbnail: { thumbnails: thumbs } } } } };
  const net = mockNet((u, body) => { assert.equal(body.params, 'EgWKAQIYAWoSEAUQAxAJEAoQERAQEAQQDhAV'); return json(searchBody([alb])); });
  try {
    const j = await (await get('action=search&q=album+uji&filter=albums')).json();
    assert.equal(j.items[0].kind, 'album'); assert.equal(j.items[0].b, 'MPREb_zzz'); assert.equal(j.items[0].title, 'Album Hebat');
  } finally { net.restore(); }
  assert.equal((await get('action=search&q=x&filter=podcast')).status, 400);
});

test('stream yt: Range diterjemahkan ke parameter range, jawaban 206 dengan Content-Range', async () => {
  const id = 'yt_' + V('s');
  const net = mockNet((u, body, opts) => {
    if (u.includes('googlevideo.com')) {
      const [a, b] = new URL(u).searchParams.get('range').split('-').map(Number);
      assert.equal(opts.headers.Range, undefined);
      return new Response('0123456789'.slice(a, b + 1), { headers: { 'content-type': 'audio/mp4' } });
    }
    assert.match(u, /www\.youtube\.com\/youtubei\/v1\/player/); return json(playerOk());
  });
  try {
    const res = await get('action=stream&id=' + id, { range: 'bytes=2-5' });
    assert.equal(res.status, 206); assert.equal(res.headers.get('content-range'), 'bytes 2-5/10'); assert.equal(res.headers.get('content-length'), '4'); assert.equal(await res.text(), '2345');
    const full = await get('action=stream&id=' + id);
    assert.equal(full.status, 200); assert.equal(full.headers.get('content-length'), '10'); assert.equal(await full.text(), '0123456789');
    assert.equal((await get('action=stream&id=' + id, { range: 'bytes=50-60' })).status, 416);
  } finally { net.restore(); }
});

test('stream yt: video tidak bisa diputar -> cadangan gdstudio lewat judul dan artis', async () => {
  const id = 'yt_' + V('f');
  const net = mockNet((u, body) => {
    if (u.includes('www.youtube.com/youtubei/v1/player')) return json({ playabilityStatus: { status: 'ERROR' } });
    if (u.includes('youtube.com/oembed')) return json({}, 404);
    if (u.includes('music.youtube.com/youtubei/v1/player')) return json({ videoDetails: { title: 'Judul Asli', author: 'Penyanyi - Topic', lengthSeconds: '100' } });
    if (u.includes('music-api.gdstudio.xyz')) {
      const q = new URL(u).searchParams;
      if (q.get('types') === 'search') return q.get('source') === 'netease' ? json([{ id: '9', name: 'Judul Asli', artist: ['Penyanyi'], album: '', pic_id: 'p', url_id: '9', lyric_id: '9' }]) : json([]);
      return json({ url: 'http://m701.music.126.net/a/song.mp3', br: 320, size: 2 });
    }
    if (u.includes('music.126.net')) return new Response('ok', { status: 200, headers: { 'content-type': 'audio/mpeg' } });
    throw new Error('url tak terduga ' + u);
  });
  try {
    const res = await get('action=stream&id=' + id);
    assert.equal(res.status, 200); assert.equal(res.headers.get('content-type'), 'audio/mpeg'); assert.equal(await res.text(), 'ok');
    assert.ok(net.calls.some(c => /types=search/.test(c.url) && /name=Penyanyi\+Judul\+Asli/.test(c.url)));
  } finally { net.restore(); }
});

test('related, lirik, album, charts, thumb, diag', async () => {
  const panel = (id, title) => ({ playlistPanelVideoRenderer: { videoId: id, title: { runs: [{ text: title }] }, longBylineText: { runs: [run('Band', 'UCb'), run(' • '), run('Album', 'MPREb_a')] }, lengthText: { runs: [{ text: '4:00' }] }, thumbnail: { thumbnails: thumbs } } });
  const lyricsTab = { tabRenderer: { endpoint: { browseEndpoint: { browseId: 'MPLYt_x', browseEndpointContextSupportedConfigs: { browseEndpointContextMusicConfig: { pageType: 'MUSIC_PAGE_TYPE_TRACK_LYRICS' } } } } } };
  const queueTab = { tabRenderer: { content: { musicQueueRenderer: { content: { playlistPanelRenderer: { contents: [panel(V('a'), 'Asal'), { playlistPanelVideoWrapperRenderer: { primaryRenderer: panel(V('b'), 'Terkait Satu') } }, panel(V('c'), 'Terkait Dua')] } } } } } };
  const albumHdr = { musicResponsiveHeaderRenderer: { title: { runs: [{ text: 'Album Z' }] }, subtitle: { runs: [{ text: 'Album • 2023' }] }, straplineTextOne: { runs: [run('Band', 'UCband')] }, thumbnail: { musicThumbnailRenderer: { thumbnail: { thumbnails: thumbs } } } } };
  const net = mockNet((u, body) => {
    const e = ep(u);
    if (e === 'next') return json({ contents: { singleColumnMusicWatchNextResultsRenderer: { tabbedRenderer: { watchNextTabbedResultsRenderer: { tabs: [queueTab, lyricsTab] } } } } });
    if (e === 'browse' && body.browseId === 'MPLYt_x') return json({ contents: { sectionListRenderer: { contents: [{ musicDescriptionShelfRenderer: { description: { runs: [{ text: 'baris 1\nbaris 2' }] }, footer: { runs: [{ text: 'Sumber: Musixmatch' }] } } }] } } });
    if (e === 'browse' && body.browseId === 'MPREb_alb') return json({ contents: { twoColumnBrowseResultsRenderer: { tabs: [{ tabRenderer: { content: { sectionListRenderer: { contents: [albumHdr] } } } }], secondaryContents: { sectionListRenderer: { contents: [{ musicShelfRenderer: { contents: [song(V('a'), 'Trek 1', 'Band', '', '3:00'), song(V('b'), 'Trek 2', 'Band', '', '4:00')] } }] } } } } });
    if (e === 'browse' && body.browseId === 'FEmusic_charts') { assert.deepEqual(body.formData, { selectedValues: ['ID'] }); return json({ contents: { singleColumnBrowseResultsRenderer: { tabs: [{ tabRenderer: { content: { sectionListRenderer: { contents: [{ musicCarouselShelfRenderer: { header: { musicCarouselShelfBasicHeaderRenderer: { title: { runs: [{ text: 'Top songs' }] } } }, contents: [song(V('a'), 'Hits', 'Band', '', '3:00')] } }] } } } }] } } }); }
    throw new Error('endpoint tak terduga ' + u);
  });
  try {
    const rel = await (await get('action=related&id=yt_' + V('a'))).json();
    assert.deepEqual(rel.items.map(t => t.title), ['Terkait Satu', 'Terkait Dua']); assert.equal(rel.items[0].dur, 240);
    const ly = await (await get('action=lyrics&id=yt_' + V('a'))).json();
    assert.equal(ly.lyrics, 'baris 1\nbaris 2'); assert.equal(ly.source, 'Sumber: Musixmatch');
    const al = (await (await get('action=album&b=MPREb_alb')).json()).album;
    assert.equal(al.title, 'Album Z'); assert.equal(al.year, '2023'); assert.deepEqual(al.items.map(t => [t.title, t.artist, t.album]), [['Trek 1', 'Band', 'Album Z'], ['Trek 2', 'Band', 'Album Z']]);
    const ch = await (await get('action=charts&country=id')).json();
    assert.equal(ch.songs[0].title, 'Hits'); assert.equal(ch.country, 'ID');
  } finally { net.restore(); }
  assert.equal((await get('action=album&b=../../x')).status, 400);
  assert.equal((await get('action=related&id=netease_MTIz')).status, 400);
  assert.equal((await get('action=charts&country=indonesia')).status, 400);
  const th = await get('action=thumb&id=yt_' + V('a') + '&quality=hd');
  assert.equal(th.status, 302); assert.equal(th.headers.get('location'), `https://i.ytimg.com/vi/${V('a')}/hqdefault.jpg`);
  assert.equal((await get('action=thumb&id=yt_' + V('a') + '&quality=besar')).status, 400);
  const diag = await get('action=diag');   // dimatikan default (MUSIC_DIAG kosong): tidak membocorkan konfigurasi
  assert.equal(diag.status, 404);
});

test('engine gdstudio: fitur khusus YouTube Music menolak dengan 400', async () => {
  process.env.MUSIC_ENGINE = 'gdstudio';
  try { assert.equal((await get('action=lyrics&id=yt_' + V('a'))).status, 400); assert.equal((await get('action=search&q=x&filter=albums')).status, 400); }
  finally { process.env.MUSIC_ENGINE = 'ytmusic'; }
});

test('download: unduhan memakai Content-Disposition attachment', async () => {
  const net = mockNet((u, body) => {
    if (u.includes('googlevideo.com')) return new Response('0123456789', { headers: { 'content-type': 'audio/mp4' } });
    if (u.includes('www.youtube.com/youtubei/v1/player')) return json(playerOk());
    throw new Error('url tak terduga ' + u);
  });
  try {
    const res = await get('action=download&id=yt_' + V('d') + '&name=' + encodeURIComponent('Band - Lagu/Ber:judul'));
    assert.equal(res.status, 200); assert.match(res.headers.get('content-disposition'), /^attachment; filename="Band - Lagu_Ber_judul\.m4a"/);
    assert.equal(await res.text(), '0123456789');
  } finally { net.restore(); }
});
