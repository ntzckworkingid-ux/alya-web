/* Resolver OK.ru: dari tautan embed (https://ok.ru/videoembed/<id>) menjadi daftar file mp4 per kualitas.
   Halaman embed OK.ru memuat <div data-module="OKVideo" data-options="{json}">; di dalamnya flashvars.metadata
   (string JSON, kadang objek) berisi videos: [{name, url}]. Nama kualitas OK.ru dipetakan ke tinggi piksel seperti yt-dlp.
   Tautan file OK.ru terikat ke IP peminta, jadi browser tidak boleh memakainya langsung: server menandatanganinya
   dan menyalurkannya lewat /api/aio/media (lihat route stream donghua). Modul ini murni: fetch disuntikkan agar bisa diuji. */

const HEIGHT = { mobile: 144, lowest: 240, low: 360, sd: 480, hd: 720, full: 1080, quad: 1440, ultra: 2160 };
const UA = 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36';

/** Ambil id video dari tautan embed/halaman OK.ru. Mengembalikan '' bila bukan OK.ru. */
export function okId(url) {
  let u;
  try { u = new URL(String(url).replace(/^\/\//, 'https://')); } catch { return ''; }
  if (!/^(www\.|m\.)?(ok\.ru|odnoklassniki\.ru)$/i.test(u.hostname)) return '';
  return u.pathname.match(/^\/(?:videoembed|video)\/(\d{5,20})\/?$/)?.[1] || '';
}

const unescapeHtml = s => s.replace(/&quot;/g, '"').replace(/&#0*39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const json = v => { if (v && typeof v === 'object') return v; try { return JSON.parse(v); } catch { return null; } };

/** Baca HTML halaman OK.ru -> { title, duration, videos:[{quality,height,url}], metadataUrl, error } */
export function parseOkPage(html) {
  const m = /data-options="([^"]+)"/.exec(String(html || ''));
  const opts = m && json(unescapeHtml(m[1]));
  const fv = opts?.flashvars;
  if (!fv) return { title: '', duration: 0, videos: [], metadataUrl: '', error: 'no-options' };
  const meta = json(fv.metadata);
  const metadataUrl = typeof fv.metadataUrl === 'string' ? fv.metadataUrl.replace(/^\/\//, 'https://') : '';
  return { ...fromMetadata(meta), metadataUrl };
}

/** metadata OK.ru (objek) -> { title, duration, videos, error } */
export function fromMetadata(meta) {
  if (!meta || typeof meta !== 'object') return { title: '', duration: 0, videos: [], error: 'no-metadata' };
  const seen = new Set(), videos = [];
  for (const v of Array.isArray(meta.videos) ? meta.videos : []) {
    const height = HEIGHT[String(v?.name || '').toLowerCase()];
    let url = typeof v?.url === 'string' ? v.url.replace(/^\/\//, 'https://') : '';
    try { if (new URL(url).protocol !== 'https:') url = ''; } catch { url = ''; }
    if (!height || !url || seen.has(height)) continue;
    seen.add(height); videos.push({ quality: height + 'p', height, url });
  }
  videos.sort((a, b) => b.height - a.height);
  return { title: String(meta.movie?.title || '').slice(0, 160), duration: Number(meta.movie?.duration) || 0, videos, error: videos.length ? '' : (meta.error || 'no-videos') };
}

const CACHE = new Map();
/** Cari semua kualitas untuk satu id video. Hasil dicache 10 menit (tautan bertanda tangan OK.ru berlaku lebih lama). */
export async function resolveOk(id, fetchImpl = fetch) {
  const hit = CACHE.get(id);
  if (hit && Date.now() - hit.at < 6e5) return hit.v;
  const get = async (url, accept) => {
    const r = await fetchImpl(url, { headers: { 'User-Agent': UA, 'Accept': accept, 'Accept-Language': 'id,en;q=0.8', Referer: 'https://ok.ru/' }, signal: AbortSignal.timeout(15000) });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.text();
  };
  let res = { title: '', duration: 0, videos: [], error: 'unreachable' };
  for (const page of ['https://ok.ru/videoembed/' + id, 'https://ok.ru/video/' + id]) {
    try {
      const p = parseOkPage(await get(page, 'text/html,*/*;q=0.8'));
      res = p;
      if (!p.videos.length && p.metadataUrl) { // metadata dimuat terpisah
        try { res = { ...p, ...fromMetadata(json(await get(p.metadataUrl, 'application/json,*/*;q=0.8'))) }; } catch { /* pakai hasil halaman */ }
      }
      if (res.videos.length) break;
    } catch { /* coba halaman berikutnya */ }
  }
  if (res.videos.length) { CACHE.set(id, { at: Date.now(), v: res }); if (CACHE.size > 200) CACHE.delete(CACHE.keys().next().value); }
  return res;
}

/** Ukuran file (byte) lewat permintaan Range 0-0; null bila sumber tidak menjawab. Hanya untuk label, tidak wajib. */
export async function fileSize(url, fetchImpl = fetch, ms = 2500) {
  try {
    const r = await fetchImpl(url, { headers: { 'User-Agent': UA, Range: 'bytes=0-0', Referer: 'https://ok.ru/' }, signal: AbortSignal.timeout(ms) });
    try { r.body?.cancel(); } catch { /* abaikan */ }
    const total = Number(/\/(\d+)\s*$/.exec(r.headers.get('content-range') || '')?.[1]) || (r.status === 200 ? Number(r.headers.get('content-length')) : 0);
    return total > 0 ? total : null;
  } catch { return null; }
}
