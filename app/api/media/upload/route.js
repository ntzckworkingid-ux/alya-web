/* Upload media terautentikasi via server (menutup M-01 & M-02):
   - Wajib Firebase Auth ID token valid + email_verified === true
   - Validasi magic bytes biner (anti SVG/HTML/JS/spoof MIME)
   - Path dikunci ke folder UID pemilik (<uid>/<ts>_<rand>.<ext>)
   - Menggunakan SUPABASE_SERVICE_ROLE_KEY hanya di server; tidak ada izin upload anonim. */
import { clientIp, guard, limiter, reply } from "../../../../lib/server/guard.mjs";
import { authenticateRequest } from "../../../../lib/server/firebase-auth.mjs";
import {
  MAX_VIDEO_BYTES,
  buildMediaObjectPath,
  signPrivateMediaPath,
  supabaseServerConfig,
  validateMediaPayload,
} from "../../../../lib/server/media.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const ipLimit = limiter(25, 5 * 60_000, "media-upload-ip");
const uidLimit = limiter(15, 5 * 60_000, "media-upload-uid");

export async function POST(request) {
  const denied = await guard(request, { methods: ["POST"], burst: true });
  if (denied) return denied;

  const ip = clientIp(request);
  if (await ipLimit.async(ip)) {
    return reply({ ok: false, error: "Terlalu banyak unggahan dari jaringan ini, tunggu sebentar" }, 429);
  }

  const auth = await authenticateRequest(request, { requireVerified: true });
  if (!auth.ok) {
    return reply({ ok: false, error: auth.error }, auth.status);
  }
  if (await uidLimit.async(auth.uid)) {
    return reply({ ok: false, error: "Batas unggahan sementara tercapai, tunggu beberapa menit" }, 429);
  }

  const cfg = supabaseServerConfig();
  if (!cfg.url || !cfg.serviceKey) {
    return reply(
      { ok: false, error: "Penyimpanan media server belum dikonfigurasi (isi SUPABASE_URL & SUPABASE_SERVICE_ROLE_KEY)" },
      503
    );
  }

  const declaredLen = Number(request.headers.get("content-length") || 0);
  if (Number.isFinite(declaredLen) && declaredLen > MAX_VIDEO_BYTES + 1024 * 64) {
    return reply({ ok: false, error: "Ukuran berkas melebihi batas maksimal 40 MB" }, 413);
  }

  let bytes;
  let declaredMime = "";
  let scope = "media";

  try {
    const ct = (request.headers.get("content-type") || "").toLowerCase();
    if (ct.includes("multipart/form-data")) {
      const form = await request.formData();
      const file = form.get("file");
      scope = String(form.get("scope") || "media").trim().toLowerCase();
      if (!file || typeof file.arrayBuffer !== "function") {
        return reply({ ok: false, error: "Berkas tidak ditemukan" }, 400);
      }
      if (file.size > MAX_VIDEO_BYTES) {
        return reply({ ok: false, error: "Ukuran berkas melebihi batas maksimal 40 MB" }, 413);
      }
      declaredMime = String(file.type || "");
      bytes = new Uint8Array(await file.arrayBuffer());
    } else {
      const sp = new URL(request.url).searchParams;
      scope = (sp.get("scope") || "media").trim().toLowerCase();
      declaredMime = ct.split(";")[0].trim();
      const buf = await request.arrayBuffer();
      if (buf.byteLength > MAX_VIDEO_BYTES) {
        return reply({ ok: false, error: "Ukuran berkas melebihi batas maksimal 40 MB" }, 413);
      }
      bytes = new Uint8Array(buf);
    }
  } catch {
    return reply({ ok: false, error: "Gagal membaca berkas unggahan" }, 400);
  }

  if (!bytes || bytes.byteLength === 0) {
    return reply({ ok: false, error: "Berkas kosong" }, 400);
  }

  const check = validateMediaPayload(bytes, declaredMime);
  if (!check.ok) {
    return reply({ ok: false, error: check.error }, check.status);
  }

  // Avatar publik (opsional jika SUPABASE_AVATAR_BUCKET diatur) hanya boleh gambar
  const usePublicAvatar = scope === "avatar" && check.kind === "image" && !!cfg.avatarBucket;
  const targetBucket = usePublicAvatar ? cfg.avatarBucket : cfg.bucket;
  const objectPath = buildMediaObjectPath(auth.uid, check.ext);

  try {
    const up = await fetch(`${cfg.url}/storage/v1/object/${encodeURIComponent(targetBucket)}/${objectPath}`, {
      method: "POST",
      headers: {
        apikey: cfg.serviceKey,
        Authorization: `Bearer ${cfg.serviceKey}`,
        "Content-Type": check.mime,
        "x-upsert": "false",
        "cache-control": usePublicAvatar ? "max-age=31536000" : "private, max-age=3600",
      },
      body: bytes,
      signal: AbortSignal.timeout(45_000),
      cache: "no-store",
    });

    if (!up.ok) {
      await up.body?.cancel().catch(() => {});
      return reply({ ok: false, error: "Penyimpanan media menolak berkas (HTTP " + up.status + ")" }, 502);
    }

    if (usePublicAvatar) {
      const publicUrl = `${cfg.url}/storage/v1/object/public/${targetBucket}/${objectPath}`;
      return reply({ ok: true, url: publicUrl, path: objectPath, mime: check.mime, kind: check.kind, private: false }, 200);
    }

    const signedUrl = signPrivateMediaPath(objectPath);
    return reply({ ok: true, url: signedUrl, path: objectPath, mime: check.mime, kind: check.kind, private: true }, 200);
  } catch (e) {
    return reply(
      { ok: false, error: e?.name === "TimeoutError" ? "Unggahan terlalu lama, coba lagi" : "Gagal mengunggah ke penyimpanan" },
      504
    );
  }
}
