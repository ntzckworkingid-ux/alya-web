export function safeUrl(value) {
  try { const u = new URL(value); return u.protocol === 'https:' ? u.href : ''; } catch { return ''; }
}
// Tag kartu: status dari sumber (Ongoing / Tamat), "Baru" untuk bagian pembaruan, dan jenis (Movie, OVA, ...).
export function animeTags(m = {}, sec = '') {
  const tags = [], st = String(m.status ?? m.state ?? '').toUpperCase(), ty = String(m.type ?? m.tipe ?? m.format ?? '').toLowerCase();
  if (/ONGOING|AIRING|BERJALAN/.test(st)) tags.push({ t: 'Ongoing', k: 'on' });
  else if (/FINISH|COMPLETE|TAMAT|SELESAI/.test(st)) tags.push({ t: 'Tamat', k: 'fin' });
  if (/updat|terbaru|latest|baru|new/i.test(String(sec))) tags.push({ t: 'Baru', k: 'upd' });
  const kinds = { movie: 'Movie', film: 'Movie', ova: 'OVA', ona: 'ONA', special: 'Special', tv: 'TV' };
  if (kinds[ty] && tags.length < 2) tags.push({ t: kinds[ty], k: 'typ' });
  return tags.slice(0, 2);
}
// Info ringkas dari baris katalog sumber (kalau ada): rating, jumlah episode, genre. Dipakai sebagai cadangan sebelum/saat Jikan gagal.
export function animeInfo(m = {}) {
  const pickStr = keys => { for (const k of keys) { const v = m[k]; if ((typeof v === 'string' || typeof v === 'number') && String(v).trim() && !/^(null|undefined|0|0\.0+)$/i.test(String(v).trim())) return String(v).trim().slice(0, 40); } return ''; };
  const score = pickStr(['score', 'rating', 'rate', 'vote_average']);
  const eps = pickStr(['total_episode', 'total_episodes', 'episode_total', 'episodes', 'episode_count', 'eps']);
  const info = {};
  if (score && /^\d+(?:[.,]\d+)?$/.test(score)) info.score = score.replace(',', '.');
  if (eps && /^\d{1,4}$/.test(eps)) info.episodes = eps;
  const g = cleanGenres(m.genres ?? m.genre ?? m.genre_list ?? m.genre_name);
  if (g.length) info.genres = g;
  return info;
}
export function animeItem(m = {}, sec = '') {
  const id = String(m.id_movie ?? m.movie_id ?? m.id ?? '');
  const title = String(m.title || m.name || m.judul || m.movie_title || m.title_en || 'Tanpa judul').slice(0,200);
  let image = '';
  for (const k of ['image_poster','poster_url','poster','image','cover','image_cover','thumbnail','thumb','img','image_url','cover_url','picture','photo']) {
    if (typeof m[k] === 'string' && m[k]) { const raw=m[k].replace(/^http:/,'https:').replace(/^\/\//,'https://'); image = /^[a-z][a-z0-9+.-]*:/i.test(raw) ? safeUrl(raw) : safeUrl(new URL(raw,'https://xyz-api.animein.net/').href); if(image) break; }
  }
  return {id,title,image,tags:animeTags(m,sec),info:animeInfo(m)};
}
export const validAnime = a => !!a && /^[a-zA-Z0-9_-]{1,100}$/.test(a.id) && typeof a.title === 'string' && a.title.length > 0 && a.title.length <= 200 && typeof a.image === 'string' && a.image.length <= 2048 && (!a.image || !!safeUrl(a.image));
export const episodeList = d => d?.episode || d?.episodes || (Array.isArray(d) ? d : []);
export function catalogSections(d) {
  if (Array.isArray(d)) return [['Anime', d]];
  return Object.entries(d || {}).flatMap(([key,value]) => {
    if(/^(slider|ads?|banner|history)$/i.test(key))return [];
    const list = Array.isArray(value) ? value : value?.movie;
    return Array.isArray(list) && list.some(x => x && (x.id_movie || x.movie_id || x.id)) ? [[key.replace(/_/g,' '), list]] : [];
  });
}

// ---- Genre: bersihkan nilai kosong / "null" dari sumber mana pun ----
const BAD_GENRE = /^(null|undefined|nan|none|n\/a|na|-+|\?+|\[object object\])$/i;
const GENRE_KEYS = ['name', 'title', 'genre', 'label', 'nama', 'text', 'slug'];
function genreText(v) {
  if (v == null) return '';
  if (typeof v === 'string' || typeof v === 'number') return String(v);
  if (typeof v === 'object') for (const k of GENRE_KEYS) if (typeof v[k] === 'string' && v[k].trim()) return v[k];
  return '';
}
// Terima array (string / objek), string "A, B | C", atau objek tunggal. Hasil: nama unik, rapi, maksimal 12.
export function cleanGenres(input) {
  const raw = Array.isArray(input) ? input : typeof input === 'string' ? input.split(/[,|/;]+/) : input && typeof input === 'object' ? [input] : [];
  const seen = new Set(), out = [];
  for (const item of raw) {
    const t = genreText(item).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);
    if (!t || BAD_GENRE.test(t)) continue;
    const key = t.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key); out.push(t);
    if (out.length >= 12) break;
  }
  return out;
}
// Genre dari data detail sumber streaming (nama kolom bervariasi).
export function genreNames(m = {}) {
  for (const k of ['genres', 'genre', 'genre_list', 'genre_name', 'genres_name', 'categories', 'category']) {
    const list = cleanGenres(m?.[k]);
    if (list.length) return list;
  }
  return [];
}
// Gabungkan beberapa daftar genre tanpa duplikat.
export const mergeGenres = (...lists) => cleanGenres(lists.flat());

// Gambar kecil per episode kalau sumber menyediakannya (https saja).
export function epThumb(e = {}) {
  for (const k of ['image', 'thumbnail', 'thumb', 'image_episode', 'cover', 'snapshot', 'poster', 'img']) {
    const v = e?.[k];
    if (typeof v === 'string' && v) { const raw = v.replace(/^http:/, 'https:').replace(/^\/\//, 'https://'); const u = safeUrl(raw); if (u) return u; }
  }
  return '';
}

// Tanggal rilis anime untuk baris keterangan: "09 Oktober 2026". Jika tak bisa dibaca, pakai teks aslinya atau tahun.
const BULAN = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
export function releaseText(m = {}) {
  for (const k of ['release_date', 'released', 'aired', 'date', 'release']) {
    const v = m?.[k]; if (v == null || v === '') continue;
    const t = typeof v === 'number' ? (v < 1e12 ? v * 1000 : v) : Date.parse(String(v).replace(' ', 'T'));
    if (Number.isFinite(t) && t > 0) { const d = new Date(t); return String(d.getUTCDate()).padStart(2, '0') + ' ' + BULAN[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); }
    if (typeof v === 'string' && v.trim().length <= 40) return v.trim();
  }
  return m?.year ? String(m.year) : '';
}
