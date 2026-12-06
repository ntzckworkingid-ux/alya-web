import Hls from 'hls.js';
import { imageProxy } from './anime-image.mjs';
import { metadataQueue, FALLBACK_GENRES, hasGenre } from './jikan.mjs';
import { animeItem, validAnime, safeUrl, episodeList, catalogSections, cleanGenres, genreNames, mergeGenres, epThumb, releaseText } from './anime-model.mjs';
import { icon } from './anime-icons.js';
import { weekDays, nowMinutes, scheduleItems, withStatus } from './anime-schedule.mjs';
import { createTrending } from '../anime-trending/trending.js';
import { createForYou } from '../anime-foryou/foryou.js';
import { createStreamHero } from '../stream-hero/stream-hero.js';
import { createAlyaAI } from '../alya-ai/alya-ai.js';
import { createStreamHome } from '../stream-home/stream-home.js';
import { createGenres } from '../anime-genres/genres.js';
import { dateOf } from '../stream-home/model.mjs';
import { epId, epLabel, epDate, pickResume, resumeAt, progressRatio, fmtCount, ago, clock, SPEEDS, qualityTier, sizeLabel, autoPick, skipTarget } from './anime-watch.mjs';

// Anime shares Alya's account, navigation, theme and global message collection.
export function createAnime({h, db, state, sheet, closeSheet, toast, send, openChat, social = null, fv = null, ts = null, tzOffset = 7, fragmentBanner = null, gachaBanner = null, missionsCard = null, home = null}) {
  const favorites = uid => db.collection('users').doc(uid).collection('animeFavorites');
  async function api(r, params = {}) {
    const response = await fetch('/api/anime?' + new URLSearchParams({r,...params}));
    const result = await response.json();
    if (!response.ok || !result.ok) throw Object.assign(new Error(result.error || 'Gagal dimuat'),{status:response.status,detail:result.detail||''});
    return result.data;
  }
  const posterDetails=new Map();
  function recoverPoster(id) {
    if(!posterDetails.has(id)) {
      const request=api('detail',{id}).then(raw=>{const d=Array.isArray(raw)?raw[0]:raw;return animeItem(d?.movie||d?.detail||d).image});
      posterDetails.set(id,request);request.catch(()=>posterDetails.delete(id));
      if(posterDetails.size>200)posterDetails.delete(posterDetails.keys().next().value);
    }
    return posterDetails.get(id);
  }
  const metadata = metadataQueue(title=>api('jikan',{q:title}));
  const sh = createStreamHero({h, icon});
  // Beranda Stream bergaya referensi (kepala sapaan, carousel, Chat Global, Lanjutkan Nonton, Episode Terbaru). Tanpa `home`, tampilan lama dipakai.
  const sx = home ? createStreamHome({h, icon, home, tz: tzOffset}) : null;
  const gn = createGenres({h, icon, api, img: a => posterImage(a)});
  const alyaAI = createAlyaAI({h, icon, sheet, toast, state});
  const posterLookup = metadataQueue(title=>api('poster',{q:title}),250);
  // Trending minggu ini: kode lengkap di folder anime-trending/
  const trending = createTrending({h, db, fv, ts, tz: tzOffset, icon, poster:a=>poster(a), api, metadata, open:id=>open(id), sheet, fmt: fmtCount});
  // Rekomendasi untukmu: kode lengkap di folder anime-foryou/
  const foryou = createForYou({h, icon, poster:a=>poster(a), api, metadata, open:id=>open(id), uid:()=>state().uid,
    recent:()=>social?social.recent(8):Promise.resolve([]),
    favs:async()=>(await favorites(state().uid).orderBy('savedAt','desc').limit(12).get()).docs});
  function enrich(a, root, poster, genres, onData, opts = {}) {
    let original=a.image;
    const film=/^dk-/.test(a.id); // drakor: jangan dicocokkan ke Jikan / Kitsu (database anime), bisa salah judul
    // Poster masih kosong setelah semua cara: coba pencocokan judul yang lebih longgar.
    async function fillPoster() {
      if(film)return;
      try {
        const found=await posterLookup(a.title);
        const image=safeUrl(found?.image);
        if(root.isConnected&&image){a.image=image;poster.replaceChildren(posterImage(a))}
      }catch { /* tetap tampil placeholder berinisial */ }
    }
    poster._fill=fillPoster;
    async function load() {
      if(!root.isConnected)return;
      // Old saved favorites/messages may have an empty image from the previous mapping bug.
      if(!original) {
        try {
          const recovered=await recoverPoster(a.id);
          if(!root.isConnected)return;
          if(recovered){original=recovered;a.image=recovered;poster.replaceChildren(posterImage(a))}
        }catch { /* Jikan is still attempted if Koma detail fails. */ }
      }
      // Poster kosong: cari dulu lewat jalur cepat sendiri, jangan menunggu antrean metadata Jikan (1 judul per ~1 detik).
      if(!a.image) { poster._tried=true; await fillPoster(); if(!root.isConnected)return }
      // Mode ringan (kartu katalog): poster sudah ada, jadi tidak perlu antre ke Jikan hanya untuk label genre.
      if(opts.lite||film){opts.onDone?.(null);return}
      let data=null,failed=false;
      try { data=await metadata(a.title) } catch { failed=true }
      if(!root.isConnected)return;
      const image=data?safeUrl(data.image):'';
      if(image) {
        a.image=image;
        poster.replaceChildren(posterImage(a, original));
      }
      if(failed){opts.onDone?.(undefined);return}
      if(!data){opts.onDone?.(null);return}
      const names=cleanGenres(data.genres);
      genres.replaceChildren(...names.map(name=>h('span',{class:'anime-genre'},name)));
      genres.hidden=!names.length;
      onData?.(data,a);
      opts.onDone?.(names);
    }
    queueMicrotask(()=>{
      if(!root.isConnected)return;
      // Filter genre aktif: kartu disembunyikan sampai genre-nya terverifikasi, jadi tidak bisa menunggu masuk layar.
      if(opts.eager||typeof IntersectionObserver==='undefined'){load();return}
      const observer=new IntersectionObserver(entries=>{
        if(!root.isConnected){observer.disconnect();return}
        if(entries.some(e=>e.isIntersecting)){observer.disconnect();removed.disconnect();load()}
      },{rootMargin:'150px'});
      observer.observe(root);
      // Disconnect when this view is removed, even if its poster was never visible.
      const removed=new MutationObserver(()=>{if(!root.isConnected){observer.disconnect();removed.disconnect()}});
      removed.observe(document.body,{childList:true,subtree:true});
    });
  }
  // Kotak pengganti saat tidak ada poster sama sekali: inisial judul di atas gradasi warna yang stabil per judul.
  function placeholder(a) {
    const t=String(a.title||'').trim(),w=t.split(/\s+/).filter(Boolean);
    let hue=0;for(const c of t)hue=(hue*31+c.charCodeAt(0))%360;
    return h('span',{class:'anime-placeholder',style:'--ph:'+hue},h('b',{},((w[0]?.[0]||'?')+(w[1]?.[0]||'')).toUpperCase()),h('small',{},t.slice(0,48)));
  }
  function posterImage(a, fallback='') {
    const urls=[...new Set([safeUrl(a.image),safeUrl(fallback)].filter(Boolean))];
    const candidates=urls.flatMap(url=>[{src:url,original:url},...(imageProxy(url)?[{src:imageProxy(url),original:url}]:[])]);
    let index=0;
    return h('img',{src:candidates[0]?.src||'',alt:a.title,loading:'lazy',referrerpolicy:'no-referrer',onerror:e=>{
      const next=candidates[++index];
      if(next){a.image=next.original;e.currentTarget.src=next.src;return}
      // Semua sumber gagal: tampilkan placeholder, lalu sekali coba cari poster lain lewat judul.
      const box=e.currentTarget.parentElement;
      if(!box)return;
      box.replaceChildren(placeholder(a));
      if(box._fill&&!box._tried){box._tried=true;a.image='';box._fill()}
    }});
  }
  function poster(a) {
    return h('span',{class:'anime-poster'},a.image ? posterImage(a) : placeholder(a));
  }
  const button = (text, action, cls = '') => h('button',{type:'button',class:'btn '+cls,onclick:action},text);
  // --- keadaan memuat: kerangka (skeleton) berkilau, bukan teks polos ---
  const skI = (cls) => h('i',{class:'sk '+cls,'aria-hidden':'true'});
  const skSr = text => h('span',{class:'sk-sr'},text);
  function detailSkeleton() {
    return h('div',{class:'sk-detail',role:'status','aria-busy':'true'},
      h('div',{class:'sk-head'},skI('sk-cover'),h('div',{class:'sk-lines'},skI('sk-l w80'),skI('sk-l w55'),h('div',{class:'sk-chips'},skI('sk-chip'),skI('sk-chip'),skI('sk-chip')))),
      skI('sk-btn'),skI('sk-l w100'),skI('sk-l w90'),skI('sk-l w60'),
      ...[0,1,2,3].map(()=>h('div',{class:'sk-ep'},skI('sk-th'),h('div',{class:'sk-lines'},skI('sk-l w50'),skI('sk-l w30')))),
      skSr('Memuat detail…'));
  }
  const episodeSkeleton = () => h('div',{class:'sk-eps',role:'status','aria-busy':'true'},...[0,1,2].map(()=>h('div',{class:'sk-ep'},skI('sk-th'),h('div',{class:'sk-lines'},skI('sk-l w50'),skI('sk-l w30')))),skSr('Mencari episode…'));
  const gridSkeleton = (label, n = 8) => h('div',{class:'sk-grid',role:'status','aria-busy':'true'},...Array.from({length:n},()=>h('div',{class:'sk-card'},skI('sk-poster'),skI('sk-l w80'))),skSr(label));
  const rowsSkeleton = (label, n = 5) => h('div',{class:'sk-rows',role:'status','aria-busy':'true'},...Array.from({length:n},()=>h('div',{class:'sk-row'},skI('sk-time'),skI('sk-th'),h('div',{class:'sk-lines'},skI('sk-l w70'),skI('sk-l w35')))),skSr(label));
  // Layar memuat pemutar: poster buram sebagai latar, cincin berputar, teks bertahap.
  function playerLoading(a, text = 'Memuat pemutar…') {
    const hint = h('small',{},'Menyiapkan server terbaik…');
    const steps = ['Menyiapkan server terbaik…','Mengambil tautan video…','Hampir siap…'];
    let i = 0;
    const tick = setInterval(() => { if (!hint.isConnected) { clearInterval(tick); return; } hint.textContent = steps[Math.min(++i, steps.length - 1)]; }, 2400);
    return h('div',{role:'status',class:'aw-load aw-load-rich',style:'--ph:'+cssUrl(a?.image)},
      h('span',{class:'aw-ring','aria-hidden':'true'},icon('play',22,2)),h('strong',{},text),hint);
  }
  function failure(root, error, retry) {
    root.replaceChildren(h('p',{role:'alert',class:'hint'},error.message),button('Coba lagi',retry));
  }
  function card(a, pick = false, opts = {}) {
    const tags=Array.isArray(a.tags)?a.tags:[];
    a={id:a.id,title:a.title,image:a.image};
    const image=poster(a),genres=h('span',{class:'anime-genres',hidden:true,'aria-label':'Genre anime'});
    const root=h('button',{type:'button',class:'anime-card',onclick:()=>pick ? recommend(a) : open(a.id)},image,
      tags.length?h('span',{class:'anime-tags'},tags.map(x=>h('span',{class:'anime-tag '+x.k},x.t))):null,h('strong',{},a.title),genres);
    enrich(a,root,image,genres,undefined,opts);return root;
  }
  // Kartu poster untuk daftar katalog (Terbaru, Ongoing, Tamat, genre): poster 2:3, chip episode di kiri atas,
  // skor di kanan bawah, judul dan keterangan singkat di bawah poster. Data bawaan sumber tampil dulu, Jikan melengkapi.
  function tileCard(a, pick = false) {
    const tags=Array.isArray(a.tags)?a.tags:[],info=a.info||{};
    a={id:a.id,title:a.title,image:a.image};
    const image=poster(a),genres=h('span',{class:'anime-genres',hidden:true});
    const status=tags.find(x=>x.k==='on'||x.k==='fin')||tags.find(x=>x.k==='typ');
    const fresh=tags.some(x=>x.k==='upd');
    const ep=h('span',{class:'ak-ep',hidden:true}),score=h('span',{class:'ak-score',hidden:true}),meta=h('span',{class:'ak-meta'},status?status.t:'');
    function paint(d={}){
      const eps=d.episodes||info.episodes,sc=d.score||info.score;
      ep.textContent=eps?'EP '+eps:'';ep.hidden=!eps;
      score.replaceChildren(...(sc?[icon('star',10,2),String(sc)]:[]));score.hidden=!sc;
      const names=cleanGenres(d.genres&&d.genres.length?d.genres:info.genres).slice(0,2);
      meta.textContent=[status?status.t:'',...names].filter(Boolean).join(' · ');
    }
    paint();
    const root=h('button',{type:'button',class:'ak-tile',onclick:()=>pick ? recommend(a) : open(a.id)},
      h('span',{class:'ak-pic'},image,
        h('span',{class:'ak-chips'},fresh?h('span',{class:'ak-new'},'Baru'):null,ep),score),
      h('strong',{class:'ak-title'},a.title),meta);
    enrich(a,root,image,genres,d=>paint(d));
    return root;
  }
  async function recommend(a) {
    if (!validAnime(a)) return;
    const root=h('div',{class:'anime-confirm'},h('h2',{},'Rekomendasikan anime'),h('p',{},a.title),h('p',{class:'hint'},'Kirim ke Global Chat Alya Community?'));
    const b=button('Kirim rekomendasi',async()=>{
      b.disabled=true;
      try { await send({text:'Rekomendasi anime: '+a.title,anime:a}); closeSheet(); openChat(); toast('Rekomendasi terkirim'); }
      catch(e) { toast('Gagal mengirim: '+e.message); b.disabled=false; }
    },'pri');
    root.append(b);sheet(root);
  }
  function recommendation(a) {
    if(!validAnime(a)) return h('p',{},'Rekomendasi anime tidak valid');
    a={id:a.id,title:a.title,image:a.image};
    const image=poster(a),genres=h('span',{class:'anime-genres',hidden:true});
    const root=h('button',{type:'button',class:'anime-recommendation',onclick:()=>open(a.id)},image,
      h('span',{},h('small',{},'REKOMENDASI ANIME'),h('strong',{},a.title),genres,h('span',{},'Lihat anime · Nonton')));
    enrich(a,root,image,genres);return root;
  }

  function profile(uid) {
    const grid=h('div',{class:'anime-grid anime-profile-grid'},h('p',{class:'hint'},'Memuat favorit…'));
    const root=h('section',{class:'anime-profile'},h('h3',{},'Anime favorit'),grid);
    async function load(){
      try {
        const snapshot=await favorites(uid).orderBy('savedAt','desc').limit(60).get();
        const list=snapshot.docs.map(x=>x.data()).filter(validAnime);
        grid.replaceChildren(...(list.length ? list.map(a=>card(a)) : [h('p',{class:'hint'},'Belum ada anime favorit.')]));
      } catch(e) { failure(grid,e,load); }
    }
    load(); return root;
  }
  // ---------- helpers tampilan ----------
  const numText = s => { const m = String(s ?? '').match(/\d+(?:[.,]\d+)?/g); return m ? m[m.length - 1].replace(',', '.') : (String(s ?? '').replace(/^(episode|eps?|e)\s*/i, '').trim() || '?'); };
  const epNum = e => numText(epLabel(e));
  const epMatch = (num, q) => !q || num === q || num.startsWith(q);
  const flatItems = data => { const seen = new Set(), out = []; for (const [, list] of catalogSections(data)) for (const x of list) { const a = animeItem(x); if (validAnime(a) && !seen.has(a.id)) { seen.add(a.id); out.push(a); } } return out; };
  const recents = {
    get() { try { const l = JSON.parse(store.get('animeRecent') || '[]'); return Array.isArray(l) ? l.filter(x => typeof x === 'string').slice(0, 8) : []; } catch { return []; } },
    add(q) { q = q.trim(); if (!q) return; store.set('animeRecent', JSON.stringify([q, ...this.get().filter(x => x.toLowerCase() !== q.toLowerCase())].slice(0, 8))); },
    clear() { store.set('animeRecent', '[]'); }
  };

  // ---------- pencarian layar penuh: hasil muncul saat mengetik ----------
  function searchScreen(pick = false) {
    let version = 0, timer = null;
    const cache = new Map();
    const input = h('input', {type: 'search', class: 'aw-sx-in', placeholder: 'Cari anime, donghua, drakor…', 'aria-label': 'Cari tontonan', maxlength: 120, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'search'});
    const clear = h('button', {type: 'button', class: 'aw-sx-clear', 'aria-label': 'Hapus teks', hidden: true, onclick: () => { input.value = ''; input.focus(); run(true); }}, icon('x', 16, 2.4));
    const body = h('div', {class: 'aw-sx-body', role: 'region', 'aria-live': 'polite'});
    const ov = h('div', {class: 'aw-sx', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Cari tontonan'},
      h('div', {class: 'aw-sx-bar'},
        h('button', {type: 'button', class: 'aw-sx-back', 'aria-label': 'Tutup pencarian', onclick: close}, icon('back', 22, 2.2)),
        h('label', {class: 'aw-sx-field'}, icon('search', 18, 2.2), input, clear)),
      body);
    function close() { clearTimeout(timer); version++; document.removeEventListener('keydown', onKey, true); ov.remove(); }
    function onKey(e) { if (e.key === 'Escape') { e.stopPropagation(); close(); } }
    document.addEventListener('keydown', onKey, true);
    const choose = a => { recents.add(input.value); close(); if (pick) recommend(a); else open(a.id); };
    function row(a) {
      const pic = poster(a), dummy = h('span', {hidden: true});
      const r = h('button', {type: 'button', class: 'aw-sx-row', onclick: () => choose(a)}, pic,
        h('span', {class: 'aw-sx-t'}, h('strong', {}, a.title), a.tags.length ? h('span', {class: 'aw-sx-tags'}, a.tags.map(x => h('span', {class: 'anime-tag ' + x.k}, x.t))) : null),
        icon('chev', 18, 2.2));
      enrich(a, r, pic, dummy, undefined, {lite: true, eager: true});
      return r;
    }
    function empty() {
      const list = recents.get();
      if (!list.length) { body.replaceChildren(h('p', {class: 'aw-sx-hint'}, 'Ketik judul anime, hasilnya langsung muncul.')); return; }
      body.replaceChildren(h('div', {class: 'aw-sx-rh'}, h('h3', {}, 'Pencarian terakhir'), h('button', {type: 'button', class: 'aw-sort', onclick: () => { recents.clear(); empty(); }}, 'Hapus')),
        h('div', {class: 'aw-sx-recents'}, list.map(q => h('button', {type: 'button', class: 'anime-gchip', onclick: () => { input.value = q; input.focus(); run(true); }}, icon('clock', 14, 2), q))));
    }
    async function run(now) {
      const q = input.value.trim(), mine = ++version;
      clear.hidden = !input.value;
      clearTimeout(timer);
      if (!q) { empty(); return; }
      const go = async () => {
        if (cache.has(q)) { show(q, cache.get(q), mine); return; }
        body.replaceChildren(h('p', {class: 'aw-sx-hint', role: 'status'}, h('span', {class: 'aw-spin', 'aria-hidden': 'true'}), 'Mencari “' + q + '”…'));
        try { const list = flatItems(await api('search', {q, page: 1})); cache.set(q, list); show(q, list, mine); }
        catch (e) { if (mine === version) body.replaceChildren(h('p', {class: 'aw-sx-hint', role: 'alert'}, e.message), button('Coba lagi', () => run(true))); }
      };
      if (now) go(); else timer = setTimeout(go, 220);
    }
    function show(q, list, mine) {
      if (mine !== version) return;
      body.replaceChildren(...(list.length ? [h('p', {class: 'aw-sx-count'}, list.length + ' hasil untuk “' + q + '”'), h('div', {class: 'aw-sx-list'}, list.map(row))] : [h('p', {class: 'aw-sx-hint'}, 'Tidak ada hasil “' + q + '”. Coba kata kunci lain.')]));
      body.scrollTop = 0;
    }
    input.addEventListener('input', () => run(false));
    input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); run(true); input.blur(); } });
    document.body.append(ov);
    empty();
    input.focus();
  }

  // ---------- katalog ----------
  const NAV = [['home', 'Pilihan', 'filter'], ['latest', 'Terbaru', 'calendar'], ['ongoing', 'Ongoing', 'playc'], ['complete', 'Tamat', 'checkc'], ['schedule', 'Jadwal', 'calendar'], ['donghua', 'Donghua', 'flame'], ['drakor', 'Drakor', 'cast'], ['favorites', 'Favorit', 'heart']];
  const SEE_ALL = [[/update|terbaru|latest|baru/i, 'latest'], [/hot|populer|popular|ongoing/i, 'ongoing'], [/tamat|finish|complete|selesai/i, 'complete']];
  const GENRE_NOTE = {Action:'Pertarungan dan adegan penuh tenaga.',Adventure:'Perjalanan jauh, tempat baru, bahaya di tiap tikungan.',Comedy:'Cerita yang dibuat untuk membuatmu tertawa.',Drama:'Konflik antar tokoh dan perasaan yang berat.',Fantasy:'Dunia sihir, makhluk, dan aturan yang bukan dunia kita.',Horror:'Ketakutan yang pelan-pelan merayap.',Mystery:'Ada yang disembunyikan, dan kamu ikut mencari tahu.',Romance:'Hubungan dua orang yang jadi pusat cerita.','Sci-Fi':'Teknologi, luar angkasa, dan masa depan.','Slice of Life':'Hari-hari biasa yang diceritakan dengan tenang.',Sports:'Latihan, tim, dan pertandingan yang menentukan.',Supernatural:'Hal-hal di luar penjelasan biasa.',Suspense:'Tegang dari awal sampai akhir.',Isekai:'Tokoh utama terseret ke dunia lain.'};
  function catalog(root, pick = false) {
    let version = 0, page = 1, mode = 'home', genre = '', schedDay = 0, dhSeries = false, dkKind = 'home', dkVal = '';
    const dhF = {status: '', type: 'donghua', sub: 'sub', order: 'popular'};
    const schedCache = new Map();
    const results = h('div', {class: 'aw-results'}), paging = h('div', {class: 'anime-actions aw-paging'});
    const tabs = h('div', {class: 'aw-tabs', role: 'tablist', 'aria-label': 'Kategori stream'});
    const genreBar = h('div', {class: 'ag-bar', role: 'group', 'aria-label': 'Filter genre'});
    const hero = h('div', {class: 'ag-hero', hidden: true});
    // Filter katalog series donghua (API kyzzz: status, type, sub, order).
    const DH_OPTS = [
      ['status', 'Status', [['', 'Semua'], ['ongoing', 'Ongoing'], ['completed', 'Completed'], ['hiatus', 'Hiatus']]],
      ['type', 'Tipe', [['', 'Semua'], ['donghua', 'Donghua'], ['movie', 'Movie'], ['ona', 'ONA'], ['ova', 'OVA'], ['special', 'Special']]],
      ['sub', 'Subtitle', [['', 'Semua'], ['sub', 'Sub'], ['dub', 'Dub'], ['raw', 'Raw']]],
      ['order', 'Urutan', [['popular', 'Populer'], ['update', 'Update'], ['latest', 'Terbaru'], ['rating', 'Rating'], ['title', 'A-Z'], ['titlereverse', 'Z-A']]]];
    const dhBar = h('div', {class: 'aw-dhwrap', role: 'group', 'aria-label': 'Filter donghua', hidden: true});
    function drawDh() {
      const chip = (label, on, fn) => h('button', {type: 'button', class: 'anime-gchip' + (on ? ' on' : ''), 'aria-pressed': String(on), onclick: fn}, label);
      const row = (...kids) => h('div', {class: 'anime-genrebar'}, ...kids);
      const go = fn => () => { fn(); page = 1; drawDh(); load(); };
      const rows = [row(chip('Beranda', !dhSeries, go(() => { dhSeries = false; })), chip('Semua series', dhSeries, go(() => { dhSeries = true; })))];
      if (dhSeries) for (const [key, label, opts] of DH_OPTS)
        rows.push(row(h('span', {style: 'flex:none;align-self:center;padding:0 6px;font-size:.78rem;opacity:.7'}, label), ...opts.map(([v, t]) => chip(t, dhF[key] === v, go(() => { dhF[key] = v; })))));
      dhBar.replaceChildren(...rows);
    }
    // Tab Drakor: Beranda, Terbaru, TV Live, atau per Kategori. Daftar kategori dari API (drakorgenres), dimuat sekali.
    const dkBar = h('div', {class: 'aw-dhwrap', role: 'group', 'aria-label': 'Filter drakor', hidden: true});
    const dkLists = new Map(), dkLoading = new Set();
    function dkPick(kind) {
      if (kind === 'genre' && !(dkLists.get(kind) || []).length) dkLists.delete(kind); // daftar kosong / gagal: coba muat lagi
      dkKind = kind; dkVal = ''; page = 1; drawDk(); load();
    }
    function drawDk() {
      const chip = (label, on, fn) => h('button', {type: 'button', class: 'anime-gchip' + (on ? ' on' : ''), 'aria-pressed': String(on), onclick: fn}, label);
      const row = (...kids) => h('div', {class: 'anime-genrebar'}, ...kids);
      const rows = [row(chip('Beranda', dkKind === 'home', () => dkPick('home')), chip('Terbaru', dkKind === 'latest', () => dkPick('latest')), chip('TV Live', dkKind === 'tv', () => dkPick('tv')), chip('Kategori', dkKind === 'genre', () => dkPick('genre')))];
      if (dkKind === 'genre') {
        const items = dkLists.get('genre');
        if (!items) {
          rows.push(row(h('span', {class: 'hint', style: 'padding:4px 8px'}, 'Memuat daftar…')));
          if (!dkLoading.has('genre')) {
            dkLoading.add('genre');
            api('drakorgenres').then(d => dkLists.set('genre', Array.isArray(d?.items) ? d.items : []), () => dkLists.set('genre', []))
              .finally(() => { dkLoading.delete('genre'); if (dkKind === 'genre' && root.isConnected) drawDk(); });
          }
        } else if (!items.length) rows.push(row(h('span', {class: 'hint', style: 'padding:4px 8px'}, 'Daftar belum tersedia. Pilih Beranda lalu coba lagi.')));
        else rows.push(row(...items.map(v => chip(v, dkVal === v, () => { dkVal = dkVal === v ? '' : v; page = 1; drawDk(); load(); }))));
      }
      dkBar.replaceChildren(...rows);
    }
    function drawTabs() {
      tabs.replaceChildren(...NAV.map(([m, label, ic]) => {
        const on = m === mode && !genre;
        return h('button', {type: 'button', role: 'tab', class: 'aw-tab' + (on ? ' on' : ''), 'aria-selected': String(on), onclick: () => { mode = m; genre = ''; page = 1; drawTabs(); drawGenres(); load(); }}, icon(ic, 22, 1.8), h('span', {}, label));
      }));
    }
    function pickGenre(name) {
      if (name === genre) return;
      genre = name; page = 1; drawTabs(); drawGenres(); load();
      results.scrollIntoView?.({block: 'start'});
    }
    function openGenres() { gn.open({onPick: pickGenre}); }
    function drawGenres() {
      genreBar.replaceChildren(
        h('button', {type: 'button', class: 'ag-open' + (genre ? ' on' : ''), onclick: openGenres}, icon('filter', 17, 2), h('span', {}, genre || 'Genre'), icon('chev', 15, 2.4)),
        ...(genre ? [h('button', {type: 'button', class: 'ag-clear', onclick: () => pickGenre('')}, 'Hapus filter')] : []));
      hero.hidden = !genre;
      if (genre) hero.replaceChildren(h('h2', {}, genre), GENRE_NOTE[genre] ? h('p', {}, GENRE_NOTE[genre]) : null);
    }
    drawTabs(); drawGenres();
    const searchBar = h('button', {type: 'button', class: 'aw-searchbar', 'aria-label': 'Cari tontonan', onclick: () => searchScreen(pick)},
      h('span', {class: 'aw-sb-in'}, icon('search', 19, 2.2), h('span', {}, 'Cari anime, donghua, drakor…')));
    // Judul "Stream" sudah ada di bilah atas, jadi tidak diulang. Leaderboard jadi tombol ikon di samping kolom cari.
    const intro = pick ? h('div', {class: 'anime-intro aw-introrow'}, h('div', {}, h('h2', {}, 'Rekomendasikan tontonan'), h('p', {class: 'hint'}, 'Pilih tontonan untuk dibagikan ke global chat.'))) : null;
    const lbBtn = social && !pick ? h('button', {type: 'button', class: 'aw-lb', 'aria-label': 'Leaderboard', title: 'Leaderboard', onclick: () => social.leaderboard()}, icon('trophy', 21, 1.9)) : null;
    const sxHome = !!sx && !pick;
    const resume = h('section', {class: sxHome ? 'sx-rhost' : 'anime-section aw-resume', hidden: true});
    if (social && !pick) social.recent().then(list => {
      const items = list.filter(p => validAnime({id: p.anime, title: p.title, image: p.image}));
      if (!items.length || !root.isConnected) return;
      resume.dataset.has = '1';
      resume.hidden = mode !== 'home' || !!genre;
      if (sxHome) {
        const deps = {poster, numText, onOpen: p => watch(p.epId, {id: p.anime, title: p.title, image: p.image})};
        return resume.replaceChildren(sx.resume(items, deps, {onHistory: () => historySheet(deps)}));
      }
      resume.replaceChildren(h('h3', {}, 'Lanjut nonton ', icon('chev', 16, 2.4)), h('div', {class: 'aw-rrow'}, ...items.map(p => {
        const a = {id: p.anime, title: p.title, image: p.image};
        return h('button', {type: 'button', class: 'aw-rc', onclick: () => watch(p.epId, a)},
          h('span', {class: 'aw-rc-p'}, poster(a), h('span', {class: 'aw-rc-o'}, icon('play', 14), h('span', {}, 'Eps ' + numText(p.ep)), p.dur ? h('span', {class: 'aw-rc-t'}, clock(p.pos)) : null), p.dur ? progressBar(p.pos, p.dur) : null),
          h('strong', {}, p.title));
      })));
    }).catch(() => {});
    // Riwayat nonton penuh ("Lihat History"): semua judul yang pernah diputar, terbaru di atas.
    async function historySheet(deps) {
      const list = (await social.recent(40)).filter(p => validAnime({id: p.anime, title: p.title, image: p.image}));
      const grid = h('div', {class: 'sx-hist'}, ...list.map(p => sx.resumeCard(p, {...deps, onOpen: x => { closeSheet(); deps.onOpen(x); }})));
      sheet(h('div', {class: 'anime-view'}, h('h2', {class: 'sx-hist-h'}, 'Riwayat nonton'), list.length ? grid : h('p', {class: 'aw-sx-hint'}, 'Belum ada riwayat nonton.')), true);
    }
    // Blok atas beranda: carousel (Top Penonton + event) dan Chat Global. Hanya tampil di tab Pilihan tanpa filter genre.
    // Banner Fragment dan kartu Misi Harian tidak lagi dipasang di sini; yang tersisa hanya banner event.
    const car = sxHome ? sx.carousel([social ? social.topBoard('watch') : null, social ? social.topBoard('level') : null, social ? social.topBoard('rich') : null, gachaBanner ? gachaBanner() : null]) : null;
    let updSlides = false;
    const topBlock = sxHome ? h('div', {class: 'sx-top'}, car, sx.chatBar()) : null;
    const sxHead = sxHome ? sx.header({onSearch: () => searchScreen(false)}) : null;
    root.append(...[intro, sxHead, topBlock, sxHome ? null : h('div', {class: 'aw-searchrow'}, searchBar, lbBtn), tabs, genreBar, resume, hero, dhBar, dkBar, results, paging].filter(Boolean));
    const seeAll = title => /^Drakor /i.test(title) ? 'drakor' : (SEE_ALL.find(([re]) => re.test(title)) || [])[1];
    const paged = () => genre || ['latest', 'ongoing', 'complete'].includes(mode) || mode === 'donghua' || (mode === 'drakor' && dkKind !== 'home');
    // ---- Jadwal tayang: strip 7 hari + garis waktu jam tayang (WIB) ----
    function loadSchedule(current) {
      const days = weekDays(Date.now(), tzOffset);
      schedDay = Math.min(Math.max(0, schedDay), days.length - 1);
      const list = h('div', {class: 'aw-sch-list', 'aria-live': 'polite'});
      const strip = h('div', {class: 'aw-days', role: 'tablist', 'aria-label': 'Pilih hari'});
      let dayVersion = 0;
      const drawStrip = () => strip.replaceChildren(...days.map((d, i) => h('button', {type: 'button', role: 'tab', class: 'aw-day' + (i === schedDay ? ' on' : ''), 'aria-selected': String(i === schedDay), 'aria-label': d.long + ' ' + d.num + (d.today ? ' (hari ini)' : ''),
        onclick: () => { if (i === schedDay) return; schedDay = i; drawStrip(); drawDay(); }}, h('b', {}, d.num), h('span', {}, d.short))));
      const row = (it, i, d) => {
        const a = {id: it.id, title: it.title, image: it.image};
        const image = poster(a), stat = it.donghua ? 'Donghua · Jadwal ' + (d.today ? 'hari ini' : d.long) : it.aired ? 'Sudah tayang hari ini' : 'Belum tayang' + (d.today ? ' hari ini' : '');
        const rowEl = h('div', {class: 'aw-sch-row'},
          h('div', {class: 'aw-sch-time'}, h('strong', {}, it.time || '--:--'), h('span', {class: 'aw-sch-line', 'aria-hidden': 'true'}, h('i', {style: 'height:' + Math.round(it.fill * 100) + '%'}))),
          h('button', {type: 'button', class: 'aw-sch-card', onclick: () => { if (!it.matched) { toast('Anime ini belum tersedia di katalog'); return; } pick ? recommend(a) : open(a.id); }}, image,
            h('span', {class: 'aw-sch-info'}, h('strong', {}, it.title),
              h('span', {class: 'aw-sch-st' + (it.aired ? ' on' : '')}, h('i', {'aria-hidden': 'true'}), (it.ep && !it.donghua ? 'Eps ' + it.ep + ' · ' : '') + stat))));
        if (it.matched) enrich(a, rowEl, image, h('span', {hidden: true}), undefined, {lite: true});
        return rowEl;
      };
      async function drawDay() {
        const mine = ++dayVersion, d = days[schedDay];
        list.replaceChildren(rowsSkeleton('Memuat jadwal ' + d.long + '…'));
        try {
          if (!schedCache.has(d.key)) schedCache.set(d.key, api('schedule', {day: d.key}).catch(e => { schedCache.delete(d.key); throw e; }));
          const items = withStatus(scheduleItems(await schedCache.get(d.key), tzOffset), d.today, nowMinutes(Date.now(), tzOffset));
          if (mine !== dayVersion || current !== version) return;
          list.replaceChildren(...(items.length ? items.map((it, i) => row(it, i, d)) : [h('p', {class: 'aw-sx-hint'}, 'Belum ada jadwal tayang untuk hari ' + d.long + '.')]));
        } catch (e) { if (mine === dayVersion && current === version) failure(list, e, drawDay); }
      }
      drawStrip();
      results.replaceChildren(strip, h('p', {class: 'aw-sch-note'}, icon('clock', 17, 1.8), 'Jam tayang dalam WIB'), list);
      drawDay();
    }
    // ---- Beranda Stream: Anime Update, Donghua Update, Drakor Update (rel geser), lalu daftar anime memanjang ke bawah ----
    const UPD = /update|terbaru|latest|baru/i;
    function updRail(title, target, items) {
      const cards = items.map(x => animeItem(x, title)).filter(validAnime).slice(0, 14).map(a => card(a, pick, {lite: true}));
      return h('section', {class: 'anime-section sh-upd'},
        h('div', {class: 'aw-sech'}, h('h3', {}, title), h('button', {type: 'button', class: 'aw-sort', onclick: () => { mode = target; genre = ''; page = 1; drawTabs(); drawGenres(); load(); }}, 'Lihat semua')),
        h('div', {class: 'anime-grid anime-rail'}, ...cards));
    }
    function lazyRail(title, target, fetcher, current) {
      const slot = h('section', {class: 'anime-section sh-upd'},
        h('div', {class: 'aw-sech'}, h('h3', {}, title)), h('div', {class: 'anime-grid anime-rail'}, gridSkeleton('Memuat ' + title + '…', 4)));
      fetcher().then(data => {
        if (current !== version || !slot.isConnected) return;
        const secs = catalogSections(data).filter(([, l]) => l.length), pickSec = secs.find(([t]) => UPD.test(t)) || secs[0];
        if (!pickSec) return slot.remove();
        slot.replaceWith(updRail(title, target, pickSec[1]));
      }).catch(() => { if (slot.isConnected) slot.remove(); });
      return slot;
    }
    // Episode Terbaru: anime dan donghua diselang-seling, 3 kolom. Skor menyusul dari Jikan, donghua menyusul dari API-nya.
    function episodeEntries(rawList, sec) {
      return (rawList || []).map(x => ({...animeItem(x, sec), ep: sx.epNumber(x), at: dateOf(x)})).filter(a => validAnime(a) && a.image)
        .map(a => ({id: a.id, title: a.title, image: a.image, ep: a.ep, when: sx.agoText(a.at)}));
    }
    function latestSection(animeRaw, current) {
      const slot = h('div', {class: 'sx-latest-slot'});
      const addSlides = six => {
        // Slide update di carousel: sekali saja, disisipkan sebelum banner event (paling akhir).
        if (updSlides || !car || !six.length) return; updSlides = true;
        const base = car.querySelector('.sx-track').children.length - 1;
        six.slice(0, 4).forEach((e, i) => car.add(sx.updateSlide(e, {poster, onOpen: x => open(x.id)}), base + i));
      };
      const draw = lists => slot.replaceChildren(sx.latest(sx.interleave(lists, 6), {poster, open: id => open(id), onAll: () => { mode = 'latest'; genre = ''; page = 1; drawTabs(); drawGenres(); load(); }, metadata, enrich}));
      const animeList = episodeEntries(animeRaw, 'Anime Update');
      draw([animeList]);
      api('donghua', {page: 1}).then(data => {
        if (current !== version || !slot.isConnected) return;
        const secs = catalogSections(data).filter(([, l]) => l.length), pickSec = secs.find(([t]) => UPD.test(t)) || secs[0];
        const lists = pickSec ? [animeList, episodeEntries(pickSec[1], 'Donghua Update')] : [animeList];
        draw(lists); addSlides(sx.interleave(lists, 4));
      }).catch(() => addSlides(animeList));
      return slot;
    }
    function buildStreamHome(sections, current) {
      const animeSecs = sections.filter(([t, l]) => l.length && !/^Drakor /i.test(t));
      const upd = animeSecs.find(([t]) => UPD.test(t)) || animeSecs[0];
      const out = [];
      if (sxHome) {
        if (upd) out.push(latestSection(upd[1], current));
      out.push(gn.section({onPick: pickGenre}));
      } else if (upd) out.push(updRail('Anime Update', 'latest', upd[1]));
      out.push(lazyRail('Donghua Update', 'donghua', () => api('donghua', {page: 1}), current), lazyRail('Drakor Update', 'drakor', () => api('drakor', {}), current));
      out.push(foryou.section(), trending.section());
      const seen = new Set(), pool = [];
      for (const [, list] of animeSecs) for (const x of list) { const a = animeItem(x); if (validAnime(a) && !seen.has(a.id)) { seen.add(a.id); pool.push(a); } }
      let shown = 0;
      const list = h('div', {class: 'anime-grid ak-grid'}), more = h('button', {type: 'button', class: 'btn sh-more'}, 'Muat lebih banyak');
      const next = () => { pool.slice(shown, shown + 16).forEach(a => list.append(tileCard(a, pick))); shown += 16; more.hidden = shown >= pool.length; };
      more.onclick = next; next();
      if (pool.length) out.push(h('section', {class: 'anime-section sh-all'}, h('div', {class: 'aw-sech'}, h('h3', {}, 'Semua anime')), list, more));
      return out;
    }
    async function load() {
      const current = ++version;
      if (topBlock) topBlock.hidden = mode !== 'home' || !!genre;
      genreBar.hidden = (mode === 'schedule' || mode === 'donghua' || mode === 'drakor') && !genre;
      dhBar.hidden = mode !== 'donghua' || !!genre;
      dkBar.hidden = mode !== 'drakor' || !!genre;
      if (mode === 'donghua' && !genre) drawDh();
      if (mode === 'drakor' && !genre) drawDk();
      if (mode === 'schedule' && !genre) { resume.hidden = true; paging.replaceChildren(); return loadSchedule(current); }
      resume.hidden = !resume.dataset.has || mode !== 'home' || !!genre;
      if (mode === 'drakor' && !genre && dkKind === 'genre' && !dkVal) { paging.replaceChildren(); results.replaceChildren(h('p', {class: 'aw-sx-hint'}, 'Pilih kategori drakor di atas.')); return; }
      results.replaceChildren(gridSkeleton(genre ? 'Mencari anime ' + genre + '…' : mode === 'drakor' ? 'Memuat drakor…' : 'Memuat…'));
      paging.replaceChildren();
      try {
        let data, hasNext = true;
        if (genre) { data = await api('genre', {g: genre, page}); hasNext = !!data?.hasNext; }
        else if (mode === 'favorites') data = {Favorit: (await favorites(state().uid).orderBy('savedAt', 'desc').get()).docs.map(x => x.data())};
        else if (mode === 'donghua') { data = await api('donghua', {page, ...(dhSeries ? {mode: 'series', ...dhF} : {})}); hasNext = dhSeries ? !!data?.hasNext : true; }
        else if (mode === 'drakor') { data = await api('drakor', dkKind === 'home' ? {} : dkKind === 'tv' || dkKind === 'latest' ? {page, kind: dkKind} : {page, category: dkVal}); hasNext = dkKind === 'home' ? false : !!data?.hasNext; }
        else data = await api(mode, {page});
        if (current !== version) return;
        const sections = genre ? [['Genre ' + genre, Array.isArray(data?.movie) ? data.movie : []]] : mode === 'donghua' && dhSeries ? [['Semua series donghua', Array.isArray(data?.movie) ? data.movie : []]] : mode === 'drakor' && dkKind !== 'home' ? [[(dkKind === 'tv' ? 'TV Live' : dkKind === 'latest' ? 'Drakor terbaru' : 'Drakor ' + dkVal), Array.isArray(data?.movie) ? data.movie : []]] : catalogSections(data);
        const rail = (mode === 'home' || (mode === 'drakor' && dkKind === 'home')) && !genre;
        const asRows = !!genre || ['latest', 'ongoing', 'complete'].includes(mode) || (mode === 'donghua' && dhSeries) || (mode === 'drakor' && dkKind !== 'home');
        results.classList.toggle('has-genre', !!genre);
        // Banner besar di beranda Stream (anime) dan beranda Drakor: 5 judul pertama dari bagian utama.
        let banner = null;
        if (rail && !(sxHome && mode === 'home')) {
          const drakorHome = mode === 'drakor';
          const lead = sections.find(([title, items]) => items.length >= 3 && (drakorHome || !/^Drakor /i.test(title)));
          const slides = (lead ? lead[1] : []).map(x => ({raw: x, ...animeItem(x, lead[0])})).filter(a => validAnime(a) && a.image).slice(0, 5).map(a => drakorHome || /^dk-/.test(a.id)
            ? {id: a.id, title: a.title, image: a.image, kind: 'Drakor', score: parseFloat(a.raw.score) > 0 ? parseFloat(a.raw.score).toFixed(1) : '', genres: Array.isArray(a.raw.genres) ? a.raw.genres.filter(Boolean) : [], chips: [a.raw.year, a.raw.status].filter(v => typeof v === 'string' && v && !/^null$/i.test(v))}
            : {id: a.id, title: a.title, image: a.image, kind: 'Anime', chips: a.tags.map(t => t.t)});
          banner = sh.hero(slides, {art: s => poster({id: s.id, title: s.title, image: s.image}), label: drakorHome ? 'Drakor pilihan' : 'Anime pilihan',
            actionLabel: pick ? 'Rekomendasikan' : 'Tonton', onOpen: s => (pick ? recommend({id: s.id, title: s.title, image: s.image}) : open(s.id))});
          // Skor, genre, jumlah episode, dan sinopsis anime datang belakangan dari Jikan; banner tidak menunggu.
          if (banner && !drakorHome) slides.forEach((s, i) => metadata(s.title).then(m => {
            if (!m || !banner.isConnected) return;
            banner.patch(i, {score: m.score ? parseFloat(m.score).toFixed(1) : '', genres: m.genres || [], synopsis: m.synopsis || '', chips: [m.episodes ? m.episodes + ' episode' : '', ...s.chips]});
          }).catch(() => {}));
        }
        const streamHome = rail && mode === 'home' && !pick && !genre;
        const built = streamHome ? buildStreamHome(sections, current) : sections.filter(([, items]) => items.length).map(([title, items]) => {
          const cards = items.map(x => animeItem(x, title)).filter(validAnime).map(a => asRows ? tileCard(a, pick) : card(a, pick, {lite: true}));
          const target = rail && mode === 'home' ? seeAll(title) : '';
          return h('section', {class: 'anime-section'},
            h('div', {class: 'aw-sech'}, h('h3', {}, /^hot$/i.test(title.trim()) ? 'Lagi ramai' : title),
              target ? h('button', {type: 'button', class: 'aw-sort', onclick: () => { mode = target; genre = ''; page = 1; drawTabs(); drawGenres(); load(); }}, 'Lihat semua') : null),
            h('div', {class: 'anime-grid' + (rail ? ' anime-rail' : '') + (asRows ? ' ak-grid' : '')}, ...cards));
        });
        if (rail && mode === 'home' && !pick && !streamHome && built.length) built.splice(1, 0, foryou.section(), trending.section());
        if (banner) built.unshift(banner);
        // Chat AI tepat di bawah banner (atau paling atas bila banner belum ada). Hanya di beranda Stream.
        if (rail && mode === 'home' && !pick && !genre) built.splice(banner || sxHome ? 1 : 0, 0, alyaAI.section());
        results.replaceChildren(...built);
        if (!results.childNodes.length) results.append(h('p', {class: 'aw-sx-hint'}, genre ? 'Belum ada anime ' + genre + ' yang tersedia untuk ditonton di halaman ini.' : mode === 'favorites' ? 'Belum ada favorit.' : 'Tidak ada hasil ditemukan.'));
        if (paged()) {
          if (page > 1) paging.append(button('Sebelumnya', () => { page--; load(); results.scrollIntoView?.({block: 'start'}); }));
          paging.append(h('span', {}, 'Halaman ' + page));
          if (hasNext && (sections.some(([, items]) => items.length) || genre || mode === 'drakor')) paging.append(button('Berikutnya', () => { page++; load(); results.scrollIntoView?.({block: 'start'}); }));
        }
      } catch (e) { if (current === version) failure(results, e, load); }
    }
    load();
  }
  function picker(){const root=h('div',{class:'anime-view'});sheet(root,true);catalog(root,true)}
  const cssUrl = u => { const s = safeUrl(u); return s ? 'url("' + s.replace(/["'()\\\s]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')) + '")' : 'none'; };
  const num = e => { if (Number.isFinite(e?.sortKey)) return e.sortKey; const n = parseFloat(numText(epLabel(e))); return Number.isFinite(n) ? n : Infinity; };
  const byNumber = list => [...list].sort((x, y) => num(x) - num(y));
  const epCache = new Map();
  async function loadEpisodes(animeId) {
    if (epCache.has(animeId)) return epCache.get(animeId);
    try { const list = episodeList(await api('episodes', {id: animeId})); epCache.set(animeId, list); return list; } catch { return []; }
  }
  // Media donghua (OK.ru) disalurkan lewat proxy bertanda tangan di server sendiri: jalur relatif, bukan https eksternal.
  const isProxy = u => typeof u === 'string' && (u.startsWith('/api/aio/media?'));
  const su = u => isProxy(u) ? u : safeUrl(u);
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* penyimpanan penuh atau diblokir */ } }
  };
  const progressBar = (pos, dur) => h('span', {class: 'aw-prog', 'aria-hidden': 'true'}, h('i', {style: 'width:' + Math.round(progressRatio(pos, dur) * 100) + '%'}));

  async function open(id){
    closeSheet(true);
    const root=h('div',{class:'anime-view aw-detail'},detailSkeleton());
    sheet(root,true);
    async function load(){
      root.replaceChildren(detailSkeleton());
      try{
        // Daftar episode yang gagal dimuat tidak boleh menggagalkan halaman: detail tetap tampil dan sumber cadangan dicoba.
        const [raw,ep]=await Promise.all([api('detail',{id}),api('episodes',{id}).catch(()=>({episode:[]}))]);
        const d=Array.isArray(raw)?raw[0]:raw,m=d.movie||d.detail||d,a=animeItem({...m,id_movie:id});
        // Genre: dari data sumber dulu (tidak bergantung pada Jikan), lalu digabung dengan Jikan kalau ada. Nilai null / kosong dibuang.
        const srcGenres=genreNames(m);
        const detailPoster=poster(a),genres=h('div',{class:'anime-genres ad-genres',hidden:!srcGenres.length,'aria-label':'Genre anime'},...srcGenres.map(n=>h('span',{class:'anime-genre'},n)));
        const paintGenres=list=>{genres.replaceChildren(...list.map(n=>h('span',{class:'anime-genre'},n)));genres.hidden=!list.length};
        const hero=h('div',{class:'aw-hero','aria-hidden':'true',style:'--hero:'+cssUrl(safeUrl(m.backdrop)||a.image)});
        // Skor di pojok poster; keterangan: studio | tipe | status | tanggal rilis.
        const badge=h('span',{class:'ad-score',hidden:true});
        const setScore=v=>{const n=parseFloat(v);if(!(n>0))return;badge.replaceChildren(icon('star',15,2),n.toFixed(2));badge.hidden=false};
        setScore(m.score??m.rating);
        const metaEl=h('p',{class:'ad-meta'});
        const setMeta=studio=>{
          const st=typeof studio==='string'&&studio?studio:(typeof m.studio==='string'?m.studio:'');
          const parts=[st?h('span',{class:'ad-studio'},st):null,...[m.type,m.status,releaseText(m)].filter(x=>x!=null&&x!==''&&!/^(null|undefined)$/i.test(String(x))).map(x=>h('span',{},String(x)))].filter(Boolean);
          metaEl.replaceChildren(...parts);metaEl.hidden=!parts.length;
        };
        setMeta();
        const fav=button('Simpan',async()=>{},'ad-save');fav.disabled=true;
        const ref=favorites(state().uid).doc(id);
        let saved=false;
        const label=()=>{fav.replaceChildren(icon('heart',17,2),h('span',{},'Favorit'));fav.classList.toggle('on',saved);fav.setAttribute('aria-pressed',String(saved))};
        ref.get().then(s=>{saved=s.exists;label();fav.disabled=false}).catch(e=>{fav.textContent='Favorit tidak tersedia';toast(e.message)});
        fav.onclick=async()=>{fav.disabled=true;try{if(saved)await ref.delete();else await ref.set({...a,savedAt:new Date()});saved=!saved;label()}catch(e){toast('Favorit gagal disimpan: '+e.message)}finally{fav.disabled=false}};

        // --- episode: daftar, progres, jumlah penonton ---
        let episodes=episodeList(ep).slice(),epPage=1,newest=false,prog=new Map(),stats=new Map();
        // Movie / OVA donghua: satu tayangan, bukan daftar episode bernomor.
        const isFilm=()=>episodes.length===1&&!/^dk-/.test(id)&&/movie|film|ova|ona|special/i.test(String(m.type||''));
        // Series IDLIX: episode dibagi per musim (chip musim di atas daftar). Musim awal = musim episode yang terakhir ditonton, kalau ada.
        const seasons=[...new Set(episodes.map(e=>e.season).filter(s=>s!=null))].sort((x,y)=>x-y);
        let season=seasons[0];
        const seasonBar=h('div',{class:'ix-seasons',role:'tablist','aria-label':'Pilih musim',hidden:seasons.length<2});
        const drawSeasons=()=>seasonBar.replaceChildren(...seasons.map(s=>h('button',{type:'button',role:'tab',class:'ix-season'+(s===season?' on':''),'aria-selected':String(s===season),onclick:()=>{if(s===season)return;season=s;drawSeasons();renderEps()}},'Musim '+s)));
        const inSeason=list=>seasons.length?list.filter(e=>e.season===season):list;
        epCache.set(id,episodes);
        const grid=h('div',{class:'aw-eps ad-eplist',role:'list'}),eph=h('h3',{class:'ad-eph-t'},'Episode');
        let listView=store.get('alya-ep-view')!=='grid';
        let epQuery='';
        const epInput=h('input',{type:'search',inputmode:'decimal',placeholder:'Cari episode, mis. 12','aria-label':'Cari episode',maxlength:8,autocomplete:'off'});
        const sortBtn=h('button',{type:'button',class:'ad-ib','aria-label':'Urutan episode: terlama dulu',title:'Balik urutan episode',onclick:()=>{newest=!newest;sortBtn.classList.toggle('on',newest);sortBtn.setAttribute('aria-label','Urutan episode: '+(newest?'terbaru dulu':'terlama dulu'));renderEps()}},icon('sort',20,2));
        const viewBtn=h('button',{type:'button',class:'ad-ib',title:'Ganti tampilan episode',onclick:()=>{listView=!listView;store.set('alya-ep-view',listView?'list':'grid');drawView();renderEps()}});
        const drawView=()=>{viewBtn.replaceChildren(icon(listView?'grid':'rows',20,2));viewBtn.setAttribute('aria-label',listView?'Tampilkan episode sebagai nomor':'Tampilkan episode sebagai daftar')};
        drawView();
        const epCard=e=>{
          const eid=epId(e);if(!eid)return null;
          const pr=prog.get(eid);
          return h('button',{type:'button',role:'listitem',class:'aw-en'+(pr?' seen':''),'aria-label':'Episode '+epNum(e),onclick:()=>watch(eid,a)},
            h('span',{},epNum(e)),pr&&pr.dur?progressBar(pr.pos,pr.dur):null);
        };
        // Baris episode: gambar kecil (atau poster anime kalau sumber tak punya), nomor, tanggal, jumlah penonton.
        const epRow=e=>{
          const eid=epId(e);if(!eid)return null;
          const pr=prog.get(eid),thumb=epThumb(e),d=epDate(e),views=stats.get(eid)?.viewers?.length||0;
          const pic=h('span',{class:'ad-thumb',style:'--ph:'+cssUrl(a.image)},
            thumb?h('img',{src:thumb,alt:'',loading:'lazy',referrerpolicy:'no-referrer',onerror:ev=>ev.currentTarget.remove()}):null,
            pr&&pr.dur?progressBar(pr.pos,pr.dur):null);
          return h('button',{type:'button',role:'listitem',class:'ad-ep'+(pr?' seen':''),'aria-label':'Episode '+epNum(e),onclick:()=>watch(eid,a)},pic,
            h('span',{class:'ad-ep-b'},h('strong',{},isFilm()?'Tonton sekarang':'Episode '+epNum(e)),e.title&&!isFilm()?h('span',{class:'ad-ep-t'},e.title):null,d?h('span',{class:'ad-ep-d'},d.toLocaleDateString('id-ID',{day:'numeric',month:'long',year:'numeric'})):null),
            views?h('span',{class:'ad-ep-v'},icon('eye',16,2),fmtCount(views)):null);
        };
        const epHit=()=>inSeason(episodes).some(e=>epId(e)&&epMatch(epNum(e),epQuery));
        // Episode kosong: jangan jadi jalan buntu. Otomatis cari judul yang sama di sumber lain (donghua, Samehadaku, katalog), bisa diulang manual.
        let altState=episodes.length?'ok':'idle';
        async function findAlt(){
          if(altState==='loading')return;
          altState='loading';renderEps();updateCta();
          try{
            const r=await api('altep',{id,q:a.title}),list=episodeList(r);
            if(list.length){episodes=list.slice();epCache.set(id,episodes);altState='ok';moreBtn.hidden=true;toast('Episode dimuat dari sumber cadangan')}
            else altState='none';
          }catch{altState='none'}
          if(!root.isConnected)return;
          renderEps();updateCta();
        }
        const upcoming=()=>/waiting|upcoming|not.?yet|belum/i.test(String(m.status||''));
        function emptyEps(){
          if(altState==='loading')return h('div',{class:'aw-empty'},episodeSkeleton(),h('p',{class:'aw-empty-s'},'Mencari episode di sumber lain…'));
          return h('div',{class:'aw-empty',role:'status'},h('span',{class:'aw-empty-ic','aria-hidden':'true'},icon('film',26,1.8)),
            h('strong',{},upcoming()?'Belum tayang':'Episode belum tersedia'),
            h('p',{},upcoming()?'Anime ini belum mulai tayang, jadi memang belum ada episode di sumber mana pun. Simpan ke favorit dan cek lagi nanti.':altState==='none'?'Sumber lain juga belum punya episode untuk judul ini. Coba lagi nanti atau muat ulang.':'Sumber ini belum menampilkan daftar episode.'),
            h('div',{class:'aw-empty-a'},upcoming()?null:button('Cari di sumber lain',findAlt,'pri'),button('Muat ulang',()=>load())));
        }
        function renderEps(){
          const base=inSeason(newest?byNumber(episodes).reverse():byNumber(episodes));
          const shown=epQuery?base.filter(e=>epMatch(epNum(e),epQuery)):base;
          grid.className='aw-eps '+(listView?'ad-eplist':'aw-eps-n');
          grid.replaceChildren(...shown.map(listView?epRow:epCard).filter(Boolean));
          if(!grid.childNodes.length)grid.append(epQuery?h('p',{class:'aw-eps-empty'},'Episode “'+epQuery+'” tidak ditemukan.'):emptyEps());
          eph.textContent=isFilm()?'Tayangan':'Episode ('+inSeason(episodes).length+')';
        }
        let loading=false;
        async function fetchMore(){
          if(loading)return 0;loading=true;moreBtn.disabled=true;
          try{const list=episodeList(await api('episodes',{id,page:epPage+1}));epPage++;episodes=episodes.concat(list);epCache.set(id,episodes);if(!list.length)moreBtn.hidden=true;renderEps();return list.length}
          catch(e){toast(e.message);return 0}
          finally{loading=false;moreBtn.disabled=false}
        }
        const moreBtn=button('Muat episode lainnya',fetchMore);
        moreBtn.hidden=episodes.length<30||/^ix/.test(id);
        // Mencari nomor yang belum dimuat: ambil halaman berikutnya sampai ketemu (maksimal 60 halaman).
        async function autoLoad(){for(let n=0;n<60&&epQuery&&!epHit()&&!moreBtn.hidden&&root.isConnected;n++){if(!await fetchMore())break}}
        epInput.addEventListener('input',()=>{epQuery=epInput.value.trim().replace(/^(episode|eps?|e)\s*/i,'');renderEps();if(epQuery&&!epHit())autoLoad()});
        const epSearch=h('label',{class:'aw-epsearch'},icon('search',16,2.2),epInput);

        // --- tombol utama: lanjut / mulai ---
        const playBtn=button('',()=>{},'pri'),sub=h('p',{class:'aw-sub',hidden:true});
        const firstEp=()=>byNumber(episodes).find(e=>epId(e));
        function updateCta(){
          const rs=pickResume([...prog.values()].map(p=>({...p,ep:p.ep||p.epId})));
          const target=rs?{id:rs.epId,label:rs.ep}:(()=>{const f=firstEp();return f?{id:epId(f),label:epLabel(f)}:null})();
          playBtn.disabled=!target;
          playBtn.textContent=target?(isFilm()?(rs?'Lanjutkan menonton':'Tonton sekarang'):(rs?'Lanjut Eps ':'Mulai Eps ')+numText(target.label)):(altState==='loading'?'Mencari episode…':upcoming()?'Belum tayang':'Belum ada episode');
          playBtn.onclick=()=>target&&watch(target.id,a);
          const parts=[];
          if(rs&&rs.dur)parts.push(clock(rs.pos)+' / '+clock(rs.dur));
          if(stats.size)parts.push(fmtCount([...stats.values()].reduce((n,s)=>n+s.viewers.length,0))+' tontonan');
          sub.textContent=parts.join(' · ');sub.hidden=!parts.length;
        }
        renderEps();updateCta();
        drawSeasons();
        if(!episodes.length)findAlt();
        if(social)Promise.all([social.progressOf(id),social.animeEpisodes(id)]).then(([p,s])=>{if(!root.isConnected)return;prog=p;stats=s;const rs=seasons.length?pickResume([...prog.values()].map(x=>({...x,ep:x.ep||x.epId}))):null,re=rs&&episodes.find(e=>epId(e)===rs.epId);if(re&&re.season!=null&&re.season!==season){season=re.season;drawSeasons()}renderEps();updateCta()});

        const srcText=m.synopsis||m.description||m.sinopsis||'';
        const text=srcText||'Sinopsis belum tersedia.';
        const syn=h('p',{class:'anime-synopsis aw-syn'},text);
        const moreLabel=h('span',{},'Lihat selengkapnya');
        const more=h('button',{type:'button',class:'aw-more ad-more','aria-expanded':'false',onclick:()=>{const on=syn.classList.toggle('open');moreLabel.textContent=on?'Sembunyikan':'Lihat selengkapnya';more.setAttribute('aria-expanded',String(on))}},moreLabel,icon('chev',16,2.4));
        more.hidden=String(text).length<160;


        // --- Series Terkait: cari judul dasar (tanpa season/part/movie) di semua sumber, tampil sebagai rel geser ---
        const relSec=h('section',{class:'ad-rel',hidden:true},h('h3',{},'Series Terkait')),relRail=h('div',{class:'ad-rel-rail'});relSec.append(relRail);
        {
          const baseT=String(a.title).replace(/\(.*?\)/g,' ').split(/[:–|]|\s-\s/)[0].replace(/\b(\d+(st|nd|rd|th)|season|musim|part|cour|movie|film|the|final|sub indo|subtitle indonesia)\b|\b\d+\b/gi,' ').replace(/\s+/g,' ').trim();
          const q=baseT.split(' ').slice(0,3).join(' '),key=q.toLowerCase().replace(/[^a-z0-9]/g,'');
          if(key.length>=3)api('search',{q}).then(data=>{
            if(!root.isConnected)return;
            const seen=new Set([id]),items=[];
            for(const [,list] of catalogSections(data))for(const x of list){const it=animeItem(x);if(!validAnime(it)||seen.has(it.id))continue;if(!it.title.toLowerCase().replace(/[^a-z0-9]/g,'').includes(key))continue;seen.add(it.id);items.push(it)}
            if(!items.length)return;
            const kindOf=it=>/^dk-/.test(it.id)?['Drakor','dk']:/^dh-/.test(it.id)?[/movie|film/i.test(it.title)?'Movie':'Donghua','dh']:/movie|film/i.test(it.title)?['Movie','mv']:['Anime','an'];
            relRail.replaceChildren(...items.slice(0,12).map(it=>{
              const [kind,k]=kindOf(it),meta=h('span',{class:'ad-rel-meta'});
              const el=h('button',{type:'button',class:'ad-rel-card',onclick:()=>open(it.id)},h('span',{class:'ad-rel-pic'},poster({id:it.id,title:it.title,image:it.image})),
                h('span',{class:'ad-rel-badge '+k},kind),h('span',{class:'ad-rel-info'},h('strong',{},it.title),meta));
              if(!/^dk-/.test(it.id))metadata(it.title).then(mm=>{if(!mm)return;const bits=[];if(mm.score)bits.push(icon('star',13,2),parseFloat(mm.score).toFixed(2));if(mm.episodes)bits.push((bits.length?' · ':'')+'Eps '+mm.episodes);meta.replaceChildren(...bits)}).catch(()=>{});
              return el;
            }));
            relSec.hidden=false;
          }).catch(()=>{});
        }
        const back=h('button',{type:'button',class:'ad-back','aria-label':'Kembali ke daftar stream',onclick:()=>{root.replaceChildren();catalog(root)}},icon('back',22,2.2));
        root.replaceChildren(hero,
          h('div',{class:'ad-bar'},back,fav),
          h('div',{class:'ad-head'},h('div',{class:'ad-cover'},detailPoster,badge),h('h2',{class:'ad-title'},a.title),metaEl,genres),
          h('div',{class:'ad-cta'},playBtn,button('Rekomendasikan',()=>recommend(a),'ad-rec')),sub,
          h('section',{class:'ad-card'},h('h3',{},'Sinopsis'),syn,more),relSec,
          h('div',{class:'ad-eph'},eph,h('div',{class:'ad-tools'},viewBtn,sortBtn)),seasonBar,epSearch,grid,moreBtn);
        enrich(a,root,detailPoster,genres,(data)=>{
          hero.style.setProperty('--hero',cssUrl(a.image));
          setScore(m.score??m.rating??data.score);
          setMeta(data.studio);
          paintGenres(mergeGenres(srcGenres,data.genres));
          if(!srcText&&data.synopsis){syn.textContent=data.synopsis;more.hidden=data.synopsis.length<160}
        });
      }catch(e){failure(root,e,load)}
    }
    load();
  }

  // Panel bawah (kualitas, unduh). Ditempel ke elemen layar penuh bila sedang fullscreen supaya tetap terlihat.
  function bottomSheet(title,subtitle,...content){
    const ov=h('div',{class:'aw-bso',onclick:e=>{if(e.target===ov)ov.remove()}},
      h('div',{class:'aw-bs',role:'dialog','aria-modal':'true','aria-label':title},h('span',{class:'aw-grab','aria-hidden':'true'}),h('h3',{},title),subtitle?h('p',{class:'hint'},subtitle):null,...content));
    (document.fullscreenElement||document.body).append(ov);
    return ov;
  }

  // Satu sesi nonton per anime: pindah episode (berikutnya, sebelumnya, daftar, selesai otomatis) memakai panggung pemutar yang sama,
  // jadi mode layar penuh + miring tidak terlepas dan tidak perlu kembali ke mode berdiri.
  let liveWatch=null;
  async function watch(id,a){
    if(liveWatch&&liveWatch.root.isConnected&&liveWatch.a.id===a.id){if(liveWatch.id()!==id)liveWatch.go(id);return}
    const root=h('div',{class:'anime-view aw-watch'});
    const stage=h('div',{class:'aw-stage'},playerLoading(a));
    const body=h('div',{class:'aw-body'});
    root.append(stage,body);
    let hls=null,video=null,timer=null,commentsUi=null,sheets=new Set(),lastSave=0,viewed=false,playable=false,label='?',stopHide=null,syncNow=()=>{},wantPlay=true,gen=0;
    const dropVideo=()=>{
      if(hls){hls.destroy();hls=null}
      if(video){const v=video;video=null;v.onerror=null;try{v.pause();v.removeAttribute('src');v.load()}catch{}}
    };
    function go(nid){
      saveNow();timer?.stop();timer=null;commentsUi?.destroy();commentsUi=null;
      sheets.forEach(x=>x.remove());sheets.clear();clearTimeout(stopHide);
      dropVideo();playable=false;
      id=nid;viewed=false;lastSave=0;gen++;wantPlay=true;body.scrollTop=0;
      load();
    }
    liveWatch={root,a,id:()=>id,go};
    const saveNow=()=>{if(social&&video&&video.duration&&video.currentTime>1)social.saveProgress(id,a,label,video.currentTime,video.duration)};
    const unlock=()=>{if(!document.fullscreenElement)try{screen.orientation?.unlock?.()}catch{}};
    document.addEventListener('fullscreenchange',unlock);
    const trendTimer=setTimeout(()=>{if(root.isConnected&&!document.hidden)trending.count(a)},30000);
    root._animeCleanup=()=>{
      clearTimeout(trendTimer);saveNow();timer?.stop();commentsUi?.destroy();
      dropVideo();clearTimeout(stopHide);gen++;
      if(liveWatch&&liveWatch.root===root)liveWatch=null;
      sheets.forEach(s=>s.remove());sheets.clear();
      document.removeEventListener('fullscreenchange',unlock);
      if(document.fullscreenElement)document.exitFullscreen?.().catch(()=>{});
    };
    sheet(root,true);

    async function load(){
      const my=gen;
      stage.replaceChildren(playerLoading(a));
      try{
        const [data,prog,info]=await Promise.all([api('stream',{id}),social?social.progressOf(a.id):new Map(),social?social.episodeInfo(id):{likes:[],dislikes:[],viewers:[]}]);
        if(!root.isConnected||my!==gen)return;
        const allServers=(data.all||[]).filter(s=>su(s.url));
        // hanya server OK.ru yang dipakai; yang lain dibuang. Kalau ada kualitas angka (720p dst), embed OK.ru ikut dibuang. Tanpa OK.ru: semua server tetap dipakai.
        const okOnly=allServers.filter(s=>/ok\.ru/i.test(String(s.name||'')+' '+String(s.url||'')));
        const okNum=okOnly.filter(s=>/^\d+p?$/i.test(String(s.quality||'')));
        const servers=okNum.length?okNum:(okOnly.length?okOnly:allServers);
        if(!servers.length)throw new Error('Server video belum tersedia.');
        const eps=await loadEpisodes(a.id),ordered=byNumber(eps),cur=eps.find(e=>epId(e)===id);
        if(!root.isConnected||my!==gen)return;
        label=cur?epNum(cur):numText(epLabel(data.episode||{}));
        const seasonOf=cur&&cur.season!=null?cur.season:null;
        const pool=seasonOf==null?ordered:ordered.filter(e=>e.season===seasonOf);
        const pos=ordered.findIndex(e=>epId(e)===id);
        const prevId=pos>0?epId(ordered[pos-1]):'';
        const nextId=String(data.next?.id_episode||data.next?.episode_id||data.next?.id||'')||(pos>=0&&ordered[pos+1]?epId(ordered[pos+1]):'');
        const downloads=(data.downloads||[]).filter(x=>su(x.url));
        const sizeOf=s=>sizeLabel(downloads.find(x=>String(x.quality)===String(s.quality))?.size);

        // --- kualitas: pilihan manual tersimpan, otomatis bila belum ada ---
        const prefs={auto:store.get('animeQualityAuto')!=='0',quality:store.get('animeQuality')||''};
        const autoIndex=()=>{const m=servers.findIndex(s=>s.main);return m>=0?m:autoPick(servers,globalThis.navigator?.connection?.downlink)};
        const manualIndex=()=>{const i=servers.findIndex(s=>String(s.quality)===prefs.quality);return i>=0?i:autoIndex()};
        let active=prefs.auto?autoIndex():manualIndex();
        const qualityText=h('span',{},'');
        const startAt=resumeAt(prog.get(id)?.pos,prog.get(id)?.dur);

        function mount(index,at=0){
          dropVideo();playable=false;
          active=index;qualityText.textContent=String(servers[index].quality||'Auto');
          const s=servers[index],url=su(s.url),direct=s.type==='direct'||/\.(mp4|webm|m3u8)(\?|$)/i.test(url);
          if(!direct){
            stage.className='aw-stage';
            stage.replaceChildren(h('iframe',{src:url,title:'Pemutar '+a.title,allow:'autoplay; fullscreen; picture-in-picture; encrypted-media; clipboard-write',allowfullscreen:true,referrerpolicy:'origin'}));
            playable=true;return;
          }
          const subs=(data.subtitles||[]).filter(t=>su(t.url));
          video=h('video',{src:url,playsinline:true,preload:isProxy(url)?'metadata':'auto',...(subs.length?{crossorigin:'anonymous'}:{}),onerror:()=>{playable=false;status.textContent='Video ini tidak didukung atau server bermasalah. Coba kualitas atau server lain.'}});
          if((s.hls||/\.m3u8(\?|$)/i.test(url))&&!video.canPlayType('application/vnd.apple.mpegurl')&&Hls.isSupported()){
            video.removeAttribute('src');
            // Penyangga lebih panjang + pemulihan otomatis: macet jaringan / media tidak langsung dianggap gagal.
            hls=new Hls({enableWorker:true,lowLatencyMode:false,maxBufferLength:45,maxMaxBufferLength:120,maxBufferSize:80*1e6,backBufferLength:30,maxBufferHole:.6,capLevelToPlayerSize:true,startFragPrefetch:true,fragLoadingMaxRetry:6,manifestLoadingMaxRetry:4,levelLoadingMaxRetry:4});
            const H=hls;let netTry=0,medTry=0;
            H.loadSource(url);H.attachMedia(video);
            H.on(Hls.Events.ERROR,(_,d)=>{
              if(!d.fatal)return;
              if(d.type===Hls.ErrorTypes.NETWORK_ERROR&&netTry++<3){H.startLoad();return}
              if(d.type===Hls.ErrorTypes.MEDIA_ERROR&&medTry++<3){medTry===2&&H.swapAudioCodec();H.recoverMediaError();return}
              playable=false;status.textContent='Server HLS gagal dimuat. Pilih server lain.';
            });
          }
          subs.forEach((t,i)=>video.append(h('track',{kind:'subtitles',src:su(t.url),label:t.label||'Subtitle',srclang:(t.lang||'id').slice(0,8),...(i===0||/indo|^id/i.test(t.label+' '+t.lang)?{default:true}:{})})));
          stage.className='aw-stage ui';
          stage.replaceChildren(video,controls(video));
          video.addEventListener('loadedmetadata',()=>{if(at)video.currentTime=at},{once:true});
          if(wantPlay)video.play().catch(()=>{});
          video.addEventListener('playing',()=>{playable=true});
          video.addEventListener('timeupdate',()=>{
            if(!video||!video.duration)return;
            const now=Date.now();
            if(social&&now-lastSave>15000){lastSave=now;saveNow()}
            if(social&&!viewed&&video.currentTime>=30){viewed=true;social.markViewed(id,a.id).catch(()=>{})}
          });
          video.addEventListener('pause',saveNow);
          video.addEventListener('ended',()=>{saveNow();if(nextId)go(nextId)});
        }

        // --- kontrol pemutar untuk video langsung / HLS ---
        // Satu ketukan = tampil/sembunyi kontrol; dua ketukan di sisi kiri/kanan = mundur/maju 10 detik.
        function controls(v){
          const ui=h('div',{class:'aw-ctl'});
          const quality=String(servers[active]?.quality||'Auto');
          const rb=(cls,name,ic,size,fn)=>h('button',{type:'button',class:'aw-cb '+cls,'aria-label':name,title:name,onclick:e=>{e.stopPropagation();fn();wake()}},icon(ic,size));
          const toggle=()=>{if(v.paused||v.ended)v.play().catch(()=>{});else v.pause()};
          const playB=h('button',{type:'button',class:'aw-cb aw-play','aria-label':'Putar',onclick:e=>{e.stopPropagation();toggle();wake()}},icon('play',34));
          const hint=h('div',{class:'aw-hint','aria-hidden':'true'});
          const buf=h('i',{class:'aw-buf'});
          const seek=h('input',{type:'range',class:'aw-seek',min:'0',max:'1000',value:'0','aria-label':'Posisi video'});
          const cur=h('span',{class:'aw-t'},'00:00'),dur=h('span',{class:'aw-t dur'},'00:00');
          let drag=false,tapAt=0,tapT=0,speedI=SPEEDS.indexOf(1),bright=2,fit=false;
          const BR=[.7,.85,1,1.2];
          const speedB=h('button',{type:'button',class:'aw-cb aw-sp fso','aria-label':'Kecepatan putar',onclick:e=>{e.stopPropagation();speedI=(speedI+1)%SPEEDS.length;v.playbackRate=SPEEDS[speedI];speedB.replaceChildren(icon('speed',22),h('span',{},SPEEDS[speedI]+'x'));wake()}},icon('speed',22),h('span',{},'1x'));
          const clk2=t=>clock(t).replace(/^(\d):/,'0$1:');
          const sync=()=>{if(!drag&&!v.paused&&!stage.classList.contains('ui'))return;const d=v.duration||0;if(!drag)seek.value=d?String(Math.round(v.currentTime/d*1000)):'0';seek.style.setProperty('--p',(d?v.currentTime/d*100:0)+'%');cur.textContent=clk2(v.currentTime);dur.textContent=clk2(d)};
          const paintBuf=()=>{if(!stage.classList.contains('ui'))return;const d=v.duration||0,t=v.currentTime;let end=0;for(let i=0;i<v.buffered.length;i++)if(v.buffered.start(i)<=t+.5)end=Math.max(end,v.buffered.end(i));buf.style.width=(d?Math.min(100,end/d*100):0)+'%'};
          seek.addEventListener('input',()=>{drag=true;const d=v.duration||0;if(d){cur.textContent=clk2(seek.value/1000*d);seek.style.setProperty('--p',seek.value/10+'%')}});
          seek.addEventListener('change',()=>{const d=v.duration||0;if(d)v.currentTime=seek.value/1000*d;drag=false});
          seek.addEventListener('click',e=>e.stopPropagation());
          v.addEventListener('timeupdate',sync);v.addEventListener('durationchange',sync);v.addEventListener('loadedmetadata',sync);
          v.addEventListener('progress',paintBuf);v.addEventListener('timeupdate',paintBuf);
          const setPlayIcon=on=>{const t=on?'Jeda':'Putar';playB.replaceChildren(icon(on?'pause':'play',34));playB.setAttribute('aria-label',t)};
          v.addEventListener('play',()=>{setPlayIcon(true);stage.classList.add('on-play');wake()});
          v.addEventListener('pause',()=>{setPlayIcon(false);stage.classList.remove('on-play');stage.classList.add('ui')});
          v.addEventListener('waiting',()=>stage.classList.add('buf'));v.addEventListener('playing',()=>stage.classList.remove('buf'));v.addEventListener('canplay',()=>stage.classList.remove('buf'));
          const flash=(t,side)=>{hint.textContent=t;hint.className='aw-hint on '+side;clearTimeout(flash.t);flash.t=setTimeout(()=>{hint.className='aw-hint'},650)};
          syncNow=()=>{sync();paintBuf()};
          const skip=s=>{v.currentTime=Math.max(0,Math.min((v.duration||Infinity),v.currentTime+s));flash((s<0?'−':'+')+Math.abs(s)+' dtk',s<0?'l':'r')};
          const fullscreen=async()=>{
            if(document.fullscreenElement){await document.exitFullscreen().catch(()=>{});return}
            try{await stage.requestFullscreen();try{await screen.orientation.lock('landscape')}catch{}}catch{v.webkitEnterFullscreen?.()}
          };
          const fsB=rb('','Layar penuh','full',24,fullscreen);
          const fsIcon=()=>{if(!fsB.isConnected)return document.removeEventListener('fullscreenchange',fsIcon);fsB.replaceChildren(icon(document.fullscreenElement?'fullx':'full',24))};
          document.addEventListener('fullscreenchange',fsIcon);
          // kunci layar: kontrol disembunyikan dan ketukan diabaikan sampai dibuka lagi
          const lockB=h('button',{type:'button',class:'aw-lock','aria-label':'Kunci layar','aria-pressed':'false',onclick:e=>{e.stopPropagation();const on=stage.classList.toggle('lk');lockB.setAttribute('aria-pressed',String(on));lockB.setAttribute('aria-label',on?'Buka kunci layar':'Kunci layar');wake()}},h('i',{},icon('lock',14,2.4)));
          const prevB=rb('side','Episode sebelumnya','prev',24,()=>prevId&&go(prevId)),nextB=rb('side','Episode berikutnya','next',24,()=>nextId&&go(nextId));
          prevB.disabled=!prevId;nextB.disabled=!nextId;
          const castB=v.remote&&v.remote.prompt?rb('','Kirim ke layar lain','cast',24,()=>v.remote.prompt().catch(()=>{})):null;
          const pipB=document.pictureInPictureEnabled&&!v.disablePictureInPicture?rb('aw-pipt','Gambar dalam gambar','pip',24,()=>{if(document.pictureInPictureElement)document.exitPictureInPicture().catch(()=>{});else v.requestPictureInPicture().catch(()=>{})}):null;
          const pipTog=()=>{if(document.pictureInPictureElement)document.exitPictureInPicture().catch(()=>{});else v.requestPictureInPicture().catch(()=>{})};
          const pipT=document.pictureInPictureEnabled&&!v.disablePictureInPicture?rb('fso','Gambar dalam gambar','pip',24,pipTog):null;
          const qb=h('button',{type:'button',class:'aw-cb aw-qb fso','aria-label':'Kualitas video, sekarang '+quality,title:'Kualitas video',onclick:e=>{e.stopPropagation();openQuality();wake()}},icon('sliders',22),h('span',{},quality));
          const gearB=rb('','Pengaturan kualitas','cog',24,openQuality);
          const backB=rb('','Kembali','arrowl',26,()=>{if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});else open(a.id)});
          const back5=rb('side','Mundur 5 detik','back5',28,()=>skip(-5)),fwd5=rb('side','Maju 5 detik','fwd5',28,()=>skip(5));
          const epsB=film?null:h('button',{type:'button',class:'aw-cb aw-eps fso','aria-label':'Daftar episode',onclick:e=>{e.stopPropagation();openEpisodes();wake()}},'Eps '+label);
          // kecepatan data video (Kbps): bitrate level HLS, atau ukuran file / durasi bila diketahui
          const kb=h('span',{class:'aw-kb'},'');
          const paintKb=()=>{
            let n=0;const lv=hls&&hls.levels&&hls.levels[hls.currentLevel];
            if(lv&&lv.bitrate)n=Math.round(lv.bitrate/1000);
            else{const sz=downloads.find(x=>String(x.quality)===String(servers[active]?.quality))?.size,d=v.duration;if(sz&&d>0)n=Math.round(sz*8/d/1000)}
            kb.textContent=n?n+' Kbps':'';
          };
          v.addEventListener('loadedmetadata',paintKb);v.addEventListener('durationchange',paintKb);
          // suka / tidak suka di layar penuh
          const votes=social?[['like','Suka','up'],['dislike','Tidak suka','down']].map(([k,t,ic])=>{const b=rb('fso aw-vt',t,ic,22,()=>castVote(k).then(paintVt));b.dataset.k=k;return b}):[];
          const paintVt=()=>{const uid=state().uid;votes.forEach(b=>{const on=(b.dataset.k==='like'?info.likes:info.dislikes).includes(uid);b.classList.toggle('on',on)})};
          paintVt();
          // Tombol lewati: waktu opening/ending dari AniSkip (komunitas, per episode) dan hanya muncul saat opening/ending berlangsung.
          // Tanpa data: dugaan +85 dtk pada 5 menit pertama. Film/drakor/IDLIX tidak punya opening, jadi tidak ada tombolnya.
          const noOp=/^(ix|dk-)/.test(a.id);
          const skipLbl=h('span',{},'Skip OP');
          const skipB=noOp?null:h('button',{type:'button',class:'aw-cb aw-sk','aria-label':'Lewati opening',onclick:e=>{
            e.stopPropagation();
            const t=skipTarget(skipData,v.currentTime,v.duration,{guess:false});
            if(t){if(t.next&&nextId)go(nextId);else{v.currentTime=t.to;flash(t.kind==='ed'?'Ending dilewati':'Opening dilewati','r')}}
            else if(skipData?.op&&v.currentTime<skipData.op.start){v.currentTime=skipData.op.end;flash('Opening dilewati','r')}
            else if(!skipData?.op)skip(85);
            else flash('Opening sudah lewat','r');
            wake();
          }},icon('skipop',22),skipLbl);
          let skipData=null,skipKey='';
          const opMk=h('i',{class:'aw-mk op','aria-hidden':'true'}),edMk=h('i',{class:'aw-mk ed','aria-hidden':'true'});
          const paintMarks=()=>{
            const d=v.duration||0;
            [[opMk,skipData?.op],[edMk,skipData?.ed]].forEach(([el,r])=>{
              const ok=d>0&&r&&r.end>r.start;el.hidden=!ok;
              if(ok){el.style.left=Math.max(0,r.start/d*100)+'%';el.style.width=Math.min(100,(r.end-r.start)/d*100)+'%'}
            });
          };
          v.addEventListener('durationchange',paintMarks);v.addEventListener('loadedmetadata',paintMarks);paintMarks();
          const paintSkip=()=>{
            if(!skipB)return;
            skipB.classList.toggle('guess',!skipData&&v.currentTime>=3&&v.currentTime<300);
            const t=skipTarget(skipData,v.currentTime,v.duration,{guess:false}),k=t?t.kind+t.label:'';
            if(k===skipKey)return;skipKey=k;
            skipB.classList.toggle('on',!!t);skipLbl.textContent=t?(t.kind==='ed'?(t.next?'Next':'Skip ED'):'Skip OP'):'Skip OP';
          };
          v.addEventListener('timeupdate',paintSkip);v.addEventListener('seeked',paintSkip);
          if(skipB)v.addEventListener('loadedmetadata',async()=>{
            const n=/^\d+$/.test(String(label))?Number(label):0;
            if(!n||!(v.duration>0))return;
            try{
              const mi=await metadata(a.title);
              if(!mi?.malId||!video||video!==v)return;
              const r=await api('skip',{mal:mi.malId,ep:n,len:Math.round(v.duration)});
              if(video!==v)return;skipData=r;skipKey='';paintMarks();paintSkip();
            }catch{ /* tanpa data: dugaan +85 dtk tetap dipakai */ }
          },{once:true});
          const brB=rb('fso','Kecerahan','bright',24,()=>{bright=(bright+1)%BR.length;v.style.filter=BR[bright]===1?'':'brightness('+BR[bright]+')';flash('Kecerahan '+Math.round(BR[bright]*100)+'%','r')});
          const fitB=rb('fso','Isi layar','expand',24,()=>{fit=!fit;v.style.objectFit=fit?'cover':'contain';flash(fit?'Isi layar':'Sesuai layar','r')});
          ui.append(
            h('div',{class:'aw-top'},
              backB,
              h('div',{class:'aw-tt'},h('b',{},(film?'':(seasonOf!=null?'S'+seasonOf+' E'+label+' - ':'')) +a.title)),
              kb,castB,pipB,gearB,h('span',{class:'aw-lockw fso'},lockB)),
            h('div',{class:'aw-mid'},prevB,back5,playB,fwd5,nextB),
            hint,
            skipB?h('div',{class:'aw-skw'},skipB):null,
            h('div',{class:'aw-bot'},
              h('div',{class:'aw-seekw'},buf,opMk,edMk,seek),
              h('div',{class:'aw-times'},cur,h('span',{class:'aw-sep'},'/'),dur),
              h('div',{class:'aw-lt fso'},...votes),
              h('div',{class:'aw-rt fso'},qb,speedB,downloads.length?rb('fso','Unduh episode','cloud',22,openDownload):null,brB,fitB,epsB,pipT),
              fsB));
          ui.addEventListener('click',e=>{
            if(stage.classList.contains('lk')){stage.classList.toggle('ui');if(stage.classList.contains('ui'))wake();return}
            const now=Date.now(),r=ui.getBoundingClientRect(),x=(e.clientX-r.left)/r.width;
            if(now-tapAt<230&&(x<.3||x>.7)){clearTimeout(tapT);tapAt=0;skip(x<.5?-10:10);wake();return}
            tapAt=now;clearTimeout(tapT);
            tapT=setTimeout(()=>{stage.classList.toggle('ui');if(stage.classList.contains('ui'))wake()},230);
          });
          stage.onkeydown=e=>{
            if(e.target!==stage&&e.target.closest?.('button,input,a'))return;
            const k=e.key;
            if(k===' '||k==='k'){e.preventDefault();toggle()}
            else if(k==='ArrowLeft'){e.preventDefault();skip(-10)}
            else if(k==='ArrowRight'){e.preventDefault();skip(10)}
            else if(k==='f'){fullscreen()}
            else if(k==='m'){v.muted=!v.muted}
            else return;
            wake();
          };
          stage.tabIndex=0;
          return ui;
        }
        // daftar episode untuk mode layar penuh (bilah di bawah pemutar tidak terlihat di sana)
        function openEpisodes(){
          const ov=bottomSheet('Daftar Episode','Pilih episode untuk ditonton',h('div',{class:'aw-opts aw-epgrid'},...pool.filter(e=>epId(e)).map(e=>h('button',{type:'button',class:'aw-n'+(epId(e)===id?' on':''),'aria-label':'Episode '+epNum(e),onclick:()=>{ov.remove();sheets.delete(ov);epId(e)!==id&&watch(epId(e),a)}},epNum(e)))));
          sheets.add(ov);
        }
        function wake(){
          stage.classList.add('ui');syncNow();clearTimeout(stopHide);
          stopHide=setTimeout(()=>{if(video&&!video.paused)stage.classList.remove('ui')},3200);
        }

        // --- panel kualitas dan unduh ---
        function pickServer(i,manual){
          const at=video?.currentTime||0;
          if(manual){prefs.auto=false;prefs.quality=String(servers[i].quality||'');store.set('animeQualityAuto','0');store.set('animeQuality',prefs.quality)}
          mount(i,at);
        }
        function openQuality(){
          const list=h('div',{class:'aw-opts'});
          const auto=h('label',{class:'aw-opt aw-auto'},h('span',{},h('b',{},'Kualitas otomatis'),h('small',{},'Sesuaikan dengan kecepatan internet')),
            h('input',{type:'checkbox',role:'switch',checked:prefs.auto,onchange:e=>{prefs.auto=e.target.checked;store.set('animeQualityAuto',prefs.auto?'1':'0');if(prefs.auto){const at=video?.currentTime||0;mount(autoIndex(),at)}draw()}}));
          function draw(){
            list.replaceChildren(...servers.map((s,i)=>{
              const tier=qualityTier(s.quality),size=sizeOf(s);
              return h('button',{type:'button',class:'aw-opt'+(i===active?' on':''),'aria-pressed':String(i===active),onclick:()=>{pickServer(i,true);ov.remove();sheets.delete(ov)}},
                h('span',{},h('b',{},(s.quality||'Auto')+(i===active?' · dipilih':'')),size?h('small',{},size):null),
                tier?h('span',{class:'aw-tier'},tier):null);
            }));
          }
          draw();
          const ov=bottomSheet('Kualitas Video','Pilih resolusi atau server untuk pemutaran',auto,list);
          sheets.add(ov);
        }
        function openDownload(){
          const ov=bottomSheet('Unduh episode','Pilih resolusi video yang ingin disimpan',h('div',{class:'aw-opts'},...downloads.map(d=>{
            const tier=qualityTier(d.quality),size=sizeLabel(d.size);
            return h('a',{class:'aw-opt',href:su(d.url),...(isProxy(d.url)?{}:{target:'_blank'}),rel:'noopener noreferrer',download:''},
              icon('download',20),h('span',{},h('b',{},d.quality||'Video'),size?h('small',{},size):null),tier?h('span',{class:'aw-tier'},tier):null);
          })));
          sheets.add(ov);
        }

        // --- info episode, tombol suka, daftar episode ---
        const status=h('p',{class:'hint aw-status'},h('span',{},isProxy(servers[0].url)?'Video diputar lewat server Alya. Jika macet, turunkan kualitas lewat tombol kualitas di pemutar.':'Jika video tidak bisa diputar, pilih server lain di tombol kualitas. '),isProxy(servers[0].url)?null:h('a',{href:safeUrl(servers[0].url),target:'_blank',rel:'noopener noreferrer'},'Buka sumber video'));
        const film=(eps.length===1&&(/\b(movie|film)\b/i.test(a.title))),epTag=film?'Film':(seasonOf!=null?'Musim '+seasonOf+' · Episode '+label:'Episode '+label);
        const date=epDate(data.episode||cur||{}),meta=[epTag];
        if(social)meta.push(fmtCount(info.viewers.length)+' ditonton');
        if(date)meta.push(ago(date));
        const longDate=d=>{if(!d)return '';const x=new Date(typeof d==='object'&&d.toDate?d.toDate():d);return isNaN(x)?'':x.toLocaleDateString('id-ID',{day:'numeric',month:'long',year:'numeric'})};
        const likeB=h('button',{type:'button',class:'aw-pill-b','aria-label':'Suka episode'}),dislikeB=h('button',{type:'button',class:'aw-pill-b','aria-label':'Tidak suka episode'});
        const drawVotes=()=>{
          const uid=state().uid,l=info.likes.includes(uid),dl=info.dislikes.includes(uid);
          likeB.replaceChildren(icon('up',18),h('span',{},String(info.likes.length)));likeB.classList.toggle('on',l);likeB.setAttribute('aria-pressed',String(l));
          dislikeB.replaceChildren(icon('down',18),h('span',{},String(info.dislikes.length)));dislikeB.classList.toggle('on',dl);dislikeB.setAttribute('aria-pressed',String(dl));
        };
        const castVote=async kind=>{try{await social.vote(id,a.id,kind,info);drawVotes()}catch(e){toast('Gagal: '+e.message)}};
        likeB.onclick=()=>castVote('like');dislikeB.onclick=()=>castVote('dislike');drawVotes();
        const pill=(content,fn,cls='')=>h('button',{type:'button',class:'aw-pill '+cls,onclick:fn},...content);
        const pills=h('div',{class:'aw-pills'},
          social?h('div',{class:'aw-pill split'},likeB,h('i',{'aria-hidden':'true'}),dislikeB):null,
          servers.length>1?pill([icon('play',18),h('span',{class:'aw-qtxt'},qualityText,' Quality')],openQuality,'qual'):null,
          downloads.length?pill([icon('download',18),h('span',{},'Download')],openDownload,'dl'):null);
        // Daftar episode: hanya nomor, terbaru di kiri. Kolom cari membuka semua episode (bukan hanya yang di sekitar episode ini).
        const pPos=pool.findIndex(e=>epId(e)===id),around=pool.length>60?pool.slice(Math.max(0,pPos-20),Math.max(0,pPos-20)+60):pool;
        const chipRow=h('div',{class:'aw-chiprow',role:'list'});
        const chip=e=>h('button',{type:'button',role:'listitem','aria-label':'Episode '+epNum(e),class:'aw-n'+(epId(e)===id?' on':''),'aria-current':epId(e)===id?'true':'false',onclick:()=>epId(e)!==id&&watch(epId(e),a)},epNum(e));
        let epQ='';
        const epInput=h('input',{type:'search',inputmode:'decimal',placeholder:'Cari episode','aria-label':'Cari episode',maxlength:8,autocomplete:'off'});
        const drawChips=()=>{
          const base=(epQ?pool.filter(e=>epMatch(epNum(e),epQ)):around).filter(e=>epId(e)).slice().reverse();
          chipRow.classList.toggle('wrap',!!epQ);
          chipRow.replaceChildren(...(base.length?base.map(chip):[h('p',{class:'aw-eps-empty'},'Episode “'+epQ+'” tidak ditemukan.')]));
        };
        epInput.addEventListener('input',()=>{epQ=epInput.value.trim().replace(/^(episode|eps?|e)\s*/i,'');drawChips()});
        drawChips();
        body.replaceChildren(
          h('div',{class:'aw-info'},h('span',{class:'aw-tp'},poster(a)),
            h('div',{class:'aw-tm'},h('h2',{},a.title),
              h('div',{class:'aw-metarow'},...[epTag,social?fmtCount(info.viewers.length)+' x ditonton':'',longDate(date)].filter(Boolean).map(t=>h('span',{},t))))),
          pills,status,
          h('div',{class:'aw-eph'},h('h3',{},'Daftar Episode'),h('button',{type:'button',class:'aw-sort',onclick:openEpisodes},'Lihat Semua')),
          chipRow);
        chipRow.querySelector('.on')?.scrollIntoView?.({inline:'center',block:'nearest'});
        if(social){commentsUi=social.comments(id,a);body.append(commentsUi.el)}

        mount(active,startAt);
        if(social)timer=social.watchTimer(()=>playable&&(!video||(!video.paused&&!video.ended)));
      }catch(e){failure(stage,e,load)}
    }
    load();
  }
  return {catalog,profile,recommendation,picker,open};
}
