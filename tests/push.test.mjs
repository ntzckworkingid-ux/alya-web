import test from 'node:test';
import assert from 'node:assert/strict';
import {validPush,parseSubs,pushPayload} from '../lib/push.mjs';
test('push payload is validated and trimmed',()=>{
 assert.equal(validPush({title:'',text:'x'}),null);assert.equal(validPush(null),null);
 const p=validPush({title:' Halo\n',text:'a'.repeat(400),name:'Alya'});assert.equal(p.title,'Halo');assert.equal(p.text.length,300);
 const d=JSON.parse(pushPayload(p));assert.equal(d.title,'Alya · Halo');assert.equal(d.body.length,300);
});
test('subscriptions parsed from Firestore REST; broken or non-https entries dropped',()=>{
 const doc=(id,sub)=>({name:'projects/x/databases/(default)/documents/pushSubs/'+id,fields:{uid:{stringValue:'u1'},sub:{stringValue:sub}}});
 const ok=JSON.stringify({endpoint:'https://fcm.googleapis.com/x',keys:{p256dh:'a',auth:'b'},expirationTime:null});
 const out=parseSubs({documents:[doc('u1_abc',ok),doc('u1_bad','nope'),doc('u1_http',JSON.stringify({endpoint:'http://x',keys:{p256dh:'a',auth:'b'}})),doc('u1_nokeys',JSON.stringify({endpoint:'https://x'}))]});
 assert.equal(out.length,1);assert.equal(out[0].id,'u1_abc');assert.equal(out[0].sub.keys.auth,'b');assert.deepEqual(parseSubs({}),[]);
});
