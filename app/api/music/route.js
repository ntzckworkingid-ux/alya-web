import { execFile } from 'node:child_process';
import { clientIp, guard, limiter, reply, safeHttpsUrl, securityHeaders } from '../../../lib/server/guard.mjs';
import { authenticateRequest } from '../../../lib/server/firebase-auth.mjs';
import * as yt from '../../../lib/server/ytmusic.mjs';
import { GD_PLATFORMS, PLATFORMS, mergeTracks, parseId, parseSearch, pickStream, trackId, ytCard, ytCards, ytThumb, ytTrack, ytTracks } from '../../../music/model.mjs';

export const runtime = 'nodejs';
export const maxDuration = 60;

// Engine utama: YouTube Music (lib/server/ytmusic.mjs). Cadangan: scraper gdstudio (music-api.gdstudio.xyz) oleh Daps / Xyrcodex,
// platform netease, joox, bilibili. Dipakai otomatis kalau YouTube Music gagal atau hasilnya kosong.
// Env (opsional): MUSIC_ENGINE (ytmusic | gdstudio), YTMUSIC_COOKIE, YTMUSIC_GL, MUSIC_API_BASE, MUSIC_PLATFORMS, MUSIC_BITRATE, MUSIC_LIMIT.
const env = (k, d) => (process.env[k] || '').trim() || d;
const ytOn = () => env('MUSIC_ENGINE', 'ytmusic').toLowerCase() !== 'gdstudio';
const ytOpts = () => { const cookie = env('YTMUSIC_COOKIE', ''); return cookie ? { cookie } : {}; };
const YT_HOSTS = /(^|\.)(googlevideo\.com|youtube\.com|ytimg\.com|googleusercontent\.com)$/;
const BILI_IMG_HOSTS = /(^|\.)(hdslb\.com|biliimg\.com|bilivideo\.com)$/i;
const API = env('MUSIC_API_BASE', 'https://music-api.gdstudio.xyz/api.php');
const ENABLED = env('MUSIC_PLATFORMS', GD_PLATFORMS.join(',')).split(',').map(s => s.trim()).filter(s => GD_PLATFORMS.includes(s));
const SOURCES = ENABLED.length ? ENABLED : GD_PLATFORMS;
const BITRATE = Number(env('MUSIC_BITRATE', '320')) || 320; // 999 Hi-Res, 740 Lossless, 320, 192, 128
const BITRATES = [...new Set([BITRATE, 320, 192, 128])].slice(0, 3);
const LIMIT = Math.min(20, Math.max(1, Number(env('MUSIC_LIMIT', '10')) || 10));
const LIMIT_YT = Math.min(40, Math.max(LIMIT, 20));
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';
const HEADERS = { Referer: 'https://music.gdstudio.xyz/', 'User-Agent': UA, 'X-Requested-With': 'XMLHttpRequest', Accept: 'application/json, text/javascript, */*; q=0.01' };
const STREAM_REFERER = { bilibili: 'https://www.bilibili.com/' };

const searchLimit = limiter(60, 60_000);
const streamLimit = limiter(240, 60_000);
const coverLimit = limiter(600, 60_000);
const infoLimit = limiter(90, 60_000);
const downloadLimit = limiter(20, 60_000);
const bad = (message, status = 400) => reply({ ok: false, error: message }, status);
const sleep = ms => new Promise(r => setTimeout(r, ms));

// Cadangan kalau fetch ditolak (mis. fingerprint TLS): scraper aslinya memakai curl.
function curlGet(url) {
  return new Promise((resolve, reject) => {
    let parsed, base;
    try { parsed = new URL(url); base = new URL(API); } catch { return reject(new Error('URL tidak diizinkan')); }
    if (parsed.origin !== base.origin || parsed.pathname !== base.pathname) return reject(new Error('URL tidak diizinkan'));
    const args = ['-sS', '--compressed', '--max-time', '15', '--retry', '0', '-w', '\n__HTTP_STATUS__:%{http_code}'];
    for (const [k, v] of Object.entries(HEADERS)) args.push('-H', `${k}: ${v}`);
    execFile('curl', [...args, '--', parsed.href], { maxBuffer: 8 * 1024 * 1024, windowsHide: true }, (err, out) => {
      if (err) return reject(err);
      const raw = String(out), i = raw.lastIndexOf('\n__HTTP_STATUS__:');
      resolve({ status: i >= 0 ? Number(raw.slice(i + 17)) : 0, body: i >= 0 ? raw.slice(0, i) : raw });
    });
  });
}
async function getBody(url) {
  try {
    const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(15_000) });
    if (res.ok) return await res.text();
  } catch { /* lanjut ke curl */ }
  const { status, body } = await curlGet(url);
  if (status < 200 || status >= 300) throw new Error('HTTP ' + status);
  return body;
}
async function gd(params, retries = 1) {
  const url = `${API}?${new URLSearchParams(params)}`;
  let last;
  for (let i = 0; i <= retries; i++) {
    try { return JSON.parse(await getBody(url)); } catch (e) { last = e; if (i < retries) await sleep(400 * (i + 1)); }
  }
  throw Object.assign(new Error('Sumber musik tidak bisa dihubungi (' + (last?.message || 'gagal') + ')'), { status: 502 });
}

