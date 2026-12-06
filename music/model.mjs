// Model Music. Engine utama: YouTube Music (lib/server/ytmusic.mjs). Cadangan: scraper gdstudio (music-api.gdstudio.xyz) oleh Daps / Xyrcodex.
// Sumber: yt (YouTube Music), netease, joox, bilibili. Semua fungsi murni, tanpa jaringan, supaya bisa diuji di tests/music.test.mjs.
// File ini juga diimpor browser (music.js), jadi tidak boleh memakai modul Node (Buffer, node:crypto, dll).

export const YT = 'yt';
export const GD_PLATFORMS = ['netease', 'joox', 'bilibili']; // platform scraper gdstudio (cadangan)
export const PLATFORMS = [YT, ...GD_PLATFORMS];
const YT_ID = /^[A-Za-z0-9_-]{11}$/;
export const COVER_PATH = '/api/music?action=cover';

const arr = v => (Array.isArray(v) ? v : []);
const text = v => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '');

export const clock = sec => {
  sec = Math.max(0, Math.floor(Number(sec) || 0));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0');
};

// ---------- ID lagu ----------
// yt: "yt_<videoId 11 karakter>". Platform gdstudio: "<platform>_<url_id dalam base64url>".
// url_id dari tiap platform bentuknya beda-beda (angka, base64, dll), jadi dibungkus supaya selalu aman
// dipakai sebagai id dokumen Firestore dan parameter URL.
const b64u = s => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4));
  return new TextDecoder().decode(Uint8Array.from(b, c => c.charCodeAt(0)));
};
export function trackId(source, urlId) {
  const u = text(urlId);
  if (source === YT) return YT_ID.test(u) ? 'yt_' + u : '';
  return GD_PLATFORMS.includes(source) && u ? source + '_' + b64u(u) : '';
}
export function parseId(id) {
  const yt = /^yt_([A-Za-z0-9_-]{11})$/.exec(String(id || ''));
  if (yt) return { source: YT, urlId: yt[1] };
  const m = /^(netease|joox|bilibili)_([A-Za-z0-9_-]{1,160})$/.exec(String(id || ''));
  if (!m) return null;
  try {
    const urlId = unb64u(m[2]);
    return urlId && urlId.length <= 120 ? { source: m[1], urlId } : null;
  } catch { return null; }
}
export const validTrackId = v => !!parseId(v);
export const isYtId = v => parseId(v)?.source === YT;

// Cover diambil lewat route (/api/music?action=cover) karena API gdstudio butuh satu request per gambar.
// Untuk yt, picId adalah videoId (route mengarahkan ke thumbnail i.ytimg.com).
export function coverUrl(source, picId) {
  const id = text(picId).trim();
  if (!PLATFORMS.includes(source) || !id || id.length > 800) return '';
  return `${COVER_PATH}&p=${source}&id=${encodeURIComponent(id)}`;
}

