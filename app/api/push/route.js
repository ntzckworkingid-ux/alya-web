import SETTING from '../../../lib/setting.js';
import { validPush, parseSubs, pushPayload } from '../../../lib/push.mjs';
import { clientIp, guard, limiter, readJson, reply } from '../../../lib/server/guard.mjs';
import { authenticateRequest } from '../../../lib/server/firebase-auth.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const pid = SETTING.firebase.projectId;
const BASE = `https://firestore.googleapis.com/v1/projects/${pid}/databases/(default)/documents/pushSubs`;
const tooMany = limiter(10, 60_000);

export async function POST(request) {
  const denied = await guard(request, { methods: ['POST'], burst: true });
  if (denied) return denied;
  if (tooMany(clientIp(request))) return reply({ error: 'Terlalu banyak permintaan' }, 429);
  const authCheck = await authenticateRequest(request, { requireVerified: true });
  if (!authCheck.ok) return reply({ error: authCheck.error }, authCheck.status);
  const token = authCheck.token;
  const parsed = await readJson(request, 32768);
  if (parsed.error) return reply({ error: parsed.error }, parsed.status);
  const p = validPush(parsed.data);
  if (!p) return reply({ error: 'Judul dan isi wajib diisi' }, 400);
  const priv = process.env.VAPID_PRIVATE_KEY, pub = (process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || '').trim();
  if (!priv || !pub) return reply({ error: 'VAPID_PRIVATE_KEY belum diisi di env server' }, 500);

  const auth = { Authorization: 'Bearer ' + token };
  const subs = [];
  let page = '';
  for (let i = 0; i < 20; i++) {
    const r = await fetch(BASE + '?pageSize=300' + (page ? '&pageToken=' + encodeURIComponent(page) : ''), { headers: auth, cache: 'no-store', signal: AbortSignal.timeout(15000) });
    if (r.status === 401 || r.status === 403) return reply({ error: 'Hanya founder yang boleh mengirim push' }, 403);
    if (!r.ok) return reply({ error: 'Firestore HTTP ' + r.status }, 502);
    const j = await r.json();
    subs.push(...parseSubs(j));
    if (!j.nextPageToken) break;
    page = j.nextPageToken;
  }
  const webpush = (await import('web-push')).default;
  webpush.setVapidDetails((process.env.VAPID_SUBJECT || '').trim() || 'https://' + SETTING.firebase.authDomain, pub, priv.trim());
  const payload = pushPayload(p);
  let sent = 0, gone = 0, failed = 0;
  for (let i = 0; i < subs.length; i += 25) {
    await Promise.all(subs.slice(i, i + 25).map(async s => {
      try { await webpush.sendNotification(s.sub, payload, { TTL: 86400, urgency: 'high' }); sent++; }
      catch (e) {
        if (e.statusCode === 404 || e.statusCode === 410) { gone++; fetch(`${BASE}/${encodeURIComponent(s.id)}`, { method: 'DELETE', headers: auth }).catch(() => {}); }
        else failed++;
      }
    }));
  }
  return reply({ sent, gone, failed, total: subs.length });
}