// ---------- cache kecil di memori ----------
const cached = (map, max, ttl) => ({
  get: k => { const h = map.get(k); return h && h.expires > Date.now() ? h.v : null; },
  set: (k, v, t) => { map.set(k, { v, expires: Date.now() + (t || ttl) }); if (map.size > max) map.delete(map.keys().next().value); return v; },
  del: k => map.delete(k),
});
const searchCache = cached(new Map(), 200, 5 * 60_000);
const streamCache = cached(new Map(), 300, 10 * 60_000);
const coverCache = cached(new Map(), 500, 6 * 3600_000);
const infoCache = cached(new Map(), 300, 15 * 60_000);

async function gdSearch(q) {
  const hit = searchCache.get('gd:' + q.toLowerCase());
  if (hit) return hit;
  const runs = await Promise.allSettled(SOURCES.map(async s => parseSearch(await gd({ types: 'search', source: s, name: q, count: String(LIMIT), pages: '1' }), s)));
  const ok = runs.filter(r => r.status === 'fulfilled').map(r => r.value);
  if (!ok.length) throw Object.assign(new Error(runs[0]?.reason?.message || 'Sumber musik tidak bisa dihubungi'), { status: 502 });
  return searchCache.set('gd:' + q.toLowerCase(), mergeTracks(ok));
}

const FILTERS = ['songs', 'videos', 'albums', 'artists', 'playlists', 'community_playlists', 'all'];
function needYt() {
  if (!ytOn()) throw Object.assign(new Error('Fitur ini hanya tersedia di engine YouTube Music.'), { status: 400 });
}
async function ytCall(fn) {
  try { return await fn(); } catch (e) { throw Object.assign(new Error(e.status ? e.message : 'YouTube Music tidak bisa dihubungi (' + (e.message || 'gagal') + ')'), { status: e.status || 502 }); }
}

// Pencarian lagu: YouTube Music dulu, gdstudio kalau gagal/kosong. Filter lain khusus YouTube Music.
async function search(q, filter = 'songs') {
  const key = filter + ':' + q.toLowerCase();
  const hit = searchCache.get(key);
  if (hit) return hit;
  if (filter === 'songs') {
    let ytErr;
    if (ytOn()) {
      try {
        let items = ytTracks(await yt.search(q, { filter: 'songs', ...ytOpts() }), LIMIT_YT);
        if (!items.length) items = ytTracks(await yt.search(q, { filter: 'videos', ...ytOpts() }), LIMIT_YT);
        if (items.length) return searchCache.set(key, { engine: 'ytmusic', items });
      } catch (e) { ytErr = e; }
    }
    try { return searchCache.set(key, { engine: 'gdstudio', items: await gdSearch(q) }); }
    catch (e) { throw ytErr && !SOURCES.length ? ytErr : e; }
  }
  needYt();
  const o = ytOpts();
  if (filter === 'videos') return searchCache.set(key, { engine: 'ytmusic', items: ytTracks(await ytCall(() => yt.search(q, { filter, ...o })), LIMIT_YT) });
  if (filter === 'all') {
    const r = await ytCall(() => yt.search(q, { filter: 'all', ...o }));
    const top = r.topResult ? (r.topResult.videoId ? { kind: 'track', ...ytTrack(r.topResult) } : ytCard({ ...r.topResult, type: r.topResult.type })) : null;
    return searchCache.set(key, { engine: 'ytmusic', all: {
      top: top && (top.id || top.b) ? top : null,
      songs: ytTracks(r.songs, LIMIT_YT), videos: ytTracks(r.videos, LIMIT_YT),
      albums: ytCards(r.albums), artists: ytCards(r.artists), playlists: ytCards(r.playlists),
    } });
  }
  return searchCache.set(key, { engine: 'ytmusic', items: ytCards(await ytCall(() => yt.search(q, { filter, ...o }))) });
}

