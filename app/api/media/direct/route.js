/* Upload besar langsung ke Supabase (melewati batas body ~4,5 MB fungsi serverless Vercel -> HTTP 413).
   Alur:
   1) POST {action:"init", mime, size}  -> server cek login + email terverifikasi, buat path <uid>/..., minta signed upload URL ke Supabase
   2) Browser PUT file langsung ke Supabase memakai URL itu (tidak lewat Vercel)
   3) POST {action:"done", path}        -> server baca byte awal file, cek magic bytes + ukuran; kalau tidak valid file dihapus.
      Kalau valid, server mengembalikan signed URL privat (/api/media/file?...) seperti route upload biasa. */
import { clientIp, env, guard, limiter, readJson, reply } from "../../../../lib/server/guard.mjs";
import { authenticateRequest } from "../../../../lib/server/firebase-auth.mjs";
import {
  buildMediaObjectPath,
  isValidObjectPath,
  mimeForExt,
  sniffMediaBytes,
  signPrivateMediaPath,
  supabaseServerConfig,
  validateMediaPayload,
} from "../../../../lib/server/media.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const ipLimit = limiter(40, 5 * 60_000, "media-direct-ip");
const uidLimit = limiter(30, 5 * 60_000, "media-direct-uid");

const MIME_EXT = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif",
  "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov", "video/3gpp": "3gp",
};
const MAX_BY_KIND = { image: 8 * 1024 * 1024, video: 40 * 1024 * 1024 };

const encPath = p => p.split("/").map(encodeURIComponent).join("/");

