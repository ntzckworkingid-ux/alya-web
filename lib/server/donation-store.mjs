// Penyimpanan & penyiar donasi Saweria + penerus Discord Webhook yang aman (anti-SSRF, sanitasi payload, deduplikasi).
import { createHmac } from "node:crypto";
import { env, safeEqual } from "./guard.mjs";

const MAX_ITEMS = 50;
const g = globalThis;
if (!g.__alyaDonations) {
  g.__alyaDonations = { items: [], listeners: new Set() };
}

const DISCORD_HOSTS = new Set(["discord.com", "ptb.discord.com", "canary.discord.com", "discordapp.com"]);
const DISCORD_PATH_RE = /^\/api\/webhooks\/\d{15,25}\/[A-Za-z0-9_-]{30,120}$/;

export function isValidDiscordWebhookUrl(raw) {
  const s = String(raw || "").trim();
  if (!s || s.length > 300) return false;
  try {
    const u = new URL(s);
    if (u.protocol !== "https:") return false;
    if (u.username || u.password || u.port) return false;
    if (!DISCORD_HOSTS.has(u.hostname.toLowerCase())) return false;
    return DISCORD_PATH_RE.test(u.pathname);
  } catch {
    return false;
  }
}

export function isValidSaweriaUrl(raw) {
  const s = String(raw || "").trim();
  if (!s || s.length > 200) return false;
  try {
    const u = new URL(s);
    return u.protocol === "https:" && (u.hostname === "saweria.co" || u.hostname === "www.saweria.co");
  } catch {
    return false;
  }
}

export function formatRupiah(amount) {
  const n = Math.max(0, Math.round(Number(amount) || 0));
  return "Rp " + n.toLocaleString("id-ID");
}

function cleanText(raw, maxLen) {
  return String(raw || "")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

// Normalisasi payload webhook Saweria (v1/v2) atau format kustom
export function normalizeDonationPayload(body, source = "saweria") {
  if (!body || typeof body !== "object") return null;
  const amountRaw = Number(body.amount_raw ?? body.amount ?? body.nominal ?? 0);
  const amount = Math.round(amountRaw);
  if (!Number.isFinite(amount) || amount < 1000 || amount > 500_000_000) return null;

  const donor = cleanText(
    body.donator_name || body.donator || body.supporter_name || body.name || "Seseorang",
    40
  ) || "Seseorang";
  const message = cleanText(body.message || body.note || body.pesan || "", 200);
  const id = cleanText(body.id || body.transaction_id || `don_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`, 64);
  const createdAt = Date.now();

  return {
    id,
    donor,
    amount,
    amountText: formatRupiah(amount),
    message,
    source: source === "test" ? "test" : "saweria",
    createdAt,
  };
}

// Verifikasi signature HMAC Saweria atau token header statis
export function verifyDonationAuth(rawBody, headers) {
  const secret = env("SAWERIA_WEBHOOK_SECRET");
  const token = env("DONATION_WEBHOOK_TOKEN");
  if (!secret && !token) {
    return { ok: false, status: 503, error: "Webhook donasi belum dikonfigurasi (isi SAWERIA_WEBHOOK_SECRET atau DONATION_WEBHOOK_TOKEN di server)" };
  }

  const sig = (headers.get("saweria-callback-signature") || headers.get("x-saweria-signature") || "").trim();
  if (secret && sig) {
    const digest = createHmac("sha256", secret).update(rawBody).digest("hex");
    if (safeEqual(sig.toLowerCase(), digest.toLowerCase())) {
      return { ok: true };
    }
  }

  const hdrToken = (
    headers.get("x-donation-token") ||
    (headers.get("authorization") || "").replace(/^Bearer\s+/i, "")
  ).trim();
  if (token && hdrToken && safeEqual(hdrToken, token)) {
    return { ok: true };
  }

  return { ok: false, status: 401, error: "Tanda tangan atau token webhook tidak valid" };
}

export function recordDonation(item) {
  const store = g.__alyaDonations;
  if (store.items.some(x => x.id === item.id)) {
    return { added: false, item };
  }
  store.items.unshift(item);
  if (store.items.length > MAX_ITEMS) store.items.length = MAX_ITEMS;
  for (const fn of store.listeners) {
    try { fn(item); } catch {}
  }
  return { added: true, item };
}

export function listDonations(limit = 20) {
  const n = Math.min(MAX_ITEMS, Math.max(1, Number(limit) || 20));
  return g.__alyaDonations.items.slice(0, n);
}

export function subscribeDonations(fn) {
  g.__alyaDonations.listeners.add(fn);
  return () => g.__alyaDonations.listeners.delete(fn);
}

// Kirim notifikasi Embed ke Discord Webhook (jika DISCORD_WEBHOOK_URL valid di env server)
export async function forwardToDiscordWebhook(item) {
  const url = env("DISCORD_WEBHOOK_URL");
  if (!url) return { sent: false, reason: "not-configured" };
  if (!isValidDiscordWebhookUrl(url)) return { sent: false, reason: "invalid-url" };

  const embed = {
    title: item.source === "test" ? "🧪 [TES] Donasi Baru Masuk!" : "💖 Donasi Baru Masuk via Saweria!",
    description: item.message ? `“${item.message}”` : "_Tanpa pesan tambahan._",
    color: item.amount >= 100000 ? 0xf59e0b : 0xec4899,
    fields: [
      { name: "Donatur", value: item.donor, inline: true },
      { name: "Nominal", value: item.amountText, inline: true },
    ],
    footer: { text: "Alya Community · Live Web & Discord Alert" },
    timestamp: new Date(item.createdAt).toISOString(),
  };

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: "Alya Donation Alert",
        embeds: [embed],
      }),
      signal: AbortSignal.timeout(5000),
    });
    return { sent: res.ok, status: res.status };
  } catch {
    return { sent: false, reason: "network-error" };
  }
}
