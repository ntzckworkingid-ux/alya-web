import test from 'node:test';
import assert from 'node:assert/strict';
import {animeItem,catalogSections} from '../lib/anime-model.mjs';
import {GET} from '../app/api/anime-image/route.js';
test('maps provider poster fields and relative paths; excludes promotional sliders',()=>{
 assert.equal(animeItem({id:'1',image_poster:'https://example.com/poster.jpg',image_cover:'https://example.com/cover.jpg'}).image,'https://example.com/poster.jpg');
 assert.equal(animeItem({id:'1',image_poster:'assets_xyz/images/movie/poster/x.jpg'}).image,'https://xyz-api.animein.net/assets_xyz/images/movie/poster/x.jpg');
 assert.equal(animeItem({image_poster:'javascript:alert(1)'}).image,'');
 assert.equal(catalogSections({slider:[{id:1}],update:[{id:2}]}).length,1);
});
test('poster proxy restricts hosts, rejects HTML and serves image content',async()=>{
 for(const url of ['https://127.0.0.1/a','https://xyz-api.animein.net.evil.test/assets_xyz/images/a','https://xyz-api.animein.net/admin']) {
  assert.equal((await GET(new Request('https://alya.test/api/anime-image?url='+encodeURIComponent(url)))).status,400);
 }
 const request=new Request('https://alya.test/api/anime-image?url='+encodeURIComponent('https://xyz-api.animein.net/assets_xyz/images/movie/poster/x.jpg'));
 global.fetch=async()=>new Response('<html>denied</html>',{headers:{'content-type':'text/html'}});
 assert.equal((await GET(request)).status,502);
 global.fetch=async(url,options)=>{assert.equal(options.redirect,'error');return new Response(new Uint8Array([255,216,255]),{headers:{'content-type':'image/jpeg'}})};
 const response=await GET(request);assert.equal(response.status,200);assert.equal(response.headers.get('content-type'),'image/jpeg');assert.equal((await response.arrayBuffer()).byteLength,3);
});
import {animeTags} from '../lib/anime-model.mjs';
test('card tags come from status, section and type, max two',()=>{
 assert.deepEqual(animeTags({status:'ONGOING'}).map(x=>x.t),['Ongoing']);
 assert.deepEqual(animeTags({status:'FINISHED',type:'Movie'}).map(x=>x.t),['Tamat','Movie']);
 assert.deepEqual(animeTags({status:'ONGOING'},'Update Terbaru').map(x=>x.t),['Ongoing','Baru']);
 assert.deepEqual(animeTags({}),[]);
});
