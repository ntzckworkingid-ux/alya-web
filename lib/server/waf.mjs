/* Layer-7 WAF, Anti-DDoS progressive strike jail, Anti-Deface probe blocker,
   dan Anti-Brute-Force lockout untuk Alya Community.
   Berjalan di Edge (middleware) maupun Node.js (API routes).
   Mendukung Upstash Redis REST opsional (UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN)
   untuk rate limit & ban terdistribusi lintas instance serverless, dengan fallback memori aman. */

const MAX_MAP_SIZE = 4000;

// Pola serangan umum (SQLi, XSS, SSTI, Command Injection, Traversal, JNDI, Proto Pollution, CRLF)
const ATTACK_PATTERNS = [
  /(?:\x00|%00|\.\.\/|\.\.\\|%2e%2e|%252e%252e|%c0%ae)/i,
  /<\s*script\b|javascript\s*:|vbscript\s*:|data\s*:\s*text\/html|on(?:error|load|click|mouseover|focus)\s*=/i,
  /\b(?:union\s+(?:all\s+)?select|select\s+.+\s+from\s+|insert\s+into\s+|drop\s+(?:table|database)|delete\s+from\s+|waitfor\s+delay|pg_sleep|benchmark\s*\(|sleep\s*\(\s*\d+\s*\))\b/i,
  /(?:;|\||&&|`|\$\()\s*(?:cat|sh|bash|zsh|curl|wget|nc|ncat|python\d*|perl|ruby|php|id|whoami|uname|chmod|chown)\b/i,
  /\$\{\s*(?:jndi|env|lower|upper|sys|java)\s*:/i,
  /(?:\{\{.*\}\}|\$\{.*\})/,
  /(?:__proto__|constructor\s*\.\s*prototype|prototype\s*\[)/i,
  /(?:%0d%0a|\r\n)\s*(?:set-cookie|location|content-length|transfer-encoding)\s*:/i,
];

// Path sensitif / target deface / scanner probes yang wajib langsung diblokir (403)
const FORBIDDEN_PATH_RE = new RegExp(
  [
    "(?:^|/)\\.(?:env|git|svn|hg|htaccess|htpasswd|ds_store|npmrc|yarnrc|dockerignore)(?:$|/|\\.)",
    "(?:^|/)(?:wp-admin|wp-login|wp-content|wp-includes|xmlrpc\\.php|phpmyadmin|pma|adminer|cgi-bin)(?:$|/)",
    "(?:^|/)(?:shell|c99|r57|webshell|cmd|eval-stdin|alfa|wso|b374k|uploader)\\.(?:php|phtml|asp|aspx|jsp)$",
    "(?:^|/)(?:firestore\\.(?:txt|rules)|package(?:-lock)?\\.json|bun\\.lockb?|tsconfig\\.json|next\\.config\\.(?:js|mjs|ts)|vercel\\.json|supabase-storage-security\\.sql)$",
    "(?:^|/)assets/aistudio/.*\\.(?:pdf|json|txt|sql|env)$",
    "\\.(?:sql|bak|backup|old|orig|swp|swo|log|ini|conf|pem|key|crt|p12|pfx)$",
  ].join("|"),
  "i"
);

// User-Agent scanner/exploit otomatis (anti-dump, anti-force, anti-recon)
const BAD_UA_RE = /\b(?:sqlmap|nikto|nessus|acunetix|netsparker|nuclei|masscan|zgrab|dirbuster|gobuster|ffuf|feroxbuster|hydra|medusa|wpscan|havij|commix|xsstrike|nmap|openvas|arachni|w3af|burpsuite|metasploit)\b/i;

const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function safeDecode(text) {
  try {
    const once = decodeURIComponent(text);
    try {
      const twice = decodeURIComponent(once);
      return [text, once, twice];
    } catch {
      return [text, once];
    }
  } catch {
    return [text];
  }
}

export function isForbiddenPath(pathname) {
  const clean = String(pathname || "");
  for (const v of safeDecode(clean)) {
    if (FORBIDDEN_PATH_RE.test(v)) return true;
  }
  return false;
}

export function detectAttackPayload(input) {
  if (typeof input !== "string" || !input) return false;
  const variants = safeDecode(input);
  return variants.some(v => ATTACK_PATTERNS.some(re => re.test(v)));
}

export function isMaliciousUserAgent(ua) {
  return typeof ua === "string" && ua.length > 0 && BAD_UA_RE.test(ua);
}

export function hasPrototypePollution(value, depth = 0) {
  if (depth > 8 || value === null || typeof value !== "object") return false;
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length && i < 200; i++) {
      if (hasPrototypePollution(value[i], depth + 1)) return true;
    }
    return false;
  }
  for (const key of Object.keys(value)) {
    if (DANGEROUS_KEYS.has(key)) return true;
    if (hasPrototypePollution(value[key], depth + 1)) return true;
  }
  return false;
}

export function isStaticBlockedIp(ip) {
  const raw = (process.env.SECURITY_BLOCKED_IPS || "").trim();
  if (!raw || !ip || ip === "anon") return false;
  const list = raw.split(/[\s,;]+/).filter(Boolean);
  return list.includes(ip);
}

// ---------- Progressive Strike Jail & Burst Limiter (Memori + Opsional Upstash Redis) ----------

const jailStore = new Map(); // key -> { strikes, blockedUntil, lastAt }
const burstStore = new Map(); // key -> number[]
const authFailStore = new Map(); // key -> { fails, lockedUntil, lastAt }

function pruneMap(map, isExpired) {
  if (map.size <= MAX_MAP_SIZE) return;
  for (const [k, v] of map) {
    if (isExpired(v)) map.delete(k);
    if (map.size <= MAX_MAP_SIZE * 0.75) break;
  }
  while (map.size > MAX_MAP_SIZE) {
    map.delete(map.keys().next().value);
  }
}

function jailDurationMs(strikes) {
  if (strikes >= 15) return 2 * 60 * 60_000; // 2 jam
  if (strikes >= 10) return 30 * 60_000;     // 30 menit
  if (strikes >= 5) return 5 * 60_000;       // 5 menit
  return 0;
}

export function checkJail(key, now = Date.now()) {
  const k = String(key || "anon").slice(0, 128);
  const rec = jailStore.get(k);
  if (!rec) return { jailed: false, retryAfterSec: 0, strikes: 0 };
  if (rec.blockedUntil > now) {
    return {
      jailed: true,
      retryAfterSec: Math.max(1, Math.ceil((rec.blockedUntil - now) / 1000)),
      strikes: rec.strikes,
    };
  }
  if (now - rec.lastAt > 30 * 60_000) jailStore.delete(k);
  return { jailed: false, retryAfterSec: 0, strikes: rec.strikes };
}

export function recordStrike(key, weight = 1, now = Date.now()) {
  const k = String(key || "anon").slice(0, 128);
  const prev = jailStore.get(k);
  const decayed = prev && now - prev.lastAt > 30 * 60_000 ? 0 : (prev?.strikes || 0);
  const strikes = decayed + Math.max(1, Number(weight) || 1);
  const dur = jailDurationMs(strikes);
  const blockedUntil = Math.max(prev?.blockedUntil || 0, dur ? now + dur : 0);
  jailStore.set(k, { strikes, blockedUntil, lastAt: now });
  pruneMap(jailStore, v => v.blockedUntil <= now && now - v.lastAt > 30 * 60_000);
  return {
    jailed: blockedUntil > now,
    retryAfterSec: blockedUntil > now ? Math.max(1, Math.ceil((blockedUntil - now) / 1000)) : 0,
    strikes,
  };
}

export function checkBurstLimit(key, limit = 80, windowMs = 10_000, now = Date.now()) {
  const k = String(key || "anon").slice(0, 128);
  const arr = (burstStore.get(k) || []).filter(ts => now - ts < windowMs);
  arr.push(now);
  burstStore.set(k, arr);
  pruneMap(burstStore, v => !v.some(ts => now - ts < windowMs));
  if (arr.length > limit) {
    const strike = recordStrike(k, 2, now);
    return { limited: true, retryAfterSec: Math.max(15, strike.retryAfterSec) };
  }
  return { limited: false, retryAfterSec: 0 };
}

// ---------- Auth Brute-Force Lockout ----------

export function checkAuthLock(key, now = Date.now()) {
  const k = String(key || "anon").slice(0, 128);
  const rec = authFailStore.get(k);
  if (!rec) return { locked: false, retryAfterSec: 0, fails: 0 };
  if (rec.lockedUntil > now) {
    return {
      locked: true,
      retryAfterSec: Math.max(1, Math.ceil((rec.lockedUntil - now) / 1000)),
      fails: rec.fails,
    };
  }
  if (now - rec.lastAt > 60 * 60_000) authFailStore.delete(k);
  return { locked: false, retryAfterSec: 0, fails: rec.fails };
}

export function recordAuthFail(key, now = Date.now()) {
  const k = String(key || "anon").slice(0, 128);
  const prev = authFailStore.get(k);
  const base = prev && now - prev.lastAt > 60 * 60_000 ? 0 : (prev?.fails || 0);
  const fails = base + 1;
  let lockMs = 0;
  if (fails >= 15) lockMs = 2 * 60 * 60_000;
  else if (fails >= 10) lockMs = 30 * 60_000;
  else if (fails >= 5) lockMs = 5 * 60_000;
  const lockedUntil = lockMs ? now + lockMs : (prev?.lockedUntil || 0);
  authFailStore.set(k, { fails, lockedUntil, lastAt: now });
  pruneMap(authFailStore, v => v.lockedUntil <= now && now - v.lastAt > 60 * 60_000);
  return {
    locked: lockedUntil > now,
    retryAfterSec: lockedUntil > now ? Math.max(1, Math.ceil((lockedUntil - now) / 1000)) : 0,
    fails,
  };
}

export function clearAuthFail(key) {
  authFailStore.delete(String(key || "anon").slice(0, 128));
}

// ---------- Distributed Upstash Redis Rate Limit (Opsional) ----------

export async function distributedLimit(bucket, key, limit, windowSec) {
  const url = (process.env.UPSTASH_REDIS_REST_URL || "").trim().replace(/\/+$/, "");
  const token = (process.env.UPSTASH_REDIS_REST_TOKEN || "").trim();
  if (!url || !token) return null; // tidak dikonfigurasi -> pakai fallback lokal
  const redisKey = `alya:rl:${bucket}:${String(key || "anon").slice(0, 96)}`;
  try {
    const res = await fetch(`${url}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        ["INCR", redisKey],
        ["EXPIRE", redisKey, String(windowSec), "NX"],
      ]),
      cache: "no-store",
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) return null;
    const data = await res.json().catch(() => null);
    const count = Number(Array.isArray(data) ? data[0]?.result : 0);
    if (!Number.isFinite(count) || count <= 0) return null;
    return count > limit;
  } catch {
    return null;
  }
}

