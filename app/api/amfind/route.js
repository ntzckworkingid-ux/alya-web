import SETTING from "../../../lib/setting.js";
import { clientIp, guard, limiter, reply } from "../../../lib/server/guard.mjs";
import { publicHttpUrl } from "../../../lib/aio-sign.mjs";
import { normalizeFind } from "../../../lib/find-normalize.mjs";
import { aioError } from "../../../lib/aio-normalize.mjs";

export const dynamic = "force-dynamic";

const tooMany = limiter(10, 60_000);

export async function GET(request) {
  const cfg = (SETTING.bot && SETTING.bot.amfind) || {};
  if (cfg.enabled === false) return reply({ ok: false, error: "AM Finder dimatikan" }, 403);
  const denied = await guard(request, { methods: ["GET"] });
  if (denied) return denied;
  const key = (process.env.APIKEY_KYZZZ || "").trim();
  if (!key) return reply({ ok: false, error: "Env APIKEY_KYZZZ belum diisi di server" }, 500);
  if (tooMany(clientIp(request))) return reply({ ok: false, error: "Terlalu cepat, tunggu sebentar" }, 429);

  const sp = new URL(request.url).searchParams;
  const raw = (sp.get("url") || "").trim();
  const q = (sp.get("q") || "").replace(/\s+/g, " ").trim();
  const api = new URL(process.env.AMFIND_API_URL || cfg.endpoint || "https://api.kyzzz.xyz/api/tools/amfind");
  if (api.protocol !== "https:") return reply({ ok: false, error: "Endpoint AM Finder harus https" }, 500);
  api.searchParams.set("apikey", key);
  let mode;
  if (raw) {
    const u = publicHttpUrl(raw);
    if (!u || raw.length > 600) return reply({ ok: false, error: "Link tidak valid" }, 400);
    api.searchParams.set("url", raw);
    mode = "url";
  } else if (q) {
    if (q.length > 200) return reply({ ok: false, error: "Kata kunci terlalu panjang" }, 400);
    api.searchParams.set("q", q);
    api.searchParams.set("query", q); // kyzzz memakai ?url=; untuk kata kunci dikirim q dan query supaya sisi mana pun yang dibaca
    mode = "q";
  } else return reply({ ok: false, error: "Isi link atau kata kunci" }, 400);

  try {
    const r = await fetch(api, { signal: AbortSignal.timeout(25_000), headers: { Accept: "application/json", "User-Agent": "AlyaBot/1.0" }, cache: "no-store" });
    let data;
    try { data = await r.json(); } catch { return reply({ ok: false, error: "AM Finder membalas bukan JSON (HTTP " + r.status + ")" }, 502); }
    // Diagnosa (hanya bila env AMFIND_DEBUG=1): /api/amfind?url=...&raw=1 mengembalikan JSON mentah penyedia. Apikey tidak ikut.
    if (process.env.AMFIND_DEBUG === "1" && sp.get("raw") === "1") return reply({ ok: true, http: r.status, raw: data }, 200);
    const err = aioError(data);
    if (r.status === 401 || r.status === 403) return reply({ ok: false, error: "Apikey kyzzz ditolak (cek APIKEY_KYZZZ)" }, 502);
    if (r.status === 429) return reply({ ok: false, error: "Kuota / batas laju kyzzz tercapai, coba lagi nanti" }, 429);
    if (err || !r.ok) return reply({ ok: false, error: err || "AM Finder membalas HTTP " + r.status }, 502);
    const res = normalizeFind(data, { mode, inputUrl: raw, am: true });
    if (res.type !== "am") return reply({ ok: false, error: mode === "q" ? "Preset untuk \"" + q.slice(0, 40) + "\" tidak ditemukan" : "Preset dari video ini tidak ditemukan" }, 404);
    return reply({
      ok: true,
      mode,
      type: "am",
      video: res.video || "",
      author: res.author || "",
      q,
      items: res.items.map(i => ({ title: i.title, tag: i.tag, link: i.link, size: i.size, ratio: i.ratio, by: i.by }))
    });
  } catch (e) {
    return reply({ ok: false, error: e && e.name === "TimeoutError" ? "AM Finder terlalu lama menjawab" : "Gagal menghubungi AM Finder" }, 504);
  }
}
