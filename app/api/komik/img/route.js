import { clientIp, guard, limiter, safeHttpsUrl } from '../../../../lib/server/guard.mjs';

export const runtime = 'nodejs';
const okHost = /(^|\.)(webtoons\.com|pstatic\.net)$/i;
const rateLimit = limiter(240, 60_000);

export async function GET(request) {
  const denied = await guard(request, { appCheck: false, methods: ['GET'] });
  if (denied) return denied;
  if (rateLimit(clientIp(request))) return new Response('Terlalu banyak permintaan', { status: 429, headers: { 'Cache-Control': 'no-store', 'Retry-After': '30' } });
  const u = safeHttpsUrl(new URL(request.url).searchParams.get('u') || '', okHost);
  if (!u) return new Response('Host tidak diizinkan', { status: 400, headers: { 'X-Content-Type-Options': 'nosniff' } });
  try {
    const r = await fetch(u, { redirect: 'error', signal: AbortSignal.timeout(15000), headers: { 'User-Agent': 'Mozilla/5.0', Referer: 'https://www.webtoons.com/', Accept: 'image/webp,image/jpeg,image/png,image/avif,image/*' } });
    const type = r.headers.get('content-type')?.split(';')[0] || '';
    if (!r.ok || !/^image\/(jpeg|png|webp|avif|gif)$/.test(type) || !r.body) throw Error('bad');
    const reader = r.body.getReader(), parts = [];
    let size = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 8 * 1024 * 1024) { await reader.cancel(); throw Error('big'); }
      parts.push(value);
    }
    return new Response(new Blob(parts, { type }), { headers: { 'Content-Type': type, 'Cache-Control': 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff', 'Cross-Origin-Resource-Policy': 'same-origin' } });
  } catch {
    return new Response('Gambar tidak tersedia', { status: 502, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
  }
}
