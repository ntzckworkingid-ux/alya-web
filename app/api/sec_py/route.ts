// Pengganti api/sec_py.py — endpoint tetap /api/sec_py
import {
  clientIp, createRateLimiter, has, hasThreat, isCrossSite, isPlainObject, isSafeHttpsUrl,
  json, methodNotAllowed, originMismatch, readBodyLimited, requestTarget, signingSecret, toStr, verifyHmacHex,
} from "../../../lib/sec/core";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 15;

const E = "python" as const;
const limited = createRateLimiter(60, 60_000);

function guard(request: Request): Response | null {
  if (isCrossSite(request)) return json(403, { ok: false, engine: E, error: "Cross-site request blocked" });
  if (originMismatch(request)) return json(403, { ok: false, engine: E, error: "Origin not allowed" });
  const target = requestTarget(request);
  if (target.length > 2048 || hasThreat(target)) return json(400, { ok: false, engine: E, error: "Suspicious path blocked" });
  if (limited(clientIp(request))) return json(429, { ok: false, engine: E, error: "Rate limit exceeded" });
  return null;
}

export async function GET(request: Request): Promise<Response> {
  const blocked = guard(request);
  if (blocked) return blocked;
  return json(200, { ok: true, engine: E, guard: "active", checks: ["ssrf-ipaddress", "xss-sqli-cmdi", "hmac-sha256", "rate-limit"] });
}

export async function POST(request: Request): Promise<Response> {
  const blocked = guard(request);
  if (blocked) return blocked;

  const body = await readBodyLimited(request);
  if (!body.ok) {
    return json(body.status, { ok: false, engine: E, error: body.status === 413 ? "Payload too large" : "Invalid content-length" });
  }
  let data: unknown;
  try {
    data = JSON.parse(body.text.trim() ? body.text : "{}");
  } catch {
    return json(400, { ok: false, engine: E, error: "Invalid JSON" });
  }
  if (!isPlainObject(data)) return json(400, { ok: false, engine: E, error: "JSON object required" });

  if (has(data, "url")) {
    const safeUrl = isSafeHttpsUrl(data.url);
    return json(safeUrl ? 200 : 400, { ok: safeUrl, engine: E, safeUrl });
  }
  if (has(data, "input")) {
    const threat = hasThreat(data.input);
    return json(threat ? 400 : 200, { ok: !threat, engine: E, safeInput: !threat });
  }
  if (has(data, "payload") && has(data, "signature")) {
    const secret = signingSecret();
    if (secret.length < 16) return json(500, { ok: false, engine: E, error: "Signing secret not configured" });
    const verified = verifyHmacHex(secret, toStr(data.payload), toStr(data.signature));
    return json(verified ? 200 : 401, { ok: verified, engine: E, verified });
  }
  return json(200, { ok: true, engine: E, safe: true });
}

export const PUT = () => methodNotAllowed(E);
export const PATCH = PUT;
export const DELETE = PUT;
export const OPTIONS = PUT;
