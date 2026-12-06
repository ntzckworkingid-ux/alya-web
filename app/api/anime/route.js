import { parseSkipTimes } from '../../../lib/anime-watch.mjs';
import { matchJikan, matchJikanLoose, matchKitsu, parseGenres, genreId, jikanNames, matchSource } from '../../../lib/jikan.mjs';
import { topUpHome, hasSections } from '../../../lib/anime-home.mjs';
import { okId, resolveOk, fileSize } from '../../../lib/okru.mjs';
import { signMedia, publicHttpUrl } from '../../../lib/aio-sign.mjs';
import { clientIp, guard, limiter, reply, securityHeaders } from '../../../lib/server/guard.mjs';
export const runtime = "nodejs";
const animeLimit = limiter(120, 60_000);
const API = process.env.ANIME_API_BASE_URL || 'https://xyz-api.animein.net';
const AUTH = { id_user: '0', key_client: 'guest', apk_ver: '5.2.2' };
const H = { 'User-Agent': 'okhttp/4.12.0', apk_ver: '5.2.2', Accept: 'application/json' };
const DAYS = ['MINGGU', 'SENIN', 'SELASA', 'RABU', 'KAMIS', 'JUMAT', 'SABTU'];
const rank = v => Number(String(v ?? '').replace(/\D/g, '')) || 0;
export const maxDuration = 60;
const err = (m, status) => Object.assign(new Error(m), { status });

async function api(path, params = {}) {
  const u = new URL(path, API);
  for (const [k, v] of Object.entries({ ...AUTH, ...params }))
    if (v !== undefined && v !== null && v !== '') u.searchParams.set(k, String(v));
  const r = await fetch(u, { headers: H, signal: AbortSignal.timeout(25000) });
  const b = await r.json().catch(() => null);
  if (!r.ok || !b || b.error || (b.status && b.status !== 200))
    throw err(b?.message || 'HTTP ' + r.status, r.status >= 400 ? r.status : 502);
  return b.data;
}


// ---- Jadwal Samehadaku (lewat sankavollerei) ----
const SCHEDULE_URL = process.env.SCHEDULE_API_URL || 'https://www.sankavollerei.web.id/anime/samehadaku/schedule';
let SCHEDULE_CACHE = null;
const MATCH_CACHE = new Map();
async function scheduleWeek() {
  if (SCHEDULE_CACHE && Date.now() - SCHEDULE_CACHE.at < 6e5) return SCHEDULE_CACHE.days;
  const r = await fetch(SCHEDULE_URL, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw err('Jadwal tidak tersedia', 502);
  const days = (await r.json())?.data?.days;
  if (!Array.isArray(days)) throw err('Jadwal tidak valid', 502);
  SCHEDULE_CACHE = { at: Date.now(), days };
  return days;
}
// Cari judul di katalog sumber streaming; hasil (termasuk "tidak ketemu") dicache satu jam.
async function matchTitle(title) {
  const hit = MATCH_CACHE.get(title);
  if (hit && Date.now() - hit.at < 36e5) return hit.m;
  let m = null, ok = false;
  for (const q of [...new Set([title, title.split(/\s+/).slice(0, 4).join(' ')])]) {
    try {
      const d = await api('/3/2/explore/movie', { page: 0, sort: 'latest', keyword: q });
      ok = true;
      m = matchSource({ title }, Array.isArray(d) ? d : d?.movie ?? []);
      if (m) break;
    } catch { /* coba kata kunci berikutnya */ }
  }
  if (ok) { MATCH_CACHE.set(title, { at: Date.now(), m }); if (MATCH_CACHE.size > 400) MATCH_CACHE.delete(MATCH_CACHE.keys().next().value); }
  return m;
}
// Daftar dari Samehadaku -> item katalog. Judul yang ketemu di katalog streaming memakai id katalog (bisa ditonton);
// yang tidak ketemu memakai id "sh-<slug>" (detail + daftar episode dari Samehadaku, tanpa pemutar).
const shSlug = v => String(v || '').replace(/\./g, '_').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 90);
async function resolveRows(rows, extra = () => ({})) {
  const out = new Array(rows.length);
  let next = 0;
  await Promise.all(Array.from({ length: 6 }, async () => {
    while (next < rows.length) {
      const i = next++, x = rows[i], m = await matchTitle(x.title);
      const id = String(m?.id_movie ?? m?.movie_id ?? m?.id ?? '');
      out[i] = { id_movie: id || ('sh-' + shSlug(x.animeId)), title: x.title, image_poster: (m && (m.image_poster || m.poster || m.image)) || x.poster || '', matched: !!id, ...extra(x) };
    }
  }));
  return out.filter(x => x.id_movie && x.id_movie !== 'sh-');
}
async function scheduleFromSamehadaku(dayKey) {
  const want = dayKey.slice(0, 3).toLowerCase(); // "Jumaat" di sumber = JUMAT
  const entry = (await scheduleWeek()).find(d => String(d?.day || '').slice(0, 3).toLowerCase() === want);
  const list = Object.values(entry || {}).find(v => Array.isArray(v)) || []; // nama kolom daftar anime per hari tidak dijamin
  return resolveRows(list.filter(x => x && typeof x.title === 'string' && x.title), x => ({ time: x.estimation || '' }));
}

