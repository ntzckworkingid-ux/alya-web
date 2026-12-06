/* Penanganan media privat & terautentikasi (mengatasi M-01 & M-02):
   - Validasi magic bytes biner (anti spoof MIME, anti SVG/HTML/JS polyglot)
   - Penamaan objek ketat per UID (anti path traversal)
   - Penandatanganan HMAC berumur pendek untuk akses file privat (/api/media/file)
   - Upload & baca ke Supabase Storage HANYA lewat server dengan SUPABASE_SERVICE_ROLE_KEY */
import { createHmac, randomBytes } from "node:crypto";
import { env, safeEqual } from "./guard.mjs";

export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;  // 8 MB (JPG/PNG/APNG/WebP/GIF)
export const MAX_VIDEO_BYTES = 40 * 1024 * 1024; // 40 MB (MP4/WebM/MOV/3GP)
export const DEFAULT_SIGNED_TTL_SEC = 2 * 60 * 60; // 2 jam

const OBJECT_PATH_RE = /^[A-Za-z0-9_-]{4,128}\/[a-z0-9_-]{6,64}\.(?:jpg|jpeg|png|webp|gif|mp4|webm|mov|3gp)$/;

const ALLOWED_MIMES = new Map([
  ["image/jpeg", { ext: "jpg", kind: "image", maxBytes: MAX_IMAGE_BYTES }],
  ["image/png", { ext: "png", kind: "image", maxBytes: MAX_IMAGE_BYTES }],
  ["image/webp", { ext: "webp", kind: "image", maxBytes: MAX_IMAGE_BYTES }],
  ["image/gif", { ext: "gif", kind: "image", maxBytes: MAX_IMAGE_BYTES }],
  ["video/mp4", { ext: "mp4", kind: "video", maxBytes: MAX_VIDEO_BYTES }],
  ["video/webm", { ext: "webm", kind: "video", maxBytes: MAX_VIDEO_BYTES }],
  ["video/quicktime", { ext: "mov", kind: "video", maxBytes: MAX_VIDEO_BYTES }],
  ["video/3gpp", { ext: "3gp", kind: "video", maxBytes: MAX_VIDEO_BYTES }],
]);

export function supabaseServerConfig() {
  const url = (env("SUPABASE_URL") || env("NEXT_PUBLIC_SUPABASE_URL")).replace(/\/+$/, "");
  const serviceKey = env("SUPABASE_SERVICE_ROLE_KEY");
  const bucket = env("SUPABASE_BUCKET") || env("NEXT_PUBLIC_SUPABASE_BUCKET") || "media";
  const avatarBucket = env("SUPABASE_AVATAR_BUCKET") || "";
  return { url, serviceKey, bucket, avatarBucket };
}

function mediaSigningSecret() {
  const s = env("MEDIA_SIGNING_SECRET") || env("AIO_SECRET") || env("CHALLENGE_SECRET");
  if (s.length < 32) {
    throw Object.assign(new Error("MEDIA_SIGNING_SECRET (atau AIO_SECRET) belum diisi minimal 32 karakter"), { status: 500 });
  }
  return s;
}

/** Deteksi MIME asli dari magic bytes biner (menolak SVG, HTML, script, atau file palsu). */
export function sniffMediaBytes(bytes) {
  if (!bytes || bytes.length < 12) return "";
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
    bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a
  ) return "image/png";
  // GIF: GIF87a / GIF89a
  if (
    bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38 &&
    (bytes[4] === 0x37 || bytes[4] === 0x39) && bytes[5] === 0x61
  ) return "image/gif";
  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  ) return "image/webp";
  // WebM / Matroska: 1A 45 DF A3
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) {
    return "video/webm";
  }
  // ISO Base Media (MP4 / QuickTime MOV / 3GPP): ....ftyp<brand>
  if (bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70) {
    const brand = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]).toLowerCase();
    if (brand === "qt  ") return "video/quicktime";
    if (brand.startsWith("3gp")) return "video/3gpp";
    if (["isom", "iso2", "mp41", "mp42", "avc1", "m4v ", "dash", "msnv"].includes(brand)) return "video/mp4";
    return "video/mp4";
  }
  return "";
}

