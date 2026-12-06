// Model Dracin untuk sumber Dramabox (api.kyzzz.xyz/api/streaming/dramabox).
// Parser sengaja longgar: nama field Dramabox bisa berbeda antar endpoint (home/browse/feed/search/detail).
const ID_RE = /^\d{5,32}$/;
const https = value => {
  try {
    const raw = String(value || '').trim();
    if (!raw) return '';
    const normalized = raw.startsWith('//') ? 'https:' + raw : raw;
    const url = new URL(normalized);
    return url.protocol === 'https:' ? url.href : '';
  } catch { return ''; }
};
const pick = (...values) => { for (const v of values) { if (v !== undefined && v !== null && String(v).trim() !== '') return v; } return ''; };
const text = (max, ...values) => String(pick(...values)).trim().slice(0, max);
const isObject = value => value && typeof value === 'object' && !Array.isArray(value);
const listOf = (...values) => values.find(Array.isArray) || [];

const coverUrl = raw => {
  const candidates = [
    raw?.cover, raw?.coverWap, raw?.cover_wap, raw?.cover_url, raw?.coverUrl, raw?.cover_image, raw?.book_cover,
    raw?.vertical_cover, raw?.poster, raw?.poster_url, raw?.image, raw?.image_url, raw?.img, raw?.thumb_url, raw?.thumb, raw?.thumbnail, raw?.pic
  ];
  for (const item of candidates) {
    const clean = https(item);
    if (clean) return clean;
    const str = String(item || '').trim();
    if (str.startsWith('http://')) {
      const upgraded = https('https://' + str.slice(7));
      if (upgraded) return upgraded;
    }
  }
  return '';
};

// Angka bisa berupa 1200, "1200", "1.2M", "3,4 rb", "2.5K", "12 jt".
export function parseCount(value) {
  if (typeof value === 'number') return Number.isFinite(value) && value >= 0 ? value : 0;
  const match = String(value ?? '').trim().toLowerCase().replace(/\s+/g, '').match(/^(\d+(?:[.,]\d+)?)(k|rb|m|jt|b)?$/);
  if (!match) return 0;
  const base = Number(match[1].replace(',', '.'));
  const unit = { k: 1e3, rb: 1e3, m: 1e6, jt: 1e6, b: 1e9 }[match[2]] || 1;
  return Number.isFinite(base) ? Math.round(base * unit) : 0;
}
const firstNumber = (...values) => {
  for (const value of values) {
    const n = parseCount(value);
    if (n > 0) return n;
  }
  return 0;
};

