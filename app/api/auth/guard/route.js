/* Gerbang keamanan autentikasi (menutup M-03 & anti-brute-force):
   - check-signup: kebijakan kata sandi kuat (10+ char, huruf besar/kecil, angka, simbol, anti password lemah),
     tiket Turnstile WAJIB bila aktif, kode undangan server opsional (INVITE_CODE), rate limit pendaftaran ketat.
   - check-login / record-fail / record-success: proteksi brute-force progresif per IP & hash email
     (5 gagal -> kunci 5 menit, 10 -> 30 menit, 15 -> 2 jam). */
import { clientIp, env, guard, hashIdentifier, limiter, readJson, reply, safeEqual } from "../../../../lib/server/guard.mjs";
import { checkTicket } from "../../../../lib/challenge.mjs";
import {
  checkAllowedSignupEmail,
  checkAuthLock,
  checkPasswordStrength,
  clearAuthFail,
  recordAuthFail,
  recordStrike,
} from "../../../../lib/server/waf.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const signupLimit = limiter(5, 15 * 60_000, "auth-signup");
const guardLimit = limiter(40, 60_000, "auth-guard");

export async function GET(request) {
  const denied = await guard(request, { methods: ["GET"], appCheck: false });
  if (denied) return denied;
  return reply({
    ok: true,
    gmailOnly: true,
    inviteRequired: !!env("INVITE_CODE"),
    turnstileRequired: !!env("TURNSTILE_SECRET_KEY"),
  });
}

export async function POST(request) {
  const denied = await guard(request, { methods: ["POST"], burst: true });
  if (denied) return denied;

  const ip = clientIp(request);
  if (await guardLimit.async(ip)) {
    return reply({ ok: false, error: "Terlalu banyak permintaan autentikasi, tunggu sebentar" }, 429);
  }

  const parsed = await readJson(request, 4096);
  if (parsed.error) return reply({ ok: false, error: parsed.error }, parsed.status);

  const body = parsed.data;
  const action = String(body.action || "").trim();
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const emailKey = email ? `em:${hashIdentifier(email)}` : "";
  const ipKey = `ip:${ip}`;

  if (action === "check-login") {
    const lIp = checkAuthLock(ipKey);
    const lEm = emailKey ? checkAuthLock(emailKey) : { locked: false, retryAfterSec: 0 };
    const retry = Math.max(lIp.retryAfterSec, lEm.retryAfterSec);
    if (lIp.locked || lEm.locked) {
      return reply(
        { ok: false, locked: true, error: `Terlalu banyak percobaan login gagal. Coba lagi dalam ${Math.ceil(retry / 60)} menit.` },
        429,
        { "Retry-After": String(retry) }
      );
    }
    return reply({ ok: true, inviteRequired: !!env("INVITE_CODE") });
  }

  if (action === "record-fail") {
    const rIp = recordAuthFail(ipKey);
    const rEm = emailKey ? recordAuthFail(emailKey) : { locked: false, retryAfterSec: 0 };
    if (rIp.fails >= 5 && ip !== "anon") recordStrike(ip, 2);
    const retry = Math.max(rIp.retryAfterSec, rEm.retryAfterSec);
    if (rIp.locked || rEm.locked) {
      return reply(
        { ok: false, locked: true, error: `Akun dikunci sementara karena percobaan gagal berulang. Coba lagi dalam ${Math.ceil(retry / 60)} menit.` },
        429,
        { "Retry-After": String(retry) }
      );
    }
    return reply({ ok: true, remaining: Math.max(0, 5 - Math.max(rIp.fails, rEm.fails || 0)) });
  }

  if (action === "record-success") {
    if (emailKey) clearAuthFail(emailKey);
    clearAuthFail(ipKey);
    return reply({ ok: true });
  }

  if (action === "check-signup") {
    if (await signupLimit.async(ip)) {
      return reply({ ok: false, error: "Terlalu banyak pendaftaran dari jaringan ini. Coba lagi 15 menit lagi." }, 429);
    }
    // Wajib email @gmail.com untuk mencegah spam SMTP dan domain sekali pakai
    const emailErr = checkAllowedSignupEmail(email);
    if (emailErr) {
      return reply({ ok: false, error: emailErr }, 400);
    }
    // Wajib tiket Turnstile bila TURNSTILE_SECRET_KEY aktif di server
    if (env("TURNSTILE_SECRET_KEY") && env("CHALLENGE_SECRET")) {
      if (!body.ticket || !checkTicket(body.ticket, ip)) {
        if (ip !== "anon") recordStrike(ip, 2);
        return reply({ ok: false, error: "Verifikasi keamanan wajib diselesaikan sebelum mendaftar" }, 403);
      }
    }
    // Kode undangan opsional di sisi server untuk menutup pendaftaran bebas
    const inviteWant = env("INVITE_CODE");
    if (inviteWant) {
      const inviteGiven = typeof body.inviteCode === "string" ? body.inviteCode.trim() : "";
      if (!inviteGiven || !safeEqual(inviteGiven, inviteWant)) {
        recordAuthFail(ipKey);
        return reply({ ok: false, error: "Kode undangan komunitas tidak valid" }, 403);
      }
    }
    // Validasi kompleksitas kata sandi (menutup password lemah seperti "123456")
    const pwErr = checkPasswordStrength(body.password);
    if (pwErr) {
      return reply({ ok: false, error: pwErr }, 400);
    }
    return reply({ ok: true });
  }

  return reply({ ok: false, error: "Aksi autentikasi tidak dikenal" }, 400);
}
