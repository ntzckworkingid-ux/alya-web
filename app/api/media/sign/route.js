/* Penerbit ulang signed URL berumur pendek untuk berkas di bucket media privat.
   Hanya anggota terautentikasi dan terverifikasi email yang bisa meminta tautan baru. */
import { clientIp, guard, limiter, readJson, reply } from "../../../../lib/server/guard.mjs";
import { authenticateRequest } from "../../../../lib/server/firebase-auth.mjs";
import { isValidObjectPath, signPrivateMediaPath } from "../../../../lib/server/media.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const signLimit = limiter(120, 60_000, "media-sign");

export async function POST(request) {
  const denied = await guard(request, { methods: ["POST"] });
  if (denied) return denied;
  if (await signLimit.async(clientIp(request))) {
    return reply({ ok: false, error: "Terlalu banyak permintaan" }, 429);
  }
  const auth = await authenticateRequest(request, { requireVerified: true });
  if (!auth.ok) return reply({ ok: false, error: auth.error }, auth.status);

  const parsed = await readJson(request, 8192);
  if (parsed.error) return reply({ ok: false, error: parsed.error }, parsed.status);

  const rawPaths = Array.isArray(parsed.data.paths)
    ? parsed.data.paths.slice(0, 30)
    : typeof parsed.data.path === "string"
      ? [parsed.data.path]
      : [];

  if (!rawPaths.length) {
    return reply({ ok: false, error: "Daftar path media kosong" }, 400);
  }

  const urls = {};
  for (const raw of rawPaths) {
    const clean = String(raw || "").replace(/^media:/, "").trim();
    if (!isValidObjectPath(clean)) continue;
    try {
      urls[clean] = signPrivateMediaPath(clean);
    } catch {
      return reply({ ok: false, error: "Konfigurasi penandatanganan media belum siap" }, 500);
    }
  }
  return reply({ ok: true, urls });
}
