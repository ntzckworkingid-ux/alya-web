/* Penandatanganan URL media untuk /api/aio/media (hanya dipakai di server).
   URL mentah dari penyedia tidak pernah dikirim ke browser: browser menerima /api/aio/media?u=...&s=tanda-tangan.
   Rahasia: env AIO_SECRET (wajib, tidak ada nilai cadangan di kode). */
import { createHmac, timingSafeEqual } from "node:crypto";

const secret = () => { const s = (process.env.AIO_SECRET || "").trim(); if (s.length < 32) throw new Error("Env AIO_SECRET belum diisi (minimal 32 karakter)"); return s; };
const mac = (kind, u, key) => createHmac("sha256", secret()).update(kind + "." + u).digest("base64url").slice(0, 32);

export function signMedia(url, kind, key) {
  const u = Buffer.from(url, "utf8").toString("base64url");
  return `/api/aio/media?u=${u}&k=${kind}&s=${mac(kind, u, key)}`;
}

export function verifyMedia(u, kind, sig, key) {
  if (!u || !sig || !["v", "i", "a", "l"].includes(kind)) return "";
  const a = Buffer.from(mac(kind, u, key)), b = Buffer.from(String(sig));
  if (a.length !== b.length || !timingSafeEqual(a, b)) return "";
  try { return Buffer.from(u, "base64url").toString("utf8") } catch { return "" }
}

/* Tolak host internal / literal IP privat. (Pengecekan nama DNS yang mengarah ke IP privat tidak bisa dilakukan penuh di sini.) */
export function publicHttpUrl(raw) {
  let u; try { u = new URL(raw) } catch { return null }
  if (!/^https?:$/.test(u.protocol) || u.username || u.password) return null;
  const h = u.hostname.toLowerCase();
  if (!h.includes(".") || /(^|\.)(localhost|local|internal|lan|home|corp)$/.test(h)) return null;
  if (/^[\d.]+$/.test(h)) { const [a, b] = h.split(".").map(Number); if (a === 10 || a === 127 || a === 0 || a >= 224 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127)) return null }
  if (h.includes(":") || h.startsWith("[")) return null;
  return u;
}