// ---------- resolve stream ----------
async function gdResolve(id, p) {
  let reason = 'Lagu tidak bisa diputar';
  for (const br of BITRATES) {
    try {
      const a = pickStream(await gd({ types: 'url', source: p.source, id: p.urlId, br: String(br) }, 0), p.source);
      if (!a.ok) { reason = a.reason; continue; }
      const safe = safeHttpsUrl(a.url);
      if (!safe) { reason = 'Host stream tidak dikenal'; continue; }
      return streamCache.set(id, { ...a, url: safe.href, alt: a.alt && safeHttpsUrl(a.alt.replace(/^http:/i, 'https:')) ? a.alt : '', source: p.source });
    } catch (e) { reason = e.message; }
  }
  throw Object.assign(new Error(reason), { status: 502 });
}

async function ytResolve(id, videoId) {
  const a = await yt.getAudioStream(videoId, ytOpts());
  if (!a?.url) throw Object.assign(new Error('Lagu tidak bisa diputar'), { status: 502 });
  const safe = safeHttpsUrl(a.url, YT_HOSTS);
  if (!safe) throw Object.assign(new Error('Host stream tidak dikenal'), { status: 502 });
  const ttl = a.expiresAt ? Math.max(60_000, Math.min(20 * 60_000, a.expiresAt - Date.now() - 60_000)) : 20 * 60_000;
  return streamCache.set(id, { ok: true, url: safe.href, alt: '', mime: a.mimeType || 'audio/mp4', size: a.contentLength || 0, source: 'yt', videoId: a.videoId || videoId }, ttl);
}

// YouTube gagal -> cari lagu yang sama di gdstudio (judul + artis dari info video).
async function ytToGd(videoId) {
  const info = await yt.getVideoInfo(videoId, ytOpts()).catch(() => null);
  if (!info?.title) return null;
  const list = await gdSearch(`${info.author || ''} ${info.title}`.trim()).catch(() => []);
  for (const t of list.slice(0, 3)) {
    const p = parseId(t.id);
    try { return await gdResolve(t.id, p); } catch { /* kandidat berikutnya */ }
  }
  return null;
}

async function resolve(id) {
  const hit = streamCache.get(id);
  if (hit) return hit;
  const p = parseId(id);
  if (!p) throw Object.assign(new Error('ID lagu tidak valid.'), { status: 400 });
  if (p.source !== 'yt') return gdResolve(id, p);
  let reason = 'Lagu tidak bisa diputar';
  try { return await ytResolve(id, p.urlId); } catch (e) { reason = e.message || reason; }
  const alt = await ytToGd(p.urlId).catch(() => null);
  if (alt) return streamCache.set(id, alt, 10 * 60_000);
  throw Object.assign(new Error(reason), { status: 502 });
}

