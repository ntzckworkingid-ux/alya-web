// Pengganti api/sec_rb.rb — endpoint tetap /api/sec_rb
import {
  has, isCrossSite, isPlainObject, isSafeHttpsUrl, json, methodNotAllowed, originMismatch,
  readBodyLimited, signingSecret, toStr, verifyHmacHex,
} from "../../../lib/sec/core";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 15;

const E = "ruby" as const;

function guard(request: Request): Response | null {
  if (isCrossSite(request)) return json(403, { ok: false, engine: E, error: "Cross-site request blocked" });
  if (originMismatch(request)) return json(403, { ok: false, engine: E, error: "Origin mismatch" });
  return null;
}

export async function GET(request: Request): Promise<Response> {
  const blocked = guard(request);
  if (blocked) return blocked;
  return json(200, { ok: true, engine: E, guard: "active", checks: ["origin-guard", "ssrf-ipaddr", "hmac-sha256"] });
}

export async function POST(request: Request): Promise<Response> {
  const blocked = guard(request);
  if (blocked) return blocked;

  const body = await readBodyLimited(request);
  if (!body.ok) return json(body.status, { ok: false, engine: E, error: body.status === 413 ? "Payload too large" : "Invalid JSON body" });

  let parsed: unknown;
  try {
    parsed = JSON.parse(body.text.length ? body.text : "{}");
  } catch {
    return json(400, { ok: false, engine: E, error: "Invalid JSON body" });
  }
  if (!isPlainObject(parsed)) return json(400, { ok: false, engine: E, error: "Invalid JSON body" });

  if (has(parsed, "url")) {
    const safe = isSafeHttpsUrl(parsed.url);
    return json(safe ? 200 : 400, { ok: safe, engine: E, safeUrl: safe });
  }
  if (has(parsed, "payload") && has(parsed, "signature")) {
    const secret = signingSecret();
    if (secret.length < 16) return json(500, { ok: false, engine: E, error: "Signing secret not configured" });
    const valid = verifyHmacHex(secret, toStr(parsed.payload), toStr(parsed.signature));
    return json(valid ? 200 : 401, { ok: valid, engine: E, verified: valid });
  }
  return json(200, { ok: true, engine: E, safe: true });
}

export const PUT = () => methodNotAllowed(E);
export const PATCH = PUT;
export const DELETE = PUT;
export const OPTIONS = PUT;
