// Match titles/aliases, keeping season numbers to avoid replacing one season's poster with another.
const normalize = value => String(value || '').normalize('NFKC').toLowerCase()
  .replace(/\b(subtitle indonesia|sub indo|dub indo)\b/g, '')
  .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
export function matchJikan(title, candidates) {
  const query=normalize(title);
  if(!query)return null;
  const match=(candidates || []).find(x=>[x.title,x.title_english,x.title_japanese,...(x.title_synonyms||[]),...(x.titles||[]).map(t=>t.title)].some(t=>normalize(t)===query));
  if(!match)return null;
  return {malId:match.mal_id, image:match.images?.webp?.large_image_url || match.images?.jpg?.large_image_url || '',
    genres:(match.genres||[]).map(g=>g.name).filter(g=>typeof g==='string').slice(0,12),
    score:typeof match.score==='number'&&match.score>0?match.score.toFixed(2):'',
    studio:(match.studios||[]).map(x=>x.name).find(x=>typeof x==='string')||'',
    synopsis:typeof match.synopsis==='string'?match.synopsis.replace(/\s*\[Written by[^\]]*\]\s*$/i,'').replace(/\s+/g,' ').trim().slice(0,320):'',
    episodes:Number.isInteger(match.episodes)&&match.episodes>0?match.episodes:0};
}

// Cadangan terakhir HANYA untuk poster yang masih kosong: judul dari sumber streaming sering membawa embel-embel
// ("Season 2", "Part 2", "Sub Indo", tahun) sehingga tidak pernah persis sama dengan judul MyAnimeList.
// Memilih kandidat dengan kata kunci paling banyak sama; poster musim lain lebih baik daripada kotak kosong.
const NOISE=new Set(['subtitle','indonesia','sub','indo','dub','season','part','cour','s','the','no','wa','ga','ni','to','de','wo','na','movie','tv','bd','batch','episode','eps']);
const words=value=>normalize(value).split(' ').filter(w=>w&&!NOISE.has(w)&&!/^\d+(st|nd|rd|th)?$/.test(w));
export function matchJikanLoose(title, candidates) {
  const q=words(title);
  if(!q.length)return null;
  const qs=new Set(q);let best=null,bestScore=0;
  for(const x of candidates||[]){
    const image=x?.images?.webp?.large_image_url||x?.images?.jpg?.large_image_url||'';
    if(!image)continue;
    const names=[x.title,x.title_english,x.title_japanese,...(x.title_synonyms||[]),...(x.titles||[]).map(t=>t.title)].filter(Boolean);
    for(const n of names){
      const w=words(n);if(!w.length)continue;
      const hit=w.filter(t=>qs.has(t)).length;
      const score=hit/Math.max(q.length,w.length);
      if(score>bestScore){bestScore=score;best={malId:x.mal_id,image}}
    }
  }
  return bestScore>=0.6?best:null;
}

// Kitsu: sama seperti pencocokan longgar Jikan, tapi membaca bentuk respons Kitsu (attributes.posterImage).
export function matchKitsu(title, items) {
  const q=words(title);
  if(!q.length)return null;
  const qs=new Set(q);let best=null,bestScore=0;
  for(const x of items||[]){
    const a=x?.attributes||{},p=a.posterImage||{};
    const image=p.large||p.medium||p.original||'';
    if(typeof image!=='string'||!image.startsWith('https://'))continue;
    const names=[a.canonicalTitle,...Object.values(a.titles||{}),...(a.abbreviatedTitles||[])].filter(n=>typeof n==='string'&&n);
    for(const n of names){
      const w=words(n);if(!w.length)continue;
      const score=w.filter(t=>qs.has(t)).length/Math.max(q.length,w.length);
      if(score>bestScore){bestScore=score;best={image}}
    }
  }
  return bestScore>=0.6?best:null;
}

// One lookup at a time, bounded cache and cooldown; failures can be retried later.
export function metadataQueue(lookup, interval=1100) {
  const cache=new Map();let tail=Promise.resolve(),nextAt=0;
  return title=>{
    const key=normalize(title);
    if(cache.has(key))return cache.get(key);
    const pending=tail.catch(()=>{}).then(async()=>{
      const delay=nextAt-Date.now();if(delay>0)await new Promise(resolve=>setTimeout(resolve,delay));
      nextAt=Date.now()+interval;
      try { return await lookup(title); } catch(error) {
        if(error.status===429)nextAt=Date.now()+30000;
        throw error;
      }
    });
    cache.set(key,pending);tail=pending;
    pending.catch(()=>cache.delete(key));
    if(cache.size>300)cache.delete(cache.keys().next().value);
    return pending;
  };
}

