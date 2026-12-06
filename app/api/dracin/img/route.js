import { clientIp, guard, limiter, safeHttpsUrl } from '../../../../lib/server/guard.mjs';

export const runtime = 'nodejs';

const MAX_BYTES = 8 * 1024 * 1024;
const VALID_IMG = /^image\/(jpeg|png|webp|avif|gif)$/i;
const HEIC_URL = /\.(?:heic|heif)(?:$|[?#])/i;
const DRACIN_IMG_HOSTS = /(^|\.)(ibyteimg\.com|byteimg\.com|ibytedtos\.com|bytedance\.com|byteoversea\.com|dramaboxdb\.com|dramabox\.com|tiktokcdn\.com|hwztchapter\.com|melolo\.net|melolo\.tv|melolo\.com|wsrv\.nl|kyzzz\.xyz|cloudfront\.net|akamaized\.net)$/i;
const rateLimit = limiter(240, 60_000);
const UA = 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36';

function isHeicBytes(bytes) {
  if (!bytes || bytes.length < 12) return false;
  if (bytes[4] !== 0x66 || bytes[5] !== 0x74 || bytes[6] !== 0x79 || bytes[7] !== 0x70) return false;
  const brand = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]).toLowerCase();
  return brand === 'heic' || brand === 'heix' || brand === 'hevc' || brand === 'hevx' || brand === 'mif1' || brand === 'msf1';
}

function sniffImageType(bytes, fallbackType) {
  if (!bytes || bytes.length < 12) return VALID_IMG.test(fallbackType) ? fallbackType : '';
  if (isHeicBytes(bytes)) return 'image/heic';
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'image/png';
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) return 'image/gif';
  if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) return 'image/webp';
  return VALID_IMG.test(fallbackType) ? fallbackType : '';
}

async function readBounded(response) {
  if (!response.body) return null;
  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      total += value.length;
      if (total > MAX_BYTES) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } catch {
    try { await reader.cancel(); } catch {}
    return null;
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

async function fetchDirect(targetUrl) {
  const res = await fetch(targetUrl, {
    redirect: 'manual',
    signal: AbortSignal.timeout(12_000),
    headers: {
      'User-Agent': UA,
      Referer: targetUrl.origin + '/',
      Accept: 'image/webp,image/avif,image/jpeg,image/png,image/*;q=0.8'
    }
  });
  if (!res.ok) {
    try { await res.body?.cancel(); } catch {}
    return null;
  }
  const rawType = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  const bytes = await readBounded(res);
  if (!bytes || !bytes.length) return null;
  const type = sniffImageType(bytes, rawType);
  if (!VALID_IMG.test(type)) return null;
  return { bytes, type };
}

async function fetchTranscoded(targetUrl) {
  const transcodeUrl = new URL('https://wsrv.nl/');
  transcodeUrl.searchParams.set('url', targetUrl.href);
  transcodeUrl.searchParams.set('output', 'webp');
  transcodeUrl.searchParams.set('q', '82');
  transcodeUrl.searchParams.set('w', '480');
  const res = await fetch(transcodeUrl, {
    redirect: 'error',
    signal: AbortSignal.timeout(15_000),
    headers: {
      'User-Agent': UA,
      Accept: 'image/webp,image/jpeg,image/png'
    }
  });
  if (!res.ok) {
    try { await res.body?.cancel(); } catch {}
    return null;
  }
  const rawType = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  const bytes = await readBounded(res);
  if (!bytes || !bytes.length) return null;
  const type = sniffImageType(bytes, rawType);
  if (!VALID_IMG.test(type)) return null;
  return { bytes, type };
}

export async function GET(request) {
  const denied = await guard(request, { appCheck: false, methods: ['GET'] });
  if (denied) return denied;
  if (rateLimit(clientIp(request))) {
    return new Response('Terlalu banyak permintaan', { status: 429, headers: { 'Cache-Control': 'no-store', 'Retry-After': '30' } });
  }
  const raw = new URL(request.url).searchParams.get('u') || '';
  const target = safeHttpsUrl(raw, DRACIN_IMG_HOSTS);
  if (!target) {
    return new Response('URL gambar tidak valid', { status: 400, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
  }
  try {
    let result = null;
    if (HEIC_URL.test(target.pathname + target.search)) {
      result = await fetchTranscoded(target);
      if (!result) {
        const alt = new URL(target.href);
        alt.pathname = alt.pathname.replace(/\.(?:heic|heif)$/i, '.jpeg');
        result = await fetchDirect(alt);
      }
    } else {
      result = await fetchDirect(target);
      if (!result) result = await fetchTranscoded(target);
    }
    if (!result) {
      return new Response('Poster tidak tersedia', { status: 502, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
    }
    return new Response(result.bytes, {
      status: 200,
      headers: {
        'Content-Type': result.type,
        'Cache-Control': 'public, max-age=86400',
        'X-Content-Type-Options': 'nosniff',
        'Cross-Origin-Resource-Policy': 'same-origin'
      }
    });
  } catch {
    return new Response('Poster tidak tersedia', { status: 502, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
  }
}
