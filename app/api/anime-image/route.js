import { proxyableImage } from '../../../lib/anime-image.mjs';
import { clientIp, guard, limiter } from '../../../lib/server/guard.mjs';

export const runtime = 'nodejs';
const rateLimit = limiter(240, 60_000);

export async function GET(request) {
  const denied = await guard(request, { appCheck: false, methods: ['GET'] });
  if (denied) return denied;
  if (rateLimit(clientIp(request))) return new Response('Terlalu banyak permintaan', { status: 429, headers: { 'Cache-Control': 'no-store', 'Retry-After': '30' } });
  const url = new URL(request.url).searchParams.get('url');
  if (!proxyableImage(url)) return new Response('Invalid poster URL', { status: 400, headers: { 'X-Content-Type-Options': 'nosniff' } });
  try {
    const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(12000), headers: { 'User-Agent': 'okhttp/4.12.0', Referer: new URL(url).hostname === 'xyz-api.animein.net' ? 'https://animeinweb.com/' : new URL(url).origin + '/', Accept: 'image/webp,image/jpeg,image/png,image/avif' }, next: { revalidate: 86400 } });
    const type = response.headers.get('content-type')?.split(';')[0];
    if (!response.ok || !/^image\/(jpeg|png|webp|avif|gif)$/.test(type || '') || !response.body) throw Error('Invalid image response');
    const reader = response.body.getReader(), parts = [];
    let size = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 5 * 1024 * 1024) { await reader.cancel(); throw Error('Image too large'); }
      parts.push(value);
    }
    return new Response(new Blob(parts, { type }), { headers: { 'Content-Type': type, 'Cache-Control': 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff', 'Cross-Origin-Resource-Policy': 'same-origin' } });
  } catch {
    return new Response('Poster source unavailable', { status: 502, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
  }
}
