import './_env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {createAnime} from '../lib/anime.js';
import {validAnime,animeItem,safeUrl} from '../lib/anime-model.mjs';
import {GET} from '../app/api/anime/route.js';
const a={id:'42',title:'Frieren',image:'https://example.com/frieren.jpg'};
const tick=()=>new Promise(r=>setTimeout(r,20));
function setup(jikan=null){
  const dom=new JSDOM('<body></body>',{url:'https://alya.test'});
  global.document=dom.window.document;
  const saved=new Map(),sent=[],requests=[];
  let uid='alice',chatOpened=false;
  const h=(tag,attrs={},...kids)=>{const el=document.createElement(tag);for(const [k,v]of Object.entries(attrs)){if(v==null||v===false)continue;if(k.startsWith('on'))el[k]=v;else el.setAttribute(k,v===true?'':v)}kids.flat(9).forEach(k=>{if(k!=null&&k!==false)el.append(k)});return el};
  const collection=user=>{
    const query={get:async()=>({docs:[...saved.entries()].filter(([key])=>key.startsWith(user+'/')).map(([,value])=>({data:()=>value}))})};
    query.limit=()=>query;
    return {doc:id=>({get:async()=>({exists:saved.has(user+'/'+id)}),set:async data=>saved.set(user+'/'+id,data),delete:async()=>saved.delete(user+'/'+id)}),orderBy:()=>query,get:query.get};
  };
  const db={collection:()=>({doc:user=>({collection:()=>collection(user)})})};
  const close=()=>document.body.replaceChildren();
  const app=createAnime({h,db,state:()=>({uid}),sheet:el=>{close();document.body.append(el)},closeSheet:close,toast:()=>{},send:async m=>sent.push(m),openChat:()=>{chatOpened=true}});
  global.fetch=async url=>{
    const p=new URL(url,'https://alya.test').searchParams;requests.push(Object.fromEntries(p));
    const data={jikan,home:{terbaru:[{...a,id_movie:a.id}]},search:{movie:[a]},detail:{movie:{...a,synopsis:'Petualangan penyihir.'}},episodes:{episode:[{id_episode:'ep1',number:1}]},stream:{all:[{type:'semi',name:'HD',quality:'720p',url:'https://player.example.com/embed/1'}]}}[p.get('r')];
    return {ok:true,json:async()=>({ok:true,data})};
  };
  return {app,saved,sent,requests,setUser:v=>uid=v,get chatOpened(){return chatOpened},button:text=>[...document.querySelectorAll('button')].find(b=>b.textContent.includes(text))};
}
test('favorite persists under owner and opens from another profile; recommendation opens matching anime and episode',async()=>{
  const s=setup();await s.app.open('42');await tick();
  s.button('Favoritkan').click();await tick();assert.equal(s.saved.get('alice/42').title,'Frieren');
  s.setUser('bob');document.body.replaceChildren(s.app.profile('alice'));await tick();
  s.button('Frieren').click();await tick();assert.ok(document.body.textContent.includes('Petualangan'));
  s.button('Rekomendasikan').click();s.button('Kirim rekomendasi').click();await tick();
  assert.equal(s.sent.length,1);assert.deepEqual(s.sent[0].anime,a);assert.equal(s.chatOpened,true);
  document.body.append(s.app.recommendation(s.sent[0].anime));s.button('Frieren').click();await tick();
  document.querySelector('.aw-en').click();await tick();assert.equal(document.querySelector('iframe').src,'https://player.example.com/embed/1');
  assert.ok(s.requests.some(r=>r.r==='detail'&&r.id==='42'));assert.ok(s.requests.some(r=>r.r==='stream'&&r.id==='ep1'));
  assert.equal(s.saved.has('bob/42'),false);
});
test('favorite can be removed without changing other users',async()=>{
  const s=setup();s.saved.set('bob/42',a);await s.app.open('42');await tick();s.button('Favoritkan').click();await tick();s.button('Difavoritkan').click();await tick();assert.equal(s.saved.has('alice/42'),false);assert.equal(s.saved.has('bob/42'),true);
});
test('catalog search is full screen and shows results while typing, without submitting; failures show a retry',async()=>{
 const s=setup();const root=document.createElement('div');document.body.append(root);s.app.catalog(root);await tick();
 document.querySelector('.aw-searchbar').click();
 const input=document.querySelector('.aw-sx-in');assert.ok(input,'layar pencarian terbuka');
 input.value='Frieren';input.dispatchEvent(new document.defaultView.Event('input'));
 await new Promise(r=>setTimeout(r,400));
 assert.ok(s.requests.some(r=>r.r==='search'&&r.q==='Frieren'),'hasil dicari saat mengetik');
 assert.ok(document.querySelector('.aw-sx-row'),'hasil tampil tanpa menekan Cari');
 document.querySelector('.aw-sx-back').click();assert.equal(document.querySelector('.aw-sx'),null);
 global.fetch=async()=>{throw new Error('Offline')};s.button('Terbaru').click();await tick();assert.ok(document.querySelector('[role=alert]'));assert.ok(s.button('Coba lagi'));
});
test('episode list shows only numbers and can be searched',async()=>{
 const s=setup();global.fetchBase=global.fetch;
 const previous=global.fetch;
 global.fetch=async u=>{const r=new URL(u,'https://alya.test').searchParams.get('r');if(r==='episodes')return{ok:true,json:async()=>({ok:true,data:{episode:[{id_episode:'a',number:'E12'},{id_episode:'b',number:'Episode 3'},{id_episode:'c',number:'4'}]}})};return previous(u)};
 await s.app.open('42');await tick();
 assert.deepEqual([...document.querySelectorAll('.aw-en')].map(x=>x.textContent),['12','3','4']);
 const q=document.querySelector('.aw-epsearch input');q.value='12';q.dispatchEvent(new document.defaultView.Event('input'));
 assert.deepEqual([...document.querySelectorAll('.aw-en')].map(x=>x.textContent),['12']);
});
test('untrusted image URLs and invalid recommendation IDs are rejected',()=>{
 assert.equal(safeUrl('javascript:alert(1)'), '');assert.equal(validAnime({...a,id:'../../users'}),false);assert.equal(validAnime({...a,image:'data:text/html,hello'}),false);
 assert.equal(animeItem({id_movie:42,title:'Title',cover:'//example.com/a.jpg'}).image,'https://example.com/a.jpg');
});
test('anime API excludes old Koma social routes, validates IDs and handles provider errors',async()=>{
 assert.equal((await GET(new Request('https://alya.test/api/anime?r=chat'))).status,404);
 assert.equal((await GET(new Request('https://alya.test/api/anime?r=detail&id=../x'))).status,400);
 global.fetch=async()=>({ok:false,status:503,json:async()=>null});const r=await GET(new Request('https://alya.test/api/anime?r=home'));assert.equal(r.status,503);assert.equal((await r.json()).ok,false);
});