async function removeObject(cfg, path) {
  try {
    const r = await fetch(`${cfg.url}/storage/v1/object/${encodeURIComponent(cfg.bucket)}/${encPath(path)}`, {
      method: "DELETE",
      headers: { apikey: cfg.serviceKey, Authorization: `Bearer ${cfg.serviceKey}` },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    await r.body?.cancel().catch(() => {});
  } catch {}
}

export async function POST(request) {
  const denied = await guard(request, { methods: ["POST"], burst: true });
  if (denied) return denied;

  const ip = clientIp(request);
  if (await ipLimit.async(ip)) {
    return reply({ ok: false, error: "Terlalu banyak unggahan dari jaringan ini, tunggu sebentar" }, 429);
  }
  const auth = await authenticateRequest(request, { requireVerified: true });
  if (!auth.ok) return reply({ ok: false, error: auth.error }, auth.status);
  if (await uidLimit.async(auth.uid)) {
    return reply({ ok: false, error: "Batas unggahan sementara tercapai, tunggu beberapa menit" }, 429);
  }

  const cfg = supabaseServerConfig();
  if (!cfg.url || !cfg.serviceKey) {
    return reply({ ok: false, error: "Penyimpanan media server belum dikonfigurasi (isi SUPABASE_URL & SUPABASE_SERVICE_ROLE_KEY)" }, 503);
  }

  const parsed = await readJson(request, 2048);
  if (parsed.error) return reply({ ok: false, error: parsed.error }, parsed.status);
  const body = parsed.data;

  /* ---------- 1) init: terbitkan signed upload URL ---------- */
  if (body.action === "init") {
    const mime = String(body.mime || "").split(";")[0].trim().toLowerCase();
    const ext = MIME_EXT[mime];
    const size = Number(body.size);
    if (!ext) return reply({ ok: false, error: "Format file tidak didukung" }, 415);
    if (!Number.isFinite(size) || size <= 0) return reply({ ok: false, error: "Ukuran file tidak valid" }, 400);
    const kind = mime.startsWith("video/") ? "video" : "image";
    if (size > MAX_BY_KIND[kind]) {
      return reply({ ok: false, error: `Ukuran ${kind === "video" ? "video" : "gambar"} melebihi batas maksimal ${MAX_BY_KIND[kind] / 1048576} MB` }, 413);
    }

    const path = buildMediaObjectPath(auth.uid, ext);
    try {
      const r = await fetch(`${cfg.url}/storage/v1/object/upload/sign/${encodeURIComponent(cfg.bucket)}/${encPath(path)}`, {
        method: "POST",
        headers: { apikey: cfg.serviceKey, Authorization: `Bearer ${cfg.serviceKey}`, "Content-Type": "application/json", "x-upsert": "false" },
        body: "{}",
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
      });
      if (!r.ok) {
        await r.body?.cancel().catch(() => {});
        return reply({ ok: false, error: "Penyimpanan media menolak permintaan (HTTP " + r.status + ")" }, 502);
      }
      const j = await r.json().catch(() => ({}));
      const rel = typeof j.url === "string" ? j.url : "";
      const token = j.token || (rel.match(/[?&]token=([^&]+)/) || [])[1] || "";
      if (!token) return reply({ ok: false, error: "Penyimpanan media tidak mengembalikan token unggah" }, 502);
      const uploadUrl = `${cfg.url}/storage/v1/object/upload/sign/${encodeURIComponent(cfg.bucket)}/${encPath(path)}?token=${encodeURIComponent(token)}`;
      /* anon key bersifat publik (dilindungi RLS); dipakai gateway Supabase sebagai header apikey. Opsional. */
      const apikey = env("NEXT_PUBLIC_SUPABASE_KEY") || env("NEXT_PUBLIC_SUPABASE_ANON_KEY") || env("SUPABASE_ANON_KEY");
      return reply({ ok: true, path, uploadUrl, apikey });
    } catch (e) {
      return reply({ ok: false, error: e?.name === "TimeoutError" ? "Penyimpanan media tidak merespons" : "Gagal menyiapkan unggahan" }, 504);
    }
  }

  /* ---------- 3) done: validasi isi file yang sudah ada di storage ---------- */
  if (body.action === "done") {
    const path = String(body.path || "").trim();
    if (!isValidObjectPath(path) || !path.startsWith(auth.uid.replace(/[^A-Za-z0-9_-]/g, "") + "/")) {
      return reply({ ok: false, error: "Path media tidak valid" }, 400);
    }
    try {
      const r = await fetch(`${cfg.url}/storage/v1/object/${encodeURIComponent(cfg.bucket)}/${encPath(path)}`, {
        headers: { apikey: cfg.serviceKey, Authorization: `Bearer ${cfg.serviceKey}`, Range: "bytes=0-63" },
        cache: "no-store",
        signal: AbortSignal.timeout(15_000),
      });
      if (!r.ok) {
        await r.body?.cancel().catch(() => {});
        return reply({ ok: false, error: "File belum ditemukan di penyimpanan (HTTP " + r.status + ")" }, 404);
      }
      const cr = r.headers.get("content-range") || "";
      const total = Number((cr.split("/")[1] || "") || r.headers.get("content-length") || 0);
      /* baca maksimal 64 byte awal saja, sisanya dibuang (jaga-jaga kalau Range diabaikan) */
      const reader = r.body.getReader();
      const chunks = []; let got = 0;
      while (got < 64) {
        const { value, done } = await reader.read();
        if (done) break;
        chunks.push(value); got += value.length;
      }
      await reader.cancel().catch(() => {});
      const head = new Uint8Array(got);
      let o = 0; for (const c of chunks) { head.set(c.subarray(0, Math.max(0, Math.min(c.length, got - o))), o); o += c.length; }

      const sniffed = sniffMediaBytes(head);
      const ext = path.split(".").pop().toLowerCase();
      const okType = sniffed && (MIME_EXT[sniffed] === ext || (ext === "jpeg" && sniffed === "image/jpeg"));
      const kind = sniffed.startsWith("video/") ? "video" : "image";
      const tooBig = !Number.isFinite(total) || total <= 0 || (sniffed && total > MAX_BY_KIND[kind]);
      /* validateMediaPayload dipakai untuk cek tipe + daftar MIME yang diizinkan (ukuran dicek terpisah di atas) */
      const v = sniffed ? validateMediaPayload(head, mimeForExt(path)) : { ok: false };
      if (!okType || !v.ok || tooBig) {
        await removeObject(cfg, path);
        return reply({ ok: false, error: tooBig && okType ? "Ukuran file melebihi batas maksimal" : "Isi file bukan gambar/video yang didukung" }, tooBig && okType ? 413 : 415);
      }
      return reply({ ok: true, url: signPrivateMediaPath(path), path, mime: sniffed, kind, private: true });
    } catch (e) {
      return reply({ ok: false, error: e?.name === "TimeoutError" ? "Verifikasi file terlalu lama, coba lagi" : "Gagal memverifikasi file" }, 504);
    }
  }

  return reply({ ok: false, error: "Aksi tidak dikenal" }, 400);
}
