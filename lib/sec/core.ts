// Inti keamanan bersama untuk /api/sec_py, /api/sec_go, /api/sec_rb, /api/sec_rust.
// 100% TypeScript + modul bawaan Node (tanpa dependensi tambahan).
import { createHmac, timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";

export const MAX_BODY = 8192;
const MAX_PATH = 2048;

export type EngineName = "python" | "go" | "ruby" | "rust";
export type Json = Record<string, unknown>;

// ───────────────────────── Respons ─────────────────────────

export function json(status: number, data: Json, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Referrer-Policy": "no-referrer",
      "Cross-Origin-Resource-Policy": "same-origin",
      "X-Permitted-Cross-Domain-Policies": "none",
      ...extra,
    },
  });
}

export function methodNotAllowed(engine: EngineName): Response {
  return json(405, { ok: false, engine, error: "Method not allowed" }, { Allow: "GET, POST" });
}

// ───────────────────────── Header & asal request ─────────────────────────

export function header(request: Request, name: string): string {
  return (request.headers.get(name) || "").trim();
}

export function clientIp(request: Request): string {
  for (const name of ["x-vercel-forwarded-for", "cf-connecting-ip", "x-forwarded-for", "x-real-ip"]) {
    const val = header(request, name).split(",")[0].trim();
    if (val && isIP(val)) return val;
  }
  return "anon";
}

export function isCrossSite(request: Request): boolean {
  return header(request, "sec-fetch-site").toLowerCase() === "cross-site";
}

function stripDefaultPort(host: string): string {
  return host.toLowerCase().replace(/:(?:80|443)$/, "");
}

/** true bila header Origin ada tapi tidak sama dengan host yang diminta. */
export function originMismatch(request: Request): boolean {
  const origin = header(request, "origin");
  if (!origin) return false;
  const host = stripDefaultPort((header(request, "x-forwarded-host") || header(request, "host")).split(",")[0].trim());
  let originHost = "";
  try {
    originHost = new URL(origin).host.toLowerCase(); // WHATWG sudah membuang port default
  } catch {
    originHost = "";
  }
  return !host || !originHost || originHost !== host;
}

// ───────────────────────── Deteksi ancaman ─────────────────────────

