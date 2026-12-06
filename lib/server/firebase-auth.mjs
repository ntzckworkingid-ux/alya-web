/* Verifikasi kriptografis Firebase Auth ID Token di sisi server (RS256 via Google JWKS).
   Tidak mempercayai UID atau role dari klien: seluruh identitas dan status email_verified
   dibaca langsung dari payload JWT bertanda tangan Google. */
import { createRemoteJWKSet, decodeProtectedHeader, jwtVerify } from "jose";

const JWKS_URL = new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com");
const JWT_RE = /^[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}$/;
const STAFF_ROLES = new Set(["founder", "developer", "admin", "owner"]);

let remoteJwks = null;

function projectId() {
  return (process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "").trim();
}

export function extractBearerToken(request) {
  const auth = (request?.headers?.get?.("authorization") || "").trim();
  if (!auth.toLowerCase().startsWith("bearer ")) return "";
  const token = auth.slice(7).trim();
  if (!token || token.length > 4096 || !JWT_RE.test(token)) return "";
  return token;
}

/**
 * Verifikasi Firebase ID Token.
 * Mengembalikan `{ ok: true, uid, email, emailVerified, role, isStaff, claims, token }`
 * atau `{ ok: false, status, error }`.
 */
export async function verifyFirebaseIdToken(token, { requireVerified = true, jwks = null } = {}) {
  const pid = projectId();
  if (!pid) return { ok: false, status: 500, error: "Firebase projectId belum dikonfigurasi di server" };
  if (!token || typeof token !== "string" || token.length > 4096 || !JWT_RE.test(token)) {
    return { ok: false, status: 401, error: "Token autentikasi tidak ditemukan atau tidak valid" };
  }
  try {
    const header = decodeProtectedHeader(token);
    if (header.alg !== "RS256" || !header.kid) {
      return { ok: false, status: 401, error: "Format token autentikasi tidak valid" };
    }
    const keySet = jwks || (remoteJwks ||= createRemoteJWKSet(JWKS_URL));
    const { payload } = await jwtVerify(token, keySet, {
      issuer: `https://securetoken.google.com/${pid}`,
      audience: pid,
      algorithms: ["RS256"],
    });
    const uid = typeof payload.sub === "string" ? payload.sub.trim() : "";
    if (!uid || uid.length > 128) {
      return { ok: false, status: 401, error: "Identitas akun pada token tidak valid" };
    }
    const authTime = Number(payload.auth_time || 0);
    if (!Number.isFinite(authTime) || authTime <= 0) {
      return { ok: false, status: 401, error: "Waktu autentikasi token tidak valid" };
    }
    const emailVerified = payload.email_verified === true;
    if (requireVerified && !emailVerified) {
      return { ok: false, status: 403, error: "Email belum diverifikasi. Cek kotak masuk email kamu terlebih dahulu." };
    }
    const role = typeof payload.role === "string" ? payload.role.trim().toLowerCase() : "member";
    const isStaff = payload.founder === true || STAFF_ROLES.has(role);
    return {
      ok: true,
      uid,
      email: typeof payload.email === "string" ? payload.email : "",
      emailVerified,
      role,
      isStaff,
      claims: payload,
      token,
    };
  } catch {
    return { ok: false, status: 401, error: "Sesi login tidak valid atau kedaluwarsa" };
  }
}

export async function authenticateRequest(request, opts = {}) {
  const token = extractBearerToken(request);
  if (!token) return { ok: false, status: 401, error: "Wajib login untuk mengakses layanan ini" };
  return verifyFirebaseIdToken(token, opts);
}
