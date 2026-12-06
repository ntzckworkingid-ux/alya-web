// Scraper YouTube Music (InnerTube WEB_REMIX). Hanya untuk server (memakai node:fs, node:crypto, ffmpeg).
// Engine utama tab Musik; scraper gdstudio di app/api/music/route.js dipakai sebagai cadangan.
//
// Isi: search (all/songs/videos/albums/artists/playlists/community_playlists), getSuggestions, getAudioStream,
// getTrack, getLyrics, getQueue, getRelated, getAlbum, getArtist, getPlaylist (dengan continuation),
// getCharts, getExplore, getHome, getMoods, getMoodPlaylists, getVideoInfo, getThumbnail, download.
// Cookie opsional: opsi { cookie }, env YTMUSIC_COOKIE (header atau Netscape), atau file ytmusic.txt / ytcook.txt.
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { spawn } from 'node:child_process';

const BASE_URL = 'https://music.youtube.com';
const TIMEOUT = 15_000;
const UA_WEB = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';
const hl = () => (process.env.YTMUSIC_HL || 'en').trim() || 'en'; // judul rak dicocokkan dalam bahasa Inggris, jangan diubah kecuali perlu
const gl = () => (process.env.YTMUSIC_GL || 'US').trim() || 'US';
const sig = ms => AbortSignal.timeout(ms || TIMEOUT);

export const FILTER_PARAMS = {
  songs: 'EgWKAQIIAWoSEAUQAxAJEAoQERAQEAQQDhAV',
  videos: 'EgWKAQIQAWoSEAUQAxAJEAoQERAQEAQQDhAV',
  albums: 'EgWKAQIYAWoSEAUQAxAJEAoQERAQEAQQDhAV',
  artists: 'EgWKAQIgAWoSEAUQAxAJEAoQERAQEAQQDhAV',
  playlists: 'EgeKAQQoADgBahIQBRADEAkQChAREBAQBBAOEBU%3D',
  community_playlists: 'EgeKAQQoAEABahIQBRADEAkQChAREBAQBBAOEBU%3D',
};
const FILTER_TYPE = { songs: 'song', videos: 'video', albums: 'album', artists: 'artist', playlists: 'playlist', community_playlists: 'playlist' };

// ---------- cookie ----------
function netscapeToHeader(text) {
  return String(text).split(/\r?\n/).map(l => l.trim())
    .filter(l => l && (!l.startsWith('#') || l.startsWith('#HttpOnly_')))
    .map(line => {
      const clean = line.replace(/^#HttpOnly_/, '');
      const parts = clean.includes('\t') ? clean.split('\t') : clean.split(/\s+/);
      if (parts.length >= 7) return `${parts[5]}=${parts.slice(6).join(' ')}`;
      return clean.includes('=') ? clean : null;
    }).filter(Boolean).join('; ');
}

let fileCookie = { at: 0, v: '' };
function defaultCookieFile() {
  if (Date.now() - fileCookie.at < 60_000) return fileCookie.v;
  const here = path.dirname(fileURLToPath(import.meta.url));
  const names = ['ytmusic.txt', 'ytcook.txt'];
  const candidates = [...names.map(n => path.join(here, n)), ...names.map(n => path.join(process.cwd(), n))];
  let v = '';
  for (const f of candidates) {
    try { if (existsSync(f) && statSync(f).isFile()) { v = netscapeToHeader(readFileSync(f, 'utf8')); if (v) break; } } catch { /* lanjut */ }
  }
  fileCookie = { at: Date.now(), v };
  return v;
}

export function parseCookies(input = null) {
  if (input === false || input === '') return '';
  if (typeof input === 'string' && input.trim()) {
    const s = input.trim();
    if (/[\t\n]/.test(s)) return netscapeToHeader(s);
    if (s.includes('=')) return s;
    try { if (existsSync(s) && statSync(s).isFile()) return netscapeToHeader(readFileSync(s, 'utf8')); } catch { return ''; }
  }
  const fromEnv = (process.env.YTMUSIC_COOKIE || '').trim();
  if (fromEnv) return parseCookies(fromEnv);
  return defaultCookieFile();
}

// Akun login: YouTube Music meminta SAPISIDHASH. Tanpa cookie, fungsi ini kosong.
function authHeaders(cookie) {
  const m = /(?:^|;\s*)(?:__Secure-3PAPISID|SAPISID)=([^;]+)/.exec(cookie || '');
  if (!m) return {};
  const ts = Math.floor(Date.now() / 1000);
  const hash = createHash('sha1').update(`${ts} ${m[1]} ${BASE_URL}`).digest('hex');
  return { Authorization: `SAPISIDHASH ${ts}_${hash}`, 'X-Goog-AuthUser': '0', 'X-Origin': BASE_URL };
}

// ---------- konfigurasi InnerTube ----------
let cachedContext = null, lastContextTime = 0, inflight = null;

export async function getInnertubeConfig(customCookie = null) {
  const cookieHeader = parseCookies(customCookie);
  const now = Date.now();
  if (cachedContext && now - lastContextTime < 1_800_000 && cachedContext.cookieHeader === cookieHeader) return cachedContext;
  if (inflight && inflight.cookie === cookieHeader) return inflight.p;

  const p = (async () => {
    const [musicHtml, swVisitor] = await Promise.all([
      fetch(BASE_URL, { headers: { 'User-Agent': UA_WEB, 'Accept-Language': 'en-US,en;q=0.9', ...(cookieHeader ? { Cookie: cookieHeader } : {}) }, signal: sig() }).then(r => r.text()),
      fetch('https://www.youtube.com/sw.js_data', { headers: cookieHeader ? { Cookie: cookieHeader } : {}, signal: sig() })
        .then(r => r.text()).then(t => JSON.parse(t.slice(5))[0][2][0][0][13]).catch(() => undefined),
    ]);
    const apiKey = musicHtml.match(/"INNERTUBE_API_KEY":\s*"([^"]+)"/)?.[1];
    const clientVersion = musicHtml.match(/"INNERTUBE_CLIENT_VERSION":\s*"([^"]+)"/)?.[1] || '1.20261011.16.00';
    const visitorData = swVisitor || musicHtml.match(/"VISITOR_DATA":\s*"([^"]+)"/)?.[1];
    cachedContext = {
      apiKey, clientVersion, visitorData, cookieHeader,
      context: { client: { clientName: 'WEB_REMIX', clientVersion, hl: hl(), gl: gl(), ...(visitorData ? { visitorData } : {}) } },
    };
    lastContextTime = Date.now();
    return cachedContext;
  })();
  inflight = { cookie: cookieHeader, p };
  try { return await p; } finally { if (inflight?.p === p) inflight = null; }
}