test('Jikan thumbnail and genres appear while favorites and chat retain the Koma ID',async()=>{
 const s=setup({malId:52991,image:'https://cdn.myanimelist.net/frieren.webp',genres:['Adventure','Fantasy']});
 await s.app.open('42');await tick();
 assert.equal(document.querySelector('.anime-detail img').src,'https://cdn.myanimelist.net/frieren.webp');
 assert.deepEqual([...document.querySelectorAll('.anime-genre')].map(x=>x.textContent),['Adventure','Fantasy']);
 s.button('Favoritkan').click();await tick();
 assert.equal(s.saved.get('alice/42').id,'42');assert.equal(s.saved.get('alice/42').image,'https://cdn.myanimelist.net/frieren.webp');
 s.button('Rekomendasikan').click();s.button('Kirim rekomendasi').click();await tick();
 assert.equal(s.sent[0].anime.id,'42');assert.equal(s.sent[0].anime.image,'https://cdn.myanimelist.net/frieren.webp');
});

test('real Koma image_poster stays visible when Jikan returns 502',async()=>{
 const s=setup(),previous=global.fetch;
 const url='https://xyz-api.animein.net//assets_xyz/images/movie/poster/f8c4f6934f583a5bc36267289440ebff.jpg';
 global.fetch=async request=>{
  const r=new URL(request,'https://alya.test').searchParams.get('r');
  if(r==='home')return {ok:true,json:async()=>({ok:true,data:{update:[{id:'6569',title:'Mahou Shoujo Ikusei Keikaku: Restart',image_poster:url,image_cover:'https://example.com/cover.jpg'}]}})};
  if(r==='jikan')return {ok:false,status:502,json:async()=>({ok:false,error:'Unavailable'})};
  return previous(request);
 };
 const root=document.createElement('div');document.body.append(root);s.app.catalog(root);await tick();
 const image=root.querySelector('.anime-card img');assert.equal(image.src,url);
 image.dispatchEvent(new document.defaultView.Event('error'));
 assert.equal(new URL(image.src).pathname,'/api/anime-image');assert.equal(new URL(image.src).searchParams.get('url'),url);
});
test('legacy blank favorites recover their poster from Koma detail',async()=>{
 const s=setup();s.saved.set('alice/42',{...a,image:''});
 document.body.append(s.app.profile('alice'));await tick();await tick();
 assert.equal(document.querySelector('.anime-card img').src,a.image);
});

test('tab Jadwal: strip 7 hari, jam WIB, status tayang, dan ganti hari memuat ulang',async()=>{
 const s=setup();const previous=global.fetch;const days=[];
 global.fetch=async u=>{const p=new URL(u,'https://alya.test').searchParams;if(p.get('r')==='schedule'){days.push(p.get('day'));return{ok:true,json:async()=>({ok:true,data:{movie:[{id_movie:'1',title:'Pagi',image:'https://example.com/a.jpg',time:'00:01',episode:21},{id_movie:'2',title:'Malam',image:'https://example.com/b.jpg',time:'23:59',episode:7}]}})}}return previous(u)};
 const root=document.createElement('div');document.body.append(root);s.app.catalog(root);await tick();
 s.button('Jadwal').click();await tick();
 assert.equal(document.querySelectorAll('.aw-day').length,7);assert.ok(document.body.textContent.includes('Jam tayang dalam WIB'));
 const rows=[...document.querySelectorAll('.aw-sch-row')];assert.equal(rows.length,2);
 assert.ok(rows[0].textContent.includes('00:01')&&rows[0].textContent.includes('Eps 21 · Sudah tayang hari ini'));
 assert.ok(rows[1].textContent.includes('Eps 7 · Belum tayang hari ini'));
 document.querySelectorAll('.aw-day')[1].click();await tick();
 assert.equal(days.length,2);assert.notEqual(days[0],days[1]);assert.ok(document.querySelector('.aw-sch-st.on')===null);
 document.querySelector('.aw-sch-card').click();await tick();assert.ok(s.requests.some(r=>r.r==='detail'&&r.id==='1'));
});
