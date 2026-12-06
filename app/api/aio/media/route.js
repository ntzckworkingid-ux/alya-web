import { verifyMedia, publicHttpUrl } from "../../../../lib/aio-sign.mjs";
import { clientIp, guard, limiter } from "../../../../lib/server/guard.mjs";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const UA = "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36";
const OK_TYPE = /^(video|image|audio)\/|^application\/(octet-stream|binary|vnd\.apple\.mpegurl|x-mpegurl|mp4|ogg)|^binary\/octet-stream/i;
const DEF = { v: "video/mp4", i: "image/jpeg", a: "audio/mpeg" };
const EXT = { v: "mp4", i: "jpg", a: "mp3" };
const BY_EXT = { mp4: "video/mp4", m4v: "video/mp4", mov: "video/quicktime", webm: "video/webm", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif", avif: "image/avif", mp3: "audio/mpeg", m4a: "audio/mp4", aac: "audio/aac", ogg: "audio/ogg", opus: "audio/ogg", wav: "audio/wav" };
const REFERERS = [
  [/(^|\.)(okcdn\.ru|ok\.ru|mycdn\.me|odnoklassniki\.ru)$/i, "https://ok.ru/"],
  [/tiktok|byteoversea|ibytedtos|muscdn/i, "https://www.tiktok.com/"],
  [/cdninstagram|instagram|fbcdn/i, "https://www.instagram.com/"],
  [/facebook|fbsbx/i, "https://www.facebook.com/"],
  [/twimg|twitter|x\.com/i, "https://x.com/"],
  [/pinimg|pinterest/i, "https://www.pinterest.com/"],
  [/googlevideo|ytimg|youtube|ggpht/i, "https://www.youtube.com/"],
  [/scdn\.co|spotify/i, "https://open.spotify.com/"],
  [/mzstatic|apple\.com|itunes/i, "https://music.apple.com/"],
];
const tooMany = limiter(600, 60_000);
const bad = (s, m) => new Response(m, { status: s, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Cross-Origin-Resource-Policy": "same-origin" } });
const refererFor = u => { const h = u.hostname; for (const [re, ref] of REFERERS) if (re.test(h)) return ref; return u.origin + "/"; };

async function open(url, range) {
  let u = publicHttpUrl(url);
  for (let i = 0; i < 5 && u; i++) {
    const headers = { "User-Agent": UA, Accept: "*/*", "Accept-Encoding": "identity", Referer: refererFor(u), ...(range ? { Range: range } : {}) };
    /* Batas waktu hanya untuk menunggu sumber menjawab (header). Jangan pakai AbortSignal.timeout: sinyalnya ikut memutus
       aliran isi berkas, jadi video yang butuh >30 dtk terpotong di tengah (unduhan Chrome jadi "dijeda"/"gagal"). */
    const ac = new AbortController(), timer = setTimeout(() => ac.abort(), +process.env.AIO_OPEN_TIMEOUT_MS || 30_000);
    let r; try { r = await fetch(u, { redirect: "manual", signal: ac.signal, headers }); } finally { clearTimeout(timer); }
    if (r.status >= 300 && r.status < 400 && r.headers.get("location")) { try { r.body && r.body.cancel(); } catch {} u = publicHttpUrl(new URL(r.headers.get("location"), u).href); continue; }
    return { r, u };
  }
  return null;
}

function parseRange(h, total) {
  const m = /^bytes=(\d*)-(\d*)$/i.exec((h || "").trim());
  if (!m || (m[1] === "" && m[2] === "")) return null;
  let s, e;
  if (m[1] === "") { const n = +m[2]; s = Math.max(0, total - n); e = total - 1; } else { s = +m[1]; e = m[2] === "" ? total - 1 : Math.min(+m[2], total - 1); }
  return s <= e && s < total ? [s, e] : null;
}

function slice(body, start, end) {
  let pos = 0;
  const reader = body.getReader();
  return new ReadableStream({
    async pull(ctl) {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) return ctl.close();
        const a = pos, b = pos + value.length; pos = b;
        if (b <= start) continue;
        const from = Math.max(0, start - a), to = Math.min(value.length, end + 1 - a);
        if (to > from) ctl.enqueue(value.subarray(from, to));
        if (b > end) { try { await reader.cancel(); } catch {} return ctl.close(); }
        return;
      }
    },
    cancel() { try { return reader.cancel(); } catch {} }
  });
}

async function handle(request, head) {
  const denied = await guard(request, { appCheck: false, methods: ["GET", "HEAD"] });
  if (denied) return denied;
  const q = new URL(request.url).searchParams, kind = q.get("k") || "";
  const key = (process.env.APIKEY_KYZZZ || "").trim();
  const src = verifyMedia(q.get("u"), kind, q.get("s"), key);
  if (!src) return bad(403, "Tautan media tidak valid");
  if (tooMany(clientIp(request))) return bad(429, "Terlalu banyak permintaan");
  if (kind === "l") { const u = publicHttpUrl(src); return u ? new Response(null, { status: 302, headers: { Location: u.href, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } }) : bad(400, "Tautan tidak valid"); }

  const range = request.headers.get("range");
  let got;
  try { got = await open(src, range); } catch { return bad(504, "Sumber media tidak merespons"); }
  if (!got) return bad(502, "Sumber media tidak bisa dibuka");
  let { r: up, u: finalUrl } = got;
  if (range && (up.status === 416 || up.status === 400)) { try { up.body && up.body.cancel(); } catch {} try { got = await open(src, null); } catch { return bad(504, "Sumber media tidak merespons"); } if (!got) return bad(502, "Sumber media tidak bisa dibuka"); ({ r: up, u: finalUrl } = got); }
  if (!up.ok && up.status !== 206) { try { up.body && up.body.cancel(); } catch {} return bad(up.status === 404 || up.status === 403 || up.status === 410 ? 410 : 502, "Media sudah kedaluwarsa atau ditolak sumbernya"); }

  let type = (up.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  if (type && !OK_TYPE.test(type)) { try { up.body && up.body.cancel(); } catch {} return bad(415, "Bukan berkas media"); }
  if (!type || /^(application|binary)\/(octet-stream|binary)$/.test(type) || type === "binary/octet-stream") {
    const ext = ((finalUrl.pathname.match(/\.([a-z0-9]{2,5})$/i) || [])[1] || "").toLowerCase();
    type = BY_EXT[ext] || DEF[kind];
  }
  const clen = +up.headers.get("content-length") || 0;
  let status = up.status, body = up.body, outLen = up.headers.get("content-length"), crange = up.headers.get("content-range");
  const hasEnc = !!up.headers.get("content-encoding");
  if (range && up.status === 200 && clen && !hasEnc) {
    const rg = parseRange(range, clen);
    if (rg) { status = 206; body = slice(up.body, rg[0], rg[1]); outLen = String(rg[1] - rg[0] + 1); crange = `bytes ${rg[0]}-${rg[1]}/${clen}`; }
  }
  const h = new Headers({ "Content-Type": type, "Accept-Ranges": "bytes", "Cache-Control": "public, max-age=3600", "X-Content-Type-Options": "nosniff", "Cross-Origin-Resource-Policy": "same-origin" });
  if (outLen && !hasEnc) h.set("Content-Length", outLen);
  if (crange) h.set("Content-Range", crange);
  for (const k of ["etag", "last-modified"]) { const v = up.headers.get(k); if (v) h.set(k, v); }
  const dl = q.get("dl");
  if (dl !== null) {
    const name = (dl || "alya-media").replace(/[^\w.\-]+/g, "_").slice(0, 80) || "alya-media";
    h.set("Content-Disposition", `attachment; filename="${/\.\w{2,4}$/.test(name) ? name : name + "." + EXT[kind]}"`);
  }
  if (head) { try { body && body.cancel(); } catch {} return new Response(null, { status, headers: h }); }
  return new Response(body, { status, headers: h });
}

export const GET = request => handle(request, false);
export const HEAD = request => handle(request, true);