export function extractVideoId(input) {
  if (!input) return null;
  const str = String(input).trim();
  if (/^(MPREb_|UC|VL|PL|OLAK5uy_)/.test(str)) return null;
  const urlMatch = str.match(/(?:youtu\.be\/|music\.youtube\.com\/(?:watch\?v=|watch\?.+&v=)|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=|shorts\/))([a-zA-Z0-9_-]{11})/);
  if (urlMatch) return urlMatch[1];
  return /^[a-zA-Z0-9_-]{11}$/.test(str) ? str : null;
}

export function extractBrowseId(input) {
  if (!input) return null;
  const str = String(input).trim();
  const channelMatch = str.match(/(?:channel\/|browse\/|artist\/)(UC[a-zA-Z0-9_-]+|FEmusic_[a-zA-Z0-9_-]+|MPREb_[a-zA-Z0-9_-]+)/);
  if (channelMatch) return channelMatch[1];
  const playlistMatch = str.match(/[?&]list=([a-zA-Z0-9_-]+)/);
  if (playlistMatch) return playlistMatch[1].startsWith('VL') ? playlistMatch[1] : `VL${playlistMatch[1]}`;
  if (/^(PL|OLAK5uy_|RD)[A-Za-z0-9_-]+$/.test(str)) return `VL${str}`;
  return str;
}

