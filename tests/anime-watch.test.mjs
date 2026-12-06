import test from 'node:test';
import assert from 'node:assert/strict';
import {periodKeys,periodSeconds,nextWatchStats,fmtDuration,clock,fmtCount,ago,epDate,resumeAt,pickResume,threads,cleanComment,qualityTier,autoPick,sizeLabel,MAX_FLUSH} from '../lib/anime-watch.mjs';

test('period keys follow the configured timezone and week starts on Monday',()=>{
  // 2026-11-24 (Selasa) 20:00 UTC = 2026-11-25 03:00 WIB
  const k=periodKeys(Date.UTC(2026,10,24,20,0),7);
  assert.deepEqual(k,{dk:'2026-11-25',wk:'2026-11-23',mk:'2026-11'});
  assert.equal(periodKeys(Date.UTC(2026,10,29,12,0),7).wk,'2026-11-23'); // Minggu masih minggu yang sama
  assert.equal(periodKeys(Date.UTC(2026,10,30,12,0),7).wk,'2026-11-30'); // Senin mulai minggu baru
});
test('watch stats accumulate within a period and reset when the period changes',()=>{
  const k=periodKeys(Date.UTC(2026,10,24,5,0));
  const a=nextWatchStats(null,30,k);
  assert.deepEqual([a.sec,a.d,a.w,a.m],[30,30,30,30]);
  const b=nextWatchStats(a,45,k);
  assert.deepEqual([b.sec,b.d,b.w,b.m],[75,75,75,75]);
  const next=periodKeys(Date.UTC(2026,10,25,5,0));
  const c=nextWatchStats(b,10,next);
  assert.deepEqual([c.sec,c.d,c.w,c.m],[85,10,85,85]);
  assert.equal(periodSeconds(b,'d',next),0);assert.equal(periodSeconds(c,'d',next),10);assert.equal(periodSeconds(c,'all',next),85);
});
test('a single write can never exceed the server-side limit',()=>{
  assert.equal(nextWatchStats(null,9999).sec,MAX_FLUSH);
  assert.equal(nextWatchStats(null,0).sec,1);
});
test('time and count formats',()=>{
  assert.equal(fmtDuration(3725),'1 j 2 m');assert.equal(fmtDuration(3600),'1 j');assert.equal(fmtDuration(540),'9 m');assert.equal(fmtDuration(40),'40 d');
  assert.equal(clock(1331),'22:11');assert.equal(clock(3725),'1:02:05');assert.equal(clock(NaN),'0:00');
  assert.equal(fmtCount(12600),'12,6 rb');assert.equal(fmtCount(54200),'54,2 rb');assert.equal(fmtCount(1200000),'1,2 jt');assert.equal(fmtCount(842),'842');
  const now=Date.UTC(2026,10,24,12);
  assert.equal(ago(now-10e3,now),'baru saja');assert.equal(ago(now-14*3600e3,now),'14 jam lalu');assert.equal(ago(now-8*86400e3,now),'1 minggu lalu');assert.equal(ago(now-35*86400e3,now),'1 bulan lalu');assert.equal(ago('x',now),'');
});
test('episode date is read from whichever field exists, otherwise null',()=>{
  assert.equal(epDate({created_at:'2026-11-01 10:00:00'}).getUTCFullYear(),2026);
  assert.equal(epDate({date:1760000000}).getTime(),1760000000000);
  assert.equal(epDate({number:1}),null);
});
test('resume skips the intro and restarts nearly finished episodes',()=>{
  assert.equal(resumeAt(4,1400),0);assert.equal(resumeAt(600,1400),600);assert.equal(resumeAt(1380,1400),0);
  assert.equal(pickResume([{ep:'a',at:1},{ep:'b',at:5},{ep:'c',at:3}]).ep,'b');assert.equal(pickResume([]),null);
});
test('comment threads sort by likes or recency and keep replies in order',()=>{
  const c=(id,ms,likes=[],parent=null)=>({id,uid:'u',text:id,parent,ms,likes});
  const list=[c('a',1,['x']),c('b',3),c('c',2,['x','y']),c('r2',9,[],'a'),c('r1',5,[],'a'),c('orphan',7,[],'gone')];
  assert.deepEqual(threads(list,'pop').map(t=>t.c.id),['c','a','b']);
  assert.deepEqual(threads(list,'new').map(t=>t.c.id),['b','c','a']);
  assert.deepEqual(threads(list,'pop').find(t=>t.c.id==='a').replies.map(r=>r.id),['r1','r2']);
  assert.equal(cleanComment('  halo\n\n  dunia  '),'halo dunia');assert.equal(cleanComment('x'.repeat(999)).length,300);
});
test('quality helpers',()=>{
  assert.equal(qualityTier('1080p'),'FHD');assert.equal(qualityTier('720'),'HD');assert.equal(qualityTier('480p'),'SD');assert.equal(qualityTier('360p'),'360p');
  const s=[{quality:'360p',type:'direct'},{quality:'1080p',type:'direct'},{quality:'720p',type:'semi'},{quality:'720p',type:'direct'}];
  assert.equal(autoPick(s,10),1);assert.equal(autoPick(s,4),3);assert.equal(autoPick(s,0.5),0);assert.equal(autoPick(s,undefined),3);
  assert.equal(sizeLabel(130e6),'130.0 MB');assert.equal(sizeLabel('130 MB'),'130 MB');assert.equal(sizeLabel(null),'');
});

import {parseSkipTimes,skipTarget} from '../lib/anime-watch.mjs';
test('parseSkipTimes reads op/ed and ignores junk',()=>{
  const r=parseSkipTimes({results:[{interval:{startTime:12.34,endTime:101.9},skipType:'op'},{interval:{startTime:1300,endTime:1390},skipType:'ed'},{interval:{startTime:5,endTime:2},skipType:'op'}]});
  assert.deepEqual(r,{op:{start:12.3,end:101.9},ed:{start:1300,end:1390}});
  assert.deepEqual(parseSkipTimes(null),{op:null,ed:null});
  assert.equal(parseSkipTimes({results:[{interval:{startTime:0,endTime:9999},skipType:'op'}]}).op,null);
});
test('skipTarget jumps exactly to the end of the opening and only inside its window',()=>{
  const d={op:{start:30,end:120},ed:{start:1320,end:1420}};
  assert.equal(skipTarget(d,10,1420),null);
  assert.deepEqual(skipTarget(d,60,1420),{kind:'op',to:120,label:'Lewati Opening'});
  assert.equal(skipTarget(d,121,1420),null);
  const ed=skipTarget(d,1330,1500);
  assert.equal(ed.kind,'ed');assert.equal(ed.to,1420);assert.equal(ed.next,false);
  assert.equal(skipTarget(d,1330,1421).next,true); // ending sampai akhir video = langsung episode berikutnya
});
test('skipTarget falls back to +85s guess only in the first minutes and without opening data',()=>{
  assert.deepEqual(skipTarget(null,20,1400),{kind:'guess',to:105,label:'Lewati +85 dtk'});
  assert.equal(skipTarget(null,400,1400),null);
  assert.equal(skipTarget({op:null,ed:null},20,1400).kind,'guess');
  assert.equal(skipTarget(null,20,1400,{guess:false}),null);
});
