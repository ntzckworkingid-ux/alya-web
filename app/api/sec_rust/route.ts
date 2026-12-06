// Pengganti api/sec_rust.rs — endpoint tetap /api/sec_rust
import {
  isCrossSite, isPlainObject, isSuspicious, json, methodNotAllowed, originMismatch,
  readBodyLimited, requestTarget, signingSecret, verifyHmacHex,
} from "../../../lib/sec/core";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 15;

const E = "rust" as const;

export async function GET(request: Request): Promise<Response> {
  const blocked = guard(request);
  if (blocked) return blocked;
  return json(200, { ok: true, engine: E, guard: "active", checks: ["origin", "sec-fetch-site", "hmac-sha256", "uri-sanitizer"] });
}

function guard(request: Request): Response | null {
  if (isCrossSite(request)) return json(403, { ok: false, engine: E, error: "Cross-site request blocked" });
  if (originMismatch(request)) return json(403, { ok: false, engine: E, error: "Origin mismatch" });
  const target = requestTarget(request);
  if (target.length > 2048 || isSuspicious(target)) return json(400, { ok: false, engine: E, error: "Suspicious URI rejected" });
  return null;
}

export async function POST(request: Request): Promise<Response> {
  const blocked = guard(request);
  if (blocked) return blocked;

  const body = await readBodyLimited(request);
  if (!body.ok) return json(body.status, { ok: false, engine: E, error: body.status === 413 ? "Payload exceeds 8KB limit" : "Invalid JSON body" });

  let data: unknown;
  try {
    data = JSON.parse(body.text);
  } catch {
    return json(400, { ok: false, engine: E, error: "Invalid JSON body" });
  }
  if (!isPlainObject(data)) return json(400, { ok: false, engine: E, error: "Invalid JSON body" });

  // Seperti struct Rust (Option<String>): tipe selain string/null → body tidak valid
  for (const k of ["payload", "signature", "input"]) {
    if (k in data && data[k] !== null && typeof data[k] !== "string") {
      return json(400, { ok: false, engine: E, error: "Invalid JSON body" });
    }
  }
  const input = typeof data.input === "string" ? data.input : null;
  const payload = typeof data.payload === "string" ? data.payload : null;
  const signature = typeof data.signature === "string" ? data.signature : null;

  if (input !== null && (Buffer.byteLength(input, "utf8") > 4096 || isSuspicious(input))) {
    return json(400, { ok: false, engine: E, safe: false, error: "Unsafe payload detected" });
  }
  if (payload !== null && signature !== null) {
    const secret = signingSecret();
    if (secret.length < 16) return json(500, { ok: false, engine: E, error: "Signing secret not configured" });
    const verified = verifyHmacHex(secret, payload, signature);
    return json(verified ? 200 : 401, { ok: verified, engine: E, verified });
  }
  return json(200, { ok: true, engine: E, safe: true });
}

export const PUT = () => methodNotAllowed(E);
export const PATCH = PUT;
export const DELETE = PUT;
export const OPTIONS = PUT;