// ---------- Password Strength Policy (Anti-Force / M-03) ----------

const WEAK_PASSWORDS = new Set([
  "123456", "12345678", "123456789", "1234567890", "password", "password123",
  "qwerty", "qwerty123", "admin123", "admin1234", "letmein", "welcome",
  "iloveyou", "abc12345", "11111111", "00000000", "alya1234", "alyacommunity",
]);

export function checkPasswordStrength(pw) {
  if (typeof pw !== "string") return "Kata sandi wajib diisi";
  if (pw.length < 10) return "Kata sandi minimal 10 karakter";
  if (pw.length > 128) return "Kata sandi terlalu panjang";
  const low = pw.toLowerCase();
  if (WEAK_PASSWORDS.has(low)) return "Kata sandi terlalu umum, gunakan kombinasi unik";
  if (!/[a-z]/.test(pw)) return "Kata sandi harus mengandung huruf kecil";
  if (!/[A-Z]/.test(pw)) return "Kata sandi harus mengandung huruf besar";
  if (!/\d/.test(pw)) return "Kata sandi harus mengandung angka";
  if (!/[^A-Za-z0-9\s]/.test(pw)) return "Kata sandi harus mengandung simbol (contoh: !@#$%)";
  return "";
}

// ---------- Kebijakan Email Pendaftaran Khusus @gmail.com (Anti Spam SMTP) ----------

