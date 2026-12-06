import SETTING from "../../../lib/setting.js";
import { normalizeAio, aioError } from "../../../lib/aio-normalize.mjs";
import { signMedia, publicHttpUrl } from "../../../lib/aio-sign.mjs";
import { clientIp, guard, limiter, reply } from "../../../lib/server/guard.mjs";

export const dynamic = "force-dynamic";

const tooMany = limiter(8, 60_000);

export async function GET(request) {
  const cfg = (SETTING.bot && SETTING.bot.aio) || {};
  if (cfg.enabled === false) return reply({ ok: false, error: "Downloader dimatikan" }, 403);
  const denied = await guard(request, { methods: ["GET"] });
  if (denied) return denied;
  const key = (process.env.APIKEY_KYZZZ || "").trim();
  if (!key) return reply({ ok: false, error: "Env APIKEY_KYZZZ belum diisi di server" }, 500);

  if (tooMany(clientIp(request))) return reply({ ok: false, error: "Terlalu cepat, tunggu sebentar" }, 429);

  const sp = new URL(request.url).searchParams;
  const raw = (sp.get("url") || "").trim();
  const u = publicHttpUrl(raw);
  if (!u || raw.length > 600) return reply({ ok: false, error: "Link tidak valid" }, 400);

  const api = new URL(process.env.AIO_API_URL || cfg.endpoint || "https://api.kyzzz.xyz/api/download/aio");
  if (api.protocol !== "https:") return reply({ ok: false, error: "Endpoint downloader harus https" }, 500);
  const qp = (sp.get("quality") || "").trim(), qDef = String(cfg.quality || "720p");
  api.searchParams.set("url", raw);
  api.searchParams.set("quality", /^(144|240|360|480|720|1080|1440|2160)p$/.test(qp) ? qp : /^\d{3,4}p$/.test(qDef) ? qDef : "720p");
  api.searchParams.set("apikey", key);
  try {
    const r = await fetch(api, { signal: AbortSignal.timeout(25_000), headers: { Accept: "application/json" }, cache: "no-store" });
    let data;
    try { data = await r.json(); } catch { return reply({ ok: false, error: "Penyedia membalas bukan JSON (HTTP " + r.status + ")" }, 502); }
    if (process.env.AIO_DEBUG === "1" && sp.get("raw") === "1") return reply({ ok: true, http: r.status, raw: data }, 200); // diagnosa: JSON mentah penyedia (apikey tidak ikut)
    const err = aioError(data);
    if (r.status === 401 || r.status === 403) return reply({ ok: false, error: "Apikey kyzzz ditolak (cek APIKEY_KYZZZ)" }, 502);
    if (r.status === 429) return reply({ ok: false, error: "Kuota / batas laju kyzzz tercapai, coba lagi nanti" }, 429);
    if (err || !r.ok) return reply({ ok: false, error: err || "Penyedia membalas HTTP " + r.status }, 502);
    const res = normalizeAio(data, raw);
    if (res.type === "none") return reply({ ok: false, error: "Tidak ada media yang bisa diunduh dari link ini" }, 404);
    const sg = (target, k) => (publicHttpUrl(target) ? signMedia(target, k, key) : "");
    const out = {
      ok: true,
      type: res.type,
      title: res.title,
      author: res.author,
      thumb: res.thumb ? sg(res.thumb, "i") : "",
      videos: res.videos.map(v => ({ label: v.label, url: sg(v.url, "v") })).filter(v => v.url),
      images: res.images.slice(0, 20).map(v => ({ url: sg(v.url, "i") })).filter(v => v.url),
      audios: res.audios.map(v => ({ label: v.label, url: sg(v.url, "a") })).filter(v => v.url)
    };
    if (!out.videos.length && !out.images.length && !out.audios.length) return reply({ ok: false, error: "Tidak ada media yang bisa diunduh dari link ini" }, 404);
    return reply(out);
  } catch (e) {
    return reply({ ok: false, error: e && e.name === "TimeoutError" ? "Penyedia terlalu lama menjawab" : "Gagal menghubungi penyedia" }, 504);
  }
}
