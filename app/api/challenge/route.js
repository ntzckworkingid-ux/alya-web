import { guard, reply, limiter, clientIp, env, readJson } from "../../../lib/server/guard.mjs";
import { verifyTurnstile, issueTicket } from "../../../lib/challenge.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const tooMany = limiter(20, 60_000);

export async function POST(request) {
  const denied = await guard(request, { methods: ["POST"] });
  if (denied) return denied;
  const ip = clientIp(request);
  if (tooMany(ip)) return reply({ ok: false, error: "Terlalu banyak percobaan, tunggu sebentar" }, 429);
  if (!env("TURNSTILE_SECRET_KEY") || !env("CHALLENGE_SECRET")) return reply({ ok: false, error: "Challenge belum dikonfigurasi di server" }, 500);
  const parsed = await readJson(request, 8192);
  if (parsed.error) return reply({ ok: false, error: parsed.error }, parsed.status);
  try {
    if (!(await verifyTurnstile(parsed.data.token, ip))) return reply({ ok: false, error: "Verifikasi ditolak, coba lagi" }, 403);
    return reply({ ok: true, ticket: issueTicket(ip) });
  } catch {
    return reply({ ok: false, error: "Server verifikasi tidak merespons" }, 502);
  }
}