async function apiRequest(endpoint, payload, options = {}) {
  const cookieOpt = options.cookie !== undefined ? options.cookie : options.cookies;
  const cfg = await getInnertubeConfig(cookieOpt);
  const url = `${BASE_URL}/youtubei/v1/${endpoint}?prettyPrint=false${cfg.apiKey ? `&key=${cfg.apiKey}` : ''}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json', Origin: BASE_URL, Referer: `${BASE_URL}/`, 'User-Agent': UA_WEB,
      ...(cfg.cookieHeader ? { Cookie: cfg.cookieHeader } : {}), ...authHeaders(cfg.cookieHeader),
    },
    body: JSON.stringify({ context: cfg.context, ...payload }),
    signal: sig(),
  });
  if (!res.ok) throw new Error(`YouTube Music API error: HTTP ${res.status}`);
  return res.json();
}

// ---------- parser ----------
const runsText = runs => (Array.isArray(runs) ? runs : []).map(r => r.text).join('');
const lastThumb = thumbs => (thumbs?.length ? thumbs[thumbs.length - 1].url : null);
const DURATION_RE = /^\d+(?::\d{2}){1,2}$/;
const flexRuns = (ir, i) => ir?.flexColumns?.[i]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs || [];
const pageTypeOf = ep => ep?.browseEndpoint?.browseEndpointContextSupportedConfigs?.browseEndpointContextMusicConfig?.pageType || '';
const isExplicit = badges => Array.isArray(badges) && badges.some(b => b.musicInlineBadgeRenderer?.icon?.iconType === 'MUSIC_EXPLICIT_BADGE');
const uniqBy = (list, key) => { const seen = new Set(); return list.filter(x => { const k = key(x); if (!k || seen.has(k)) return false; seen.add(k); return true; }); };

const LABEL_TYPE = { song: 'song', video: 'video', artist: 'artist', album: 'album', ep: 'album', single: 'album', playlist: 'playlist', episode: 'episode', podcast: 'podcast', profile: 'profile' };
const PAGE_TYPE = { MUSIC_PAGE_TYPE_ALBUM: 'album', MUSIC_PAGE_TYPE_ARTIST: 'artist', MUSIC_PAGE_TYPE_PLAYLIST: 'playlist', MUSIC_PAGE_TYPE_USER_CHANNEL: 'profile', MUSIC_PAGE_TYPE_AUDIOBOOK: 'album' };

function guessType({ label, videoId, browseId, pageType }) {
  if (LABEL_TYPE[label]) return LABEL_TYPE[label];
  if (PAGE_TYPE[pageType]) return PAGE_TYPE[pageType];
  if (browseId?.startsWith('UC')) return 'artist';
  if (browseId?.startsWith('MPREb_')) return 'album';
  if (browseId?.startsWith('VL')) return 'playlist';
  if (videoId) return 'song';
  return 'unknown';
}

export function parseResponsiveItem(item, forcedType = null) {
  const ir = item?.musicResponsiveListItemRenderer;
  if (!ir) return null;
  const col0 = flexRuns(ir, 0), col1 = flexRuns(ir, 1), col2 = flexRuns(ir, 2);
  const title = col0[0]?.text || '';
  const label = (col1[0]?.text || '').trim().toLowerCase();
  const browseOf = r => r.navigationEndpoint?.browseEndpoint?.browseId || '';

  const artists = col1.filter(r => browseOf(r).startsWith('UC')).map(r => ({ name: r.text, id: browseOf(r) }));
  const albumRun = col1.find(r => browseOf(r).startsWith('MPREb_')) || col2.find(r => browseOf(r).startsWith('MPREb_'));
  const album = albumRun ? { name: albumRun.text, id: browseOf(albumRun) } : null;
  const fixed = ir.fixedColumns?.[0]?.musicResponsiveListItemFixedColumnRenderer?.text?.runs?.[0];
  const durationRun = col1.find(r => DURATION_RE.test(r.text)) || col2.find(r => DURATION_RE.test(r.text)) || (fixed && DURATION_RE.test(fixed.text) ? fixed : null);
  const statRe = /(plays|views|subscribers|listeners|songs|episodes)/i;
  const statsRun = col1.find(r => statRe.test(r.text)) || col2.find(r => statRe.test(r.text));
  const yearRun = col1.find(r => /^(19|20)\d{2}$/.test(r.text.trim()));

  const play = ir.overlay?.musicItemThumbnailOverlayRenderer?.content?.musicPlayButtonRenderer?.playNavigationEndpoint;
  const videoId = ir.playlistItemData?.videoId || play?.watchEndpoint?.videoId || col0[0]?.navigationEndpoint?.watchEndpoint?.videoId || null;
  const playlistId = play?.watchPlaylistEndpoint?.playlistId || play?.watchEndpoint?.playlistId || null;
  const browseId = browseOf(col0[0] || {}) || ir.navigationEndpoint?.browseEndpoint?.browseId || null;
  const pageType = pageTypeOf(ir.navigationEndpoint) || pageTypeOf(col0[0]?.navigationEndpoint);
  const thumbs = ir.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails || [];

  const type = forcedType || guessType({ label, videoId, browseId, pageType });
  // Pada hasil dengan filter, kolom kedua tidak berawalan label tipe, jadi nama artis tidak boleh terbuang.
  const plainArtists = !artists.length && type !== 'artist' ? col1.filter(r => r.text && r.text !== ' • ' && !LABEL_TYPE[r.text.trim().toLowerCase()] && !DURATION_RE.test(r.text) && !statRe.test(r.text) && !/^(19|20)\d{2}$/.test(r.text.trim()) && r !== albumRun).slice(0, 1).map(r => ({ name: r.text, id: null })) : [];

  return {
    type, title, videoId, browseId, playlistId,
    artists: artists.length ? artists : plainArtists,
    album, year: yearRun?.text.trim() || null,
    duration: durationRun?.text || null, plays: statsRun?.text || null,
    explicit: isExplicit(ir.badges),
    thumbnail: lastThumb(thumbs), thumbnails: thumbs,
  };
}

export function parseTwoRow(item) {
  const tr = item?.musicTwoRowItemRenderer;
  if (!tr) return null;
  const subRuns = tr.subtitle?.runs || [];
  const browseOf = r => r.navigationEndpoint?.browseEndpoint?.browseId || '';
  const nav = tr.navigationEndpoint;
  const browseId = nav?.browseEndpoint?.browseId || null;
  const videoId = nav?.watchEndpoint?.videoId || tr.thumbnailOverlay?.musicItemThumbnailOverlayRenderer?.content?.musicPlayButtonRenderer?.playNavigationEndpoint?.watchEndpoint?.videoId || null;
  const playlistId = nav?.watchPlaylistEndpoint?.playlistId || tr.thumbnailOverlay?.musicItemThumbnailOverlayRenderer?.content?.musicPlayButtonRenderer?.playNavigationEndpoint?.watchPlaylistEndpoint?.playlistId || null;
  const label = (subRuns[0]?.text || '').trim().toLowerCase();
  const thumbs = tr.thumbnailRenderer?.musicThumbnailRenderer?.thumbnail?.thumbnails || [];
  const artists = subRuns.filter(r => browseOf(r).startsWith('UC')).map(r => ({ name: r.text, id: browseOf(r) }));
  const type = guessType({ label, videoId: browseId ? null : videoId, browseId, pageType: pageTypeOf(nav) });
  return {
    type: type === 'unknown' && videoId ? 'video' : type,
    title: tr.title?.runs?.[0]?.text || '', subtitle: runsText(subRuns),
    videoId, browseId, playlistId, artists,
    year: subRuns.find(r => /^(19|20)\d{2}$/.test(r.text.trim()))?.text.trim() || null,
    explicit: isExplicit(tr.subtitleBadges),
    thumbnail: lastThumb(thumbs), thumbnails: thumbs,
  };
}

function parseNavButton(item) {
  const b = item?.musicNavigationButtonRenderer;
  if (!b) return null;
  const ep = b.clickCommand?.browseEndpoint;
  if (!ep?.browseId) return null;
  return { type: 'category', title: runsText(b.buttonText?.runs), browseId: ep.browseId, params: ep.params || null };
}

const parseAny = (it, forced) => parseResponsiveItem(it, forced) || parseTwoRow(it) || parseNavButton(it);

function sectionTitle(r) {
  return runsText(r.header?.musicCarouselShelfBasicHeaderRenderer?.title?.runs)
    || runsText(r.header?.musicImmersiveCarouselShelfBasicHeaderRenderer?.title?.runs)
    || runsText(r.title?.runs) || runsText(r.header?.gridHeaderRenderer?.title?.runs) || '';
}

// Rak apa pun (carousel, shelf, grid) menjadi { title, items }.
export function parseSections(sections, forced = null) {
  const out = [];
  for (const s of sections || []) {
    const r = s.musicCarouselShelfRenderer || s.musicImmersiveCarouselShelfRenderer || s.musicShelfRenderer || s.musicPlaylistShelfRenderer || s.gridRenderer || s.musicCardShelfRenderer;
    if (!r) continue;
    const raw = r.contents || r.items || [];
    const items = raw.map(it => parseAny(it, forced)).filter(Boolean);
    const title = sectionTitle(r);
    if (items.length) out.push({ title, items });
  }
  return out;
}

const browseSections = res =>
  res?.contents?.singleColumnBrowseResultsRenderer?.tabs?.[0]?.tabRenderer?.content?.sectionListRenderer?.contents
  || res?.contents?.sectionListRenderer?.contents
  || res?.contents?.twoColumnBrowseResultsRenderer?.secondaryContents?.sectionListRenderer?.contents
  || [];

// ---------- search ----------
export async function search(query, options = {}) {
  if (!query || !String(query).trim()) throw new Error('Search query cannot be empty');
  const q = String(query).trim();
  const filter = String(options.filter || 'all').toLowerCase();
  const payload = { query: q };
  if (FILTER_PARAMS[filter]) payload.params = FILTER_PARAMS[filter];

  const data = await apiRequest('search', payload, options);
  const sections = data.contents?.tabbedSearchResultsRenderer?.tabs?.[0]?.tabRenderer?.content?.sectionListRenderer?.contents || [];

  if (filter !== 'all') {
    const shelf = sections.find(s => s.musicShelfRenderer)?.musicShelfRenderer;
    return (shelf?.contents || []).map(it => parseResponsiveItem(it, FILTER_TYPE[filter] || null)).filter(Boolean);
  }

  let topResult = null;
  const topCard = sections.find(s => s.musicCardShelfRenderer)?.musicCardShelfRenderer;
  if (topCard) {
    const subtitleRuns = topCard.subtitle?.runs || [];
    const thumbs = topCard.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails || [];
    const cardArtists = subtitleRuns.filter(r => r.navigationEndpoint?.browseEndpoint?.browseId?.startsWith('UC')).map(r => ({ name: r.text, id: r.navigationEndpoint.browseEndpoint.browseId }));
    topResult = {
      title: topCard.title?.runs?.[0]?.text,
      type: (subtitleRuns[0]?.text || 'top').toLowerCase(),
      subtitle: runsText(subtitleRuns),
      artists: cardArtists,
      videoId: topCard.onTap?.watchEndpoint?.videoId || topCard.buttons?.[0]?.buttonRenderer?.command?.watchEndpoint?.videoId || null,
      browseId: topCard.onTap?.browseEndpoint?.browseId || null,
      thumbnail: lastThumb(thumbs), thumbnails: thumbs,
    };
  }

  const groups = { songs: [], videos: [], albums: [], artists: [], playlists: [] };
  for (const s of sections) {
    if (s.itemSectionRenderer) {
      for (const it of s.itemSectionRenderer.contents || []) {
        const p = parseResponsiveItem(it);
        if (p && groups[p.type + 's']) groups[p.type + 's'].push(p);
      }
    } else if (s.musicShelfRenderer) {
      const shelfTitle = (s.musicShelfRenderer.title?.runs?.[0]?.text || '').toLowerCase();
      const key = shelfTitle.includes('song') ? 'songs' : shelfTitle.includes('video') ? 'videos' : shelfTitle.includes('album') ? 'albums'
        : shelfTitle.includes('artist') ? 'artists' : shelfTitle.includes('playlist') ? 'playlists' : null;
      if (!key) continue;
      for (const it of s.musicShelfRenderer.contents || []) {
        const p = parseResponsiveItem(it, FILTER_TYPE[key]);
        if (p) groups[key].push(p);
      }
    }
  }
  return { query: q, topResult, ...groups };
}

export async function getSuggestions(query, options = {}) {
  const q = String(query || '').trim();
  if (!q) return [];
  const data = await apiRequest('music/get_search_suggestions', { input: q }, options);
  const list = data.contents?.[0]?.searchSuggestionsSectionRenderer?.contents || [];
  return uniqBy(list.map(c => runsText(c.searchSuggestionRenderer?.suggestion?.runs)).filter(Boolean), x => x.toLowerCase());
}

// ---------- audio ----------
const PLAYER_CLIENTS = [
  {
    name: 'VISIONOS',
    ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 15_7_3) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15',
    client: { clientName: 'VISIONOS', clientVersion: '1.02', deviceMake: 'Apple', deviceModel: 'RealityDevice17,1', osName: 'visionOS', osVersion: '26.5.23O471' },
  },
  {
    name: 'ANDROID_VR',
    ua: 'com.google.android.apps.youtube.vr.oculus/1.60.19 (Linux; U; Android 12L; eureka-user Build/SQ3A.220605.009.A1) gzip',
    headers: { 'X-YouTube-Client-Name': '28', 'X-YouTube-Client-Version': '1.60.19' },
    client: { clientName: 'ANDROID_VR', clientVersion: '1.60.19', deviceMake: 'Oculus', deviceModel: 'Quest 3', androidSdkVersion: 32, osName: 'Android', osVersion: '12L' },
  },
];

async function playerResponse(id, cfg, c) {
  const res = await fetch('https://www.youtube.com/youtubei/v1/player?prettyPrint=false', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'User-Agent': c.ua, ...(c.headers || {}), ...(cfg.cookieHeader ? { Cookie: cfg.cookieHeader } : {}) },
    body: JSON.stringify({ context: { client: { ...c.client, visitorData: cfg.visitorData, hl: hl(), gl: gl() } }, videoId: id, contentCheckOk: true, racyCheckOk: true }),
    signal: sig(),
  });
  return res.json();
}

export function pickAudioFormat(adaptiveFormats, preferItag = null) {
  const afs = Array.isArray(adaptiveFormats) ? adaptiveFormats : [];
  const usable = afs.filter(f => f.url && f.mimeType?.includes('audio'));
  return (preferItag && usable.find(f => f.itag === Number(preferItag)))
    || usable.find(f => f.itag === 140) || usable.find(f => f.itag === 251)
    || usable.sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0))[0] || null;
}

export async function getAudioStream(videoIdOrUrl, options = {}) {
  const cookieOpt = options.cookie !== undefined ? options.cookie : options.cookies;
  const videoId = extractVideoId(videoIdOrUrl);
  let candidates = [];
  if (!videoId) {
    const found = await search(videoIdOrUrl, options);
    candidates = [found.topResult?.videoId, ...found.songs.map(s => s.videoId), ...found.videos.map(v => v.videoId)].filter(Boolean);
  } else candidates = [videoId];

  const cfg = await getInnertubeConfig(cookieOpt);

  async function fetchStreamForId(id) {
    for (const c of PLAYER_CLIENTS) {
      try {
        const data = await playerResponse(id, cfg, c);
        if (data.playabilityStatus?.status !== 'OK') continue;
        const best = pickAudioFormat(data.streamingData?.adaptiveFormats, options.itag);
        if (!best) continue;
        const len = best.contentLength ? Number(best.contentLength) : 0;
        const url = len ? `${best.url}&range=0-${len - 1}` : best.url;
        const expire = Number(new URL(best.url).searchParams.get('expire')) || 0;
        return {
          videoId: id, itag: best.itag, client: c.name,
          format: best.mimeType?.includes('mp4') ? 'm4a (aac)' : 'webm (opus)',
          mimeType: best.mimeType?.split(';')[0], bitrate: best.bitrate, audioQuality: best.audioQuality,
          contentLength: len || null, expiresAt: expire ? expire * 1000 : null, url, baseUrl: best.url,
          details: data.videoDetails || null,
        };
      } catch { /* coba client berikutnya */ }
    }
    return null;
  }

  for (const id of candidates) { const s = await fetchStreamForId(id); if (s) return s; }

  // Cadangan: video asli tidak bisa diputar, cari versi lain lewat judul dari oEmbed.
  if (videoId) {
    try {
      const info = await oembed(videoId);
      if (info) {
        const found = await search(`${info.author} ${info.title}`.trim(), options);
        const alt = [found.topResult?.videoId, ...found.songs.map(s => s.videoId), ...found.videos.map(v => v.videoId)].filter(id => id && id !== videoId);
        for (const id of alt) { const s = await fetchStreamForId(id); if (s) return s; }
      }
    } catch { /* tidak ada cadangan */ }
  }
  return null;
}

async function oembed(videoId) {
  const res = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent('https://www.youtube.com/watch?v=' + videoId)}&format=json`, { signal: sig(8000) });
  if (!res.ok) return null;
  const j = await res.json();
  return { title: j.title || '', author: (j.author_name || '').replace(/\s*-\s*Topic$/i, '').trim(), thumbnail: j.thumbnail_url || null };
}