// Genre MyAnimeList (nama sama persis dengan yang dipakai Jikan di kartu anime). Dipakai sebagai cadangan kalau daftar dari Jikan gagal dimuat.
export const FALLBACK_GENRES=['Action','Adventure','Avant Garde','Award Winning','Boys Love','Comedy','Drama','Fantasy','Girls Love','Gourmet','Horror','Mystery','Romance','Sci-Fi','Slice of Life','Sports','Supernatural','Suspense'];
// Respons Jikan /genres/anime -> daftar nama genre bersih (tanpa duplikat, tanpa konten dewasa), urut abjad.
export function parseGenres(json) {
  const adult=/^(erotica|hentai|ecchi)$/i;
  const names=(Array.isArray(json?.data)?json.data:[]).map(g=>g&&g.name).filter(n=>typeof n==='string'&&n.length>0&&n.length<=40&&!adult.test(n));
  return [...new Set(names)].sort((x,y)=>x.localeCompare(y));
}
// Anime cocok dengan genre yang dipilih hanya kalau genre tersebut benar-benar ada di daftar genre hasil Jikan untuk anime itu.
export const hasGenre=(names,wanted)=>!!wanted&&Array.isArray(names)&&names.some(n=>typeof n==='string'&&n.toLowerCase()===String(wanted).toLowerCase());

/* ---------- Genre lewat Jikan (id MyAnimeList tetap) ----------
   Daftar anime per genre diambil langsung dari Jikan (satu permintaan per halaman, tanpa memeriksa judul satu per satu),
   lalu tiap judul dicocokkan ke sumber streaming di server (route "genre"). */
export const GENRE_IDS = { 'Action': 1, 'Adventure': 2, 'Avant Garde': 5, 'Award Winning': 46, 'Boys Love': 28, 'Comedy': 4, 'Drama': 8, 'Fantasy': 10, 'Girls Love': 26, 'Gourmet': 47, 'Horror': 14, 'Mystery': 7, 'Romance': 22, 'Sci-Fi': 24, 'Slice of Life': 36, 'Sports': 30, 'Supernatural': 37, 'Suspense': 41 };
export const genreId = name => Object.hasOwn(GENRE_IDS, name) ? GENRE_IDS[name] : 0;

const srcTitle = x => String(x?.title || x?.name || x?.judul || x?.movie_title || x?.title_en || '');
const srcId = x => String(x?.id_movie ?? x?.movie_id ?? x?.id ?? '');
/* Nama yang dipakai Jikan untuk satu anime (urut dari yang paling mungkin dipakai sumber streaming). */
export const jikanNames = j => [j?.title_english, j?.title, j?.title_japanese, ...(j?.title_synonyms || []), ...(j?.titles || []).map(t => t?.title)].filter(n => typeof n === 'string' && n.trim());
/* Pilih hasil pencarian sumber yang paling mirip dengan anime Jikan. Cocok persis menang; selain itu kemiripan kata >= 0.6.
   Angka musim dipertahankan sebagai kata supaya "Season 2" tidak tertukar dengan musim 1 bila musim 1 ada di hasil. */
export function matchSource(j, results) {
  const names = jikanNames(j), exact = new Set(names.map(normalize)), sets = names.map(n => new Set(words(n))).filter(s => s.size);
  let best = null, bestScore = 0;
  for (const r of results || []) {
    if (!srcId(r)) continue;
    const t = srcTitle(r), nt = normalize(t);
    let score = exact.has(nt) ? 1 : 0;
    if (!score) {
      const w = words(t); if (!w.length) continue;
      for (const s of sets) { const hit = w.filter(x => s.has(x)).length; score = Math.max(score, hit / Math.max(w.length, s.size)); }
    }
    if (score > bestScore) { bestScore = score; best = r; }
  }
  return bestScore >= 0.6 ? best : null;
}