const THREAT_PATTERNS: RegExp[] = [
  /(?:\x00|%00|\.\.\/|\.\.\\|%2e%2e)/i,
  /<\s*script\b|javascript\s*:|onerror\s*=|onload\s*=/i,
  /\b(?:union\s+select|drop\s+table|insert\s+into|delete\s+from)\b/i,
  /(?:;|\||&&|`|\$\()\s*(?:cat|sh|bash|curl|wget|nc|python|perl)\b/i,
];

const SUSPICIOUS_SUBSTRINGS = [
  "\0", "../", "..\\", "%2e%2e", "%00", "<script", "javascript:", "union select", "drop table", "169.254.169.254",
];

function decodedVariant(text: string): string | null {
  try {
    const d = decodeURIComponent(text);
    return d !== text ? d : null;
  } catch {
    return null;
  }
}

/** Mesin Python: XSS / SQLi / command injection / traversal (juga cek hasil decode URL). */
export function hasThreat(text: unknown): boolean {
  if (typeof text !== "string") return false;
  const variants = [text];
  const dec = decodedVariant(text);
  if (dec) variants.push(dec);
  return variants.some(v => THREAT_PATTERNS.some(p => p.test(v)));
}

/** Mesin Rust: daftar substring berbahaya (+ metadata cloud IP). */
export function isSuspicious(text: string): boolean {
  const variants = [text.toLowerCase()];
  const dec = decodedVariant(text);
  if (dec) variants.push(dec.toLowerCase());
  return variants.some(v => SUSPICIOUS_SUBSTRINGS.some(p => v.includes(p)));
}

export function requestTarget(request: Request): string {
  try {
    const u = new URL(request.url);
    return u.pathname + u.search;
  } catch {
    return request.url;
  }
}

// ───────────────────────── Anti-SSRF ─────────────────────────

const BLOCKED_EXACT = new Set(["localhost"]);
const BLOCKED_SUFFIXES = [".localhost", ".local", ".internal", ".lan", ".home", ".corp", ".localdomain", ".arpa"];

// [alamat, panjang prefix] — privat, loopback, link-local, CGNAT, multicast, reserved, dokumentasi
const BLOCKED_V4: Array<[number, number]> = [
  [0x00000000, 8],  // 0.0.0.0/8
  [0x0a000000, 8],  // 10/8
  [0x64400000, 10], // 100.64/10 (CGNAT)
  [0x7f000000, 8],  // 127/8
  [0xa9fe0000, 16], // 169.254/16 (metadata cloud)
  [0xac100000, 12], // 172.16/12
  [0xc0000000, 24], // 192.0.0/24
  [0xc0000200, 24], // 192.0.2/24
  [0xc0a80000, 16], // 192.168/16
  [0xc6120000, 15], // 198.18/15
  [0xc6336400, 24], // 198.51.100/24
  [0xcb007100, 24], // 203.0.113/24
  [0xe0000000, 4],  // 224/4 multicast
  [0xf0000000, 4],  // 240/4 reserved + broadcast
];

function ipv4ToInt(host: string): number | null {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (!m) return null;
  const parts = m.slice(1).map(Number);
  if (parts.some(n => n > 255)) return null;
  return ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0;
}

function inV4Range(ip: number, base: number, bits: number): boolean {
  const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0;
  return ((ip & mask) >>> 0) === ((base & mask) >>> 0);
}

export function isSafeHttpsUrl(raw: unknown): boolean {
  if (typeof raw !== "string") return false;
  const cleaned = raw.trim();
  if (!cleaned || cleaned.length > 1024) return false;
  if (/[\s\u0000-\u001f\u007f\\]/.test(cleaned)) return false; // spasi/kontrol/backslash di dalam URL

  let u: URL;
  try {
    u = new URL(cleaned);
  } catch {
    return false;
  }
  if (u.protocol !== "https:" || u.username || u.password || u.port !== "") return false;

  let host = u.hostname.toLowerCase();
  if (host.endsWith(".")) host = host.slice(0, -1); // "localhost." tidak boleh lolos
  if (!host || !host.includes(".") || host.length > 253) return false; // IPv6 literal otomatis ditolak
  if (BLOCKED_EXACT.has(host) || BLOCKED_SUFFIXES.some(s => host.endsWith(s))) return false;

  // URL WHATWG sudah menormalkan 2130706433 / 0x7f.1 / 127.1 → 127.0.0.1
  const ip = ipv4ToInt(host);
  if (ip !== null && BLOCKED_V4.some(([base, bits]) => inV4Range(ip, base, bits))) return false;
  return true;
}

// ───────────────────────── HMAC-SHA256 ─────────────────────────

export function signingSecret(): string {
  return (process.env.CHALLENGE_SECRET || process.env.AIO_SECRET || "").trim();
}

export function verifyHmacHex(secret: string, payload: string, signature: string): boolean {
  if (!secret || secret.length < 16 || !payload || !signature) return false;
  const sig = signature.trim();
  if (!/^[0-9a-f]{64}$/i.test(sig)) return false;
  const expected = createHmac("sha256", secret).update(payload, "utf8").digest();
  const given = Buffer.from(sig, "hex");
  return given.length === expected.length && timingSafeEqual(expected, given);
}

// ───────────────────────── Rate limit ─────────────────────────

export function createRateLimiter(limit: number, windowMs: number) {
  const store = new Map<string, number[]>();
  return (key: string): boolean => {
    const now = Date.now();
    const bucket = (store.get(key) || []).filter(ts => now - ts < windowMs);
    bucket.push(now);
    store.set(key, bucket);
    if (store.size > 2000) {
      for (const [k, v] of store) {
        if (!v.some(ts => now - ts < windowMs)) store.delete(k);
      }
    }
    return bucket.length > limit;
  };
}

// ───────────────────────── Body ─────────────────────────

export type BodyResult = { ok: true; text: string } | { ok: false; status: 400 | 413 };

/** Baca body dengan batas 8 KB, berhenti begitu terlampaui. */
export async function readBodyLimited(request: Request, max = MAX_BODY): Promise<BodyResult> {
  const declared = Number(header(request, "content-length") || "0");
  if (!Number.isFinite(declared) || declared < 0) return { ok: false, status: 400 };
  if (declared > max) return { ok: false, status: 413 };
  if (!request.body) return { ok: true, text: "" };

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > max) {
      await reader.cancel().catch(() => undefined);
      return { ok: false, status: 413 };
    }
    chunks.push(value);
  }
  return { ok: true, text: Buffer.concat(chunks).toString("utf8") };
}

export function isPlainObject(v: unknown): v is Json {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

export function has(obj: Json, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

export function toStr(v: unknown): string {
  return typeof v === "string" ? v : v === undefined || v === null ? "" : String(v);
}
