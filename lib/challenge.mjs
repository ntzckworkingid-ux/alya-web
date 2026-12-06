/* Tiket challenge: bukti singkat bahwa pemanggil baru saja lolos Cloudflare Turnstile.
   Ditandatangani HMAC dengan CHALLENGE_SECRET (env), berlaku 2 menit, terikat ke IP pemanggil. Hanya dipakai di server. */
import { createHmac } from "node:crypto";
import { need, safeEqual } from "./server/guard.mjs";

const TTL = 120_000;
const mac = (p) => createHmac("sha256", need("CHALLENGE_SECRET")).update(p).digest("base64url");
const ipTag = ip => createHmac("sha256", need("CHALLENGE_SECRET")).update("ip." + ip).digest("base64url").slice(0, 16);

export function issueTicket(ip, now = Date.now()) {
  const body = now + TTL + "." + ipTag(ip);
  return body + "." + mac(body);
}

export function checkTicket(ticket, ip, now = Date.now()) {
  const parts = String(ticket || "").split(".");
  if (parts.length !== 3) return false;
  const body = parts[0] + "." + parts[1];
  if (!safeEqual(mac(body), parts[2])) return false;
  return Number(parts[0]) > now && safeEqual(parts[1], ipTag(ip));
}

/* Verifikasi token widget Turnstile ke Cloudflare. Token sekali pakai. */
export async function verifyTurnstile(token, ip, fetchImpl = fetch) {
  const secret = need("TURNSTILE_SECRET_KEY");
  if (typeof token !== "string" || token.length < 10 || token.length > 2048) return false;
  const body = new URLSearchParams({ secret, response: token });
  if (ip && ip !== "anon") body.set("remoteip", ip);
  const r = await fetchImpl("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body, signal: AbortSignal.timeout(10_000), cache: "no-store" });
  const j = await r.json().catch(() => ({}));
  return j.success === true;
}
