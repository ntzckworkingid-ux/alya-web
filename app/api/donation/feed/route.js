// Feed donasi & Live Web Notification SSE stream (GET /api/donation/feed)
// + Endpoint tes webhook Discord / alert untuk member terverifikasi (POST /api/donation/feed)
import { clientIp, env, guard, limiter, readJson, reply, securityHeaders } from "../../../../lib/server/guard.mjs";
import {
  forwardToDiscordWebhook,
  isValidDiscordWebhookUrl,
  isValidSaweriaUrl,
  listDonations,
  normalizeDonationPayload,
  recordDonation,
  subscribeDonations,
} from "../../../../lib/server/donation-store.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const testLimit = limiter(6, 5 * 60_000, "donation-test");

export async function GET(request) {
  const denied = await guard(request, { methods: ["GET"], appCheck: false });
  if (denied) return denied;

  const url = new URL(request.url);
  const wantsStream = url.searchParams.get("stream") === "1";

  if (!wantsStream) {
    const saweriaRaw = env("NEXT_PUBLIC_SAWERIA_URL");
    return reply({
      ok: true,
      saweriaUrl: isValidSaweriaUrl(saweriaRaw) ? saweriaRaw : "",
      discordConfigured: isValidDiscordWebhookUrl(env("DISCORD_WEBHOOK_URL")),
      webhookConfigured: !!(env("SAWERIA_WEBHOOK_SECRET") || env("DONATION_WEBHOOK_TOKEN")),
      items: listDonations(25),
    });
  }

  // Server-Sent Events untuk notifikasi donasi live di web
  const enc = new TextEncoder();
  let unsub = null;
  let hb = null;

  const stream = new ReadableStream({
    start(controller) {
      const sendEvent = (ev, data) => {
        try {
          controller.enqueue(enc.encode(`event: ${ev}\ndata: ${JSON.stringify(data)}\n\n`));
        } catch {}
      };
      sendEvent("ready", { ok: true, count: listDonations(5).length });
      unsub = subscribeDonations(item => sendEvent("donation", item));
      hb = setInterval(() => {
        try {
          controller.enqueue(enc.encode(": keepalive\n\n"));
        } catch {}
      }, 25_000);
    },
    cancel() {
      if (unsub) unsub();
      if (hb) clearInterval(hb);
    },
  });

  return new Response(stream, {
    status: 200,
    headers: securityHeaders({
      "Content-Type": "text/event-stream; charset=utf-8",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    }),
  });
}

export async function POST(request) {
  const denied = await guard(request, { methods: ["POST"], burst: true, requireAuth: true, requireVerified: true });
  if (denied) return denied;

  const ip = clientIp(request);
  if (await testLimit.async(ip)) {
    return reply({ ok: false, error: "Tunggu beberapa menit sebelum mengirim tes donasi lagi" }, 429);
  }

  const parsed = await readJson(request, 4096);
  if (parsed.error) return reply({ ok: false, error: parsed.error }, parsed.status);

  const item = normalizeDonationPayload(
    {
      donator_name: parsed.data.donor || "Founder Test",
      amount_raw: Number(parsed.data.amount) || 10000,
      message: parsed.data.message || "Tes notifikasi donasi Saweria & Discord!",
      id: `test_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    },
    "test"
  );
  if (!item) return reply({ ok: false, error: "Nominal tes tidak valid" }, 400);

  recordDonation(item);
  const discord = parsed.data.sendDiscord ? await forwardToDiscordWebhook(item) : { sent: false };

  return reply({
    ok: true,
    item,
    discordSent: !!discord.sent,
    discordReason: discord.reason || "",
  });
}