// ---- Samehadaku: genre, detail, episode ----
const SH = (process.env.SAMEHADAKU_API_URL || 'https://www.sankavollerei.web.id/anime/samehadaku').replace(/\/$/, '');
async function shGet(path) {
  const r = await fetch(SH + path, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw err('Sumber tidak tersedia', 502);
  const b = await r.json().catch(() => null);
  if (!b || b.status === 'error' || !b.data) throw err('Sumber tidak valid', 502);
  return b;
}
const isSh = id => /^sh-/.test(String(id || ''));
const unSlug = id => String(id).slice(3).replace(/_/g, '.');
async function shGenre(name, page) {
  const slug = String(name).toLowerCase().trim().replace(/\s+/g, '-');
  const b = await shGet('/genres/' + encodeURIComponent(slug) + '?page=' + page);
  const rows = (Array.isArray(b.data.animeList) ? b.data.animeList : []).filter(x => x && typeof x.title === 'string' && x.title);
  const movie = await resolveRows(rows, x => ({ status: x.status || '', type: x.type || '' }));
  return { movie, page, hasNext: !!b.pagination?.hasNextPage };
}
const normTitle = t => String(t || '').normalize('NFKC').toLowerCase().replace(/\b(subtitle indonesia|sub indo)\b/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
// Hasil pencarian Samehadaku bercampur anime, episode, dan batch; hanya halaman anime ("/anime/") yang dipakai.
async function shSearch(q) {
  const b = await shGet('/search?q=' + encodeURIComponent(q));
  const seen = new Set(), out = [];
  for (const x of Array.isArray(b.data.animeList) ? b.data.animeList : []) {
    if (!x || typeof x.title !== 'string' || !x.title || !/\/anime\//.test(String(x.samehadakuUrl || ''))) continue;
    const slug = shSlug(x.animeId); if (!slug || seen.has(slug)) continue;
    seen.add(slug);
    out.push({ id_movie: 'sh-' + slug, title: x.title, image_poster: x.poster || '', status: x.status || '', type: x.type || '' });
  }
  return out.slice(0, 40);
}
async function shDetail(id) {
  const d = (await shGet('/anime/' + encodeURIComponent(unSlug(id)))).data;
  const paras = Array.isArray(d.synopsis?.paragraphs) ? d.synopsis.paragraphs.filter(x => typeof x === 'string') : [];
  return { movie: { id_movie: id, title: d.title || d.english || d.japanese || '', image_poster: d.poster || '', status: d.status || '', type: d.type || '', year: d.season || '',
    synopsis: paras.join('\n\n'), studio: d.studios || '', score: d.score?.value || '' } };
}
// ---- Stream episode Samehadaku: server bawaan + server tambahan + unduhan ----
// Embed dari upstream sering berbentuk "//host/..." (tanpa skema): dinaikkan ke https supaya tidak dibuang. "http://" tetap ditolak.
const httpsUrl = v => { try { let t = String(v).trim(); if (t.startsWith('//')) t = 'https:' + t; const u = new URL(t); return u.protocol === 'https:' ? u.href : ''; } catch { return ''; } };
const firstArray = o => Object.values(o || {}).find(v => Array.isArray(v)) || [];
const qNum = q => Number(String(q || '').match(/(\d{3,4})\s*p/i)?.[1]) || (/4k/i.test(String(q || '')) ? 2160 : 0);
// Respons /server/<id> tidak terdokumentasi: terima beberapa nama kolom, atau potongan HTML iframe, atau URL pertama yang ditemukan.
function pickServerUrl(d) {
  if (typeof d === 'string') { const m = d.match(/src=["']([^"']+)["']/i); return httpsUrl(m ? m[1] : d.trim()); }
  if (!d || typeof d !== 'object') return '';
  for (const k of ['url', 'streamingUrl', 'streamUrl', 'embed', 'embedUrl', 'src', 'link', 'iframe', 'iframeUrl', 'defaultStreamingUrl', 'html']) {
    if (typeof d[k] === 'string' && d[k]) { const u = pickServerUrl(d[k]); if (u) return u; }
  }
  for (const v of Object.values(d)) { if (typeof v === 'string') { const u = pickServerUrl(v); if (u && /^https:\/\//.test(v.trim().slice(0, 8))) return u; } }
  return '';
}
async function shStream(id) {
  const eid = unSlug(id), d = (await shGet('/episode/' + encodeURIComponent(eid))).data;
  const all = [], seen = new Set();
  const add = (name, quality, url, main = false) => {
    url = httpsUrl(url); if (!url || seen.has(url)) return;
    seen.add(url);
    all.push({ name, quality, type: /\.(mp4|webm|m3u8)(\?|$)/i.test(url) ? 'direct' : 'semi', url, ...(main ? { main: true } : {}) });
  };
  add('Default', 'Default', d.defaultStreamingUrl, true);
  // Server tambahan: dipilih beberapa kualitas menengah dulu, tiap server di-resolve lewat /server/<serverId>.
  const cands = [];
  for (const g of firstArray(d.server)) for (const sv of firstArray(g)) {
    if (sv && sv.serverId) cands.push({ name: String(sv.title || 'Server'), quality: String(g.title || g.quality || sv.title?.match(/\d{3,4}p|4k/i)?.[0] || ''), serverId: String(sv.serverId) });
  }
  const rank = q => { const n = qNum(q); return n === 720 ? 0 : n === 480 ? 1 : n === 1080 ? 2 : n === 360 ? 3 : 4; };
  const picked = cands.sort((a, b) => rank(a.quality) - rank(b.quality)).slice(0, 6);
  const resolved = await Promise.all(picked.map(async c => {
    try { return { c, url: pickServerUrl((await shGet('/server/' + encodeURIComponent(c.serverId))).data) }; } catch { return null; }
  }));
  for (const r of resolved) if (r?.url) add(r.c.name, r.c.quality, r.url);
  const downloads = [];
  for (const f of firstArray(d.downloadUrl)) for (const q of firstArray(f)) for (const u of (Array.isArray(q?.urls) ? q.urls : [])) {
    const url = httpsUrl(u?.url);
    if (url && downloads.length < 60) downloads.push({ name: [f.title, u.title].filter(Boolean).join(' · '), quality: String(q.title || ''), url });
  }
  const num = String(d.title || eid).match(/(\d+(?:\.\d+)?)\s*$/)?.[1] || String(eid).match(/(\d+)$/)?.[1] || '';
  const ref = e => e?.episodeId ? { id_episode: 'sh-' + shSlug(e.episodeId) } : null;
  return { episode: { id_episode: id, number: num, title: d.title || '' }, next: d.hasNextEpisode ? ref(d.nextEpisode) : null, all, servers: all.filter(x => x.type === 'semi').map(x => ({ name: x.name, quality: x.quality, embed: x.url })), downloads };
}
// Daftar episode Samehadaku: kolom bisa bernama episodeList / episodes / dll., jadi dicari array yang isinya punya episodeId.
function shFindEpisodes(o, depth = 0) {
  if (!o || typeof o !== 'object' || depth > 4) return null;
  if (Array.isArray(o)) return o.some(e => e && typeof e === 'object' && e.episodeId) ? o : null;
  if (Array.isArray(o.episodeList)) { const r = shFindEpisodes(o.episodeList, depth + 1); if (r) return r; }
  for (const v of Object.values(o)) { const r = shFindEpisodes(v, depth + 1); if (r) return r; }
  return null;
}
async function shEpisodes(id) {
  const d = (await shGet('/anime/' + encodeURIComponent(unSlug(id)))).data;
  const seen = new Set(), episode = [];
  for (const e of shFindEpisodes(d) || []) {
    if (!e || !e.episodeId) continue;
    const eid = 'sh-' + shSlug(e.episodeId); if (seen.has(eid)) continue; seen.add(eid);
    const t = String(e.title ?? e.episode ?? e.number ?? ''), n = /^\s*\d+(?:[.,]\d+)?\s*$/.test(t) ? t.trim() : (t.match(/(\d+(?:[.,]\d+)?)\s*(?:\(.*\))?\s*$/)?.[1] || String(e.episodeId).match(/(\d+)\D*$/)?.[1] || t);
    episode.push({ id_episode: eid, number: n });
  }
  return { episode };
}

// ---- Sumber cadangan: seri yang daftar episodenya kosong dicari lewat judul di sumber lain ----
// Donghua Anichin, Samehadaku, dan katalog anime. Kandidat dengan judul sama (angka musim persis sama) dicoba berurutan; yang pertama punya episode dipakai.
async function altEpisodes({ id, q }) {
  const title = String(q || '').replace(/\s+/g, ' ').trim();
  if (!title || title.length > 160) throw err('Judul tidak valid', 400);
  // Judul panjang sering tidak ketemu di pencarian sumber: coba juga bagian sebelum ":" dan empat kata pertama.
  const queries = [...new Set([title, title.split(/\s*[:：]\s*/)[0], title.split(/\s+/).slice(0, 4).join(' ')].filter(x => x && x.length >= 3))].slice(0, 3);
  const all = a => Promise.allSettled(queries.map(a));
  const [shR, dhR, anR] = await Promise.all([all(shSearch), all(dhSearch), all(k => api('/3/2/explore/movie', { page: 0, sort: 'latest', keyword: k }))]);
  const flat = rs => ({ status: 'fulfilled', value: rs.flatMap(r => r.status === 'fulfilled' ? (Array.isArray(r.value) ? r.value : r.value?.movie ?? []) : []) });
  const sh = flat(shR), dh = flat(dhR), an = flat(anR);
  const cands = [];
  const add = (cid, t, kind) => { cid = String(cid || ''); if (cid && cid !== id && t && sameTitle(t, title) && !cands.some(c => c.id === cid)) cands.push({ id: cid, title: String(t), kind }); };
  if (an.status === 'fulfilled') for (const m of (Array.isArray(an.value) ? an.value : an.value?.movie ?? [])) add(m?.id_movie ?? m?.movie_id ?? m?.id, m?.title ?? m?.name ?? m?.judul ?? m?.movie_title, 'an');
  if (sh.status === 'fulfilled') for (const m of sh.value) add(m.id_movie, m.title, 'sh');
  if (dh.status === 'fulfilled') for (const m of dh.value) add(m.id_movie, m.title, 'dh');
  for (const c of cands.slice(0, 5)) {
    try {
      const list = c.kind === 'sh' ? (await shEpisodes(c.id)).episode : c.kind === 'dh' ? (await dhEpisodes(c.id)).episode
        : (d => Array.isArray(d) ? d : d?.episode || d?.episodes || [])(await api(`/3/2/movie/episode/${encodeURIComponent(c.id)}`, { page: 0 }));
      if (list.length) return { id_movie: c.id, title: c.title, source: c.kind, episode: list };
    } catch (e) { if (e.status === 429) throw e; }
  }
  return { id_movie: '', title, source: '', episode: [] };
}

// ---- Donghua (Anichin lewat api.kyzzz.xyz) ----
// Endpoint: list?type=home, series (filter lengkap), search, detail, episode, schedule. Kunci: env APIKEY_KYZZZ (hanya di server).
// id aplikasi: seri "dh-<slug>", episode "dh-<slug>_e<nomor>" (titik desimal -> "-", mis. 12.5 = _e12-5).
// id lama "dh-<slug>-episode-NN-subtitle-indonesia" tetap dibaca (favorit / riwayat lama).
// Bentuk respons upstream tidak terdokumentasi, jadi semua pembaca di bawah ini membaca longgar.
const DH = (process.env.ANICHIN_API_URL || 'https://api.kyzzz.xyz/api/anime/anichin').replace(/\/$/, '');
const DH_CACHE = new Map();
const dhGet = (action, params = {}) => kyGet(process.env.APIKEY_KYZZZ, 'APIKEY_KYZZZ', DH, action, params);
async function kyGet(rawKey, envName, base, action, params = {}) { return kyFetch(new URL(base + '/' + action), rawKey, envName, params); }
// Satu panggilan JSON ke penyedia berkunci (apikey di query, hanya di server), dengan cache 1 menit.
async function kyFetch(u, rawKey, envName, params = {}) {
  const key = (rawKey || '').trim();
  if (!key) throw err(envName + ' belum diatur pada environment server.', 500);
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') u.searchParams.set(k, String(v));
  const ck = u.pathname + u.search; // tanpa apikey
  const hit = DH_CACHE.get(ck);
  if (hit && Date.now() - hit.at < 6e4) return hit.b;
  u.searchParams.set('apikey', key);
  const r = await fetch(u, { headers: { Accept: 'application/json' }, cache: 'no-store', signal: AbortSignal.timeout(25000) });
  const b = await r.json().catch(() => null);
  if (!r.ok || !b || typeof b !== 'object' || b.status === 'error' || b.success === false || b.status === false || b.error) {
    const e = err('Sumber tidak tersedia', r.status === 404 ? 404 : r.status === 429 ? 429 : 502);
    e.detail = `upstream ${r.status}${b && typeof b === 'object' ? ' [' + Object.keys(b).slice(0, 8).join(',') + '] ' + String(b.message || b.error || b.msg || '').slice(0, 120) : ''}`; // tanpa URL / kunci
    throw e;
  }
  DH_CACHE.set(ck, { at: Date.now(), b });
  if (DH_CACHE.size > 120) DH_CACHE.delete(DH_CACHE.keys().next().value);
  return b;
}
const isObj = o => !!o && typeof o === 'object' && !Array.isArray(o);
const dhData = b => b?.data ?? b?.result ?? b?.results ?? b;
const isDh = id => /^dh-/.test(String(id || ''));
const dhSlugOk = v => typeof v === 'string' && /^[a-zA-Z0-9-]{1,85}$/.test(v);
const dhClean = t => String(t || '').replace(/^\s*\[[^\]]{1,12}\]\s*/, '').replace(/\s+(?:episode|eps?)\s*\d+.*$/i, '').replace(/\s+subtitle\s+indonesia\s*$/i, '').trim().slice(0, 200);
const dhStr = (o, keys) => { for (const k of keys) { const v = o?.[k]; if (typeof v === 'string' && v.trim()) return v.trim(); if (typeof v === 'number') return String(v); } return ''; };
const dhUrlSlug = v => { try { return new URL(String(v), 'https://x.invalid').pathname.split('/').filter(Boolean).pop() || ''; } catch { return ''; } };
// Slug seri dari item daftar. Kalau yang diberikan slug episode ("...-episode-215-..."), dipotong jadi slug seri.
function dhSeriesSlug(x) {
  let s = dhStr(x?.series, ['slug']) || dhStr(x, ['series_slug', 'seriesSlug', 'anime_slug', 'donghua_slug', 'slug']) || dhUrlSlug(dhStr(x, ['url', 'link', 'href'])) || dhStr(x, ['id']);
  s = s.replace(/-episode-\d.*$/i, '').replace(/-subtitle-indonesia$/i, '');
  return dhSlugOk(s) ? s : '';
}
// Poster donghua: nama kolom beda-beda, bisa bersarang ({url}, [..]) atau tanpa skema (//host/...). Selalu dikembalikan sebagai https.
const DH_POSTER_KEYS = ['poster', 'image', 'thumbnail', 'thumb', 'cover', 'img', 'image_url', 'image_poster', 'poster_url', 'posterUrl', 'thumbnail_url', 'cover_url', 'featured_image', 'featuredImage', 'poster_image', 'picture', 'photo'];
const dhImgStr = v => {
  if (typeof v === 'string') return v.trim();
  if (Array.isArray(v)) { for (const e of v) { const r = dhImgStr(e); if (r) return r; } return ''; }
  if (isObj(v)) return dhImgStr(v.url ?? v.src ?? v.path ?? v.large ?? v.original ?? v.medium ?? v.small);
  return '';
};
const dhAbs = v => { const t = String(v || '').trim(); if (!t || /^data:/i.test(t)) return ''; if (t.startsWith('//')) return 'https:' + t; return /^https?:\/\//i.test(t) ? t.replace(/^http:/i, 'https:') : ''; };
function dhPoster(x) {
  for (const o of [x, x?.images, x?.series, x?.data]) {
    if (!isObj(o)) continue;
    for (const k of DH_POSTER_KEYS) { const v = dhAbs(dhImgStr(o[k])); if (v) return v; }
  }
  return '';
}
const dhItem = x => {
  if (!isObj(x)) return null;
  const slug = dhSeriesSlug(x), title = dhClean(dhStr(x, ['title', 'name', 'judul']));
  if (!slug || !title) return null;
  return { id_movie: 'dh-' + slug, title, image_poster: dhPoster(x), status: dhStr(x, ['status']), type: dhStr(x, ['type']) || 'Donghua' };
};
const dhItems = list => { const seen = new Set(); return (Array.isArray(list) ? list : []).map(dhItem).filter(m => m && !seen.has(m.id_movie) && seen.add(m.id_movie)); };
const looksItems = a => Array.isArray(a) && a.some(x => dhItem(x));
const DH_SECTION = [[/latest|release|update|terbaru|new/i, 'Rilis terbaru'], [/complet|tamat|finish|selesai/i, 'Tamat'], [/popular|populer|trending|hot/i, 'Populer'], [/recommend|rekomen/i, 'Rekomendasi'], [/slider|featured|banner/i, 'Unggulan'], [/ongoing|berjalan/i, 'Ongoing'], [/movie|film/i, 'Movie']];
const dhSectionName = k => (DH_SECTION.find(([re]) => re.test(k)) || [])[1] || String(k).replace(/[_-]+/g, ' ').replace(/^\w/, c => c.toUpperCase());
// Semua daftar donghua di respons (bernama), untuk beranda.
function dhSections(o, name = '', depth = 0, out = [], looks = looksItems) {
  if (Array.isArray(o)) { if (looks(o)) out.push([name || 'latest_release', o]); return out; }
  if (!isObj(o) || depth > 3) return out;
  for (const [k, v] of Object.entries(o)) { if (/^(ads?|pagination|meta|status|creator)$/i.test(k)) continue; dhSections(v, k, depth + 1, out, looks); }
  return out;
}
// Satu daftar donghua (series, search, jadwal). `prefer` = kunci yang diutamakan bila ada.
function dhFindList(b, prefer = '') {
  const d = dhData(b);
  if (prefer && isObj(d) && looksItems(d[prefer])) return d[prefer];
  return (dhSections(d)[0] || [])[1] || [];
}
function dhHasNext(b, count, page) {
  for (const o of [b?.pagination, dhData(b)?.pagination, b?.meta, b]) {
    if (!isObj(o)) continue;
    for (const k of ['hasNextPage', 'has_next_page', 'hasNext', 'has_next', 'next']) if (typeof o[k] === 'boolean') return o[k];
    const last = Number(o.last_visible_page ?? o.totalPages ?? o.total_pages ?? o.lastPage ?? o.last_page ?? o.pages), cur = Number(o.current_page ?? o.currentPage ?? o.page ?? page);
    if (last > 0) return cur < last;
    if (typeof o.next_page === 'number' || (typeof o.next_page === 'string' && o.next_page)) return true;
  }
  return count > 0;
}
// Nomor episode dari satu entri (objek / angka / teks).
const dhNum = v => { const n = Number(String(v).replace(',', '.')); return Number.isFinite(n) && n >= 0 && n < 10000 ? String(n) : ''; };
function dhEpNum(x) {
  if (typeof x === 'number' || (typeof x === 'string' && /^\s*\d+(?:[.,]\d+)?\s*$/.test(x))) return dhNum(x);
  if (!isObj(x)) return '';
  for (const k of ['number', 'episode_number', 'episodeNumber', 'ep', 'eps', 'num', 'episode', 'no']) {
    const v = x[k]; if ((typeof v === 'number' || (typeof v === 'string' && /^\s*\d+(?:[.,]\d+)?\s*$/.test(v)))) return dhNum(v);
  }
  for (const t of [x.episode, x.title, x.name, x.label, x.slug, dhUrlSlug(x.url || x.link)]) {
    const m = String(t || '').match(/(?:episode|eps?)[\s._-]*(\d+(?:[.,]\d+)?)/i); if (m) return dhNum(m[1]);
  }
  const m = String(x.slug || '').match(/-(\d+)$/); return m ? dhNum(m[1]) : '';
}
const dhEpId = (slug, num) => { const [a, b] = String(num).split('.'); return 'dh-' + slug + '_e' + a + (b ? '-' + b.slice(0, 2) : ''); };
function dhRef(id) {
  const s = String(id).slice(3);
  let m = s.match(/^([a-zA-Z0-9-]{1,85})_e(\d{1,4})(?:-(\d{1,2}))?$/);
  if (m) return { slug: m[1], ep: dhNum(m[3] ? m[2] + '.' + m[3] : m[2]) };
  m = s.match(/^(.+?)-episode-(\d{1,4})(?:-(\d{1,2}))?(?:-|$)/i); // id lama
  if (m && dhSlugOk(m[1])) return { slug: m[1], ep: dhNum(m[3] ? m[2] + '.' + m[3] : m[2]) };
  return { slug: s, ep: '' };
}
function dhFindEpisodes(o, depth = 0) {
  if (!o || typeof o !== 'object' || depth > 3) return null;
  if (Array.isArray(o)) return o.length && o.some(e => dhEpNum(e)) ? o : null;
  for (const pass of [true, false]) for (const [k, v] of Object.entries(o)) {
    if (pass !== /episode|eps|chapter/i.test(k)) continue;
    const r = dhFindEpisodes(v, depth + 1); if (r) return r;
  }
  return null;
}
// Daftar episode mentah (tanpa syarat bernomor): dipakai untuk movie / OVA yang entrinya tidak punya nomor episode.
function dhRawEpisodes(o, depth = 0, keyOk = false) {
  if (!o || typeof o !== 'object' || depth > 3) return null;
  if (Array.isArray(o)) return keyOk && o.length && o.every(isObj) && o.some(e => dhStr(e, ['slug', 'url', 'link', 'title', 'name', 'episode'])) ? o : null; // hanya di bawah kunci bernama episode (bukan daftar terkait)
  for (const [k, v] of Object.entries(o)) { const r = dhRawEpisodes(v, depth + 1, /episode|eps/i.test(k)); if (r) return r; }
  return null;
}
const DH_SINGLE = /movie|film|ova|ona|special/i; // jenis yang biasanya satu tayangan tanpa nomor episode
const DH_EPSLUG = new Map(); // "seri:nomor" -> slug tayangan sendiri (movie yang slug-nya beda dari slug seri)
const dhSynopsis = syn => Array.isArray(syn) ? syn.filter(x => typeof x === 'string').join('\n\n') : typeof syn === 'string' ? syn : Array.isArray(syn?.paragraphs) ? syn.paragraphs.filter(x => typeof x === 'string').join('\n\n') : '';
// Jumlah episode dari berbagai nama kolom (angka, atau teks seperti "12" / "12/24" / "Episode 12").
const DH_COUNT_KEYS = ['total_episodes', 'totalEpisodes', 'episodes_count', 'episode_count', 'episodeCount', 'total_episode', 'totalEpisode', 'jumlah_episode', 'eps_total', 'episodes_total', 'total_eps'];
const DH_LATEST_KEYS = ['latest_episode', 'latestEpisode', 'last_episode', 'lastEpisode', 'newest_episode', 'current_episode', 'currentEpisode', 'episode_terbaru'];
const dhCountOf = v => {
  const nums = (String(v ?? '').match(/\d{1,4}(?:[.,]\d+)?/g) || []).map(x => Math.floor(Number(x.replace(',', '.')))).filter(n => n > 0 && n <= 2000);
  return nums.length ? Math.max(...nums) : 0;
};
function dhTotal(root, d) {
  for (const o of [d, root, root.info, root.stats, root.detail, root.details]) {
    if (!isObj(o)) continue;
    for (const k of DH_COUNT_KEYS) { const n = dhCountOf(o[k]); if (n) return n; }
    for (const k of ['episodes', 'episode', 'eps']) { const v = o[k]; if (typeof v === 'number' || (typeof v === 'string' && /^\s*(?:episode\s*)?\d{1,4}\s*(?:\/\s*\d{1,4})?\s*$/i.test(v))) { const n = dhCountOf(v); if (n) return n; } }
    for (const k of DH_LATEST_KEYS) { const n = Math.floor(Number(dhEpNum(o[k]))); if (n > 0 && n <= 2000) return n; }
  }
  return 0;
}
// Satu respons detail -> info seri + episode (nomor unik, urutan dari sumber). Murni: tidak memanggil jaringan.
function dhParse(b, slug) {
  const r = dhData(b), root = isObj(r) ? r : {}, d = isObj(root.donghua_details) ? root.donghua_details : isObj(root.details) ? root.details : isObj(root.info) ? root.info : root;
  const pick = keys => dhStr(d, keys) || dhStr(root, keys);
  const seen = new Set(), episodes = [];
  for (const e of dhFindEpisodes(root) || []) { const n = dhEpNum(e); if (n && !seen.has(n)) { seen.add(n); episodes.push({ id_episode: dhEpId(slug, n), number: n }); } }
  if (!episodes.length) { // hanya jumlah (atau nomor episode terbaru) yang diberikan
    const total = dhTotal(root, d);
    for (let i = 1; i <= Math.min(total, 2000); i++) episodes.push({ id_episode: dhEpId(slug, String(i)), number: String(i) });
  }
  const type = pick(['type']) || 'Donghua', title = dhClean(pick(['title', 'name', 'judul']) || slug.replace(/-/g, ' '));
  if (!episodes.length) {
    // Movie / OVA: entri daftar tidak punya nomor (atau daftarnya kosong). Diberi nomor urut 1..n; movie tanpa daftar sama sekali jadi satu tayangan.
    const raw = dhRawEpisodes(root) || [];
    raw.slice(0, 50).forEach((e, i) => {
      const own = dhSeriesSlug(e) || dhUrlSlug(dhStr(e, ['url', 'link', 'href'])); if (own && own !== slug && dhSlugOk(own)) DH_EPSLUG.set(slug + ':' + (i + 1), own);
      episodes.push({ id_episode: dhEpId(slug, String(i + 1)), number: String(i + 1) });
    });
    if (!episodes.length && (DH_SINGLE.test(type) || /\bmovie\b/i.test(title) || /\bmovie\b/i.test(slug))) episodes.push({ id_episode: dhEpId(slug, '1'), number: '1' });
    if (DH_EPSLUG.size > 400) DH_EPSLUG.delete(DH_EPSLUG.keys().next().value);
  }
  return { slug, title, poster: dhAbs(pick(['poster', 'image', 'thumbnail', 'cover'])) || dhPoster(d) || dhPoster(root), type,
    year: pick(['released', 'year', 'season', 'release_date', 'aired']), status: pick(['status']), studio: pick(['studio', 'studios']), score: pick(['rating', 'score']),
    synopsis: dhSynopsis(d.synopsis ?? root.synopsis ?? d.description ?? root.description ?? d.sinopsis ?? root.sinopsis ?? d.overview ?? ''), episodes };
}
// Judul dianggap sama kalau kata-katanya (tanpa kata hiasan) hampir identik dan angka musim / bagian-nya persis sama.
const NOISE = new Set(['sub', 'indo', 'subtitle', 'indonesia', 'donghua', 'anime', 'tv']);
function sameTitle(x, y) {
  const tk = t => normTitle(t).replace(/([a-z])\s(\d)/g, '$1$2').split(' ').filter(w => w && !NOISE.has(w)), A = tk(x), B = tk(y);
  if (!A.length || !B.length) return false;
  const nA = A.filter(w => /\d/.test(w)).join(), nB = B.filter(w => /\d/.test(w)).join();
  if (nA !== nB) return false;
  const sa = new Set(A), sb = new Set(B), inter = [...sa].filter(w => sb.has(w)).length;
  return inter / (sa.size + sb.size - inter) >= 0.75;
}
const DH_SERIES_CACHE = new Map(); // slug -> { at, v }
// Detail + daftar episode sebuah seri. Anichin sama-sama dicoba: sumber pertama yang PUNYA episode dipakai
// (sebelumnya sumber pertama yang membalas dipakai walau daftarnya kosong). Masih kosong -> cari judul yang sama di kedua sumber,
// lalu terakhir mencoba memutar episode 1 langsung supaya seri tidak jadi jalan buntu.
async function dhSeries(slug) {
  const hit = DH_SERIES_CACHE.get(slug);
  if (hit && Date.now() - hit.at < (hit.v.episodes.length ? 12e4 : 2e4)) return hit.v;
  const v = await dhSeriesLoad(slug);
  DH_SERIES_CACHE.set(slug, { at: Date.now(), v });
  if (DH_SERIES_CACHE.size > 120) DH_SERIES_CACHE.delete(DH_SERIES_CACHE.keys().next().value);
  return v;
}
async function dhSeriesLoad(slug) {
  let meta = null, first = null, found = null;
  try {
    meta = dhParse(await dhGet('detail', { slug }), slug);
    if (meta.episodes.length) found = meta;
  } catch (e) { first = e; }
  if (!meta) {
    const hitItem = dhItems(dhFindList(await dhGet('search', { query: slug.replace(/-/g, ' ') }).catch(() => null)))[0];
    if (!hitItem || hitItem.id_movie.slice(3) === slug) throw first || err('Donghua tidak ditemukan di Anichin', 404);
    const alt = hitItem.id_movie.slice(3);
    meta = dhParse(await dhGet('detail', { slug: alt }), alt);
    if (meta.episodes.length) found = meta;
  }
  if (found) return found;
  // Cari slug alternatif dengan judul sama, hanya melalui Anichin.
  try {
    const q = meta.title.slice(0, 120), result = await dhGet('search', { query: q });
    const seenSlug = new Set([slug]);
    for (const m of dhItems(dhFindList(result))) {
      const alt = m.id_movie.slice(3);
      if (seenSlug.has(alt) || !sameTitle(m.title, meta.title)) continue;
      seenSlug.add(alt);
      try {
        const candidate = dhParse(await dhGet('detail', { slug: alt }), alt);
        if (candidate.episodes.length) return { ...candidate, title: meta.title || candidate.title, poster: meta.poster || candidate.poster, type: meta.type || candidate.type, year: meta.year || candidate.year, status: meta.status || candidate.status, studio: meta.studio || candidate.studio, score: meta.score || candidate.score, synopsis: meta.synopsis || candidate.synopsis };
      } catch (e) { if (e.status === 429 || e.status === 500) throw e; }
      if (seenSlug.size > 4) break;
    }
  } catch (e) { if (e.status === 429 || e.status === 500) throw e; }
  // Episode 1 bisa tersedia meski endpoint detail belum mengembalikan daftar episode.
  try {
    const d = dhData(await dhGet('episode', { slug, episode: '1' }));
    if (isObj(d) && await playables(d, meta.title, 'E1')) return { ...meta, episodes: [{ id_episode: dhEpId(slug, '1'), number: '1' }] };
  } catch (e) { if (e.status === 429 || e.status === 500) throw e; }
  return meta;
}
async function dhDetail(id) {
  const d = await dhSeries(dhRef(id).slug);
  return { movie: { id_movie: id, title: d.title, image_poster: d.poster, status: d.status, type: d.type, year: d.year, synopsis: d.synopsis, studio: d.studio, score: d.score } };
}
async function dhEpisodes(id) { return { episode: (await dhSeries(dhRef(id).slug)).episodes }; }
// Semua URL https dari satu bagian respons (embed / iframe / daftar server). Bagian "download" dilewati.
function dhUrls(o, out = [], name = '', depth = 0) {
  if (depth > 5 || out.length > 80) return out;
  if (typeof o === 'string') {
    const m = o.match(/src=["']([^"']+)["']/i), u = httpsUrl(m ? m[1] : o.trim());
    if (u) out.push({ name: name.trim(), url: u });
  } else if (Array.isArray(o)) for (const v of o) dhUrls(v, out, name, depth + 1);
  else if (isObj(o)) {
    const label = dhStr(o, ['name', 'server', 'title', 'label', 'provider']) || name;
    for (const [k, v] of Object.entries(o)) { if (/download|mirror|^dl/i.test(k)) continue; dhUrls(v, out, typeof v === 'string' && /^(?:name|server|title|label|provider)$/i.test(k) ? name : label, depth + 1); }
  }
  return out;
}
function dhDownloads(o, key = '', out = [], depth = 0) {
  if (depth > 5 || out.length >= 60) return out;
  if (typeof o === 'string') { const url = httpsUrl(o.trim()); if (url) out.push({ name: 'Unduh', quality: key.match(/\d{3,4}p|4k/i)?.[0] || '', url }); }
  else if (Array.isArray(o)) for (const v of o) dhDownloads(isObj(v) ? { ...v } : v, key, out, depth + 1);
  else if (isObj(o)) for (const [k, v] of Object.entries(o)) dhDownloads(v, `${key} ${dhStr(o, ['quality', 'resolution', 'name', 'title'])} ${k}`, out, depth + 1);
  return out;
}
// Dari satu respons stream (donghua / Drakor): OK.ru diurai menjadi file mp4 per kualitas (lib/okru.mjs) dan disalurkan lewat /api/aio/media
// (bertanda tangan, mendukung Range), karena tautan OK.ru terikat ke IP server. Kalau OK.ru tidak mau diurai, embed OK.ru dipakai apa adanya.
// Tanpa OK.ru: embed https lain (atau file langsung mp4/m3u8) ditampilkan sebagai server. Tidak ada server sama sekali -> null.
const LK_HLS = /m3u8|\bhls\b|manifest|playlist/i; // tautan HLS tanpa ekstensi .m3u8 (mis. lewat proxy)
const isImg = u => /\.(jpe?g|png|webp|gif|svg)(\?|$)/i.test(u);
// Pembaca URL khusus Drakor: respons stream bisa memuat tautan yang BUKAN pemutar (trailer YouTube, poster, drama terkait).
// Kalau ikut jadi "server", tautan sampah itu bisa terpilih pertama dan iframe-nya tidak pernah jalan. Di sini dibuang, dan yang bernama player / embed / iframe / server didahulukan.
const LK_SKIP_KEY = /download|mirror|^dl|poster|image|img|thumb|cover|trailer|related|recommend|similar|screenshot|subtitle|caption|backdrop|banner|logo|episodes?$/i;
const IX_SUB = /\.(?:vtt|srt|ass|ssa)(?:\?|$)/i;
const LK_SKIP_HOST = /(?:^|\.)(?:youtube\.com|youtu\.be|youtube-nocookie\.com|imdb\.com|themoviedb\.org|facebook\.com|twitter\.com|x\.com|instagram\.com|t\.me|telegram\.me|wa\.me)$/i;
// Tautan http:// dinaikkan ke https:// (halaman https memblokir video http).
const httpsUp = v => httpsUrl(String(v).trim().replace(/^http:\/\//i, 'https://'));
function lkUrls(root, out = [], key = '', depth = 0, off = false) {
  if (depth > 6 || out.length > 80) return out;
  if (typeof root === 'string') {
    const m = root.match(/src=[\"']([^\"']+)[\"']/i), u = httpsUp(m ? m[1] : root.trim());
    if (u) { let host = ''; try { host = new URL(u).hostname; } catch { /* abaikan */ } if (host && !LK_SKIP_HOST.test(host) && !IX_SUB.test(u)) out.push({ name: key.trim(), url: u, off }); }
  } else if (Array.isArray(root)) for (const v of root) lkUrls(v, out, key, depth + 1, off);
  else if (isObj(root)) {
    const label = dhStr(root, ['server', 'name', 'provider', 'label', 'title']) || key, dead = off || root.active === false;
    for (const [k, v] of Object.entries(root)) { if (LK_SKIP_KEY.test(k)) continue; lkUrls(v, out, typeof v === 'string' && /^(?:name|server|title|label|provider)$/i.test(k) ? key : /^\d{3,4}p$/i.test(k) ? (label ? label + ' ' : '') + k : label || k, depth + 1, dead); }
  }
  if (depth === 0) {
    const good = x => /player|embed|iframe|stream|server|p2p|cast|hydrax|turbo|short|dood|filemoon|streamwish|vidhide/i.test(x.name + ' ' + x.url);
    const keep = out;
    // Server yang ditandai active:false dipindah ke belakang (tetap bisa dipilih), pemutar bernama jelas didahulukan.
    keep.sort((a, b) => (Number(!!a.off) - Number(!!b.off)) || (Number(good(b)) - Number(good(a))));
    return keep;
  }
  return out;
}
async function playables(root, baseName, fileTag, urlsOf = dhUrls) {
  const urls = urlsOf(root), embeds = [];
  for (const x of urls) { const oid = okId(x.url); if (oid && !embeds.includes(oid)) embeds.push(oid); }
  const others = urls.filter(x => !okId(x.url) && !isImg(x.url) && !/\bdns\b/i.test(x.name)).filter((x, i, a) => a.findIndex(y => y.url === x.url) === i).slice(0, 8);
  if (!embeds.length && !others.length) return null;
  let res = null;
  for (const oid of embeds) { const r = await resolveOk(oid); if (r.videos.length) { res = r; break; } }
  const base = (baseName || res?.title || 'video').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'video';
  let all = [], downloads = [];
  const otherAll = others.map(x => ({ name: x.name || 'Server', quality: (qNum(x.url) || qNum(x.name)) ? (qNum(x.url) || qNum(x.name)) + 'p' : 'Embed', type: /\.(mp4|webm|m3u8)(\?|$)/i.test(x.url) || LK_HLS.test(x.name + ' ' + x.url) ? 'direct' : 'semi', hls: /\.m3u8(\?|$)/i.test(x.url) || LK_HLS.test(x.name + ' ' + x.url), url: x.url }));
  if (embeds.length) {
    if (res) {
      const sizes = await Promise.all(res.videos.map(v => fileSize(v.url)));
      all = res.videos.map(v => ({ name: 'OK.ru', quality: v.quality, type: 'direct', url: signMedia(v.url, 'v', '') }));
      downloads = res.videos.map((v, i) => ({ name: 'OK.ru', quality: v.quality, size: sizes[i] || undefined, url: signMedia(v.url, 'v', '') + '&dl=' + encodeURIComponent(`${base}-${fileTag}-${v.quality}.mp4`) }));
      all.push({ name: 'OK.ru', quality: 'Embed', type: 'semi', url: 'https://ok.ru/videoembed/' + embeds[0] });
    } else all = [{ name: 'OK.ru', quality: 'Embed', type: 'semi', url: 'https://ok.ru/videoembed/' + embeds[0] }];
    // Server lain ikut disediakan sebagai cadangan: kalau OK.ru gagal diurai / diblokir, episode tetap bisa diputar dari server lain.
    all.push(...otherAll);
  } else all = others.map(x => ({ name: x.name || 'Server', quality: (qNum(x.url) || qNum(x.name)) ? (qNum(x.url) || qNum(x.name)) + 'p' : 'Embed', type: /\.(mp4|webm|m3u8)(\?|$)/i.test(x.url) || LK_HLS.test(x.name + ' ' + x.url) ? 'direct' : 'semi', hls: /\.m3u8(\?|$)/i.test(x.url) || LK_HLS.test(x.name + ' ' + x.url), url: x.url }));
  if (!downloads.length && isObj(root)) downloads = dhDownloads(Object.fromEntries(Object.entries(root).filter(([k]) => /download|mirror/i.test(k))));
  return { all, downloads };
}
const streamShape = (episode, next, p) => ({ episode, next, all: p.all, servers: p.all.filter(x => x.type === 'semi').map(x => ({ name: x.name, quality: x.quality, embed: x.url })), downloads: p.downloads });
async function dhStream(id) {
  const ref = dhRef(id);
  if (!ref.ep) throw err('Episode tidak valid', 400);
  const eps = await dhSeries(ref.slug).catch(() => null);
  // Movie / OVA (satu tayangan): nama episode di sumber bisa beda, jadi dicoba beberapa bentuk permintaan.
  const single = !!eps && eps.episodes.length <= 1;
  const own = DH_EPSLUG.get(ref.slug + ':' + ref.ep);
  const tries = [{ slug: ref.slug, episode: ref.ep }];
  if (single || own) {
    if (own) tries.push({ slug: own }, { slug: own, episode: ref.ep });
    tries.push({ slug: ref.slug }, { slug: ref.slug + '-subtitle-indonesia' });
  } else tries.push({ slug: ref.slug + '-subtitle-indonesia', episode: ref.ep }, { slug: ref.slug + '-episode-' + ref.ep + '-subtitle-indonesia' });
  let root = null, play = null, lastErr = null;
  outer: for (const t of tries) {
    let b;
    try { b = await dhGet('episode', t); }
    catch (e) { lastErr = e; continue; } // sumber ini gagal (termasuk 429/500): coba permintaan / sumber berikutnya
    const d = dhData(b), r = isObj(d) ? d : {};
    const got = await playables(r, eps?.title, 'E' + ref.ep);
    if (got) { root = r; play = got; break outer; }
    lastErr = err('Episode ini belum punya server', 404);
  }
  if (!play) throw lastErr || err('Episode ini belum punya server', 404);
  const nextN = eps ? eps.episodes.map(e => Number(e.number)).filter(n => n > Number(ref.ep)).sort((a, c) => a - c)[0] : undefined;
  return streamShape({ id_episode: id, number: ref.ep, title: dhStr(root, ['title', 'episode', 'name']) }, nextN !== undefined ? { id_episode: dhEpId(ref.slug, String(nextN)) } : null, play);
}
// Tab Donghua Anichin. Endpoint yang tersedia: list?type=home&page=. Filter katalog tidak dipanggil karena tidak termasuk API yang diberikan.
const DH_FILTER = /^[a-zA-Z0-9_-]{1,20}$/;
async function donghua({ page, status, type, sub, order, mode }) {
  const p = pg(page), f = { status, type, sub, order };
  for (const v of Object.values(f)) if (v && !DH_FILTER.test(v)) throw err('Filter tidak valid', 400);
  if (mode === 'series' || Object.values(f).some(Boolean)) throw err('Filter katalog belum didukung oleh endpoint Anichin yang tersedia. Gunakan beranda atau pencarian.', 400);
  const b = await dhGet('list', { type: 'home', page: p }), out = {};
  for (const [name, list] of dhSections(dhData(b))) { const key = dhSectionName(name), items = dhItems(list); if (items.length) out[key] = [...(out[key] || []), ...items.filter(x => !(out[key] || []).some(y => y.id_movie === x.id_movie))]; }
  return out;
}
// Pencarian donghua hanya melalui endpoint search Anichin.
async function dhSearch(q) {
  const result = await dhGet('search', { query: q });
  const seen = new Set(), seenTitle = new Set(), out = [];
  for (const m of dhItems(dhFindList(result))) {
    const t = normTitle(m.title);
    if (seen.has(m.id_movie) || (t && seenTitle.has(t))) continue;
    seen.add(m.id_movie); if (t) seenTitle.add(t); out.push(m);
  }
  return out.slice(0, 120);
}
// Jadwal donghua: nama hari Inggris di API (sunday..saturday). Jam tidak dipakai.
const DH_DAYS = { MIN: 'sunday', SEN: 'monday', SEL: 'tuesday', RAB: 'wednesday', KAM: 'thursday', JUM: 'friday', SAB: 'saturday' };
async function dhSchedule(dayKey) {
  const day = DH_DAYS[dayKey.slice(0, 3).toUpperCase()];
  if (!day) return [];
  return dhItems(dhFindList(await dhGet('schedule', { day }), day)).map(m => ({ ...m, time: '', matched: true, donghua: true }));
}

// ---- DRAKOR (drama Korea lewat api.theresav.eu/api/drama/drakorku) ----
// Endpoint: tv (daftar drama), latest (terbaru), search?query=, detail?id=, category?category=, stream?id=&episode=&quality=.
// Kunci: env APIKEY_THERESAV, dikirim lewat header x-apikey dan hanya di server (tidak pernah dikirim ke browser).
// id aplikasi: drama "dk-<id>", episode "dk-<id>_e<nomor>". Bentuk respons upstream tidak terdokumentasi, jadi semua pembaca membaca longgar.
const DK = (process.env.DRAKOR_API_URL || 'https://api.theresav.eu/api/drama/drakorku').replace(/\/$/, '');
const dkOrigin = new URL(DK).origin;
const DK_NOCACHE = new Set(['stream']);
async function dkGet(path, params = {}) {
  const key = (process.env.APIKEY_THERESAV || '').trim();
  if (!key) throw err('APIKEY_THERESAV belum diatur pada environment server.', 500);
  const u = new URL(DK + '/' + path);
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') u.searchParams.set(k, String(v));
  const ck = 'dk:' + u.pathname + u.search;
  const cacheable = !DK_NOCACHE.has(path), hit = cacheable && DH_CACHE.get(ck);
  if (hit && Date.now() - hit.at < 6e4) return hit.b;
  const r = await fetch(u, { headers: { Accept: 'application/json', 'x-apikey': key }, cache: 'no-store', signal: AbortSignal.timeout(25000) });
  const b = await r.json().catch(() => null);
  if (!r.ok || !b || typeof b !== 'object' || b.status === 'error' || b.success === false || b.status === false || b.error) {
    const e = err('Sumber tidak tersedia', r.status === 404 ? 404 : r.status === 429 ? 429 : 502);
    e.detail = `upstream ${r.status}${b && typeof b === 'object' ? ' [' + Object.keys(b).slice(0, 8).join(',') + '] ' + String(b.message || b.error || b.msg || '').slice(0, 120) : ''}`; // tanpa URL / kunci
    throw e;
  }
  if (cacheable) { DH_CACHE.set(ck, { at: Date.now(), b }); if (DH_CACHE.size > 160) DH_CACHE.delete(DH_CACHE.keys().next().value); }
  return b;
}
const isDk = id => /^dk-/.test(String(id || ''));
const dkIdOk = v => typeof v === 'string' && /^[a-zA-Z0-9_-]{1,90}$/.test(v);
// Judul episode "Notes of DNA Appraiser Eps 48 (END)" -> nama drama; "Sub Indo" dibuang.
const dkClean = t => String(t || '').replace(/<[^>]*>/g, ' ').replace(/\s+eps?\.?\s*\d+.*$/i, '').replace(/\s+(?:sub(?:title)?\s+indo(?:nesia)?)\b.*$/i, '').replace(/\s+/g, ' ').trim().slice(0, 200);
// Sinopsis datang sebagai HTML (<p>, <br>, &amp;): diubah jadi teks biasa.
const dkText = h => String(h || '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>/gi, '\n\n').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&amp;/g, '&').replace(/\r/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, 4000);
// Upstream: /latest, /search, /category berisi RECORD EPISODE (id = id video, catId = id drama). /stream memakai catId sebagai id.
// Jadi id drama di aplikasi = catId, dan satu drama dari banyak episode dibuang duplikatnya.
function dkId(x) {
  const own = dhStr(x, ['catId', 'cat_id', 'categoryId', 'category_id', 'id', 'drama_id', 'dramaId', 'slug']) || dhUrlSlug(dhStr(x, ['url', 'link', 'href']));
  return dkIdOk(own) ? own : '';
}
// "dk-440" / "dk-440_e4" -> drama 440 (episode 4). "dk-tv13" -> siaran TV live nomor 13.
function dkRef(id) {
  const rest = String(id).slice(3), tv = rest.match(/^tv(\d{1,6})$/);
  if (tv) return { live: true, id: tv[1], ep: 1 };
  const m = rest.match(/^(.+?)_e(\d{1,4})$/), rid = m ? m[1] : rest;
  if (!dkIdOk(rid)) throw err('ID drama tidak valid', 400);
  return { live: false, id: rid, ep: m ? Number(m[2]) : 0 };
}
// Poster: nama kolom bermacam-macam; hanya URL https yang dipakai (nama berkas telanjang seperti "livestrem.jpg" diabaikan).
const DK_POSTER_KEYS = ['thumbnail', 'poster', 'poster_url', 'posterUrl', 'poster_path', 'image', 'image_url', 'imageUrl', 'thumbnail_url', 'thumb', 'cover', 'cover_url', 'coverUrl', 'img', 'picture', 'photo', 'landscape', 'backdrop', 'banner'];
const dkImgStr = v => {
  if (typeof v === 'string') return v.trim();
  if (Array.isArray(v)) return dkImgStr(v[0]);
  if (isObj(v)) return dkImgStr(v.url ?? v.src ?? v.path ?? v.large ?? v.medium ?? v.original ?? v.small);
  return '';
};
const dkAbs = v => { const s = String(v || '').trim(); if (!s) return ''; if (s.startsWith('//')) return 'https:' + s; if (s.startsWith('/')) return dkOrigin + s; return /^https?:\/\//i.test(s) ? s.replace(/^http:/i, 'https:') : ''; };
function dkPoster(x) {
  for (const k of DK_POSTER_KEYS) { const v = dkAbs(dkImgStr(x?.[k])); if (v) return v; }
  if (isObj(x?.images)) for (const k of DK_POSTER_KEYS) { const v = dkAbs(dkImgStr(x.images[k])); if (v) return v; }
  return '';
}
const dkList = v => Array.isArray(v) ? v : typeof v === 'string' ? v.split(/[,|;]+/) : isObj(v) ? [v] : [];
const dkNames = v => dkList(v).map(g => typeof g === 'string' ? g.trim() : dhStr(g, ['name', 'title', 'genre', 'category', 'label', 'text', 'slug'])).filter(Boolean).slice(0, 12);
const dkYearOf = x => (dhStr(x, ['year', 'tahun', 'release_year', 'released', 'release_date', 'air_date', 'aired']).match(/((?:19|20)\d{2})/) || [])[1] || '';
const DK_COUNT = new Map(); // id drama -> jumlah episode (videoCount), diisi dari daftar / detail
const dkCountOf = x => { const n = Number(dhStr(x, ['videoCount', 'video_count', 'total_episodes', 'totalEpisodes', 'episode_count'])); return Number.isInteger(n) && n > 0 && n <= 1000 ? n : 0; };
const dkItem = x => {
  if (!isObj(x)) return null;
  const id = dkId(x), title = dkClean(dhStr(x, ['categoryName', 'series', 'title', 'name', 'judul']));
  if (!id || !title) return null;
  const n = dkCountOf(x); if (n) { DK_COUNT.set(id, Math.max(DK_COUNT.get(id) || 0, n)); if (DK_COUNT.size > 600) DK_COUNT.delete(DK_COUNT.keys().next().value); }
  return { id_movie: 'dk-' + id, title, image_poster: dkPoster(x), type: 'Drakor', status: dhStr(x, ['status', 'quality']), year: dkYearOf(x),
    score: dhStr(x, ['rating', 'score', 'vote_average', 'imdb']), genres: dkNames(x.genre ?? x.genres ?? x.categories) };
};
const dkItems = list => { const seen = new Set(); return (Array.isArray(list) ? list : []).map(dkItem).filter(m => m && !seen.has(m.id_movie) && seen.add(m.id_movie)); };
const dkLooks = a => Array.isArray(a) && a.some(x => dkItem(x));
const dkFindList = b => (dhSections(dhData(b), '', 0, [], dkLooks)[0] || [])[1] || [];
// /tv = siaran TV live (bukan drama): { id, name, url (m3u8), description }.
const dkTvList = b => { const d = dhData(b); return (Array.isArray(d) ? d : Object.values(isObj(d) ? d : {}).find(Array.isArray) || []).filter(x => isObj(x)); };
const dkTvItem = x => {
  const id = dhStr(x, ['id']), title = dkClean(dhStr(x, ['name', 'title'])), url = httpsUp(dhStr(x, ['url', 'link']));
  return dkIdOk(id) && title && url ? { id_movie: 'dk-tv' + id, title, image_poster: dkPoster(x), type: 'TV Live', status: 'Live', year: '', score: '', genres: [] } : null;
};
const dkTvItems = b => dkTvList(b).map(dkTvItem).filter(Boolean);
// Beberapa upstream mengabaikan ?page=: kalau halaman >1 isinya sama dengan halaman 1, dianggap sudah habis (tidak mengulang daftar yang sama).
const DK_FIRST = new Map();
function dkPaged(key, movie, b, page) {
  const first = movie[0]?.id_movie || '';
  if (page === 1) { DK_FIRST.set(key, first); if (DK_FIRST.size > 200) DK_FIRST.delete(DK_FIRST.keys().next().value); }
  else if (!first || DK_FIRST.get(key) === first) return { movie: [], page, hasNext: false };
  return { movie, page, hasNext: dhHasNext(b, movie.length, page) };
}
const DK_CATEGORIES = ['Romance', 'Action', 'Comedy', 'Drama', 'Fantasy', 'Thriller', 'Mystery', 'Crime', 'Horror', 'Medical', 'Historical', 'Melodrama', 'School', 'Family', 'Youth', 'Psychological', 'Sci-Fi'];
const DK_VALUE = /^[\p{L}\p{N} &'.:-]{1,40}$/u;
// Beranda: terbaru (+ TV live + beberapa kategori kalau full). Satu sumber gagal tidak menggagalkan yang lain.
async function dkHomeSections(full = true) {
  const jobs = [['Drakor Terbaru', () => dkGet('latest').then(b => dkItems(dkFindList(b)))],
    ...(full ? [['Drakor TV Live', () => dkGet('tv').then(dkTvItems)], ...['Romance', 'Action', 'Comedy', 'Fantasy'].map(c => ['Drakor ' + c, () => dkGet('category', { category: c }).then(b => dkItems(dkFindList(b)))])] : [])];
  const res = await Promise.allSettled(jobs.map(([, run]) => run()));
  if (res.every(r => r.status === 'rejected')) throw res[0].reason;
  const out = {};
  res.forEach((r, i) => { if (r.status === 'fulfilled' && r.value.length) out[jobs[i][0]] = r.value.slice(0, 30); });
  return out;
}
async function dkSearch(q, page = 1) {
  const b = await dkGet('search', { query: q, page });
  return dkPaged('search:' + q, dkItems(dkFindList(b)), b, page);
}
// Katalog tab Drakor: tanpa filter = beranda; kind latest = daftar terbaru berhalaman; kind tv = TV live; category = per kategori; q = pencarian.
async function drakor({ page, kind, category, q }) {
  const p = pg(page);
  if (q) { if (q.length > 120) throw err('Kata kunci tidak valid', 400); return dkSearch(q, p); }
  if (kind) {
    if (kind !== 'tv' && kind !== 'latest') throw err('Jenis tidak valid', 400);
    if (kind === 'tv') return { movie: p > 1 ? [] : dkTvItems(await dkGet('tv')), page: p, hasNext: false };
    const b = await dkGet('latest', { page: p });
    return dkPaged('latest', dkItems(dkFindList(b)), b, p);
  }
  if (category) {
    if (!DK_VALUE.test(category)) throw err('Kategori tidak valid', 400);
    const b = await dkGet('category', { category, page: p });
    return dkPaged('cat:' + category.toLowerCase(), dkItems(dkFindList(b)), b, p);
  }
  return dkHomeSections(true);
}
// Daftar kategori: dikumpulkan dari genre di daftar terbaru (bila ada), dilengkapi daftar umum.
const drakorgenres = async () => {
  const seen = new Set(), out = [];
  const add = g => { const k = g.toLowerCase(); if (g && DK_VALUE.test(g) && !seen.has(k)) { seen.add(k); out.push(g); } };
  DK_CATEGORIES.forEach(add);
  try { for (const it of dkItems(dkFindList(await dkGet('latest')))) it.genres.forEach(add); } catch { /* pakai daftar umum */ }
  return { items: out.slice(0, 60) };
};
// Info drama: /stream (id = catId) memuat judul seri, genre, tahun, rating, status, sinopsis, poster. Kualitas yang tersedia berbeda per drama, jadi sd -> hd -> tanpa parameter.
async function dkStreamRoot(catId, ep, qualities = ['sd', 'hd', '']) {
  let last = null;
  for (const quality of qualities) {
    try { const r = dhData(await dkGet('stream', { id: catId, episode: ep, ...(quality ? { quality } : {}) })); if (isObj(r)) return r; }
    catch (e) { if (e.status === 429 || e.status === 500) throw e; last = e; }
  }
  throw last || err('Drama tidak ditemukan', 404);
}
async function dkDetail(id) {
  const ref = dkRef(id);
  if (ref.live) {
    const x = dkTvList(await dkGet('tv')).find(t => dhStr(t, ['id']) === ref.id);
    if (!x) throw err('Siaran tidak ditemukan', 404);
    return { movie: { id_movie: id, title: dkClean(dhStr(x, ['name', 'title'])), image_poster: dkPoster(x), type: 'TV Live', status: 'Live', synopsis: dhStr(x, ['description']), genres: [] } };
  }
  const r = await dkStreamRoot(ref.id, 1), title = dkClean(dhStr(r, ['series', 'categoryName', 'title']));
  if (!title) throw err('Drama tidak ditemukan', 404);
  return { movie: { id_movie: 'dk-' + ref.id, title, image_poster: dkPoster(r), type: 'Drakor', status: dhStr(r, ['status']), year: dkYearOf(r),
    release_date: dhStr(r, ['date', 'release_date']), synopsis: dkText(r.synopsis ?? r.description ?? ''), studio: dhStr(r, ['network', 'country']),
    score: dhStr(r, ['rating', 'score']), genres: dkNames(r.genre ?? r.genres) } };
}
// Jumlah episode: dari daftar (videoCount), atau dari /stream -> videoId -> /detail (videoCount). Gagal: null.
async function dkCount(catId) {
  if (DK_COUNT.has(catId)) return DK_COUNT.get(catId);
  try {
    const r = await dkStreamRoot(catId, 1);
    let n = dkCountOf(r);
    const vid = dhStr(r, ['videoId', 'video_id']);
    if (!n && vid) n = dkCountOf(dhData(await dkGet('detail', { id: vid })));
    if (n) { DK_COUNT.set(catId, n); return n; }
  } catch (e) { if (e.status === 429 || e.status === 500) throw e; }
  return null;
}
async function dkEpisodes(id) {
  const ref = dkRef(id);
  if (ref.live) return { episode: [{ id_episode: id, number: '1', title: 'Live' }] };
  const n = (await dkCount(ref.id)) || 1;
  return { episode: Array.from({ length: n }, (_, i) => ({ id_episode: `dk-${ref.id}_e${i + 1}`, number: String(i + 1), title: '' })) };
}
// URL video: http:// atau yang memakai port (mis. http://host:28835/x.mp4) tidak bisa diputar langsung di halaman https,
// jadi disalurkan lewat /api/aio/media (bertanda tangan, mendukung Range). Link https biasa dipakai langsung.
const dkPlayUrl = u => { const x = publicHttpUrl(u); if (!x) return ''; return x.protocol === 'https:' && !x.port || /\.m3u8(\?|$)/i.test(x.pathname) ? httpsUp(x.href) : signMedia(x.href, 'v', ''); };
async function dkLive(id, ref) {
  const x = dkTvList(await dkGet('tv')).find(t => dhStr(t, ['id']) === ref.id), url = httpsUp(dhStr(x || {}, ['url', 'link']));
  if (!x || !url) throw err('Siaran tidak ditemukan', 404);
  return { ...streamShape({ id_episode: id, number: '1', title: dkClean(dhStr(x, ['name', 'title'])) }, null, { all: [{ name: 'Live', quality: 'Live', type: 'direct', hls: true, url }], downloads: [] }), subtitles: [] };
}
// Stream: kualitas hd dan sd diminta bersamaan lalu digabung (satu kualitas gagal tidak masalah). Kalau dua-duanya kosong, dicoba tanpa parameter quality.
async function dkStream(id) {
  const ref = dkRef(id);
  if (ref.live) return dkLive(id, ref);
  const ep = ref.ep || 1;
  const attempt = async quality => {
    const r = dhData(await dkGet('stream', { id: ref.id, episode: ep, ...(quality ? { quality } : {}) }));
    const raw = dhStr(r, ['url', 'stream_url', 'streamUrl', 'link', 'video', 'urlHd', 'urlSd']), url = dkPlayUrl(raw);
    if (!url) return null;
    return { r, url, raw, label: (dhStr(r, ['quality']) || quality || 'SD').toUpperCase(), download: dhStr(r, ['downloadUrl', 'download_url']) || raw };
  };
  const [count, ...first] = await Promise.all([dkCount(ref.id).catch(() => null), ...['hd', 'sd'].map(q => attempt(q).catch(e => e))]);
  const fatal = first.find(r => r instanceof Error && (r.status === 429 || r.status === 500)); if (fatal) throw fatal;
  let got = first.filter(r => r && !(r instanceof Error));
  if (!got.length) { try { const r = await attempt(''); if (r) got = [r]; } catch (e) { if (e.status === 429 || e.status === 500) throw e; } }
  if (!got.length) throw first.find(r => r instanceof Error) || err('Episode ini belum punya video', 404);
  const seen = new Set(), all = [], downloads = [];
  got.sort((a, c) => (c.label === 'HD') - (a.label === 'HD'));
  for (const g of got) {
    if (seen.has(g.raw)) continue; seen.add(g.raw);
    all.push({ name: 'Drakor', quality: g.label, type: 'direct', hls: /\.m3u8(\?|$)/i.test(g.raw), url: g.url });
    const dl = publicHttpUrl(g.download), base = dkClean(dhStr(g.r, ['series', 'categoryName', 'title'])).replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'drakor';
    if (dl) downloads.push({ name: 'Drakor', quality: g.label, url: signMedia(dl.href, 'v', '') + '&dl=' + encodeURIComponent(`${base}-E${ep}-${g.label}.mp4`) });
  }
  const nextN = count && ep < count ? ep + 1 : undefined;
  return { ...streamShape({ id_episode: id, number: String(ep), title: dhStr(got[0].r, ['title']) }, nextN ? { id_episode: `dk-${ref.id}_e${nextN}` } : null, { all, downloads }), subtitles: [] };
}

const GENRE_CACHE = new Map();
const COVER_CACHE = new Map();
const nap = ms => new Promise(r => setTimeout(r, ms));
const pg = p => Math.max(1, +p || 1);
const hot = st => async ({ page }) => {
  const d = await api('/3/2/home/hot', { page: 0 }), p = pg(page);
  return { movie: (d?.movie ?? []).filter(x => x.status === st).slice((p - 1) * 60, p * 60) };
};
async function animeHome() {
  const [base, hotD, l0, l1] = await Promise.allSettled([
    api('/data/home/list'), api('/3/2/home/hot', { page: 0 }),
    api('/3/2/explore/movie', { page: 0, sort: 'latest' }), api('/3/2/explore/movie', { page: 1, sort: 'latest' })]);
  const list = r => r.status === 'fulfilled' ? (Array.isArray(r.value) ? r.value : r.value?.movie ?? []) : [];
  const hot = list(hotD), latest = [...list(l0), ...list(l1)];
  const ongoing = hot.filter(x => x.status === 'ONGOING');
  const pool = [...ongoing, ...hot, ...latest];
  const data = base.status === 'fulfilled' ? base.value : null;
  if (hasSections(data)) return topUpHome(data, pool, 12);
  if (!pool.length) throw err('Sumber anime sedang tidak tersedia', base.status === 'rejected' && base.reason?.status ? base.reason.status : 502);
  return { Hot: (ongoing.length >= 12 ? ongoing : hot).slice(0, 24), Terbaru: latest.slice(0, 24) };
}
const R = {
  // Beranda: bagian bawaan sumber (hot, populer, dst.) dilengkapi dari daftar hot + terbaru sampai minimal 12 anime per bagian.
  // Bagian Drakor (terbaru + series) ditambahkan di bawahnya; salah satu sumber gagal tidak menggagalkan beranda.
  home: async () => {
    const [anime, dk] = await Promise.allSettled([animeHome(), dkHomeSections(false)]);
    const dkSec = dk.status === 'fulfilled' ? dk.value : {};
    if (anime.status === 'rejected' && !Object.keys(dkSec).length) throw anime.reason;
    const base = anime.status === 'fulfilled' ? (Array.isArray(anime.value) ? { Anime: anime.value } : anime.value) : {};
    return { ...base, ...dkSec };
  },
  // Jadwal: sumber utama Samehadaku (jam tayang, satu panggilan untuk 7 hari), tiap judul dicocokkan ke katalog sumber streaming
  // supaya kartunya bisa dibuka. Gagal / kosong -> sumber lama.
  schedule: async ({ day }) => {
    const dk = String(day || DAYS[new Date(Date.now() + 7 * 36e5).getUTCDay()]).toUpperCase();
    const [sh, dh] = await Promise.allSettled([scheduleFromSamehadaku(dk).catch(() => []), dhSchedule(dk)]);
    let list = sh.status === 'fulfilled' ? sh.value : [];
    if (!list.length) { // sumber lama (bentuknya bisa array atau {movie:[..]})
      try { const d = await api('/3/2/schedule/data', { day: dk }); list = Array.isArray(d) ? d : Array.isArray(d?.movie) ? d.movie : Array.isArray(d?.data) ? d.data : []; }
      catch (e) { if (dh.status !== 'fulfilled' || !dh.value.length) throw e; }
    }
    // Donghua (tanpa jam) ditaruh setelah anime yang berjam.
    return { movie: [...list, ...(dh.status === 'fulfilled' ? dh.value : [])] };
  },
  // Pencarian gabungan: katalog streaming + Samehadaku. Katalog di atas (langsung bisa ditonton), lalu Samehadaku yang belum ada di katalog.
  search: async ({ q, page }) => {
    if (!q || q.length > 120) throw err('Kata kunci tidak valid', 400);
    const [a, b, c, d] = await Promise.allSettled([
      api('/3/2/explore/movie', { page: pg(page) - 1, sort: 'latest', keyword: q }),
      pg(page) === 1 ? shSearch(q) : Promise.resolve([]),
      pg(page) === 1 ? dhSearch(q) : Promise.resolve([]),
      pg(page) === 1 ? dkSearch(q).then(r => r.movie.slice(0, 40)) : Promise.resolve([])]);
    if ([a, b, c, d].every(x => x.status === 'rejected')) throw a.reason;
    const base = a.status === 'fulfilled' ? (Array.isArray(a.value) ? a.value : a.value?.movie ?? []) : [];
    const have = new Set(base.map(x => normTitle(x?.title || x?.name || x?.judul || x?.movie_title || '')).filter(Boolean));
    const extra = [...(b.status === 'fulfilled' ? b.value : []), ...(c.status === 'fulfilled' ? c.value : []), ...(d.status === 'fulfilled' ? d.value : [])].filter(x => { const t = normTitle(x.title); if (!t || have.has(t)) return false; have.add(t); return true; });
    return { movie: [...base, ...extra] };
  },
  latest: ({ page, genre }) => api('/3/2/explore/movie', { page: pg(page) - 1, sort: 'latest', genre }),
  ongoing: hot('ONGOING'),
  complete: hot('FINISHED'),
  genres: () => api('/3/2/explore/genre'),
  donghua,
  drakor, drakorgenres,
  altep: altEpisodes,
  detail: ({ id }) => isDk(id) ? dkDetail(id) : isDh(id) ? dhDetail(id) : isSh(id) ? shDetail(id) : api(`/3/2/movie/detail/${encodeURIComponent(id)}`),
  episodes: ({ id, page }) => isDk(id) ? (pg(page) > 1 ? { episode: [] } : dkEpisodes(id)) : isDh(id) ? (pg(page) > 1 ? { episode: [] } : dhEpisodes(id)) : isSh(id) ? (pg(page) > 1 ? { episode: [] } : shEpisodes(id)) : api(`/3/2/movie/episode/${encodeURIComponent(id)}`, { page: pg(page) - 1 }),
  jikan: async ({ q }) => {
    if (!q || q.length > 200) throw err('Judul anime tidak valid', 400);
    const r = await fetch('https://api.jikan.moe/v4/anime?' + new URLSearchParams({ q, limit: '5', sfw: 'true' }), {
      headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(12000), next: { revalidate: 86400 }
    });
    if (!r.ok) throw err('Jikan tidak tersedia', r.status === 429 ? 429 : 502);
    return matchJikan(q, (await r.json()).data);
  },
  // Waktu opening/ending dari komunitas (AniSkip), dicocokkan lewat MAL id + nomor episode (+ durasi video supaya versi yang benar terpilih).
  skip: async ({ mal, ep, len }) => {
    const m = Number(mal), e = Number(ep);
    if (!Number.isInteger(m) || m < 1 || m > 1e7 || !Number.isInteger(e) || e < 1 || e > 5000) throw err('Parameter skip tidak valid', 400);
    const q = new URLSearchParams();
    for (const t of ['op', 'ed', 'mixed-op', 'mixed-ed']) q.append('types', t);
    q.set('episodeLength', String(Math.max(0, Math.min(36000, Math.round(Number(len)) || 0))));
    const r = await fetch(`https://api.aniskip.com/v2/skip-times/${m}/${e}?` + q, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(8000), next: { revalidate: 86400 } });
    if (r.status === 404) return { op: null, ed: null };
    if (!r.ok) throw err('AniSkip tidak tersedia', 502);
    return parseSkipTimes(await r.json());
  },
  // Poster cadangan: dipakai klien hanya kalau poster sumber kosong dan pencocokan judul persis gagal
  poster: async ({ q }) => {
    if (!q || q.length > 200) throw err('Judul anime tidak valid', 400);
    // Kitsu dulu (cepat, longgar soal batas permintaan); kalau tidak ketemu baru Jikan.
    try {
      const k = await fetch('https://kitsu.io/api/edge/anime?' + new URLSearchParams({ 'filter[text]': q, 'page[limit]': '8' }), {
        headers: { Accept: 'application/vnd.api+json' }, signal: AbortSignal.timeout(9000), next: { revalidate: 86400 }
      });
      if (k.ok) { const hit = matchKitsu(q, (await k.json()).data); if (hit) return hit; }
    } catch { /* lanjut ke Jikan */ }
    const r = await fetch('https://api.jikan.moe/v4/anime?' + new URLSearchParams({ q, limit: '8', sfw: 'true' }), {
      headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(12000), next: { revalidate: 86400 }
    });
    if (!r.ok) throw err('Jikan tidak tersedia', r.status === 429 ? 429 : 502);
    return matchJikanLoose(q, (await r.json()).data);
  },
  // Daftar genre resmi MyAnimeList lewat Jikan (dicache sehari)
  jikangenres: async () => {
    const r = await fetch('https://api.jikan.moe/v4/genres/anime?filter=genres', { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(12000), next: { revalidate: 86400 } });
    if (!r.ok) throw err('Jikan tidak tersedia', r.status === 429 ? 429 : 502);
    return parseGenres(await r.json());
  },
  // Poster untuk kartu genre (halaman Genre): 5 poster populer per genre dari Jikan. Maks 6 genre per permintaan, jeda antar panggilan
  // supaya tidak melewati batas Jikan (3 permintaan/detik). Hasil per genre disimpan 24 jam.
  genrecovers: async ({ gs }) => {
    const names = [...new Set(String(gs || '').split(',').map(n => n.trim()).filter(n => genreId(n)))].slice(0, 6);
    if (!names.length) throw err('Genre tidak dikenal', 400);
    const out = {};
    let called = false;
    for (const name of names) {
      const hit = COVER_CACHE.get(name);
      if (hit && Date.now() - hit.at < 864e5) { out[name] = hit.urls; continue; }
      if (called) await nap(420);
      called = true;
      const r = await fetch('https://api.jikan.moe/v4/anime?' + new URLSearchParams({ genres: String(genreId(name)), type: 'tv', order_by: 'popularity', sort: 'asc', sfw: 'true', limit: '12' }), {
        headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(9000)
      });
      if (r.status === 429) break;
      if (!r.ok) continue;
      const list = (await r.json())?.data;
      const urls = [...new Set((Array.isArray(list) ? list : []).map(x => x?.images?.webp?.image_url || x?.images?.jpg?.image_url).filter(u => typeof u === 'string' && u.startsWith('https://cdn.myanimelist.net/images/anime/')))].slice(0, 5);
      if (urls.length) { COVER_CACHE.set(name, { at: Date.now(), urls }); out[name] = urls; }
    }
    return out;
  },
  // Anime per genre: daftar dari Jikan (populer dulu), tiap judul dicocokkan ke sumber streaming. Hanya yang ketemu yang dikembalikan.
  genre: async ({ g, page }) => {
    const gid = genreId(g);
    if (!gid) throw err('Genre tidak dikenal', 400);
    const p = pg(page), key = gid + ':' + p, hit = GENRE_CACHE.get(key);
    if (hit && Date.now() - hit.at < 36e5) return hit.data;
    // Sumber utama Samehadaku (satu halaman = satu panggilan); gagal / genre tidak ada -> Jikan seperti sebelumnya.
    try {
      const data = await shGenre(g, p);
      if (data.movie.length) { GENRE_CACHE.set(key, { at: Date.now(), data }); if (GENRE_CACHE.size > 120) GENRE_CACHE.delete(GENRE_CACHE.keys().next().value); return data; }
    } catch { /* pakai Jikan */ }
    const r = await fetch('https://api.jikan.moe/v4/anime?' + new URLSearchParams({ genres: String(gid), order_by: 'popularity', sort: 'asc', sfw: 'true', limit: '24', page: String(p) }), {
      headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(12000)
    });
    if (!r.ok) throw err('Jikan tidak tersedia', r.status === 429 ? 429 : 502);
    const body = await r.json(), list = Array.isArray(body?.data) ? body.data : [];
    const found = new Array(list.length).fill(null);
    let next = 0;
    // 6 pencarian sumber sekaligus; dua nama pertama dicoba (judul Inggris lalu judul Jikan).
    await Promise.all(Array.from({ length: 6 }, async () => {
      while (next < list.length) {
        const i = next++, j = list[i];
        for (const q of [...new Set(jikanNames(j).slice(0, 2))]) {
          try {
            const d = await api('/3/2/explore/movie', { page: 0, sort: 'latest', keyword: q });
            const m = matchSource(j, Array.isArray(d) ? d : d?.movie ?? []);
            if (m) { found[i] = m; break; }
          } catch { /* coba nama berikutnya */ }
        }
      }
    }));
    const seen = new Set(), movie = [];
    for (const m of found) { const id = String(m?.id_movie ?? m?.movie_id ?? m?.id ?? ''); if (m && id && !seen.has(id)) { seen.add(id); movie.push(m); } }
    const data = { movie, page: p, hasNext: !!body?.pagination?.has_next_page };
    if (list.length) { GENRE_CACHE.set(key, { at: Date.now(), data }); if (GENRE_CACHE.size > 120) GENRE_CACHE.delete(GENRE_CACHE.keys().next().value); }
    return data;
  },
  stream: async ({ id }) => {
    if (isDk(id)) return dkStream(id);
    if (isDh(id)) return dhStream(id);
    if (isSh(id)) return shStream(id);
    const d = await api(`/3/2/episode/streamnew/${encodeURIComponent(id)}`);
    const s = (d?.server ?? []).slice().sort((a, b) => rank(b.quality) - rank(a.quality));
    return {
      episode: d?.episode ?? null,
      next: d?.episode_next ?? null,
      all: s.filter(x => x.link).map(x => ({ name: x.name, quality: x.quality, type: x.type, url: x.link })),
      servers: s.filter(x => x.type === 'semi' && x.link).map(x => ({ name: x.name, quality: x.quality, embed: x.link })),
      downloads: s.filter(x => x.type === 'direct' && x.link).map(x => ({ name: x.name, quality: x.quality, url: x.link, size: x.key_file_size }))
    };
  }
};


export async function GET(request) {
  const denied = await guard(request, { methods: ['GET'] }); if (denied) return denied;
  if (animeLimit(clientIp(request))) return reply({ ok: false, error: 'Terlalu banyak permintaan. Coba lagi sebentar.' }, 429);
  const p = Object.fromEntries(new URL(request.url).searchParams);
  const route = p.r || 'home';
  if (!Object.hasOwn(R, route)) return reply({ ok: false, error: 'Endpoint tidak ditemukan' }, 404);
  if (['detail', 'episodes', 'stream', 'altep'].includes(route) && !/^[a-zA-Z0-9_-]{1,100}$/.test(p.id || ''))
    return reply({ ok: false, error: 'ID anime tidak valid' }, 400);
  try {
    return Response.json({ ok: true, data: await R[route](p) }, {
      headers: securityHeaders({ 'Cache-Control': route === 'stream' ? 'no-store' : (route === 'jikan' || route === 'poster' || route === 'skip' || route === 'genrecovers') ? 'public, max-age=3600, s-maxage=86400' : route === 'jikangenres' ? 'public, max-age=86400, s-maxage=86400' : route === 'genre' ? 'public, max-age=600, s-maxage=3600' : route === 'drakorgenres' ? 'public, max-age=3600, s-maxage=86400' : 'public, s-maxage=300' })
    });
  } catch (e) {
    const showDetail = process.env.ANIME_DEBUG === '1' && e.detail;
    return reply({ ok: false, error: 'Sumber anime sedang tidak tersedia. Coba lagi nanti.', ...(showDetail ? { detail: e.detail } : {}) }, e.status >= 400 && e.status <= 599 ? e.status : 502);
  }
}
