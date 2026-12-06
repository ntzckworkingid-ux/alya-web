// Logika murni halaman Genre (tanpa DOM, bisa dites di Node).
// Daftar genre sama dengan lib/jikan.mjs (FALLBACK_GENRES); di sini hanya warna dan pengolahan poster.

// Putaran warna kartu, urut seperti referensi: merah, oranye, kuning, hijau, biru, ungu, merah muda.
export const HUES = [355, 22, 45, 150, 212, 272, 328];

export const hueOf = (name, list) => {
  const i = (list || []).indexOf(name);
  return HUES[(i < 0 ? 0 : i) % HUES.length];
};

// Poster https dari sumber mana pun (Samehadaku, AnimeIn, MyAnimeList, ...); selain https dan duplikat dibuang.
export const coverUrls = (urls, max = 5) => {
  const seen = new Set(), out = [];
  for (const u of Array.isArray(urls) ? urls : []) {
    if (typeof u !== 'string' || seen.has(u)) continue;
    try {
      const x = new URL(u);
      if (x.protocol !== 'https:' || u.length > 2048) continue;
    } catch { continue; }
    seen.add(u); out.push(u);
    if (out.length >= max) break;
  }
  return out;
};

export const chunk = (list, size) => {
  const out = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
};

// Cadangan di localStorage: { at, covers: { Action: [url...] } }. Kedaluwarsa 24 jam.
export const DAY = 864e5;
export const readCache = (raw, now = Date.now()) => {
  try {
    const d = JSON.parse(raw);
    if (!d || typeof d.at !== 'number' || now - d.at > DAY || typeof d.covers !== 'object' || !d.covers) return {};
    const out = {};
    for (const [k, v] of Object.entries(d.covers)) { const c = coverUrls(v); if (c.length) out[k] = c; }
    return out;
  } catch { return {}; }
};
