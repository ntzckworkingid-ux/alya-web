import { webtoonRef } from '../../../komik/js/model.mjs';
import { clientIp, guard, limiter, reply, securityHeaders } from '../../../lib/server/guard.mjs';

export const runtime = 'nodejs';
const BASE = 'https://api.kyzzz.xyz/api/manga/webtoon';
const UPSTREAM = { home: 'home', search: 'search', detail: 'detail', chapter: 'download', jadwal: 'jadwal' };
const HARI = ['senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu', 'minggu'];
const rateLimit = limiter(90, 60_000);

export async function GET(request) {
  const p = new URL(request.url).searchParams, action = p.get('action') || 'home';
  if (!UPSTREAM[action]) return reply({ ok: false, error: 'Permintaan tidak dikenal.' }, 400);
  const denied = await guard(request, { methods: ['GET'] });
  if (denied) return denied;
  if (rateLimit(clientIp(request))) return reply({ ok: false, error: 'Terlalu banyak permintaan. Coba lagi sebentar.' }, 429);
  const apikey = (process.env.APIKEY_KYZZZ || '').trim();
  if (!apikey) return reply({ ok: false, error: 'APIKEY_KYZZZ belum diatur pada environment server.' }, 500);
  const up = new URL(BASE + '/' + UPSTREAM[action]);
  if (action === 'search') {
    const q = (p.get('q') || '').trim();
    if (!q || q.length > 120) return reply({ ok: false, error: 'Isi pencarian maksimal 120 karakter.' }, 400);
    up.searchParams.set('query', q);
  }
  if (action === 'jadwal') {
    const hari = (p.get('hari') || '').trim().toLowerCase();
    if (!HARI.includes(hari)) return reply({ ok: false, error: 'Hari tidak valid.' }, 400);
    up.searchParams.set('hari', hari);
  }
  if (action === 'detail' || action === 'chapter') {
    const raw = p.get('slug') || '', ref = webtoonRef(raw);
    if (!ref) return reply({ ok: false, error: 'Komik atau chapter tidak valid: ' + raw.slice(0, 80) }, 400);
    up.searchParams.set('url', ref);
  }
  up.searchParams.set('apikey', apikey);
  try {
    const timeout = new AbortController(), timer = setTimeout(() => timeout.abort(), 30000);
    let r;
    try { r = await fetch(up, { headers: { Accept: 'application/json' }, cache: 'no-store', signal: AbortSignal.any([request.signal, timeout.signal]) }); }
    finally { clearTimeout(timer); }
    if (!r.ok) { await r.body?.cancel(); return reply({ ok: false, error: 'Sumber komik sedang tidak tersedia. Coba lagi.' }, r.status === 429 ? 429 : 502); }
    const body = await r.json();
    if (body?.status === false || body?.success === false || body?.ok === false) return reply({ ok: false, error: 'Data komik belum tersedia. Coba lagi.' }, 502);
    return Response.json({ ok: true, data: body?.result ?? body?.data ?? body }, { headers: securityHeaders({ 'Cache-Control': 'private, max-age=60' }) });
  } catch {
    return reply({ ok: false, error: 'Koneksi ke sumber komik terputus atau terlalu lama.' }, 502);
  }
}
