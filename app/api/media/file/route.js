/* Pengiriman berkas media privat bertanda tangan HMAC berumur pendek (menutup M-01):
   - Menolak akses tanpa tanda tangan valid / tautan kedaluwarsa (403)
   - Menolak hotlink lintas situs (sec-fetch-site: cross-site)
   - Mengambil berkas dari bucket Supabase PRIVAT memakai SUPABASE_SERVICE_ROLE_KEY di server
   - Mendukung Range header untuk pemutaran video dan header sandbox anti-XSS */
import { clientIp, guard, limiter } from "../../../../lib/server/guard.mjs";
import {
  isValidObjectPath,
  mimeForExt,
  supabaseServerConfig,
  verifyPrivateMediaParams,
} from "../../../../lib/server/media.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const readLimit = limiter(300, 60_000, "media-file-read");
const bad = (status, msg) =>
  new Response(msg, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Cross-Origin-Resource-Policy": "same-origin",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });

async function handle(request, head) {
  const denied = await guard(request, { appCheck: false, methods: ["GET", "HEAD"] });
  if (denied) return denied;
  if (await readLimit.async(clientIp(request))) return bad(429, "Terlalu banyak permintaan");

  const sp = new URL(request.url).searchParams;
  const objectPath = (sp.get("p") || "").trim();
  const exp = sp.get("exp") || "";
  const sig = sp.get("s") || "";

  if (!isValidObjectPath(objectPath) || !verifyPrivateMediaParams(objectPath, exp, sig)) {
    return bad(403, "Tautan media tidak valid atau sudah kedaluwarsa");
  }

  const cfg = supabaseServerConfig();
  if (!cfg.url || !cfg.serviceKey) {
    return bad(503, "Penyimpanan media belum dikonfigurasi");
  }

  const headers = {
    apikey: cfg.serviceKey,
    Authorization: `Bearer ${cfg.serviceKey}`,
  };
  const range = request.headers.get("range");
  if (range && /^bytes=\d*-\d*$/i.test(range.trim())) {
    headers.Range = range.trim();
  }

  try {
    const up = await fetch(
      `${cfg.url}/storage/v1/object/authenticated/${encodeURIComponent(cfg.bucket)}/${objectPath}`,
      {
        method: head ? "HEAD" : "GET",
        headers,
        cache: "no-store",
        signal: AbortSignal.timeout(30_000),
      }
    );
    if (!up.ok && up.status !== 206) {
      await up.body?.cancel().catch(() => {});
      return bad(up.status === 404 ? 404 : 502, up.status === 404 ? "Berkas tidak ditemukan" : "Gagal memuat media");
    }

    const mime = mimeForExt(objectPath);
    const outHeaders = new Headers({
      "Content-Type": mime,
      "Accept-Ranges": "bytes",
      "Cache-Control": "private, max-age=300",
      "X-Content-Type-Options": "nosniff",
      "Cross-Origin-Resource-Policy": "same-origin",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    });

    for (const k of ["content-length", "content-range", "etag", "last-modified"]) {
      const v = up.headers.get(k);
      if (v) outHeaders.set(k, v);
    }

    if (sp.get("dl") === "1") {
      const fname = objectPath.split("/").pop().replace(/[^\w.-]+/g, "_");
      outHeaders.set("Content-Disposition", `attachment; filename="${fname}"`);
    }

    if (head) {
      await up.body?.cancel().catch(() => {});
      return new Response(null, { status: up.status, headers: outHeaders });
    }
    return new Response(up.body, { status: up.status, headers: outHeaders });
  } catch {
    return bad(504, "Penyimpanan media tidak merespons");
  }
}

export const GET = request => handle(request, false);
export const HEAD = request => handle(request, true);
