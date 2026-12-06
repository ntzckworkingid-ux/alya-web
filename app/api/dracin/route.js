import { clientIp, guard, limiter, reply, securityHeaders } from '../../../lib/server/guard.mjs';

export const runtime = 'nodejs';
const BASE = 'https://api.kyzzz.xyz/api/streaming/dramabox';
const LOCALE = 'in';
const ACTIONS = new Set(['home', 'browse', 'feed', 'detail', 'stream', 'search']);
const rateLimit = limiter(240, 60_000);
const validId = value => /^\d{5,32}$/.test(String(value || ''));
const validCategory = value => /^\d{1,10}$/.test(String(value || ''));
const validPosition = value => /^[a-z0-9_-]{1,40}$/i.test(String(value || ''));
const bad = message => reply({ ok: false, error: message }, 400);

// Halaman opsional: 1 tidak dikirim ke sumber. Mengembalikan null bila tidak valid.
function pageOf(params, max) {
  const page = Number(params.get('page') || 1);
  return Number.isInteger(page) && page >= 1 && page <= max ? page : null;
}

export async function GET(request) {
  const denied = await guard(request, { methods: ['GET'] });
  if (denied) return denied;
  if (rateLimit(clientIp(request))) return reply({ ok: false, error: 'Terlalu banyak permintaan. Coba lagi sebentar.' }, 429);

  const params = new URL(request.url).searchParams;
  const action = params.get('action') || 'home';
  if (!ACTIONS.has(action)) return bad('Aksi Dracin tidak dikenal.');

  const apikey = (process.env.APIKEY_KYZZZ || '').trim();
  if (!apikey) return reply({ ok: false, error: 'APIKEY_KYZZZ belum diatur pada environment server.' }, 500);

  const upstream = new URL(BASE + '/' + action);
  if (action === 'search') {
    const query = (params.get('q') || '').trim();
    if (!query || query.length > 120) return bad('Isi pencarian 1–120 karakter.');
    const page = pageOf(params, 10);
    if (!page) return bad('Halaman pencarian tidak valid.');
    upstream.searchParams.set('query', query);
    upstream.searchParams.set('page', String(page));
  }
  if (action === 'browse') {
    const categoryId = params.get('category_id') || '';
    if (!validCategory(categoryId)) return bad('ID kategori tidak valid.');
    const page = pageOf(params, 50);
    if (!page) return bad('Halaman kategori tidak valid.');
    upstream.searchParams.set('category_id', categoryId);
    upstream.searchParams.set('page', String(page));
  }
  if (action === 'feed') {
    const position = params.get('position') || 'top-hits';
    if (!validPosition(position)) return bad('Posisi feed tidak valid.');
    const page = pageOf(params, 50);
    if (!page) return bad('Halaman feed tidak valid.');
    upstream.searchParams.set('position', position);
    upstream.searchParams.set('page', String(page));
  }
  if (action === 'detail' || action === 'stream') {
    const dramaId = params.get('drama_id') || '';
    if (!validId(dramaId)) return bad('ID drama tidak valid.');
    upstream.searchParams.set('drama_id', dramaId);
  }
  if (action === 'stream') {
    const episode = Number(params.get('episode') || '');
    if (!Number.isInteger(episode) || episode < 1 || episode > 999) return bad('Nomor episode tidak valid.');
    upstream.searchParams.set('episode', String(episode));
  }
  upstream.searchParams.set('locale', LOCALE);
  upstream.searchParams.set('apikey', apikey);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), action === 'stream' ? 35_000 : 22_000);
  try {
    const response = await fetch(upstream, {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: AbortSignal.any([request.signal, controller.signal])
    });
    if (!response.ok) {
      await response.body?.cancel();
      return reply({ ok: false, error: response.status === 429 ? 'Sumber Dracin sedang sibuk. Coba lagi.' : 'Sumber Dracin sedang tidak tersedia.' }, response.status === 429 ? 429 : 502);
    }
    const data = await response.json().catch(() => null);
    if (!data || typeof data !== 'object' || data.ok === false || data.status === false || data.success === false || data.error) {
      return reply({ ok: false, error: data?.message || data?.error || 'Respons dari sumber Dracin tidak valid.' }, 502);
    }
    const maxAge = action === 'stream' ? 0 : action === 'detail' ? 45 : action === 'search' ? 30 : 60;
    return Response.json({ ok: true, data }, {
      headers: securityHeaders({ 'Cache-Control': maxAge ? `private, max-age=${maxAge}` : 'no-store' })
    });
  } catch (error) {
    const message = error?.name === 'AbortError' ? 'Sumber Dracin terlalu lama merespons.' : 'Koneksi ke sumber Dracin terputus.';
    return reply({ ok: false, error: message }, 502);
  } finally { clearTimeout(timer); }
}
