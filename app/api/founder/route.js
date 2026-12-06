import { guard, reply, limiter, clientIp, env, safeEqual, readJson } from "../../../lib/server/guard.mjs";
import { checkTicket } from "../../../lib/challenge.mjs";
import { authenticateRequest } from "../../../lib/server/firebase-auth.mjs";
import { checkAuthLock, clearAuthFail, recordAuthFail, recordStrike } from "../../../lib/server/waf.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const tooMany = limiter(5, 10 * 60_000, "founder-claim");

export async function POST(request) {
  const denied = await guard(request, { methods: ["POST"], burst: true });
  if (denied) return denied;

  const ip = clientIp(request);
  const lockKey = `founder:${ip}`;
  const lock = checkAuthLock(lockKey);
  if (lock.locked) {
    return reply(
      { ok: false, error: "Terlalu banyak percobaan kode founder, coba lagi nanti" },
      429,
      { "Retry-After": String(lock.retryAfterSec) }
    );
  }
  if (await tooMany.async(ip)) {
    return reply({ ok: false, error: "Terlalu banyak percobaan" }, 429);
  }

  // Wajib akun login + email terverifikasi agar tidak bisa di-bruteforce secara anonim
  const auth = await authenticateRequest(request, { requireVerified: true });
  if (!auth.ok) {
    return reply({ ok: false, error: auth.error }, auth.status);
  }

  const want = env("FOUNDER_CODE");
  if (!want || want.length < 16) return reply({ ok: false }, 403);

  const parsed = await readJson(request, 4096);
  if (parsed.error) return reply({ ok: false }, parsed.status || 400);
  const body = parsed.data;

  // Tiket Turnstile WAJIB bila server mengaktifkan Turnstile (tidak lagi opsional!)
  if (env("TURNSTILE_SECRET_KEY") && env("CHALLENGE_SECRET")) {
    if (!body.ticket || !checkTicket(body.ticket, ip)) {
      recordAuthFail(lockKey);
      if (ip !== "anon") recordStrike(ip, 2);
      return reply({ ok: false, error: "Verifikasi keamanan diperlukan" }, 403);
    }
  } else if (body.ticket && env("CHALLENGE_SECRET") && !checkTicket(body.ticket, ip)) {
    return reply({ ok: false }, 403);
  }

  const code = typeof body.code === "string" ? body.code.trim() : "";
  if (!code || code.length > 200) {
    recordAuthFail(lockKey);
    return reply({ ok: false }, 400);
  }

  const ok = safeEqual(code, want);
  if (!ok) {
    recordAuthFail(lockKey);
    if (ip !== "anon") recordStrike(ip, 2);
    return reply({ ok: false }, 403);
  }

  clearAuthFail(lockKey);
  return reply({ ok: true, uid: auth.uid });
}
