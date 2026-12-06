import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import {
  checkBurstLimit,
  checkJail,
  detectAttackPayload,
  distributedLimit,
  hasPrototypePollution,
  isForbiddenPath,
  isMaliciousUserAgent,
  isStaticBlockedIp,
  recordStrike,
} from "./waf.mjs";
import { authenticateRequest } from "./firebase-auth.mjs";

const IP_RE = /^(?:\d{1,3}(?:\.\d{1,3}){3}|[\da-f:]{2,45})$/i;
const SUSPICIOUS_RE = /(?:\x00|\.\.\/|\.\.\\|%2e%2e|%00|<\s*script\b|\bunion\s+select\b|\bdrop\s+table\b)/i;

export const env = name => (process.env[name] || "").trim();

export function need(name) {
  const v = env(name);
  if (!v) throw Object.assign(new Error("Env " + name + " belum diisi"), { status: 500, missing: name });
  return v;
}

function normalizeIp(raw) {
  let ip = String(raw || "").trim();
  if (ip.toLowerCase().startsWith("::ffff:")) ip = ip.slice(7);
  if (ip.startsWith("[") && ip.endsWith("]")) ip = ip.slice(1, -1);
  if (!ip || ip.length > 64 || !IP_RE.test(ip)) return "";
  if (/^\d+\.\d+\.\d+\.\d+$/.test(ip)) {
    const parts = ip.split(".").map(Number);
    if (parts.some(n => !Number.isInteger(n) || n < 0 || n > 255)) return "";
  }
  return ip;
}

export function clientIp(request) {
  const hd = n => (request && request.headers && typeof request.headers.get === "function" ? request.headers.get(n) : "") || "";
  const candidates = [
    hd("x-vercel-forwarded-for").split(",")[0].trim(),
    hd("cf-connecting-ip").trim(),
    hd("x-forwarded-for").split(",")[0].trim(),
    hd("x-real-ip").trim(),
  ];
  for (const raw of candidates) {
    const clean = normalizeIp(raw);
    if (clean) return clean;
  }
  return "anon";
}

export function hashIdentifier(value) {
  return createHash("sha256").update(String(value || "").trim().toLowerCase()).digest("hex").slice(0, 24);
}

export function safeEqual(a, b) {
  const x = createHash("sha256").update(String(a)).digest();
  const y = createHash("sha256").update(String(b)).digest();
  return timingSafeEqual(x, y);
}

export function signHmac(payload, secretKey) {
  return createHmac("sha256", String(secretKey)).update(String(payload)).digest("base64url");
}

export function verifyHmac(payload, signature, secretKey) {
  if (!payload || !signature || !secretKey) return false;
  return safeEqual(signHmac(payload, secretKey), String(signature));
}

export function limiter(limit, windowMs, bucketName = "") {
  const hits = new Map();
  const check = key => {
    const k = String(key || "anon").slice(0, 128);
    const now = Date.now();
    const list = (hits.get(k) || []).filter(t => now - t < windowMs);
    list.push(now);
    hits.set(k, list);
    if (hits.size > 2000) {
      for (const [hk, hv] of hits) {
        if (!hv.some(t => now - t < windowMs)) hits.delete(hk);
      }
    }
    const exceeded = list.length > limit;
    if (exceeded && k !== "anon") recordStrike(k, 1, now);
    return exceeded;
  };
  // Versi async yang mendukung Upstash Redis jika UPSTASH_REDIS_REST_URL diisi
  check.async = async key => {
    const localExceeded = check(key);
    if (localExceeded) return true;
    if (!bucketName) return false;
    const remote = await distributedLimit(bucketName, key, limit, Math.max(1, Math.ceil(windowMs / 1000)));
    if (remote === true && key !== "anon") recordStrike(key, 1);
    return remote === true;
  };
  return check;
}

export function securityHeaders(extra = {}) {
  return {
    "Cache-Control": "no-store, max-age=0",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Cross-Origin-Resource-Policy": "same-origin",
    "X-Permitted-Cross-Domain-Policies": "none",
    ...extra,
  };
}

export const reply = (body, status = 200, extra = {}) =>
  Response.json(body, { status, headers: securityHeaders(status === 429 ? { "Retry-After": "30", ...extra } : extra) });

export function safeHttpsUrl(raw, allowedHosts = null) {
  const cleaned = String(raw || "").trim();
  if (!cleaned || cleaned.length > 2048 || /[\s\u0000-\u001f\u007f\\]/.test(cleaned)) return null;
  let u;
  try {
    u = new URL(cleaned);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" || u.username || u.password || u.port) return null;
  let h = u.hostname.toLowerCase();
  if (h.endsWith(".")) h = h.slice(0, -1);
  if (!h.includes(".") || h.length > 253) return null;
  if (/(^|\.)(localhost|local|internal|lan|home|corp|localdomain|arpa)$/.test(h)) return null;
  if (h.includes(":") || h.startsWith("[")) return null;
  if (/^[\d.]+$/.test(h)) {
    const parts = h.split(".").map(Number);
    if (parts.length !== 4 || parts.some(n => !Number.isInteger(n) || n < 0 || n > 255)) return null;
    const [a, b] = parts;
    if (
      a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 192 && b === 0) ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 198 && (b === 18 || b === 19))
    ) return null;
  }
  if (allowedHosts && !allowedHosts.test(h)) return null;
  return u;
}