const GMAIL_LOCAL_RE = /^[a-z0-9](?:[a-z0-9._]{0,62}[a-z0-9])?$/;

export function checkAllowedSignupEmail(email) {
  if (typeof email !== "string") return "Email wajib diisi";
  const clean = email.trim().toLowerCase();
  if (!clean || clean.length > 120) return "Format email tidak valid";
  const parts = clean.split("@");
  if (parts.length !== 2) return "Format email tidak valid";
  const [local, domain] = parts;
  if (domain !== "gmail.com") {
    return "Pendaftaran hanya mendukung email @gmail.com agar pengiriman verifikasi aman dari spam SMTP";
  }
  if (local.includes("+")) {
    return "Gunakan alamat @gmail.com utama tanpa alias '+'";
  }
  if (!GMAIL_LOCAL_RE.test(local) || local.includes("..")) {
    return "Format nama email @gmail.com tidak valid";
  }
  return "";
}

// ---------- Anti-Deface CSS Sanitizer ----------

export function sanitizeUserCss(css) {
  if (typeof css !== "string" || !css) return "";
  if (css.length > 8192) return "";
  if (/(?:@import|@charset|url\s*\(|expression\s*\(|javascript\s*:|vbscript\s*:|behavior\s*:|-moz-binding|<\/?style|<\s*script)/i.test(css)) {
    return "";
  }
  return css;
}

// Reset helper khusus pengujian unit
export function __resetWafForTests() {
  jailStore.clear();
  burstStore.clear();
  authFailStore.clear();
}
