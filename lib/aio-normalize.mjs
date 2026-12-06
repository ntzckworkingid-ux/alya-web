/* Meratakan respons API "all in one downloader" menjadi satu bentuk tetap.
   Bentuk JSON penyedia bisa beda tiap platform, jadi pembacanya sengaja toleran:
   ia menelusuri semua isi, mengumpulkan URL http(s), lalu menebak jenisnya dari
   nama kunci, ekstensi, dan kolom type/mime di sebelahnya. */

const IMG_EXT = /\.(?:jpe?g|png|webp|gif|avif|heic)(?:$|[?#])/i;
const VID_EXT = /\.(?:mp4|webm|mov|m4v|m3u8)(?:$|[?#])/i;
const AUD_EXT = /\.(?:mp3|m4a|aac|ogg|opus|wav)(?:$|[?#])/i;
const SKIP_KEY = /avatar|icon|profile|logo|favicon|emoji|sticker/i;
const THUMB_KEY = /thumb|cover|poster|preview|origin_cover|dynamic_cover/i;
const TITLE_KEYS = ["title", "caption", "desc", "description", "text", "name"];
const URL_KEYS = ["url", "link", "src", "download", "download_url", "downloadUrl", "href"];
const MAX = { videos: 12, images: 60, audios: 4 };

const isHttp = v => typeof v === "string" && /^https?:\/\/[^\s"'<>]{4,2000}$/i.test(v);
const str = v => (typeof v === "string" ? v.trim() : typeof v === "number" ? String(v) : "");
const clean = (s, n) => str(s).replace(/\s+/g, " ").slice(0, n);

function kindOf(url, hint) {
  const h = (hint || "").toLowerCase();
  if (/image|photo|jpg|jpeg|png|webp|gif|slide/.test(h)) return "image";
  if (/audio|music|mp3|m4a|sound/.test(h)) return "audio";
  if (/video|mp4|webm|mov|hd|sd|nowm|watermark|wm/.test(h)) return "video";
  if (VID_EXT.test(url)) return "video";
  if (AUD_EXT.test(url)) return "audio";
  if (IMG_EXT.test(url)) return "image";
  return "";
}

function pick(obj, keys) {
  if (!obj || typeof obj !== "object") return "";
  for (const k of keys) { const v = clean(obj[k], 300); if (v) return v }
  return "";
}

function authorOf(obj) {
  if (!obj || typeof obj !== "object") return "";
  for (const k of ["author", "user", "owner", "uploader", "creator", "channel"]) {
    const a = obj[k];
    if (typeof a === "string" && a.trim()) return clean(a, 80);
    if (a && typeof a === "object") { const n = pick(a, ["nickname", "name", "unique_id", "username", "full_name", "title"]); if (n) return n }
  }
  return pick(obj, ["nickname", "username", "uploader_name"]);
}

export function normalizeAio(json, inputUrl = "") {
  const root = json && typeof json === "object" ? (json.data ?? json.result ?? json.results ?? json) : {};
  const out = { title: "", author: "", thumb: "", videos: [], images: [], audios: [] };
  const seen = new Set(inputUrl ? [inputUrl] : []);
  const rank = [];

  const add = (kind, url, label, key, score = 0) => {
    if (!isHttp(url) || seen.has(url)) return;
    if (kind === "thumb") { if (!out.thumb) { out.thumb = url; seen.add(url) } return }
    const list = out[kind + "s"]; if (!list || list.length >= MAX[kind + "s"]) return;
    seen.add(url);
    const k = (key || "").toLowerCase();
    let s = score;
    if (kind === "video") {
      if (/nowm|no_?watermark|without|hd/.test(k + " " + (label || "").toLowerCase())) s += 2;
      if (/(^|[^a-z])wm|watermark/.test(k) && !/nowm|no_?watermark/.test(k)) s -= 2;
      if (/\.m3u8(?:$|[?#])/i.test(url)) s -= 5;          /* HLS tidak bisa diputar <video> biasa di Chrome/Firefox */
      else if (/\.(?:mp4|m4v)(?:$|[?#])/i.test(url)) s += 1; /* mp4 paling aman di semua perangkat */
    }
    list.push({ url, label: clean(label, 24) });
    rank.push([url, s]);
  };

  const walk = (node, key, depth, ctx) => {
    if (depth > 7 || node == null) return;
    if (typeof node === "string") {
      if (!isHttp(node) || SKIP_KEY.test(key)) return;
      if (THUMB_KEY.test(key)) return add("thumb", node, "", key);
      const kind = kindOf(node, key);
      if (kind) add(kind, node, ctx.label, key);
      return;
    }
    if (Array.isArray(node)) { node.slice(0, 200).forEach((v, i) => walk(v, key, depth + 1, ctx)); return }
    if (typeof node !== "object") return;

    if (!out.title) out.title = pick(node, TITLE_KEYS);
    if (!out.author) out.author = authorOf(node);

    const hint = [node.type, node.extension, node.ext, node.mime, node.mimetype, node.format, node.kind].map(str).join(" ");
    const label = clean(node.quality || node.resolution || node.label || node.definition || "", 24);
    for (const k of URL_KEYS) {
      const u = node[k];
      if (isHttp(u) && !SKIP_KEY.test(key)) {
        const kind = kindOf(u, hint || k + " " + key);
        if (kind) add(kind, u, label || ctx.label, hint || key);
      }
    }
    for (const [k, v] of Object.entries(node)) {
      if (URL_KEYS.includes(k) && typeof v === "string") continue;
      walk(v, k, depth + 1, { label });
    }
  };
  walk(root, "", 0, { label: "" });

  const score = new Map(rank);
  out.videos.sort((a, b) => (score.get(b.url) || 0) - (score.get(a.url) || 0));
  /* Foto slide TikTok kadang ikut membawa cover; cover sudah diambil sebagai thumb, jadi tidak dobel. */
  if (out.thumb) out.images = out.images.filter(i => i.url !== out.thumb);
  const HEIC = /\.heic(?:$|[?#])/i;
  if (out.images.some(i => !HEIC.test(i.url))) out.images = out.images.filter(i => !HEIC.test(i.url));
  out.type = out.videos.length ? "video" : out.images.length ? "images" : out.audios.length ? "audio" : "none";
  return out;
}

/* Pesan galat dari penyedia, kalau ada. */
export function aioError(json) {
  if (!json || typeof json !== "object") return "Respons tidak dikenali";
  const bad = json.status === false || json.success === false || json.ok === false || (typeof json.status === "number" && json.status >= 400) || json.error;
  if (!bad) return "";
  return clean(json.message || json.msg || json.error || json.detail || "Penyedia menolak permintaan", 160);
}