export function hasSuspiciousInput(value) {
  return SUSPICIOUS_RE.test(String(value || "")) || detectAttackPayload(String(value || ""));
}

export async function readJson(request, maxBytes = 16384) {
  const len = Number(request.headers.get("content-length") || 0);
  if (Number.isFinite(len) && len > maxBytes) return { error: "Payload terlalu besar", status: 413 };
  try {
    const text = await request.text();
    if (Buffer.byteLength(text, "utf8") > maxBytes) return { error: "Payload terlalu besar", status: 413 };
    const data = JSON.parse(text);
    if (!data || typeof data !== "object" || Array.isArray(data)) return { error: "Format JSON tidak valid", status: 400 };
    if (hasPrototypePollution(data)) return { error: "Payload mengandung kunci berbahaya", status: 400 };
    return { data };
  } catch {
    return { error: "Format JSON tidak valid", status: 400 };
  }
}

let jwks = null;
export async function verifyAppCheck(token) {
  const num = env("NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID");
  const appId = env("NEXT_PUBLIC_FIREBASE_APP_ID");
  if (!token || !num) return false;
  try {
    const { createRemoteJWKSet, jwtVerify, decodeProtectedHeader } = await import("jose");
    if (decodeProtectedHeader(token).alg !== "RS256") return false;
    jwks ||= createRemoteJWKSet(new URL("https://firebaseappcheck.googleapis.com/v1/jwks"));
    const { payload } = await jwtVerify(token, jwks, {
      issuer: "https://firebaseappcheck.googleapis.com/" + num,
      audience: "projects/" + num,
      algorithms: ["RS256"],
    });
    return !!payload.sub && (!appId || payload.sub === appId);
  } catch {
    return false;
  }
}

export const appCheckRequired = () => env("APPCHECK_ENFORCE_API") === "1" && !!env("NEXT_PUBLIC_APPCHECK_SITE_KEY");

export async function guard(
  request,
  { appCheck = true, methods = null, waf = true, burst = false, requireAuth = false, requireVerified = true } = {}
) {
  const hd = n => (request && request.headers && typeof request.headers.get === "function" ? request.headers.get(n) : null) || "";
  const ip = clientIp(request);

  if (ip !== "anon" && isStaticBlockedIp(ip)) {
    return reply({ ok: false, error: "Akses ditolak" }, 403);
  }

  if (ip !== "anon") {
    const jail = checkJail(ip);
    if (jail.jailed) {
      return reply(
        { ok: false, error: "Akses dibatasi sementara karena aktivitas mencurigakan. Coba lagi nanti." },
        429,
        { "Retry-After": String(jail.retryAfterSec) }
      );
    }
  }

  if (methods && request?.method && !methods.includes(request.method.toUpperCase())) {
    return reply({ ok: false, error: "Metode tidak diizinkan" }, 405);
  }
  if (request?.url && request.url.length > 2048) {
    if (ip !== "anon") recordStrike(ip, 1);
    return reply({ ok: false, error: "URL terlalu panjang" }, 414);
  }

  if (waf) {
    const ua = hd("user-agent");
    if (isMaliciousUserAgent(ua)) {
      if (ip !== "anon") recordStrike(ip, 5);
      return reply({ ok: false, error: "Permintaan diblokir oleh sistem keamanan" }, 403);
    }
    try {
      const u = new URL(request.url);
      if (isForbiddenPath(u.pathname) || detectAttackPayload(u.pathname)) {
        if (ip !== "anon") recordStrike(ip, 3);
        return reply({ ok: false, error: "Permintaan ditolak" }, 403);
      }
    } catch {
      return reply({ ok: false, error: "Permintaan tidak valid" }, 400);
    }
  }

  if (burst && ip !== "anon") {
    const b = checkBurstLimit(ip, 90, 10_000);
    if (b.limited) {
      return reply(
        { ok: false, error: "Terlalu banyak permintaan dalam waktu singkat" },
        429,
        { "Retry-After": String(b.retryAfterSec) }
      );
    }
  }

  if (hd("sec-fetch-site") === "cross-site") {
    return reply({ ok: false, error: "Permintaan lintas situs ditolak" }, 403);
  }
  const origin = hd("origin");
  if (origin) {
    try {
      const reqHost = (hd("x-forwarded-host") || hd("host") || new URL(request.url).host).split(",")[0].trim().toLowerCase();
      if (new URL(origin).host.toLowerCase() !== reqHost) {
        return reply({ ok: false, error: "Asal permintaan tidak diizinkan" }, 403);
      }
    } catch {
      return reply({ ok: false, error: "Asal permintaan tidak valid" }, 403);
    }
  }
  if (appCheck && appCheckRequired() && !(await verifyAppCheck(hd("x-firebase-appcheck")))) {
    return reply({ ok: false, error: "Verifikasi perangkat (App Check) gagal. Muat ulang halaman." }, 401);
  }
  if (requireAuth) {
    const auth = await authenticateRequest(request, { requireVerified });
    if (!auth.ok) {
      return reply({ ok: false, error: auth.error }, auth.status);
    }
    request.__auth = auth;
  }
  return null;
}
