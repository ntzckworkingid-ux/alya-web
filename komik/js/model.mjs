// Normalizer untuk respons OnlyM /komik/komiku. Bentuk JSON-nya dibaca toleran
// (beberapa nama field yang umum) supaya tampilan tidak pecah kalau penyedia mengubah sedikit.
export const validRef = v => typeof v === 'string' && v.length > 0 && v.length <= 600 && !/[\s<>"'\\`]/.test(v) && (!/^[a-z]+:/i.test(v) || /^https:\/\//i.test(v));
export const httpsUrl = v => { try { const u = new URL(v); return u.protocol === 'https:' && !u.username && !u.password ? u.href : ''; } catch { return ''; } };
// Rapikan tautan Webtoons dari API (relatif, http, &amp;) jadi https absolut; '' kalau bukan host webtoons.com.
export const webtoonRef = v => {
  if (typeof v !== 'string') return '';
  let s = v.trim().replace(/&amp;/g, '&');
  if (s.startsWith('//')) s = 'https:' + s; else if (s.startsWith('/')) s = 'https://www.webtoons.com' + s; else if (/^http:\/\//i.test(s)) s = 'https://' + s.slice(7);
  try { const u = new URL(s); if (u.protocol !== 'https:' || u.username || u.password || !/(^|\.)webtoons\.com$/i.test(u.hostname)) return ''; return validRef(u.href) ? u.href : ''; } catch { return ''; }
};
// Cari tautan Webtoons di field mana pun (nama field penyedia belum pasti); utamakan pola /list (komik) atau /viewer (episode).
const refOf = (o, keys, re) => {
  const vals = [...keys.map(k => o?.[k]), ...Object.values(o && typeof o === 'object' ? o : {})].filter(v => typeof v === 'string');
  const urls = vals.map(webtoonRef).filter(Boolean);
  return urls.find(u => re.test(u)) || urls[0] || '';
};
const pick = (o, keys) => { for (const k of keys) if (o?.[k] != null && o[k] !== '') return o[k]; return ''; };
const tail = v => String(v || '').split(/[?#]/)[0].split('/').filter(Boolean).pop() || '';

export function listOf(raw) {
  if (Array.isArray(raw)) return raw;
  if (!raw || typeof raw !== 'object') return [];
  for (const k of ['comics', 'komik', 'items', 'list', 'results', 'result', 'data', 'latest', 'updates', 'webtoons', 'series', 'titles', 'search', 'popular']) if (Array.isArray(raw[k])) return raw[k];
  for (const k of ['data', 'result']) if (raw[k] && typeof raw[k] === 'object') { const x = listOf(raw[k]); if (x.length) return x; }
  return [];
}
export function sectionsOf(raw) {
  // Respons home bisa berupa objek bersekat (popular/latest/...). Kembalikan [[nama, daftar]].
  if (Array.isArray(raw)) return [['Terbaru', raw]];
  const out = [];
  if (raw && typeof raw === 'object') for (const [k, v] of Object.entries(raw)) { const l = Array.isArray(v) ? v : (v && typeof v === 'object' && Array.isArray(v.items) ? v.items : null); if (l?.length && typeof l[0] === 'object') out.push([k, l]); }
  return out.length ? out : [['Terbaru', listOf(raw)]];
}
const DETAIL_KEYS = ['comic', 'detail', 'data', 'result', 'webtoon', 'series', 'manga'];
const CHAPTER_KEYS = ['chapters', 'chapter_list', 'chapterList', 'episodes', 'episode_list', 'episodeList', 'eps', 'episode', 'chapter'];
// API Kyzzz dapat membungkus detail di result/data/comic; cari objek terdalam yang benar-benar berisi metadata.
export function detailObject(raw) {
  const queue = [raw], seen = new Set(), nodes = [];
  while (queue.length) {
    const value = queue.shift();
    if (!value || typeof value !== 'object' || Array.isArray(value) || seen.has(value)) continue;
    seen.add(value); nodes.push(value);
    for (const k of DETAIL_KEYS) if (value[k] && typeof value[k] === 'object') queue.push(value[k]);
  }
  // Prioritaskan objek yang memuat judul, lalu gabungkan dengan wrapper agar episode di sibling tetap terbaca.
  const best = nodes.find(value => ['title', 'judul', 'name', 'nama'].some(k => value[k] != null))
    || nodes.find(value => CHAPTER_KEYS.some(k => Array.isArray(value[k])))
    || nodes[0];
  // Gabungkan wrapper dan objek bersarang supaya chapters/episodes yang berada di sibling tidak hilang.
  return best ? Object.assign({}, ...nodes, best) : {};
}
export function comic(raw = {}) {
  if (!raw || typeof raw !== 'object') return null;
  const data = detailObject(raw);
  const ref = refOf(data, ['slug', 'endpoint', 'url', 'link', 'href', 'webtoon_url'], /\/list\b/) || refOf(raw, ['slug', 'endpoint', 'url', 'link', 'href', 'webtoon_url'], /\/list\b/) || String(pick(data, ['slug', 'endpoint', 'url', 'link', 'href', 'id']));
  const slug = validRef(ref) ? ref : '';
  const title = String(pick(data, ['title', 'judul', 'name', 'nama']) || pick(raw, ['title', 'judul', 'name', 'nama']) || tail(ref).replace(/-/g, ' ')).trim();
  if (!slug || !title) return null;
  const rating = Number(String(pick(data, ['rating', 'score', 'rate'])).replace(',', '.')) || 0;
  const genres = pick(data, ['genres', 'genre', 'tags']);
  const chapterList = CHAPTER_KEYS.map(k => data[k]).find(Array.isArray) || CHAPTER_KEYS.map(k => raw?.[k]).find(Array.isArray) || [];
  return {
    slug, title: title.slice(0, 200),
    image: httpsUrl(pick(data, ['cover', 'cover_image', 'image', 'thumbnail', 'thumb', 'poster', 'img', 'imageUrl', 'thumbnailUrl', 'thumbnail_url'])),
    rating: rating > 10 ? Math.round(rating) / 10 : rating,
    type: String(pick(data, ['type', 'tipe', 'jenis'])).slice(0, 20),
    status: String(pick(data, ['status'])).slice(0, 30),
    latest: String(pick(data, ['latest_chapter', 'last_chapter', 'chapter', 'latest', 'newest'])).slice(0, 60),
    author: String(pick(data, ['author', 'penulis', 'pengarang', 'writer'])).slice(0, 80),
    description: String(pick(data, ['description', 'synopsis', 'sinopsis', 'summary'])),
    views: String(pick(data, ['views', 'viewers', 'dilihat'])).slice(0, 20),
    genres: (Array.isArray(genres) ? genres : String(genres || '').split(/[,|]/)).map(g => String(g?.name || g?.title || g).trim()).filter(Boolean).slice(0, 12),
    chapters: chapters(chapterList)
  };
}
export function chapters(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  return raw.map((c, i) => {
    if (typeof c === 'string') c = { slug: c };
    const ref = refOf(c, ['slug', 'endpoint', 'url', 'link', 'href', 'episodeLink', 'episode_url', 'chapter_url', 'chapterLink', 'episode_link', 'link_episode'], /\/viewer\b/) || String(pick(c, ['slug', 'endpoint', 'url', 'link', 'href', 'id']));
    if (!validRef(ref) || seen.has(ref)) return null; seen.add(ref);
    const title = String(pick(c, ['title', 'chapter', 'name', 'judul', 'episode_title', 'chapter_name']) || tail(ref).replace(/-/g, ' ')).slice(0, 100);
    return { slug: ref, title, date: String(pick(c, ['date', 'time', 'released', 'updated', 'tanggal', 'upload_date'])).slice(0, 40), n: i };
  }).filter(Boolean);
}
export function pages(raw) {
  let list = raw;
  if (!Array.isArray(list)) for (const k of ['images', 'pages', 'panels', 'imgs', 'urls', 'data', 'result']) { const v = raw?.[k]; if (Array.isArray(v)) { list = v; break; } if (v && typeof v === 'object') { const x = pages(v); if (x.length) return x; } }
  if (!Array.isArray(list)) return [];
  return list.map(x => httpsUrl(typeof x === 'string' ? x : pick(x, ['url', 'src', 'image', 'img']))).filter(Boolean);
}
export function chapterMeta(raw) {
  // Detail chapter kadang membawa tautan sebelumnya/berikutnya dan judul komik induknya.
  const r = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const ref = v => { const s = typeof v === 'object' && v ? pick(v, ['slug', 'endpoint', 'url']) : v; return validRef(String(s || '')) ? String(s) : ''; };
  return { prev: ref(pick(r, ['prev', 'previous', 'prev_chapter'])), next: ref(pick(r, ['next', 'next_chapter'])), title: String(pick(r, ['title', 'chapter', 'name'])).slice(0, 120), comic: ref(pick(r, ['comic', 'komik', 'parent'])) };
}

// Nomor chapter saja untuk tampilan: "Episode 198" -> "198", "Chapter 01" -> "01", "#70" -> "70".
// Nol di depan dipertahankan. Urutan: angka murni, kata kunci (episode/chapter/ep/ch/bab/#), episode_no di URL, angka apa pun di judul.
export function chapterNo(ch) {
  const title = String((ch && typeof ch === 'object' ? ch.title : ch) ?? '').trim();
  const pure = title.match(/^(\d+(?:[.,]\d+)?)$/);
  if (pure) return pure[1].replace(',', '.');
  const kw = title.match(/(?:\b(?:episode|episod|chapter|chap|eps?|ch|bab|no)\b\.?|#)\s*[:\-.]?\s*(\d+(?:[.,]\d+)?)/i);
  if (kw) return kw[1].replace(',', '.');
  const ref = ch && typeof ch === 'object' ? String(ch.slug || '') : '';
  if (ref) { try { const n = new URL(ref).searchParams.get('episode_no'); if (n && /^\d+$/.test(n)) return n; } catch {} }
  const any = title.match(/\d+(?:[.,]\d+)?/);
  return any ? any[0].replace(',', '.') : title;
}