export function needsCoverProxy(url) {
  if (!url) return false;
  return /\.(?:heic|heif)(?:$|[?#])|ibyteimg\.com|byteimg\.com|ibytedtos\.com|bytedance|melolo|tplv-/i.test(url);
}

export function coverProxyUrl(url) {
  return url ? '/api/dracin/img?u=' + encodeURIComponent(url) : '';
}

// Tag bisa berupa array string, array objek ({tagName|name|title}), atau string "A, B | C".
export function tagsOf(raw) {
  const out = [], seen = new Set();
  const add = value => {
    const name = String(typeof value === 'string' || typeof value === 'number' ? value : pick(value?.tagName, value?.tag_name, value?.name, value?.title, value?.tag, value?.label)).trim();
    const key = name.toLowerCase();
    if (!name || name.length > 40 || seen.has(key)) return;
    seen.add(key); out.push(name);
  };
  const source = [raw?.tags, raw?.tagNames, raw?.tag_names, raw?.tagV3s, raw?.tag_list, raw?.genres, raw?.labels, raw?.keywords];
  for (const entry of source) {
    if (Array.isArray(entry)) entry.forEach(add);
    else if (typeof entry === 'string') entry.split(/[,|;/]/).forEach(add);
  }
  return out.slice(0, 12);
}

export function bookItem(raw, label = '') {
  if (!isObject(raw)) return null;
  const bookId = String(pick(raw.drama_id, raw.dramaId, raw.book_id, raw.bookId, raw.id)).trim();
  const title = text(200, raw.title, raw.name, raw.bookName, raw.book_name, raw.drama_title, raw.dramaName, raw.drama_name);
  if (!ID_RE.test(bookId) || !title) return null;
  const corner = String(pick(raw.corner?.name, raw.corner?.label, raw.corner, raw.badge, raw.label_text, raw.cornerName)).trim();
  const tags = tagsOf(raw);
  return {
    bookId,
    title,
    cover: coverUrl(raw),
    author: text(100, raw.author, raw.authorName),
    intro: text(1200, raw.introduction, raw.intro, raw.sinopsis, raw.synopsis, raw.description, raw.desc),
    status: text(40, raw.status, raw.statusText, raw.drama_status),
    tags,
    category: text(80, raw.category, raw.categoryName, raw.category_name, raw.genre, raw.type, label),
    views: firstNumber(raw.views, raw.viewCount, raw.view_count, raw.playCount, raw.play_count, raw.hot_value, raw.hotCode, raw.hot_code, raw.hot),
    rank: firstNumber(raw.rank, raw.ranking, raw.position, raw.sort),
    updatedAt: text(40, raw.updated_at, raw.updatedAt, raw.update_time, raw.release_time, raw.publish_time, raw.shelfTime),
    isNew: raw.is_new === true || raw.isNew === true || raw.new === true || /baru|new/i.test(corner) || tags.some(t => /^(baru|new)$/i.test(t)),
    totalEpisodes: firstNumber(raw.total_episodes, raw.totalEpisodes, raw.episode_count, raw.episodeCount, raw.chapterCount, raw.chapter_count, raw.total_chapters, raw.eps)
  };
}

// Telusuri respons dengan bentuk apa pun dan kumpulkan semua objek yang terbaca sebagai drama.
// `label` = judul seksi terdekat, dipakai sebagai kategori bila drama belum punya kategori.
function collectBooks(node, label = '', depth = 0, out = []) {
  if (depth > 7 || node == null || typeof node !== 'object') return out;
  if (Array.isArray(node)) { node.forEach(item => collectBooks(item, label, depth + 1, out)); return out; }
  const item = bookItem(node, label);
  if (item && (item.cover || item.intro || item.totalEpisodes || item.tags.length)) { out.push(item); return out; }
  const own = text(60, node.columnName, node.column_name, node.sectionName, node.section_name, node.categoryName, node.category_name, typeof node.title === 'string' && !ID_RE.test(String(pick(node.id, node.drama_id))) ? node.title : '', typeof node.name === 'string' ? node.name : '');
  for (const value of Object.values(node)) if (value && typeof value === 'object') collectBooks(value, own || label, depth + 1, out);
  return out;
}
const dedupe = rows => { const seen = new Set(); return rows.filter(x => x && !seen.has(x.bookId) && seen.add(x.bookId)); };

export const homeBooks = input => dedupe(collectBooks(input));
export const searchBooks = input => dedupe(collectBooks(input));
export const browseBooks = input => dedupe(collectBooks(input));
export const feedBooks = input => dedupe(collectBooks(input));

// Kategori dari respons home: array objek {id, name} di bawah kunci yang bernama category/class/genre/tab/type/channel.
export function homeCategories(input) {
  const found = [], seen = new Set();
  const KEY = /categor|classif|genre|tab|channel|type/i;
  const visit = (node, key = '', depth = 0) => {
    if (depth > 6 || node == null || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      if (KEY.test(key)) {
        node.forEach(entry => {
          if (!isObject(entry)) return;
          const id = String(pick(entry.category_id, entry.categoryId, entry.id, entry.typeId, entry.type_id)).trim();
          const name = text(40, entry.name, entry.categoryName, entry.category_name, entry.title, entry.typeName, entry.label);
          if (/^\d{1,10}$/.test(id) && !ID_RE.test(id) && name && !seen.has(id)) { seen.add(id); found.push({ id, name }); }
        });
      }
      node.forEach(entry => visit(entry, key, depth + 1));
      return;
    }
    for (const [k, v] of Object.entries(node)) visit(v, k, depth + 1);
  };
  visit(input);
  return found.slice(0, 40);
}

// Gabungkan hasil baru ke katalog tanpa duplikat. `label` menjadi kategori bila drama belum punya kategori.
export function mergeBooks(base, incoming, label = '') {
  const seen = new Set(base.map(book => book.bookId));
  const added = [];
  for (const book of incoming || []) {
    if (!book || seen.has(book.bookId)) continue;
    seen.add(book.bookId);
    added.push(label && !book.category ? { ...book, category: label } : book);
  }
  return { rows: added.length ? [...base, ...added] : base, added: added.length };
}

// Posisi feed yang diketahui dari sumber. Tambahkan posisi lain di sini bila sumber mendukung.
export const FEED_POSITIONS = [{ id: 'top-hits', name: 'Top Hits' }];
// Kategori bawaan bila respons home tidak memuat daftar kategori.
export const DEFAULT_CATEGORIES = [{ id: '449', name: 'Kategori 449' }];

export function detailBook(data, fallback = {}) {
  const candidates = [data?.data?.drama, data?.drama, data?.data?.detail, data?.detail, data?.data?.data, data?.data, data];
  const raw = candidates.find(isObject) || {};
  const normalized = bookItem({ ...fallback, ...raw, id: pick(raw.drama_id, raw.dramaId, raw.book_id, raw.bookId, raw.id, fallback.bookId) });
  if (!normalized) return null;
  const rows = listOf(raw.episodes, raw.chapterList, raw.chapters, raw.episode_list, raw.episodeList, data?.episodes, data?.data?.episodes, data?.data?.chapterList, data?.chapterList);
  const seen = new Set();
  let episodes = rows.map((ep, i) => {
    const row = isObject(ep) ? ep : {};
    const number = Number(pick(row.episode, row.episode_number, row.episodeNumber, row.number, row.ep, i + 1));
    if (!Number.isInteger(number) || number < 1 || number > 999 || seen.has(number)) return null;
    seen.add(number);
    return {
      videoId: `${normalized.bookId}_${number}`,
      epNo: number,
      number: String(number),
      title: text(1200, row.title, row.chapterName, row.name),
      duration: Math.max(0, Number(row.duration ?? 0) || 0),
      sourceLikes: firstNumber(row.likes, row.like_count, row.likeCount),
      cover: coverUrl(row) || normalized.cover || ''
    };
  }).filter(Boolean);
  const total = firstNumber(raw.total_episodes, raw.totalEpisodes, raw.episode_count, raw.episodeCount, raw.chapterCount, normalized.totalEpisodes);
  // Stream memakai nomor episode, jadi daftar bisa dibuat dari jumlah episode bila sumber tidak mengirim daftar.
  if (!episodes.length && total > 0 && total <= 400) {
    episodes = Array.from({ length: total }, (_, i) => ({
      videoId: `${normalized.bookId}_${i + 1}`, epNo: i + 1, number: String(i + 1), title: '', duration: 0, sourceLikes: 0, cover: normalized.cover || ''
    }));
  }
  episodes.sort((a, b) => a.epNo - b.epNo);
  return { ...normalized, totalEpisodes: total || episodes.length, episodes };
}

const URL_KEYS = /^(?:url|uri|src|play|playurl|video|videourl|videopath|videoaddress|stream|streamurl|hls|m3u8|mp4|download|downloadurl|playaddr|mainurl|urllist|h264|h265)$/i;

const NOT_VIDEO = /\.(?:jpe?g|png|webp|gif|avif|heic|heif|bmp|svg|srt|vtt|ass|ssa|json|txt|xml|html?)(?:$|[?#])/i;
const VIDEO_EXT = /\.(?:mp4|m3u8|mpd|webm|mov)(?:$|[?#])/i;

export function streamUrl(data) {
  const found = [];
  const visit = (value, key = '', quality = '', path = '', depth = 0) => {
    if (depth > 8 || value == null) return;
    if (typeof value === 'string') {
      const url = https(value);
      // Abaikan gambar/subtitle, dan kunci seperti cover/poster/subtitle yang bukan video.
      if (!url || NOT_VIDEO.test(url) || /cover|poster|thumb|image|subtitle|caption|avatar|icon/i.test(path + ' ' + key)) return;
      const byKey = URL_KEYS.test(key.replace(/[-_]/g, ''));
      const byExt = VIDEO_EXT.test(url);
      if (byKey || byExt) found.push({ url, key: `${key} ${quality}`, ext: byExt });
      return;
    }
    if (Array.isArray(value)) { value.slice(0, 40).forEach(v => visit(v, key, quality, path, depth + 1)); return; }
    if (typeof value === 'object') {
      const q = String(pick(value.quality, value.definition, value.resolution, value.qualityName, value.label, quality));
      for (const [k, v] of Object.entries(value)) visit(v, k, q, path + ' ' + key, depth + 1);
    }
  };
  visit(data);
  if (!found.length) return '';
  const rank = x => /1080|full.?hd|high/i.test(x.key) ? 0 : /720/i.test(x.key) ? 1 : /480|540/i.test(x.key) ? 2 : /360/i.test(x.key) ? 3 : 4;
  // URL berekstensi video diutamakan, lalu kualitas.
  const isHls = x => /\.m3u8(?:$|[?#])/i.test(x.url);
  // MP4 diutamakan (tanpa CORS, bisa seek); HLS hanya cadangan.
  found.sort((a, b) => (Number(b.ext) - Number(a.ext)) || (Number(isHls(a)) - Number(isHls(b))) || (rank(a) - rank(b)));
  return found[0].url;
}

// Respons stream Dramabox: { drama, episode: { stream_url_mp4, stream_url_hls, episode_access, playback_status }, navigation: { free_episodes, total_episodes } }.
export function streamSources(data) {
  const ep = isObject(data?.episode) ? data.episode : isObject(data?.data?.episode) ? data.data.episode : null;
  const nav = isObject(data?.navigation) ? data.navigation : isObject(data?.data?.navigation) ? data.data.navigation : {};
  let mp4 = https(ep?.stream_url_mp4), hls = https(ep?.stream_url_hls);
  if (!mp4 && !hls) {
    const url = streamUrl(data);
    if (url) { if (/\.m3u8(?:$|[?#])/i.test(url)) hls = url; else mp4 = url; }
  }
  const locked = !mp4 && !hls && !!ep && (String(ep.episode_access || '').toUpperCase() !== 'FREE' || /lock|paid|vip|unavailable/i.test(String(ep.playback_status || '')));
  return { mp4, hls, locked, freeEpisodes: Number(nav.free_episodes) || 0, total: Number(nav.total_episodes) || 0 };
}

export function formatCount(value) {
  const n = Math.max(0, Number(value) || 0);
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1).replace('.', ',') + ' jt';
  if (n >= 1_000) return (n / 1_000).toFixed(n >= 10_000 ? 0 : 1).replace('.', ',') + ' rb';
  return String(n);
}
