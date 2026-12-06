import test from 'node:test';
import assert from 'node:assert/strict';
import {matchJikan,metadataQueue} from '../lib/jikan.mjs';
const item={mal_id:52991,title:'Sousou no Frieren',title_english:'Frieren: Beyond Journey’s End',genres:[{name:'Adventure'},{name:'Fantasy'}],score:9.3,studios:[{name:'Madhouse'}],images:{webp:{large_image_url:'https://cdn.myanimelist.net/frieren.webp'}}};
test('matches aliases and punctuation but does not confuse seasons or unrelated search results',()=>{
 assert.equal(matchJikan('Frieren Beyond Journey’s End',[item]).malId,52991);
 assert.equal(matchJikan('Sousou no Frieren Sub Indo',[item]).genres[1],'Fantasy');
 assert.equal(matchJikan('Sousou no Frieren Sub Indo',[item]).score,'9.30');assert.equal(matchJikan('Sousou no Frieren Sub Indo',[item]).studio,'Madhouse');
 assert.equal(matchJikan('Sousou no Frieren Season 2',[item]),null);
 assert.equal(matchJikan('One Piece',[item]),null);
});
test('metadata queue deduplicates equivalent titles and retries a failed lookup',async()=>{
 let calls=0;
 const lookup=metadataQueue(async q=>{calls++;if(q==='Fail')throw Error('offline');return {title:q}},0);
 const first=lookup('Sousou no Frieren');const same=lookup('SOUSOU NO FRIEREN');
 assert.equal(first,same);await first;assert.equal(calls,1);
 await assert.rejects(lookup('Fail'));await assert.rejects(lookup('Fail'));assert.equal(calls,3);
});
import {parseGenres,hasGenre,FALLBACK_GENRES} from '../lib/jikan.mjs';
test('genre list from Jikan is cleaned, deduplicated and sorted; adult genres dropped',()=>{
 const names=parseGenres({data:[{mal_id:4,name:'Comedy'},{mal_id:1,name:'Action'},{mal_id:4,name:'Comedy'},{mal_id:49,name:'Erotica'},{mal_id:12,name:'Hentai'},{name:7},null]});
 assert.deepEqual(names,['Action','Comedy']);assert.deepEqual(parseGenres(null),[]);assert.ok(FALLBACK_GENRES.includes('Slice of Life')&&!FALLBACK_GENRES.includes('Hentai'));
});
test('an anime matches a genre only when Jikan lists exactly that genre for it',()=>{
 const m=matchJikan('Sousou no Frieren',[item]);
 assert.equal(hasGenre(m.genres,'Fantasy'),true);assert.equal(hasGenre(m.genres,'fantasy'),true);
 assert.equal(hasGenre(m.genres,'Horror'),false);assert.equal(hasGenre(m.genres,''),false);assert.equal(hasGenre(null,'Fantasy'),false);assert.equal(hasGenre([],'Fantasy'),false);
});

import {matchJikanLoose} from '../lib/jikan.mjs';
test('loose poster match tolerates season/sub labels but rejects unrelated titles and entries without image',()=>{
 assert.equal(matchJikanLoose('Sousou no Frieren Season 2 Subtitle Indonesia',[item]).image,'https://cdn.myanimelist.net/frieren.webp');
 assert.equal(matchJikanLoose('Frieren Beyond Journey’s End Part 2',[item]).malId,52991);
 assert.equal(matchJikanLoose('One Piece',[item]),null);
 assert.equal(matchJikanLoose('Sousou no Frieren',[{...item,images:{}}]),null);
 assert.equal(matchJikanLoose('',[item]),null);
});
import {matchKitsu} from '../lib/jikan.mjs';
import {topUpHome,hasSections} from '../lib/anime-home.mjs';
test('kitsu poster match uses attributes.posterImage and rejects unrelated titles',()=>{
 const k=[{attributes:{canonicalTitle:'Sousou no Frieren',titles:{en:'Frieren: Beyond Journey’s End'},posterImage:{large:'https://media.kitsu.app/anime/poster_images/1/large.jpg'}}}];
 assert.equal(matchKitsu('Sousou no Frieren Season 2 Sub Indo',k).image,'https://media.kitsu.app/anime/poster_images/1/large.jpg');
 assert.equal(matchKitsu('One Piece',k),null);assert.equal(matchKitsu('Sousou no Frieren',[{attributes:{canonicalTitle:'Sousou no Frieren',posterImage:{large:'http://x/y.jpg'}}}]),null);
});
test('home sections are topped up to the minimum without duplicates; sliders untouched',()=>{
 const mk=(a,b)=>Array.from({length:b-a+1},(_,i)=>({id_movie:String(a+i),title:'t'+(a+i)}));
 const out=topUpHome({slider:mk(900,901),hot:mk(1,3),popular:{movie:mk(2,4)},big:mk(1,15)},mk(1,30),12);
 assert.equal(out.slider.length,2);assert.equal(out.hot.length,12);assert.equal(out.popular.movie.length,12);assert.equal(out.big.length,15);
 assert.equal(new Set(out.hot.map(x=>x.id_movie)).size,12);assert.deepEqual(out.hot.slice(0,3).map(x=>x.id_movie),['1','2','3']);
 assert.equal(hasSections({slider:mk(1,2)}),false);assert.equal(hasSections({hot:mk(1,2)}),true);
});
