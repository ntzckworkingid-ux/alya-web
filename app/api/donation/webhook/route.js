// Endpoint Webhook Saweria & Donasi Kustom (POST /api/donation/webhook)
// Memverifikasi signature HMAC Saweria / token rahasia server, menyiarkan notifikasi live ke web (SSE),
// dan meneruskan embed ke Discord Webhook bila DISCORD_WEBHOOK_URL dikonfigurasi.
import { clientIp, limiter, reply } from "../../../../lib/server/guard.mjs";
import { hasPrototypePollution } from "../../../../lib/server/waf.mjs";
import {
  forwardToDiscordWebhook,
  normalizeDonationPayload,
  recordDonation,
  verifyDonationAuth,
} from "../../../../lib/server/donation-store.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const webhookLimit = limiter(30, 60_000, "donation-webhook");

export async function POST(request) {
  const ip = clientIp(request);
  if (await webhookLimit.async(ip)) {
    return reply({ ok: false, error: "Terlalu banyak permintaan webhook" }, 429);
  }

  const len = Number(request.headers.get("content-length") || 0);
  if (Number.isFinite(len) && len > 16384) {
    return reply({ ok: false, error: "Payload terlalu besar" }, 413);
  }

  let rawText = "";
  try {
    rawText = await request.text();
  } catch {
    return reply({ ok: false, error: "Gagal membaca body" }, 400);
  }
  if (Buffer.byteLength(rawText, "utf8") > 16384) {
    return reply({ ok: false, error: "Payload terlalu besar" }, 413);
  }

  // 1. Verifikasi rahasia Saweria HMAC atau token header
  const auth = verifyDonationAuth(rawText, request.headers);
  if (!auth.ok) {
    return reply({ ok: false, error: auth.error }, auth.status);
  }

  // 2. Parse JSON dengan perlindungan prototype pollution
  let body;
  try {
    body = JSON.parse(rawText);
    if (!body || typeof body !== "object" || Array.isArray(body) || hasPrototypePollution(body)) {
      return reply({ ok: false, error: "Format payload tidak valid" }, 400);
    }
  } catch {
    return reply({ ok: false, error: "Format JSON tidak valid" }, 400);
  }

  // 3. Normalisasi & simpan donasi
  const item = normalizeDonationPayload(body, "saweria");
  if (!item) {
    return reply({ ok: false, error: "Nominal donasi tidak valid (minimal Rp 1.000)" }, 400);
  }

  const { added } = recordDonation(item);
  let discord = { sent: false };
  if (added) {
    discord = await forwardToDiscordWebhook(item);
  }

  return reply({
    ok: true,
    duplicate: !added,
    id: item.id,
    discordSent: !!discord.sent,
  });
}