const fileSafe = s => String(s || '').replace(/[\x00-\x1f/\\?%*:|"<>]/g, '_').replace(/\s+/g, ' ').trim().slice(0, 120);
function disposition(name) {
  const ascii = name.replace(/[^\x20-\x7e]/g, '_').replace(/"/g, '');
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`;
}
const extOf = (mime, url) => (/mpeg/.test(mime) ? 'mp3' : /flac/.test(mime) ? 'flac' : /webm/.test(mime) ? 'webm' : /ogg/.test(mime) ? 'ogg' : /wav/.test(mime) ? 'wav' : /mp4|m4a/.test(mime) ? 'm4a' : (String(url).match(/\.(mp3|m4a|flac|ogg|wav)(?:\?|$)/)?.[1] || 'audio'));

// Range untuk stream YouTube: URL googlevideo memakai parameter `range=a-b`, bukan header.
function ytRange(header, total) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(header || '');
  if (!total) return null;
  if (!m || (m[1] === '' && m[2] === '')) return { start: 0, end: total - 1, partial: false };
  let start, end;
  if (m[1] === '') { const n = Number(m[2]); start = Math.max(0, total - n); end = total - 1; }
  else { start = Number(m[1]); end = m[2] === '' ? total - 1 : Math.min(Number(m[2]), total - 1); }
  if (start > end || start >= total) return { invalid: true };
  return { start, end, partial: true };
}

async function stream(request, id, { download = false, name = '' } = {}) {
  let a;
  try { a = await resolve(id); } catch (e) { return bad(e.message, e.status || 502); }
  const rangeHeader = request.headers.get('range');
  const isYt = () => a.source === 'yt';

  const fetchUp = async () => {
    const headers = { 'User-Agent': UA };
    if (STREAM_REFERER[a.source]) headers.Referer = STREAM_REFERER[a.source];
    if (isYt()) {
      const r = ytRange(rangeHeader, a.size);
      if (r?.invalid) return { invalidRange: true };
      let url = a.url;
      if (r) { const u = new URL(a.url); u.searchParams.set('range', `${r.start}-${r.end}`); url = u.href; }
      else if (rangeHeader && /^bytes=\d*-\d*$/.test(rangeHeader)) headers.Range = rangeHeader;
      return { res: await fetch(url, { headers, signal: request.signal }), r };
    }
    if (rangeHeader && /^bytes=\d*-\d*$/.test(rangeHeader)) headers.Range = rangeHeader;
    let res;
    try { res = await fetch(a.url, { headers, signal: request.signal }); }
    catch (e) { if (!a.alt || request.signal?.aborted) throw e; res = await fetch(a.alt, { headers, signal: request.signal }); }
    return { res };
  };

  let up;
  try {
    up = await fetchUp();
    if (up.invalidRange) return new Response(null, { status: 416, headers: securityHeaders({ 'Content-Range': `bytes */${a.size}` }) });
    if (up.res.status === 403 || up.res.status === 404) { // URL kedaluwarsa atau ditolak: resolve ulang sekali
      streamCache.del(id);
      a = await resolve(id);
      up = await fetchUp();
      if (up.invalidRange) return new Response(null, { status: 416, headers: securityHeaders({ 'Content-Range': `bytes */${a.size}` }) });
    }
  } catch (e) { return bad(e.status ? e.message : 'Stream audio tidak bisa dihubungi', e.status || 502); }

  const { res, r } = up;
  if (!res.ok && res.status !== 206) return bad('Stream audio ditolak sumber (' + res.status + ')', 502);
  const upType = (res.headers.get('content-type') || '').split(';')[0];
  const mime = /^audio\//.test(upType) ? upType : a.mime;
  const out = securityHeaders({ 'Cache-Control': 'private, max-age=0', 'Accept-Ranges': 'bytes', 'Content-Type': mime });
  if (download) out['Content-Disposition'] = disposition(`${fileSafe(name) || 'musik'}.${extOf(mime, a.url)}`);
  let status = res.status === 206 ? 206 : 200;
  if (isYt() && r) {
    // Upstream memberi 200 untuk potongan `range=`; kita yang menjawab 206 dengan Content-Range yang benar.
    status = r.partial ? 206 : 200;
    out['Content-Length'] = String(r.end - r.start + 1);
    if (r.partial) out['Content-Range'] = `bytes ${r.start}-${r.end}/${a.size}`;
  } else for (const k of ['content-length', 'content-range']) { const v = res.headers.get(k); if (v) out[k] = v; }
  return new Response(res.body, { status, headers: out });
}

// ---------- cover & thumbnail ----------
async function cover(source, picId) {
  const key = source + ':' + picId;
  let url = coverCache.get(key);
  if (!url) {
    let raw = '';
    let allowHost = null;
    if (source === 'yt') {
      raw = /^[A-Za-z0-9_-]{11}$/.test(picId) ? `https://i.ytimg.com/vi/${picId}/mqdefault.jpg` : '';
      allowHost = YT_HOSTS;
    } else if (source === 'bilibili' && /^(?:https?:)?\/\//.test(picId)) {
      raw = picId;
      allowHost = BILI_IMG_HOSTS;
    } else {
      raw = (await gd({ types: 'pic', source, id: picId, size: '500' })).url || '';
    }
    if (raw.startsWith('//')) raw = 'https:' + raw;
    url = safeHttpsUrl(raw.replace(/^http:/i, 'https:'), allowHost)?.href || '';
    if (!url) return bad('Cover tidak tersedia', 404);
    coverCache.set(key, url);
  }
  return new Response(null, { status: 302, headers: securityHeaders({ Location: url, 'Cache-Control': 'public, max-age=86400' }) });
}

const THUMB_FILE = { ultra_hd: 'maxresdefault', hd: 'hqdefault', medium: 'mqdefault', small: 'default' };
async function thumb(params) {
  const quality = (params.get('quality') || 'ultra_hd').toLowerCase();
  if (!THUMB_FILE[quality]) return bad('Kualitas thumbnail tidak valid.');
  const id = params.get('id') || '', b = params.get('b') || '';
  let raw = '';
  if (id) {
    if (!/^yt_[A-Za-z0-9_-]{11}$/.test(id)) return bad('ID lagu tidak valid.');
    raw = `https://i.ytimg.com/vi/${id.slice(3)}/${THUMB_FILE[quality]}.jpg`;
  } else if (BROWSE_RE.test(b)) {
    needYt();
    const t = await ytCall(() => yt.getThumbnail(b, { quality, ...ytOpts() }));
    raw = t.url;
  } else return bad('Isi id lagu atau browse id (b).');
  const safe = safeHttpsUrl(raw, YT_HOSTS);
  return safe ? new Response(null, { status: 302, headers: securityHeaders({ Location: safe.href, 'Cache-Control': 'public, max-age=86400' }) }) : bad('Thumbnail tidak tersedia', 404);
}

// ---------- info YouTube Music (album, artis, playlist, lirik, charts, dll) ----------
const BROWSE_RE = /^(UC|UU|MPREb_|MPLA|VL|PL|OLAK5uy_|RD|FEmusic_)[A-Za-z0-9_-]{1,100}$/;
const PARAMS_RE = /^[A-Za-z0-9%_=.-]{1,300}$/;
const cachedInfo = async (key, ttl, fn) => infoCache.get(key) || infoCache.set(key, await ytCall(fn), ttl);
const trackFromBrowse = (list, fallback = {}) => ytTracks((list || []).map(t => ({ ...fallback, ...t, thumbnail: t.thumbnail || fallback.thumbnail })), 500);

async function info(action, params) {
  needYt();
  const o = ytOpts();
  const vid = () => { const p = parseId(params.get('id') || ''); return p?.source === 'yt' ? p.urlId : null; };
  const browse = () => { const b = (params.get('b') || '').trim(); return BROWSE_RE.test(b) ? b : null; };

  if (action === 'suggest') {
    const q = (params.get('q') || '').trim();
    if (!q || q.length > 120) return bad('Isi pencarian 1–120 karakter.');
    return reply({ ok: true, items: await cachedInfo('suggest:' + q.toLowerCase(), 5 * 60_000, () => yt.getSuggestions(q, o)) });
  }
  if (action === 'lyrics') {
    const q = (params.get('q') || '').trim(), v = vid();
    if (!v && (!q || q.length > 120)) return bad('Isi id lagu YouTube atau q (1–120 karakter).');
    const r = await cachedInfo('lyrics:' + (v || q.toLowerCase()), 60 * 60_000, () => yt.getLyrics(v || q, o));
    return reply({ ok: true, videoId: r.videoId, lyrics: r.lyrics, source: r.source });
  }
  if (action === 'related' || action === 'queue') {
    const v = vid(); if (!v) return bad('ID lagu YouTube tidak valid.');
    const r = await cachedInfo('queue:' + v, 10 * 60_000, () => yt.getQueue(v, o));
    return reply({ ok: true, items: ytTracks(r.queue, 40).filter(t => t.id !== trackId('yt', v)) });
  }
  if (action === 'more') { // rak "Terkait" di halaman lagu
    const v = vid(); if (!v) return bad('ID lagu YouTube tidak valid.');
    const r = await cachedInfo('more:' + v, 10 * 60_000, () => yt.getRelated(v, o));
    return reply({ ok: true, sections: r.sections.map(s => ({ title: s.title, tracks: ytTracks(s.items, 20), cards: ytCards(s.items, 20) })).filter(s => s.tracks.length || s.cards.length) });
  }
  if (action === 'track') {
    const v = vid(); if (!v) return bad('ID lagu YouTube tidak valid.');
    const r = await cachedInfo('track:' + v, 10 * 60_000, () => yt.getVideoInfo(v, o));
    return reply({ ok: true, track: { id: trackId('yt', v), title: r.title, artist: r.author, channelId: r.channelId, dur: r.durationSeconds, image: ytThumb(r.thumbnail), views: r.viewCount, description: r.description } });
  }
  if (action === 'album') {
    const b = browse(); if (!b) return bad('Browse id album tidak valid.');
    const r = await cachedInfo('album:' + b, 30 * 60_000, () => yt.getAlbum(b, o));
    return reply({ ok: true, album: { b, title: r.title, subtitle: r.subtitle, year: r.year, artists: r.artists, description: r.description, image: ytThumb(r.thumbnail), items: trackFromBrowse(r.tracks.map(t => ({ ...t, artists: t.artists })), { album: { name: r.title }, thumbnail: r.thumbnail }) } });
  }
  if (action === 'artist') {
    const b = browse(); if (!b) return bad('Browse id artis tidak valid.');
    const r = await cachedInfo('artist:' + b, 30 * 60_000, () => yt.getArtist(b, o));
    return reply({ ok: true, artist: { b, name: r.name, description: r.description, subscribers: r.subscribers, image: ytThumb(r.thumbnail), topSongs: ytTracks(r.topSongs, 30), videos: ytTracks(r.videos, 20), albums: ytCards(r.albums), singles: ytCards(r.singles), playlists: ytCards(r.playlists), similar: ytCards(r.similarArtists) } });
  }
  if (action === 'playlist') {
    const b = browse(); if (!b) return bad('Browse id playlist tidak valid.');
    const limit = Math.min(300, Math.max(1, Number(params.get('limit')) || 100));
    const r = await cachedInfo('playlist:' + b + ':' + limit, 15 * 60_000, () => yt.getPlaylist(b, { ...o, limit }));
    return reply({ ok: true, playlist: { b, title: r.title, subtitle: r.subtitle, description: r.description, image: ytThumb(r.thumbnail), items: trackFromBrowse(r.tracks) } });
  }
  if (action === 'charts') {
    const c = (params.get('country') || 'ZZ').toUpperCase();
    if (!/^[A-Z]{2}$/.test(c)) return bad('Kode negara tidak valid.');
    const r = await cachedInfo('charts:' + c, 30 * 60_000, () => yt.getCharts(c, o));
    return reply({ ok: true, country: r.country, songs: ytTracks(r.topSongs, 50), videos: ytTracks(r.topVideos, 50), trending: ytTracks(r.trending, 50), artists: ytCards(r.topArtists.map(a => ({ type: 'artist', browseId: a.browseId, title: a.name, subtitle: a.subscribers, thumbnail: a.thumbnail })), 50),
      sections: r.sections.map(s => ({ title: s.title, tracks: ytTracks(s.items, 50), cards: ytCards(s.items, 50) })).filter(s => s.tracks.length || s.cards.length) });
  }
  if (action === 'explore' || action === 'home') {
    const r = await cachedInfo(action, 30 * 60_000, () => (action === 'home' ? yt.getHome(o) : yt.getExplore(o)));
    const list = action === 'home' ? r.sections : r.categories;
    return reply({ ok: true, buttons: (r.buttons || []).map(ytCard).filter(Boolean), sections: list.map(s => ({ title: s.title, tracks: ytTracks(s.items, 30), cards: ytCards(s.items, 30) })).filter(s => s.tracks.length || s.cards.length) });
  }
  if (action === 'moods') {
    const r = await cachedInfo('moods', 60 * 60_000, () => yt.getMoods(o));
    return reply({ ok: true, groups: r.groups.map(g => ({ title: g.title, items: ytCards(g.items, 60) })) });
  }
  if (action === 'mood') {
    const pr = params.get('params') || '';
    if (!PARAMS_RE.test(pr)) return bad('Parameter mood tidak valid.');
    const r = await cachedInfo('mood:' + pr, 30 * 60_000, () => yt.getMoodPlaylists(pr, o));
    return reply({ ok: true, sections: r.sections.map(s => ({ title: s.title, tracks: ytTracks(s.items, 30), cards: ytCards(s.items, 30) })).filter(s => s.tracks.length || s.cards.length) });
  }
  return bad('Aksi Music tidak dikenal.');
}

const INFO_ACTIONS = new Set(['suggest', 'lyrics', 'related', 'queue', 'more', 'track', 'album', 'artist', 'playlist', 'charts', 'explore', 'home', 'moods', 'mood']);

// ---------- unduh ----------
async function downloadTrack(request, params) {
  const id = params.get('id') || '', p = parseId(id);
  if (!p) return bad('ID lagu tidak valid.');
  const format = (params.get('format') || '').toLowerCase();
  let name = fileSafe(params.get('name') || '');
  if (p.source === 'yt' && !name) {
    const i = await yt.getVideoInfo(p.urlId, ytOpts()).catch(() => null);
    if (i?.title) name = fileSafe(`${i.author || 'YouTube Music'} - ${i.title}`);
  }
  if (format === 'mp3' && p.source === 'yt') {
    try {
      const d = await yt.download(p.urlId, { format: 'mp3', buffer: true, ...ytOpts() });
      if (d.buffer.length > 50 * 1024 * 1024) return bad('File terlalu besar.', 413);
      return new Response(d.buffer, { headers: securityHeaders({ 'Content-Type': 'audio/mpeg', 'Content-Length': String(d.buffer.length), 'Content-Disposition': disposition(`${name || d.filename.replace(/\.mp3$/, '')}.mp3`) }) });
    } catch (e) {
      return bad(/ENOENT|ffmpeg/i.test(e.message) ? 'Konversi mp3 butuh ffmpeg di server. Unduh dalam format asli (m4a).' : (e.message || 'Gagal mengunduh'), /ENOENT|ffmpeg/i.test(e.message) ? 501 : 502);
    }
  }
  return stream(request, id, { download: true, name });
}

export async function GET(request) {
  const params = new URL(request.url).searchParams;
  const action = params.get('action') || 'search';
  // <audio> dan <img> tidak bisa mengirim header App Check
  const media = action === 'stream' || action === 'cover' || action === 'thumb' || action === 'download';
  const denied = await guard(request, { methods: ['GET'], appCheck: !media });
  if (denied) return denied;
  const ip = clientIp(request);

  try {
    if (action === 'diag') {
      if (env('MUSIC_DIAG', '') !== '1') return bad('Aksi Music tidak dikenal.', 404);
      const auth = await authenticateRequest(request, { requireVerified: true });
      if (!auth.ok || !auth.isStaff) return bad('Akses ditolak.', 403);
      return reply({ ok: true, engine: ytOn() ? 'ytmusic' : 'gdstudio', fallback: 'gdstudio', platforms: SOURCES, bitrates: BITRATES, cookie: !!yt.parseCookies(ytOpts().cookie ?? null) });
    }
    if (action === 'stream') {
      if (streamLimit(ip)) return bad('Terlalu banyak permintaan. Coba lagi sebentar.', 429);
      const id = params.get('id') || '';
      return parseId(id) ? await stream(request, id) : bad('ID lagu tidak valid.');
    }
    if (action === 'download') {
      if (downloadLimit(ip)) return bad('Terlalu banyak permintaan. Coba lagi sebentar.', 429);
      return await downloadTrack(request, params);
    }
    if (action === 'cover') {
      if (coverLimit(ip)) return bad('Terlalu banyak permintaan. Coba lagi sebentar.', 429);
      const source = params.get('p') || '', id = (params.get('id') || '').trim();
      return PLATFORMS.includes(source) && id && id.length <= 800 ? await cover(source, id) : bad('Cover tidak valid.');
    }
    if (action === 'thumb') {
      if (coverLimit(ip)) return bad('Terlalu banyak permintaan. Coba lagi sebentar.', 429);
      return await thumb(params);
    }
    if (INFO_ACTIONS.has(action)) {
      if (infoLimit(ip)) return bad('Terlalu banyak permintaan. Coba lagi sebentar.', 429);
      return await info(action, params);
    }
    if (searchLimit(ip)) return bad('Terlalu banyak permintaan. Coba lagi sebentar.', 429);
    if (action === 'search') {
      const q = (params.get('q') || '').trim();
      if (!q || q.length > 120) return bad('Isi pencarian 1–120 karakter.');
      const filter = (params.get('filter') || 'songs').toLowerCase();
      if (!FILTERS.includes(filter)) return bad('Filter pencarian tidak dikenal.');
      const r = await search(q, filter);
      return reply({ ok: true, ...r });
    }
    return bad('Aksi Music tidak dikenal.');
  } catch (e) {
    return bad(e.message || 'Sumber musik tidak bisa dihubungi.', e.status || 502);
  }
}
