// Pengganti api/sec_go.go — endpoint tetap /api/sec_go
import {
  clientIp, createRateLimiter, isCrossSite, isPlainObject, isSafeHttpsUrl, json, methodNotAllowed,
  originMismatch, readBodyLimited, signingSecret, verifyHmacHex,
} from "../../../lib/sec/core";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 15;

const E = "go" as const;
const limited = createRateLimiter(60, 60_000);

function guard(request: Request): Response | null {
  if (isCrossSite(request)) return json(403, { ok: false, engine: E, error: "Cross-site request blocked" });
  if (originMismatch(request)) return json(403, { ok: false, engine: E, error: "Origin mismatch" });
  if (limited(clientIp(request))) return json(429, { ok: false, engine: E, error: "Rate limit exceeded" }, { "Retry-After": "30" });
  return null;
}

export async function GET(request: Request): Promise<Response> {
  const blocked = guard(request);
  if (blocked) return blocked;
  return json(200, {
    ok: true, engine: E, guard: "active",
    checks: ["token-bucket-rate-limit", "ip-validation", "origin-guard", "hmac-sha256", "ssrf-netip"],
  });
}

export async function POST(request: Request): Promise<Response> {
  const blocked = guard(request);
  if (blocked) return blocked;

  const body = await readBodyLimited(request);
  if (!body.ok) return json(body.status, { ok: false, engine: E, error: body.status === 413 ? "Payload too large" : "Invalid JSON body" });

  let data: unknown;
  try {
    data = JSON.parse(body.text);
  } catch {
    return json(400, { ok: false, engine: E, error: "Invalid JSON body" });
  }
  if (!isPlainObject(data)) return json(400, { ok: false, engine: E, error: "Invalid JSON body" });

  // Seperti struct Go: field harus string, jika tipe lain → body tidak valid
  for (const k of ["payload", "signature", "url"]) {
    if (k in data && data[k] !== null && typeof data[k] !== "string") {
      return json(400, { ok: false, engine: E, error: "Invalid JSON body" });
    }
  }
  const url = typeof data.url === "string" ? data.url : "";
  const payload = typeof data.payload === "string" ? data.payload : "";
  const signature = typeof data.signature === "string" ? data.signature : "";

  if (url !== "") {
    const ok = isSafeHttpsUrl(url);
    return json(ok ? 200 : 400, { ok, engine: E, safeUrl: ok });
  }
  if (payload !== "" && signature !== "") {
    const secret = signingSecret();
    if (secret.length < 16) return json(500, { ok: false, engine: E, error: "Signing secret not configured" });
    const valid = verifyHmacHex(secret, payload, signature);
    return json(valid ? 200 : 401, { ok: valid, engine: E, verified: valid });
  }
  return json(200, { ok: true, engine: E, safe: true });
}

export const PUT = () => methodNotAllowed(E);
export const PATCH = PUT;
export const DELETE = PUT;
export const OPTIONS = PUT;
