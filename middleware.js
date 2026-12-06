import { NextResponse } from "next/server";
import {
  checkBurstLimit,
  checkJail,
  detectAttackPayload,
  isForbiddenPath,
  isMaliciousUserAgent,
  isStaticBlockedIp,
  recordStrike,
} from "./lib/server/waf.mjs";

const ALLOWED_API_METHODS = new Set(["GET", "HEAD", "POST", "OPTIONS"]);
const ALLOWED_PAGE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
const BLOCKED_PATH_RE = /(?:\.\.|%2e%2e|%252e%252e|%00|\x00|%5c)/i;

function edgeIp(request) {
  const hd = n => (request.headers.get(n) || "").trim();
  for (const raw of [
    hd("x-vercel-forwarded-for").split(",")[0].trim(),
    hd("cf-connecting-ip"),
    hd("x-forwarded-for").split(",")[0].trim(),
    hd("x-real-ip"),
  ]) {
    if (raw && raw.length <= 64 && /^(?:\d{1,3}(?:\.\d{1,3}){3}|[\da-f:.]{2,45})$/i.test(raw)) {
      return raw.replace(/^::ffff:/i, "");
    }
  }
  return "anon";
}

function blockJson(status, error, extraHeaders = {}) {
  return NextResponse.json(
    { ok: false, error },
    {
      status,
      headers: {
        "Cache-Control": "no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
        "X-Frame-Options": "DENY",
        "Referrer-Policy": "no-referrer",
        "Cross-Origin-Resource-Policy": "same-origin",
        ...extraHeaders,
      },
    }
  );
}

export function middleware(request) {
  const { pathname, search } = request.nextUrl;
  const isApi = pathname.startsWith("/api/");
  const method = request.method.toUpperCase();
  const ip = edgeIp(request);

  // 1. Blokir IP dari daftar blokir statis (env SECURITY_BLOCKED_IPS)
  if (ip !== "anon" && isStaticBlockedIp(ip)) {
    return blockJson(403, "Akses ditolak");
  }

  // 2. Blokir berkas sensitif, probe deface, dan lampiran internal (termasuk PDF/JSON audit di /assets/aistudio)
  if (isForbiddenPath(pathname) || BLOCKED_PATH_RE.test(pathname + search)) {
    if (ip !== "anon") recordStrike(ip, 3);
    return blockJson(403, "Permintaan ditolak");
  }

  // 3. Blokir User-Agent scanner/exploit otomatis (anti-dump, anti-force, anti-deface)
  const ua = request.headers.get("user-agent") || "";
  if (isMaliciousUserAgent(ua)) {
    if (ip !== "anon") recordStrike(ip, 5);
    return blockJson(403, "Permintaan diblokir oleh sistem keamanan");
  }

  // 4. Cek jail sementara (progressive anti-DDoS / anti-bruteforce penalty)
  if (ip !== "anon") {
    const jail = checkJail(ip);
    if (jail.jailed) {
      return blockJson(
        429,
        "Akses dibatasi sementara karena aktivitas mencurigakan",
        { "Retry-After": String(jail.retryAfterSec) }
      );
    }
  }

  // 5. Batas metode HTTP & panjang URL
  if (request.url.length > 2048) {
    if (ip !== "anon") recordStrike(ip, 1);
    return blockJson(414, "Permintaan terlalu panjang");
  }
  if (isApi && !ALLOWED_API_METHODS.has(method)) {
    return blockJson(405, "Metode tidak diizinkan");
  }
  if (!isApi && !ALLOWED_PAGE_METHODS.has(method)) {
    return blockJson(405, "Metode tidak diizinkan");
  }

  // 6. Deteksi payload injeksi pada path/query API
  if (isApi) {
    const target = pathname + search;
    if (detectAttackPayload(target)) {
      if (ip !== "anon") recordStrike(ip, 3);
      return blockJson(400, "Payload mencurigakan ditolak");
    }
    if (request.headers.get("sec-fetch-site") === "cross-site") {
      return blockJson(403, "Permintaan lintas situs ditolak");
    }
    // 7. Layer-7 burst rate limit global di Edge (anti-DDoS ringan / flood)
    if (ip !== "anon") {
      const burst = checkBurstLimit(ip, 100, 10_000);
      if (burst.limited) {
        return blockJson(429, "Terlalu banyak permintaan dalam waktu singkat", {
          "Retry-After": String(burst.retryAfterSec),
        });
      }
    }
  }

  const res = NextResponse.next();
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("X-Frame-Options", "DENY");
  res.headers.set("Referrer-Policy", isApi ? "no-referrer" : "strict-origin-when-cross-origin");
  res.headers.set("Cross-Origin-Resource-Policy", "same-origin");
  res.headers.set("X-Permitted-Cross-Domain-Policies", "none");
  return res;
}

export const config = {
  matcher: [
    "/api/:path*",
    "/assets/aistudio/:path*",
    "/((?!_next/static|_next/image|icons/|frames/|profile-fx/|stream/|alya-ai/|favicon.ico|manifest.json|sw.js|robots.txt|sitemap.xml).*)",
  ],
};