// Info ringan satu video (tanpa mengambil URL audio).
export async function getVideoInfo(videoIdOrUrl, options = {}) {
  const videoId = extractVideoId(videoIdOrUrl);
  if (!videoId) throw new Error('Invalid YouTube video ID or URL');
  let vd = null;
  try { vd = (await apiRequest('player', { videoId }, options)).videoDetails || null; } catch { /* lanjut ke oEmbed */ }
  if (!vd?.title) {
    const o = await oembed(videoId).catch(() => null);
    if (o) vd = { ...(vd || {}), title: o.title, author: o.author };
  }
  const seconds = parseInt(vd?.lengthSeconds, 10) || 0;
  const thumbs = vd?.thumbnail?.thumbnails || [];
  return {
    videoId, title: vd?.title || null, author: (vd?.author || '').replace(/\s*-\s*Topic$/i, '').trim() || null, channelId: vd?.channelId || null,
    durationSeconds: seconds, duration: `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`,
    thumbnail: lastThumb(thumbs) || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`, thumbnails: thumbs,
    viewCount: vd?.viewCount ? Number(vd.viewCount) : null, description: vd?.shortDescription || null,
  };
}

async function resolveVideoId(videoIdOrUrl, options = {}) {
  let videoId = extractVideoId(videoIdOrUrl);
  if (!videoId) {
    const list = await search(videoIdOrUrl, { ...options, filter: 'songs' });
    videoId = (Array.isArray(list) ? list : [])[0]?.videoId || null;
  }
  if (!videoId) throw new Error('Invalid YouTube video ID or URL');
  return videoId;
}

// ---------- lirik, antrean, terkait ----------
const watchTabs = d => d.contents?.singleColumnMusicWatchNextResultsRenderer?.tabbedRenderer?.watchNextTabbedResultsRenderer?.tabs || [];
const tabPageType = t => t.tabRenderer?.endpoint?.browseEndpoint?.browseEndpointContextSupportedConfigs?.browseEndpointContextMusicConfig?.pageType;

export async function getLyrics(videoIdOrUrl, options = {}) {
  const videoId = await resolveVideoId(videoIdOrUrl, options);
  const nextData = await apiRequest('next', { videoId }, options);
  const lyricsTab = watchTabs(nextData).find(t => tabPageType(t) === 'MUSIC_PAGE_TYPE_TRACK_LYRICS');
  const browseId = lyricsTab?.tabRenderer?.endpoint?.browseEndpoint?.browseId;
  if (!browseId) return { videoId, lyrics: null, source: null };
  const browseData = await apiRequest('browse', { browseId }, options);
  const shelf = browseData.contents?.sectionListRenderer?.contents?.[0]?.musicDescriptionShelfRenderer;
  return { videoId, lyrics: runsText(shelf?.description?.runs) || null, source: runsText(shelf?.footer?.runs) || null };
}

function parsePanelItem(item) {
  const ppr = item.playlistPanelVideoRenderer || item.playlistPanelVideoWrapperRenderer?.primaryRenderer?.playlistPanelVideoRenderer;
  if (!ppr) return null;
  const by = ppr.longBylineText?.runs || [];
  const artists = by.filter(r => r.navigationEndpoint?.browseEndpoint?.browseId?.startsWith('UC')).map(r => ({ name: r.text, id: r.navigationEndpoint.browseEndpoint.browseId }));
  const albumRun = by.find(r => r.navigationEndpoint?.browseEndpoint?.browseId?.startsWith('MPREb_'));
  const thumbs = ppr.thumbnail?.thumbnails || [];
  return {
    title: ppr.title?.runs?.[0]?.text, videoId: ppr.videoId, subtitle: runsText(by), artists,
    album: albumRun ? { name: albumRun.text, id: albumRun.navigationEndpoint.browseEndpoint.browseId } : null,
    duration: ppr.lengthText?.runs?.[0]?.text || null, thumbnail: lastThumb(thumbs), thumbnails: thumbs,
  };
}

export async function getQueue(videoIdOrUrl, options = {}) {
  const videoId = await resolveVideoId(videoIdOrUrl, options);
  const nextData = await apiRequest('next', { videoId, playlistId: `RDAMVM${videoId}`, isAudioOnly: true }, options);
  const tab0 = watchTabs(nextData)[0];
  const list = tab0?.tabRenderer?.content?.musicQueueRenderer?.content?.playlistPanelRenderer?.contents || [];
  const queue = list.map(parsePanelItem).filter(Boolean);
  return { videoId, total: queue.length, queue };
}

// Tab "Terkait" pada halaman lagu: rak lagu lain, artis, deskripsi.
export async function getRelated(videoIdOrUrl, options = {}) {
  const videoId = await resolveVideoId(videoIdOrUrl, options);
  const nextData = await apiRequest('next', { videoId }, options);
  const tab = watchTabs(nextData).find(t => tabPageType(t) === 'MUSIC_PAGE_TYPE_TRACK_RELATED');
  const browseId = tab?.tabRenderer?.endpoint?.browseEndpoint?.browseId;
  if (!browseId) return { videoId, sections: [] };
  const data = await apiRequest('browse', { browseId }, options);
  return { videoId, sections: parseSections(browseSections(data)) };
}

export async function getTrack(videoIdOrUrl, options = {}) {
  const videoId = await resolveVideoId(videoIdOrUrl, options);
  const [info, audio] = await Promise.all([getVideoInfo(videoId, options), getAudioStream(videoId, options).catch(() => null)]);
  const [lyrics, queue] = await Promise.all([
    options.lyrics ? getLyrics(videoId, options).catch(() => null) : null,
    options.queue || options.related ? getQueue(videoId, options).catch(() => null) : null,
  ]);
  return {
    ...info, audio,
    ...(lyrics ? { lyrics: lyrics.lyrics, lyricsSource: lyrics.source } : {}),
    ...(queue ? { queue: queue.queue } : {}),
  };
}

// ---------- album, artis, playlist ----------
export async function getAlbum(browseIdOrUrl, options = {}) {
  const browseId = extractBrowseId(browseIdOrUrl);
  if (!browseId) throw new Error('Invalid album browseId or URL');
  const res = await apiRequest('browse', { browseId }, options);
  const tc = res.contents?.twoColumnBrowseResultsRenderer;
  const hdr = tc?.tabs?.[0]?.tabRenderer?.content?.sectionListRenderer?.contents?.[0]?.musicResponsiveHeaderRenderer;
  const thumbs = hdr?.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails || [];
  const hdrArtists = (hdr?.straplineTextOne?.runs || []).filter(r => r.navigationEndpoint?.browseEndpoint?.browseId?.startsWith('UC')).map(r => ({ name: r.text, id: r.navigationEndpoint.browseEndpoint.browseId }));
  const subtitle = runsText(hdr?.subtitle?.runs);
  const secondary = tc?.secondaryContents?.sectionListRenderer?.contents || [];
  const shelf = secondary.find(c => c.musicShelfRenderer)?.musicShelfRenderer;
  const albumName = hdr?.title?.runs?.[0]?.text;

  const tracks = [];
  (shelf?.contents || []).forEach(item => {
    const p = parseResponsiveItem(item, 'song');
    if (!p) return;
    tracks.push({
      trackNumber: tracks.length + 1, title: p.title, videoId: p.videoId, duration: p.duration,
      artists: p.artists.length ? p.artists : hdrArtists, album: { name: albumName, id: browseId },
      explicit: p.explicit, thumbnail: lastThumb(thumbs),
    });
  });
  const audioPlaylistId = hdr?.buttons?.find(b => b.musicPlayButtonRenderer)?.musicPlayButtonRenderer?.playNavigationEndpoint?.watchEndpoint?.playlistId || null;

  return {
    browseId, title: albumName, subtitle, secondSubtitle: runsText(hdr?.secondSubtitle?.runs),
    year: subtitle.match(/\b(19|20)\d{2}\b/)?.[0] || null, artists: hdrArtists, audioPlaylistId,
    thumbnail: lastThumb(thumbs), thumbnails: thumbs,
    description: hdr?.description?.musicDescriptionShelfRenderer?.description?.runs?.map(r => r.text).join('') || null,
    totalTracks: tracks.length, tracks,
  };
}

export async function getArtist(browseIdOrUrl, options = {}) {
  const browseId = extractBrowseId(browseIdOrUrl);
  if (!browseId) throw new Error('Invalid artist browseId or URL');
  const res = await apiRequest('browse', { browseId }, options);
  const hdr = res.header?.musicImmersiveHeaderRenderer || res.header?.musicVisualHeaderRenderer;
  const thumbs = hdr?.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails || [];
  const sections = browseSections(res);

  const topSongs = [], albums = [], singles = [], videos = [], similarArtists = [], playlists = [], other = [];
  for (const s of sections) {
    if (s.musicShelfRenderer) {
      (s.musicShelfRenderer.contents || []).forEach(it => { const p = parseResponsiveItem(it, 'song'); if (p) topSongs.push(p); });
    } else if (s.musicCarouselShelfRenderer) {
      const title = sectionTitle(s.musicCarouselShelfRenderer).toLowerCase();
      const items = (s.musicCarouselShelfRenderer.contents || []).map(it => parseTwoRow(it) || parseResponsiveItem(it)).filter(Boolean);
      const bucket = title.includes('single') || /\bep\b/.test(title) ? singles : title.includes('album') ? albums : title.includes('video') ? videos
        : title.includes('fans might') || title.includes('similar') ? similarArtists : title.includes('playlist') ? playlists : null;
      if (bucket) bucket.push(...items); else if (items.length) other.push({ title: sectionTitle(s.musicCarouselShelfRenderer), items });
    }
  }
  const radio = hdr?.startRadioButton?.buttonRenderer?.navigationEndpoint?.watchEndpoint || null;
  return {
    browseId, name: runsText(hdr?.title?.runs),
    description: runsText(hdr?.description?.runs) || null,
    subscribers: hdr?.subscriptionButton?.subscribeButtonRenderer?.subscriberCountText?.runs?.[0]?.text || null,
    radioPlaylistId: radio?.playlistId || null, radioVideoId: radio?.videoId || null,
    thumbnail: lastThumb(thumbs), thumbnails: thumbs,
    topSongs, albums, singles, videos, similarArtists, playlists, other,
  };
}

export async function getPlaylist(browseIdOrUrl, options = {}) {
  const browseId = extractBrowseId(browseIdOrUrl);
  if (!browseId) throw new Error('Invalid playlist browseId or URL');
  const res = await apiRequest('browse', { browseId }, options);
  const tc = res.contents?.twoColumnBrowseResultsRenderer;
  const hdr = tc?.tabs?.[0]?.tabRenderer?.content?.sectionListRenderer?.contents?.[0]?.musicResponsiveHeaderRenderer;
  const thumbs = hdr?.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails || [];
  const shelf = tc?.secondaryContents?.sectionListRenderer?.contents?.[0]?.musicPlaylistShelfRenderer;

  const maxTracks = Math.min(500, Math.max(1, Number(options.limit) || 100));
  const collect = list => (list || []).map(it => parseResponsiveItem(it, 'song')).filter(Boolean);
  let rows = collect(shelf?.contents);
  let token = shelf?.continuations?.[0]?.nextContinuationData?.continuation;
  for (let page = 0; token && rows.length < maxTracks && page < 10; page++) {
    const more = await apiRequest('browse', { continuation: token }, options);
    const cont = more.continuationContents?.musicPlaylistShelfContinuation;
    rows = rows.concat(collect(cont?.contents));
    token = cont?.continuations?.[0]?.nextContinuationData?.continuation;
  }
  const tracks = rows.slice(0, maxTracks).map((p, i) => ({ position: i + 1, title: p.title, videoId: p.videoId, artists: p.artists, album: p.album, duration: p.duration, explicit: p.explicit, thumbnail: p.thumbnail }));

  return {
    browseId, title: hdr?.title?.runs?.[0]?.text, subtitle: runsText(hdr?.subtitle?.runs), secondSubtitle: runsText(hdr?.secondSubtitle?.runs),
    description: hdr?.description?.musicDescriptionShelfRenderer?.description?.runs?.map(r => r.text).join('') || null,
    thumbnail: lastThumb(thumbs), thumbnails: thumbs, totalTracks: tracks.length, tracks,
  };
}

// ---------- jelajah ----------
export async function getCharts(country = 'US', options = {}) {
  const code = String(country || 'US').toUpperCase();
  const res = await apiRequest('browse', { browseId: 'FEmusic_charts', formData: { selectedValues: [code] } }, options);
  const sections = parseSections(browseSections(res)).map(s => ({ ...s, items: s.items.map((it, i) => ({ rank: i + 1, ...it })) }));
  const pick = re => sections.find(s => re.test(s.title.toLowerCase()))?.items || [];
  const artists = pick(/artist/);
  return {
    country: code, sections,
    topSongs: pick(/top songs|songs/), topVideos: pick(/video/), trending: pick(/trending/),
    topArtists: artists.map(a => ({ rank: a.rank, name: a.title, subscribers: a.subtitle || a.plays || '', browseId: a.browseId, thumbnail: a.thumbnail })),
  };
}

export async function getExplore(options = {}) {
  const res = await apiRequest('browse', { browseId: 'FEmusic_explore' }, options);
  const sections = browseSections(res);
  const buttons = [];
  for (const s of sections) for (const it of s.gridRenderer?.items || []) { const b = parseNavButton(it); if (b) buttons.push(b); }
  const categories = parseSections(sections).filter(c => !c.items.every(i => i.type === 'category'));
  return { buttons, totalCategories: categories.length, categories };
}

export async function getHome(options = {}) {
  const res = await apiRequest('browse', { browseId: 'FEmusic_home' }, options);
  const sections = parseSections(browseSections(res));
  return { totalSections: sections.length, sections };
}

export async function getMoods(options = {}) {
  const res = await apiRequest('browse', { browseId: 'FEmusic_moods_and_genres' }, options);
  const groups = parseSections(browseSections(res)).map(s => ({ title: s.title, items: s.items.filter(i => i.type === 'category') })).filter(g => g.items.length);
  return { totalGroups: groups.length, groups };
}

export async function getMoodPlaylists(params, options = {}) {
  if (!params) throw new Error('params mood kosong');
  const res = await apiRequest('browse', { browseId: 'FEmusic_moods_and_genres_category', params }, options);
  const sections = parseSections(browseSections(res));
  return { totalSections: sections.length, sections, playlists: uniqBy(sections.flatMap(s => s.items).filter(i => i.type === 'playlist'), i => i.browseId || i.playlistId) };
}

// ---------- unduh & thumbnail ----------
function convertToMp3(inputBuffer) {
  return new Promise((resolve, reject) => {
    const proc = spawn('ffmpeg', ['-i', 'pipe:0', '-vn', '-acodec', 'libmp3lame', '-b:a', '192k', '-f', 'mp3', 'pipe:1'], { stdio: ['pipe', 'pipe', 'ignore'] });
    const chunks = [];
    proc.stdout.on('data', c => chunks.push(c));
    proc.on('error', reject);
    proc.on('close', code => (code === 0 && chunks.length ? resolve(Buffer.concat(chunks)) : reject(new Error('ffmpeg gagal mengonversi (kode ' + code + ')'))));
    proc.stdin.on('error', () => { /* ffmpeg tertutup lebih dulu */ });
    proc.stdin.end(inputBuffer);
  });
}

const safeName = s => String(s || '').replace(/[/\\?%*:|"<>]/g, '_').trim();

export async function download(urlOrId, options = {}) {
  const audio = await getAudioStream(urlOrId, options);
  if (!audio?.url) throw new Error('Failed to resolve audio stream for this track');
  const effectiveId = audio.videoId || extractVideoId(urlOrId);
  const info = await getVideoInfo(effectiveId, options).catch(() => ({}));

  const cleanTitle = safeName(info.title) || 'audio';
  const cleanAuthor = safeName(info.author) || 'YouTube Music';
  const wantMp3 = options.format?.toLowerCase() === 'mp3' || Boolean(options.whatsapp);
  const ext = wantMp3 ? 'mp3' : audio.mimeType?.includes('webm') ? 'webm' : 'm4a';
  const filename = `${cleanAuthor} - ${cleanTitle}.${ext}`;
  const formatSize = bytes => (!bytes ? null : bytes < 1048576 ? `${(bytes / 1024).toFixed(2)} KB` : `${(bytes / 1048576).toFixed(2)} MB`);

  let buffer = null, savedPath = null;
  if (options.save || options.outputPath || options.buffer || wantMp3 || options.whatsapp) {
    const res = await fetch(audio.url, { headers: { 'User-Agent': UA_WEB }, signal: sig(60_000) });
    if (!res.ok) throw new Error(`Failed to download audio stream: HTTP ${res.status}`);
    const raw = Buffer.from(await res.arrayBuffer());
    buffer = wantMp3 ? await convertToMp3(raw) : raw;
    if (options.outputPath) { savedPath = options.outputPath; writeFileSync(savedPath, buffer); }
    else if (options.save) { savedPath = path.join('/tmp', filename); writeFileSync(savedPath, buffer); }
  }
  return {
    videoId: effectiveId, title: info.title || cleanTitle, artist: info.author || cleanAuthor,
    duration: info.duration || null, durationSeconds: info.durationSeconds || null,
    thumbnail: info.thumbnail || `https://i.ytimg.com/vi/${effectiveId}/hqdefault.jpg`,
    filename, format: ext, mimeType: wantMp3 ? 'audio/mpeg' : audio.mimeType, bitrate: audio.bitrate,
    size: buffer ? buffer.length : audio.contentLength, formattedSize: formatSize(buffer ? buffer.length : audio.contentLength),
    downloadUrl: audio.url, ...(savedPath ? { savedPath } : {}), ...(options.buffer || options.whatsapp ? { buffer } : {}),
  };
}