export function validateMediaPayload(bytes, declaredMime = "") {
  const sniffed = sniffMediaBytes(bytes);
  if (!sniffed) {
    return { ok: false, status: 415, error: "Format berkas tidak didukung atau bukan gambar/video asli" };
  }
  const spec = ALLOWED_MIMES.get(sniffed);
  if (!spec) {
    return { ok: false, status: 415, error: "Tipe media tidak diizinkan" };
  }
  let cleanDeclared = String(declaredMime || "").split(";")[0].trim().toLowerCase();
  /* APNG berformat PNG (magic bytes sama + chunk acTL); sebagian browser melaporkannya sebagai image/apng */
  if (cleanDeclared === "image/apng" || cleanDeclared === "image/vnd.mozilla.apng") cleanDeclared = "image/png";
  if (cleanDeclared && cleanDeclared !== "application/octet-stream") {
    const declSpec = ALLOWED_MIMES.get(cleanDeclared);
    if (!declSpec || declSpec.kind !== spec.kind) {
      return { ok: false, status: 415, error: "Tipe berkas tidak cocok dengan isi sebenarnya" };
    }
  }
  if (bytes.byteLength > spec.maxBytes) {
    return { ok: false, status: 413, error: `Ukuran ${spec.kind === "video" ? "video" : "gambar"} melebihi batas maksimal` };
  }
  return { ok: true, mime: sniffed, ext: spec.ext, kind: spec.kind };
}

export function buildMediaObjectPath(uid, ext) {
  const safeUid = String(uid || "").replace(/[^A-Za-z0-9_-]/g, "");
  if (safeUid.length < 4 || safeUid.length > 128) throw new Error("UID tidak valid");
  const stamp = Date.now().toString(36);
  const rand = randomBytes(8).toString("hex");
  return `${safeUid}/${stamp}_${rand}.${ext}`;
}

export function isValidObjectPath(objectPath) {
  return typeof objectPath === "string" && !objectPath.includes("..") && OBJECT_PATH_RE.test(objectPath);
}

function mediaMac(objectPath, exp) {
  return createHmac("sha256", mediaSigningSecret())
    .update(`media.v1.${objectPath}.${exp}`)
    .digest("base64url")
    .slice(0, 32);
}

export function signPrivateMediaPath(objectPath, ttlSec = DEFAULT_SIGNED_TTL_SEC, nowSec = Math.floor(Date.now() / 1000)) {
  if (!isValidObjectPath(objectPath)) throw new Error("Path media tidak valid");
  const exp = nowSec + Math.max(60, Math.min(7 * 86400, Number(ttlSec) || DEFAULT_SIGNED_TTL_SEC));
  const s = mediaMac(objectPath, exp);
  return `/api/media/file?p=${encodeURIComponent(objectPath)}&exp=${exp}&s=${s}`;
}

export function verifyPrivateMediaParams(objectPath, expRaw, sig, nowSec = Math.floor(Date.now() / 1000)) {
  if (!isValidObjectPath(objectPath)) return false;
  const exp = Number(expRaw);
  if (!Number.isInteger(exp) || exp <= nowSec) return false;
  if (!sig || typeof sig !== "string" || sig.length > 64) return false;
  return safeEqual(mediaMac(objectPath, exp), sig);
}

export function mimeForExt(objectPath) {
  const ext = (String(objectPath).split(".").pop() || "").toLowerCase();
  const map = {
    jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png",
    webp: "image/webp", gif: "image/gif", mp4: "video/mp4",
    webm: "video/webm", mov: "video/quicktime", "3gp": "video/3gpp",
  };
  return map[ext] || "application/octet-stream";
}
