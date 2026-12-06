/* Merapikan respons API amfinder (find?url=... dan find?q=...) menjadi bentuk tetap.
   Bentuk JSON-nya tidak diketahui pasti, jadi pembacanya toleran:
   - mode url: kalau ada video/foto -> kartu media seperti downloader; kalau tidak -> daftar hasil (misalnya lagu yang dikenali)
   - mode q  : mencari larik objek yang punya judul/nama, lalu mengambil judul, sub-judul, sampul, audio, video, dan tautan tiap item. */
import { normalizeAio } from "./aio-normalize.mjs";

const T_KEYS = ["title", "name", "judul", "song", "songName", "song_name", "track", "trackName", "track_name", "music", "music_title", "musicTitle", "text", "caption"];
const A_KEYS = ["artist", "artists", "artistName", "artist_name", "singer", "performer", "author", "by", "channel", "creator", "uploader", "subtitle", "album", "albumName"];
const I_KEYS = ["cover", "coverUrl", "cover_url", "image", "images", "img", "thumbnail", "thumb", "thumbnails", "artwork", "artworkUrl100", "artwork_url", "poster", "picture", "albumArt", "album_art", "photo", "pic"];
const AU_KEYS = ["preview", "preview_url", "previewUrl", "audio", "audioUrl", "audio_url", "mp3", "stream", "stream_url", "sound", "music_url", "musicUrl", "download_audio"];
const V_KEYS = ["video", "videoUrl", "video_url", "mp4", "nowm", "play", "play_url", "hdplay"];
const L_KEYS = ["url", "download", "drive", "gdrive", "file", "project", "xml", "link", "share", "share_url", "shareUrl", "permalink", "webpage", "web_url", "external_url", "href", "page", "spotify", "apple", "apple_music", "appleMusic", "youtube", "trackViewUrl", "song_url", "songUrl"];
const IMG_EXT = /\.(?:jpe?g|png|webp|gif|avif)(?:$|[?#])/i, AUD_EXT = /\.(?:mp3|m4a|aac|ogg|opus|wav)(?:$|[?#])/i, VID_EXT = /\.(?:mp4|webm|mov|m4v)(?:$|[?#])/i;
const isHttp = v => typeof v === "string" && /^https?:\/\/[^\s"'<>]{4,2500}$/i.test(v);
const txt = (v, n) => String(v ?? "").replace(/\s+/g, " ").replace(/https?:\/\/\S+/gi, "").trim().slice(0, n);

/* nilai apa pun (string / objek / larik) -> teks nama */
function nameOf(v, d = 0) {
  if (v == null || d > 3) return "";
  if (typeof v === "string" || typeof v === "number") return txt(v, 120);
  if (Array.isArray(v)) return v.map(x => nameOf(x, d + 1)).filter(Boolean).slice(0, 4).join(", ");
  if (typeof v === "object") { for (const k of ["name", "title", "nickname", "username", "artist"]) { const n = nameOf(v[k], d + 1); if (n) return n } }
  return "";
}
/* nilai apa pun -> URL http pertama yang ditemukan */
function urlOf(v, d = 0) {
  if (v == null || d > 3) return "";
  if (typeof v === "string") return isHttp(v.trim()) ? v.trim() : "";
  if (Array.isArray(v)) { for (const x of v) { const u = urlOf(x, d + 1); if (u) return u } return "" }
  if (typeof v === "object") { for (const k of ["url", "src", "link", "large", "medium", "small", "original", "default", "uri"]) { const u = urlOf(v[k], d + 1); if (u) return u } }
  return "";
}
const firstKey = (o, keys, fn) => { for (const k of keys) { if (!(k in o)) continue; const r = fn(o[k]); if (r) return r } return "" };

function itemOf(o) {
  if (!o || typeof o !== "object" || Array.isArray(o)) return null;
  const title = firstKey(o, T_KEYS, v => (typeof v === "string" || typeof v === "number") ? txt(v, 160) : nameOf(v));
  if (!title) return null;
  const sub = [firstKey(o, A_KEYS.slice(0, 11), nameOf), firstKey(o, ["album", "albumName", "album_name"], nameOf)].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i && x !== title).join(" · ").slice(0, 140);
  const thumb = firstKey(o, I_KEYS, urlOf);
  let aud = firstKey(o, AU_KEYS, urlOf), vid = firstKey(o, V_KEYS, urlOf), link = firstKey(o, L_KEYS, urlOf);
  /* tebak dari ekstensi kalau kuncinya tak dikenal */
  for (const [k, v] of Object.entries(o)) {
    if (typeof v !== "string" || !isHttp(v)) continue;
    if (!aud && AUD_EXT.test(v)) aud = v; else if (!vid && VID_EXT.test(v)) vid = v;
  }
  if (link && (link === aud || link === vid || link === thumb || AUD_EXT.test(link) || VID_EXT.test(link) || IMG_EXT.test(link))) link = "";
  if (!link && !aud && !vid && !sub && !thumb) return null; // objek yang hanya punya "name" bukan hasil
  /* kolom preset (Alight Motion): jenis berkas, ukuran, rasio, pembuat */
  const tag = firstKey(o, ["type", "format", "ext", "extension", "kind", "label"], v => (typeof v === "string" || typeof v === "number") ? txt(v, 12) : "");
  const size = firstKey(o, ["size", "filesize", "file_size", "fileSize", "sizeText"], v => (typeof v === "string" || typeof v === "number") ? txt(v, 20) : "");
  const ratio = firstKey(o, ["ratio", "aspect", "aspect_ratio", "aspectRatio"], v => (typeof v === "string" || typeof v === "number") ? txt(v, 12) : "");
  const by = firstKey(o, ["by", "author", "uploader", "creator", "username", "user", "owner"], nameOf).replace(/^@/, "").slice(0, 40);
  return { title, sub, thumb, aud, vid, link, tag, size, ratio, by };
}

/* larik objek terbaik di mana-mana dalam JSON */
function findList(root) {
  let best = null;
  const walk = (n, depth, d) => {
    if (depth > 6 || n == null || typeof n !== "object") return;
    if (Array.isArray(n)) {
      const items = n.slice(0, 40).map(itemOf).filter(Boolean);
      if (items.length && items.length >= Math.ceil(Math.min(n.length, 40) / 2) && (!best || items.length > best.length)) best = items;
      n.slice(0, 40).forEach(x => walk(x, depth + 1));
      return;
    }
    for (const v of Object.values(n)) walk(v, depth + 1);
  };
  walk(root, 0);
  return best;
}

const rootText = (root, keys, fn) => (root && typeof root === "object" && !Array.isArray(root)) ? firstKey(root, keys, fn) : "";

/* Penyedia kadang memberi tautan preset sebagai larik string biasa (bukan objek berjudul): ambil semua tautan Alight Motion / berkas preset. */
const PRESET_LINK = /^https?:\/\/(?:[\w-]+\.)*(?:alightcreative\.com\/am\/|alight\.link\/|drive\.google\.com\/|mediafire\.com\/|(?:[^\s"'<>]+)\.xml(?:$|[?#]))/i;
function presetLinks(root) {
  const out = [], seen = new Set();
  const walk = (n, d) => {
    if (d > 7 || n == null || out.length >= 30) return;
    if (typeof n === "string") { const v = n.trim(); if (isHttp(v) && PRESET_LINK.test(v) && !seen.has(v)) { seen.add(v); out.push(v) } return }
    if (typeof n === "object") for (const v of Object.values(n)) walk(v, d + 1);
  };
  walk(root, 0);
  return out;
}

export function normalizeFind(json, { mode = "url", inputUrl = "", am = false } = {}) {
  const root = json && typeof json === "object" ? (json.data ?? json.result ?? json.results ?? json) : {};
  const media = mode === "url" ? normalizeAio(json, inputUrl) : null;
  let items = findList(root);
  if (!items) { const one = itemOf(root); if (one) items = [one] }
  items = items || [];
  if (am) {
    const have = new Set(items.map(i => i.link));
    for (const l of presetLinks(root)) if (!have.has(l)) { have.add(l); items.push({ title: "Preset", sub: "", thumb: "", aud: "", vid: "", link: l, tag: /\.xml(?:$|[?#])/i.test(l) ? "xml" : "", size: "", ratio: "", by: "" }) }
  }
  items = items.slice(0, 10);
  const out = { mode, type: "none", title: "", author: "", thumb: "", videos: [], images: [], audios: [], items };
  if (am) {
    /* .amfind: selalu balasan teks daftar preset; video/author hanya untuk judul balasan */
    out.author = rootText(root, ["author", "username", "user", "uploader", "creator"], nameOf).replace(/^@/, "");
    out.video = inputUrl || rootText(root, ["video", "video_url", "url", "input", "source", "tiktok"], urlOf);
    if (items.length) { out.type = "am"; out.title = out.video || "" }
    return out;
  }
  if (media && media.type === "video") return { ...out, ...media, items: [] };
  if (media && media.type === "images" && !items.length) return { ...out, ...media, items: [] };
  if (items.length) { out.type = "list"; out.title = items[0].title; return out }
  if (media && media.type !== "none") return { ...out, ...media, items: [] };
  return out;
}
