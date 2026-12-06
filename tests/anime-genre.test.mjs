import test from 'node:test';
import assert from 'node:assert/strict';
import {GET} from '../app/api/anime/route.js';
import {GENRE_IDS,genreId,matchSource,FALLBACK_GENRES} from '../lib/jikan.mjs';

test('setiap chip genre punya id MyAnimeList',()=>{
 for(const g of FALLBACK_GENRES)assert.ok(genreId(g)>0,g);
 assert.equal(genreId('Fantasy'),10);assert.equal(genreId('Hentai'),0);assert.equal(genreId('__proto__'),0);
 assert.equal(new Set(Object.values(GENRE_IDS)).size,Object.keys(GENRE_IDS).length);
});
test('judul Jikan dicocokkan ke hasil sumber: persis menang, kemiripan kata cukup, yang beda ditolak',()=>{
 const j={title:'Sousou no Frieren',title_english:'Frieren: Beyond Journey\'s End'};
 const src=[{id_movie:'9',title:'Gintama'},{id_movie:'7',title:'Sousou no Frieren Subtitle Indonesia'}];
 assert.equal(matchSource(j,src).id_movie,'7');
 assert.equal(matchSource(j,[{id_movie:'9',title:'Gintama'}]),null);
 assert.equal(matchSource({title:'One Piece'},[{id_movie:'1',title:'One Piece'},{id_movie:'2',title:'One Piece Film Red'}]).id_movie,'1');
});
test('route genre: daftar dari Jikan, hanya judul yang ketemu di sumber yang dikembalikan, tanpa dedupe ganda',async()=>{
 const calls=[];
 global.fetch=async url=>{
  const u=new URL(url);calls.push(u.href);
  if(u.hostname==='api.jikan.moe')return{ok:true,json:async()=>({data:[{mal_id:1,title:'Sousou no Frieren'},{mal_id:2,title:'Anime Yang Tidak Ada'},{mal_id:3,title:'Sousou no Frieren'}],pagination:{has_next_page:true}})};
  const k=u.searchParams.get('keyword')||'';
  const movie=/frieren/i.test(k)?[{id_movie:'7',title:'Sousou no Frieren'}]:[];
  return{ok:true,json:async()=>({status:200,data:{movie}})};
 };
 const res=await GET(new Request('https://alya.test/api/anime?r=genre&g=Fantasy&page=2'));
 const body=await res.json();
 assert.equal(res.status,200);assert.deepEqual(body.data.movie.map(x=>x.id_movie),['7']);assert.equal(body.data.hasNext,true);assert.equal(body.data.page,2);
 const jikan=new URL(calls.find(c=>c.includes('api.jikan.moe')));
 assert.equal(jikan.searchParams.get('genres'),'10');assert.equal(jikan.searchParams.get('page'),'2');assert.equal(jikan.searchParams.get('sfw'),'true');
});
test('route genre menolak genre yang tidak dikenal',async()=>{
 const res=await GET(new Request('https://alya.test/api/anime?r=genre&g=Hentai'));
 assert.equal(res.status,400);
});
