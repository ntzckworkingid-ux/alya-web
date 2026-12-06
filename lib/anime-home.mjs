// Beranda anime: tiap bagian (hot, populer, dst.) dilengkapi dari daftar cadangan sampai minimal `min` anime, tanpa duplikat.
const idOf = x => String(x?.id_movie ?? x?.movie_id ?? x?.id ?? '');
const SKIP = /^(slider|ads?|banner|history)$/i;
const isList = l => Array.isArray(l) && l.some(x => x && idOf(x));
function fill(list, pool, min) {
  const out = list.slice(), seen = new Set(out.map(idOf));
  for (const x of pool) {
    if (out.length >= min) break;
    const id = idOf(x);
    if (id && !seen.has(id)) { seen.add(id); out.push(x); }
  }
  return out;
}
export function topUpHome(data, pool, min = 12) {
  const extra = Array.isArray(pool) ? pool.filter(Boolean) : [];
  if (Array.isArray(data)) return isList(data) ? fill(data, extra, min) : data;
  if (!data || typeof data !== 'object') return data;
  const out = {};
  for (const [key, value] of Object.entries(data)) {
    if (SKIP.test(key)) { out[key] = value; continue; }
    if (isList(value)) out[key] = fill(value, extra, min);
    else if (isList(value?.movie)) out[key] = { ...value, movie: fill(value.movie, extra, min) };
    else out[key] = value;
  }
  return out;
}
export const hasSections = data => Array.isArray(data) ? isList(data)
  : !!data && typeof data === 'object' && Object.entries(data).some(([k, v]) => !SKIP.test(k) && (isList(v) || isList(v?.movie)));
