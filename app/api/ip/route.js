import { clientIp, guard, limiter, reply } from "../../../lib/server/guard.mjs";

export const dynamic = "force-dynamic";
const tooMany = limiter(60, 60_000);

export async function GET(request) {
  const denied = await guard(request, { methods: ["GET"] });
  if (denied) return denied;
  const ip = clientIp(request);
  if (tooMany(ip)) return reply({ ok: false, error: "Terlalu banyak permintaan" }, 429);
  return reply({ ip: ip === "anon" ? "" : ip });
}