export async function getThumbnail(urlOrId, options = {}) {
  const videoId = extractVideoId(urlOrId);
  const browseId = !videoId ? extractBrowseId(urlOrId) : null;
  if (!videoId && !browseId) throw new Error('Invalid YouTube Music video ID, browse ID, or URL');

  let title = '', rawThumbnail = null, allThumbnails = [];
  if (videoId) { const i = await getVideoInfo(videoId, options); title = i.title || videoId; rawThumbnail = i.thumbnail; allThumbnails = i.thumbnails || []; }
  else {
    const loader = browseId.startsWith('MPREb_') ? getAlbum : browseId.startsWith('UC') ? getArtist : browseId.startsWith('VL') ? getPlaylist : null;
    if (!loader) throw new Error('Jenis browse ID tidak dikenali');
    const d = await loader(browseId, options);
    title = d.title || d.name || browseId; rawThumbnail = d.thumbnail; allThumbnails = d.thumbnails || [];
  }

  const gUser = rawThumbnail && /(googleusercontent|ggpht)\.com/.test(rawThumbnail);
  const size = n => rawThumbnail.replace(/=w\d+-h\d+.*$/, `=w${n}-h${n}-l90-rj`);
  let sizes = { ultraHd: rawThumbnail, hd: rawThumbnail, medium: rawThumbnail, small: rawThumbnail };
  if (gUser) sizes = { ultraHd: size(1200), hd: size(544), medium: size(226), small: size(120) };
  else if (videoId) sizes = { ultraHd: `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`, hd: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`, medium: `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`, small: `https://i.ytimg.com/vi/${videoId}/default.jpg` };

  const quality = String(options.quality || 'ultra_hd').toLowerCase();
  const selectedUrl = quality === 'small' ? sizes.small : quality === 'medium' ? sizes.medium : quality === 'hd' ? sizes.hd : sizes.ultraHd;

  let buffer = null, savedPath = null;
  if (options.save || options.outputPath || options.buffer) {
    const res = await fetch(selectedUrl, { headers: { 'User-Agent': UA_WEB }, signal: sig() });
    if (!res.ok) throw new Error(`Failed to fetch thumbnail: HTTP ${res.status}`);
    buffer = Buffer.from(await res.arrayBuffer());
    if (options.outputPath) { savedPath = options.outputPath; writeFileSync(savedPath, buffer); }
    else if (options.save) { savedPath = path.join('/tmp', `${safeName(title) || 'thumbnail'}.jpg`); writeFileSync(savedPath, buffer); }
  }
  return { id: videoId || browseId, title, quality, url: selectedUrl, sizes, allThumbnails, ...(savedPath ? { savedPath } : {}), ...(options.buffer || options.whatsapp ? { buffer } : {}) };
}

export default {
  parseCookies, getInnertubeConfig, extractVideoId, extractBrowseId,
  search, getSuggestions, getAudioStream, getVideoInfo, getTrack, getLyrics, getQueue, getRelated,
  getAlbum, getArtist, getPlaylist, getCharts, getExplore, getHome, getMoods, getMoodPlaylists,
  download, getThumbnail,
};
