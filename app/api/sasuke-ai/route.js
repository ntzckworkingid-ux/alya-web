import { clientIp, guard, limiter, readJson, reply } from "../../../lib/server/guard.mjs";
import { pickReply } from "../../../lib/alya-persona.mjs";
import { buildPrompt, cleanReply, isOffCharacter, SASUKE_PERSONA, SASUKE_PERSONA_CORE, SASUKE_PERSONA_LITE, fallbackFor } from "../../../lib/sasuke-persona.mjs";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const tooMany = limiter(12, 60_000);

/* Chat Sasuke AI. Kunci kyzzz hanya dibaca dari env APIKEY_KYZZZ di server dan tidak pernah dikirim ke browser. */
export async function POST(request) {
  const denied = await guard(request, {
    methods: ["POST"],
    burst: true,
    requireAuth: process.env.ALYA_AI_REQUIRE_AUTH === "1",
    requireVerified: true,
  });
  if (denied) return denied;
  const key = (process.env.APIKEY_KYZZZ || "").trim();
  if (!key) return reply({ ok: false, error: "Env APIKEY_KYZZZ belum diisi di server" }, 500);
  if (tooMany(clientIp(request))) return reply({ ok: false, error: "Terlalu cepat, tunggu sebentar" }, 429);

  const body = await readJson(request, 8192);
  if (body.error) return reply({ ok: false, error: body.error }, body.status || 400);
  const attempts = [buildPrompt(body.data.message, body.data.history, SASUKE_PERSONA), buildPrompt(body.data.message, [], SASUKE_PERSONA_CORE), buildPrompt(body.data.message, [], SASUKE_PERSONA_LITE)];
  if (!attempts[0]) return reply({ ok: false, error: "Pesan kosong atau terlalu panjang" }, 400);

  const base = new URL(process.env.SASUKE_AI_API_URL || process.env.ALYA_AI_API_URL || "https://api.kyzzz.xyz/api/ai/deepseek");
  if (base.protocol !== "https:") return reply({ ok: false, error: "Endpoint AI harus https" }, 500);

  try {
    let text = "";
    const seenTexts = [];
    for (const prompt of attempts) {
      const api = new URL(base);
      api.searchParams.set("prompt", prompt);
      api.searchParams.set("apikey", key);
      const r = await fetch(api, { signal: AbortSignal.timeout(20_000), headers: { Accept: "application/json", "User-Agent": "SasukeBot/1.0" }, cache: "no-store" });
      if (r.status === 414 || r.status === 431) { seenTexts.push("HTTP " + r.status + " (URL terlalu panjang)"); continue; }
      if (r.status === 401 || r.status === 403) return reply({ ok: false, error: "Apikey kyzzz ditolak (cek APIKEY_KYZZZ)" }, 502);
      if (r.status === 429) return reply({ ok: false, error: "Kuota kyzzz tercapai, coba lagi nanti" }, 429);
      let data;
      try { data = await r.json(); } catch { seenTexts.push("bukan JSON, HTTP " + r.status); if (prompt !== attempts[attempts.length - 1]) continue; return reply({ ok: false, error: "AI membalas bukan JSON (HTTP " + r.status + ")" }, 502); }
      if (process.env.ALYA_AI_DEBUG === "1" && body.data.raw === true) return reply({ ok: true, http: r.status, raw: data }, 200);
      const bad = data && (data.status === false || data.success === false || data.ok === false || data.error);
      if (bad || !r.ok) return reply({ ok: false, error: String((data && (data.message || data.error)) || "AI membalas HTTP " + r.status).slice(0, 160) }, 502);
      text = cleanReply(pickReply(data));
      seenTexts.push(text);
      if (text && !isOffCharacter(text)) return reply({ ok: true, text }, 200);
    }
    console.warn("[sasuke-ai] fallback dipakai; balasan penyedia:", JSON.stringify(seenTexts).slice(0, 600));
    if (process.env.ALYA_AI_DEBUG === "1") return reply({ ok: true, text: fallbackFor(body.data.message), fallback: true, debug: seenTexts }, 200);
    return text ? reply({ ok: true, text: fallbackFor(body.data.message), fallback: true }, 200) : reply({ ok: false, error: "Sasuke belum bisa menjawab, coba lagi" }, 502);
  } catch (e) {
    return reply({ ok: false, error: e && e.name === "TimeoutError" ? "Sasuke terlalu lama menjawab" : "Gagal menghubungi AI" }, 504);
  }
}