export function track(raw) {
  const id = text(raw?.id);
  const title = text(raw?.title).trim().slice(0, 200);
  if (!validTrackId(id) || !title) return null;
  const artist = (Array.isArray(raw.artists) ? raw.artists.map(text).filter(Boolean).join(', ') : text(raw.artist)).trim().slice(0, 200);
  const dur = Math.max(0, Math.min(86400, Math.floor(Number(raw.dur) || 0)));
  const image = text(raw.image);
  const imageOk = image.length <= 2048 && (/^https:\/\//.test(image) || image.startsWith(COVER_PATH + '&'));
  return { id, title, artist, album: text(raw.album).slice(0, 200), dur, image: imageOk ? image : '' };
}

// Hasil `types=search`: array {id, name, artist[], album, pic_id, url_id, lyric_id, source}
export function parseSearch(list, source) {
  const seen = new Set(), out = [];
  for (const it of arr(list)) {
    if (!it || typeof it !== 'object') continue;
    const t = track({
      id: trackId(source, it.url_id ?? it.id), title: it.name, artists: arr(it.artist).length ? it.artist : [text(it.artist)],
      album: text(it.album), dur: 0, image: coverUrl(source, it.pic_id),
    });
    if (t && !seen.has(t.id)) { seen.add(t.id); out.push(t); }
  }
  return out;
}

// ---------- YouTube Music: hasil scraper -> bentuk yang dipakai UI ----------
export function parseDuration(v) {
  if (typeof v === 'number') return Math.max(0, Math.floor(v) || 0);
  const parts = text(v).trim().split(':');
  if (!parts.length || parts.length > 3 || parts.some(p => !/^\d+$/.test(p))) return 0;
  return parts.reduce((a, p) => a * 60 + Number(p), 0);
}

// Thumbnail googleusercontent/ggpht bisa diminta ukuran tertentu; yang lain dipakai apa adanya. Hanya https.
export function ytThumb(url, size = 544) {
  const u = text(url).trim();
  if (!/^https:\/\//.test(u) || u.length > 2048) return '';
  return /(googleusercontent|ggpht)\.com\//.test(u) ? u.replace(/=w\d+-h\d+.*$/, `=w${size}-h${size}-l90-rj`) : u;
}

// Lagu/video dari search, charts, queue, album, playlist. Item tanpa videoId ditolak.
export function ytTrack(it) {
  if (!it || typeof it !== 'object') return null;
  const id = trackId(YT, it.videoId);
  if (!id) return null;
  const names = arr(it.artists).map(a => text(a?.name)).filter(Boolean);
  const sub = text(it.subtitle).split(/\s*[•·]\s*/).map(x => x.trim()).filter(Boolean);
  const label = /^(song|video|lagu|single|ep)$/i;
  const artist = names.length ? names.join(', ') : (label.test(sub[0] || '') ? sub[1] : sub[0]) || '';
  const albumName = text(it.album?.name);
  const image = ytThumb(it.thumbnail || arr(it.thumbnails).slice(-1)[0]?.url);
  return track({ id, title: it.title, artist, album: albumName, dur: parseDuration(it.duration), image });
}
export function ytTracks(list, max = 40) {
  const seen = new Set(), out = [];
  for (const it of arr(list)) {
    if (it && ['album', 'artist', 'playlist', 'category'].includes(it.type)) continue;
    const t = ytTrack(it);
    if (t && !seen.has(t.id)) { seen.add(t.id); out.push(t); if (out.length >= max) break; }
  }
  return out;
}

// Album, artis, playlist, kategori: kartu yang dibuka lewat browseId.
export function ytCard(it) {
  if (!it || typeof it !== 'object') return null;
  const kind = ['album', 'artist', 'playlist', 'category'].includes(it.type) ? it.type : '';
  const b = text(it.browseId);
  if (!kind || !/^[A-Za-z0-9_%=-]{4,120}$/.test(b) || !text(it.title)) return null;
  const artists = arr(it.artists).map(a => text(a?.name)).filter(Boolean).join(', ');
  const subtitle = (text(it.subtitle) || [artists, it.year, it.plays].filter(Boolean).join(' • ')).slice(0, 200);
  return { kind, b, params: text(it.params).slice(0, 300) || undefined, title: text(it.title).slice(0, 200), subtitle, image: ytThumb(it.thumbnail) };
}
export const ytCards = (list, max = 40) => arr(list).map(ytCard).filter(Boolean).slice(0, max);

// Gabungkan hasil beberapa platform selang-seling (hasil teratas tiap platform tampil duluan), buang duplikat judul+artis.
export function mergeTracks(lists, max = 40) {
  const seen = new Set(), out = [];
  const key = t => (t.title + '|' + t.artist.split(',')[0]).toLowerCase().replace(/\s+/g, ' ').trim();
  const longest = Math.max(0, ...lists.map(l => l.length));
  for (let i = 0; i < longest && out.length < max; i++) {
    for (const l of lists) {
      const t = l[i]; if (!t) continue;
      const k = key(t);
      if (seen.has(t.id) || seen.has(k)) continue;
      seen.add(t.id); seen.add(k); out.push(t);
      if (out.length >= max) break;
    }
  }
  return out;
}

const MIME = { flac: 'audio/flac', m4a: 'audio/mp4', mp3: 'audio/mpeg', ogg: 'audio/ogg', wav: 'audio/wav' };
export function mimeOf(url, br) {
  let p = '';
  try { p = new URL(url).pathname.toLowerCase(); } catch { p = String(url || '').toLowerCase(); }
  if (p.includes('.flac')) return MIME.flac;
  if (p.includes('.m4a') || p.includes('.m4s') || p.includes('.mp4')) return MIME.m4a;
  if (p.includes('.mp3')) return MIME.mp3;
  if (p.includes('.ogg')) return MIME.ogg;
  if (p.includes('.wav')) return MIME.wav;
  return Number(br) >= 740 ? MIME.flac : MIME.mp3;
}

// Hasil `types=url`: {url, br, size}. url kosong berarti lagu tidak tersedia pada bitrate itu.
// `url` selalu dinaikkan ke https; `alt` menyimpan versi http aslinya sebagai cadangan kalau https ditolak CDN.
export function pickStream(data, source) {
  const raw = text(data?.url).trim();
  if (!raw) return { ok: false, reason: 'Lagu tidak tersedia di sumber ini' };
  const url = raw.startsWith('//') ? 'https:' + raw : raw;
  if (!/^https?:\/\//i.test(url)) return { ok: false, reason: 'URL stream tidak valid' };
  const https = url.replace(/^http:/i, 'https:');
  const br = Number(data?.br) || 0;
  return { ok: true, url: https, alt: https !== url ? url : '', mime: mimeOf(url, br), br, size: Number(data?.size) || 0, source };
}

// Hue stabil dari id lagu, dipakai untuk latar pemutar penuh (tanpa canvas, jadi tidak kena batas CORS gambar).
export function hueOf(id) {
  let n = 0;
  for (const ch of String(id || '')) n = (n * 31 + ch.charCodeAt(0)) >>> 0;
  return n % 360;
}
