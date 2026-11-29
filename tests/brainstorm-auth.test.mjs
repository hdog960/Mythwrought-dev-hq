import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign} from 'node:crypto';
import {createSignedAdmission,contributionId,signingBytes} from '../scripts/brainstorm-auth.mjs';
import {businessSlots,slotIds} from '../src/business-slots.mjs';
import {registry} from '../config/sources.mjs';
import {collectBrainstorm,mergeBoard,displayBoard} from '../src/brainstorm-store.mjs';
import {signedEnrollment} from '../config/brainstorm-auth.mjs';
const at='2026-11-29T05:20:00Z',later='2026-11-29T05:21:00Z',root='https://github.com/hdog960/Mythwrought-dev-hq/issues/7';
const keypairs=slotIds.map(()=>generateKeyPairSync('ed25519'));
const fixtures=slotIds.map((lane,i)=>({lane,method:'isolated-lane',keyId:'fixture-key-'+i,publicKey:keypairs[i].publicKey.export({type:'spki',format:'pem'}),originBinding:String(i).padStart(64,'0'),receipt:root+'#issuecomment-'+(i+1)}));
const make=(i,sequence,kind='thread',thread=null)=>{
 const lane=slotIds[i],runDigest='a'.repeat(64),id=contributionId(lane,runDigest,sequence);
 const event={id,kind,lane,thread:thread??id,publish:true,...(kind==='thread'?{title:'Fixture only',body:'Controlled test',category:'Other',tags:[]}:kind==='vote'?{stance:'support'}:{parent:thread,body:'Controlled reply'})};
 return {schemaVersion:2,lane,keyId:fixtures[i].keyId,originBinding:fixtures[i].originBinding,runDigest,sequence,attestedAt:at,event};
};
function row(p,signer,id=100,created=at){const signature=sign(null,signingBytes(p),signer).toString('base64url');return {id,user:{id:343768368},author_association:'OWNER',issue_url:'https://api.github.com/repos/hdog960/Mythwrought-dev-hq/issues/7',html_url:root+'#issuecomment-'+id,created_at:created,updated_at:created,body:'<!-- mythwrought-brainstorm:v2 -->\n```json\n'+JSON.stringify({payload:p,signature})+'\n```'};}
test('ten stable unassigned Business slots, historical Liquid and POLISH, two manual successors',()=>{
 assert.equal(businessSlots.length,10);assert.equal(registry.filter(d=>d.automationSlot&&!d.historical&&d.scheduleEnabled===false&&d.branch===null&&d.reportSources.length===0).length,10);
 assert.equal(registry.filter(d=>d.historical&&d.transferredTo==='liquid-v1').length,10);assert.equal(registry.filter(d=>d.historical&&d.transferredTo==='polish-v1').length,6);
 assert.equal(registry.find(d=>d.id==='liquid').pr,551);assert.equal(registry.find(d=>d.id==='polish').pr,549);assert.equal(createSignedAdmission(signedEnrollment),null);
});
test('isolated signer rejects shared owner forgery, cross-lane claim, tampering, old/edited/wrong source and incomplete enrollment',()=>{
 const a=createSignedAdmission(fixtures);assert.ok(a);
 const p=make(0,0),good=row(p,keypairs[0].privateKey);
 assert.equal(a.parse(good).lane,slotIds[0]);
 assert.equal(a.parse(row(p,keypairs[1].privateKey)),null);
 assert.equal(a.parse({...good,body:good.body.replace('Controlled test','Tampered')}),null);
 assert.equal(a.parse({...good,updated_at:later}),null);
 assert.equal(a.parse({...good,issue_url:good.issue_url+'0'}),null);
 assert.equal(a.parse({...good,user:{id:5}}),null);
 assert.equal(a.parse(row({...p,originBinding:fixtures[1].originBinding},keypairs[0].privateKey)),null);
 assert.equal(a.parse(row(p,keypairs[0].privateKey,100,'2026-12-01T05:20:00Z')),null);
 assert.equal(a.parse({...good,body:'Owner claims '+slotIds[0]}),null);
 assert.equal(createSignedAdmission(fixtures.slice(0,9)),null);
 assert.equal(createSignedAdmission(fixtures.map((x,i)=>i===1?{...x,publicKey:fixtures[0].publicKey}:x)),null);
});
test('trusted relay mode requires one reviewed key and distinct origin bindings; same account cannot forge relay proof',()=>{
 const relay=fixtures.map(x=>({...x,method:'trusted-relay',keyId:fixtures[0].keyId,publicKey:fixtures[0].publicKey}));
 const a=createSignedAdmission(relay);assert.ok(a);
 const p={...make(1,0),keyId:relay[1].keyId};
 assert.equal(a.parse(row(p,keypairs[0].privateKey)).auth.method,'trusted-relay');
 assert.equal(a.parse(row(p,keypairs[1].privateKey)),null);
 assert.equal(createSignedAdmission(relay.map((x,i)=>i===1?{...x,originBinding:relay[0].originBinding}:x)),null);
});
test('signed threads, cross-lane replies, refinements and voting; replay does not erase or multiply accepted history',async()=>{
 const a=createSignedAdmission(fixtures),p=make(0,0),thread=p.event.id;
 const rows=[row(p,keypairs[0].privateKey,100),row(make(1,0,'reply',thread),keypairs[1].privateKey,101),row(make(1,1,'refinement',thread),keypairs[1].privateKey,102),row(make(1,2,'vote',thread),keypairs[1].privateKey,103)];
 let calls=0;const off=await collectBrainstorm({admission:a,pages:async()=>{calls++;return {items:rows}},observedAt:at});assert.equal(off.state,'disabled');assert.equal(calls,0);
 const first=await collectBrainstorm({enabled:true,admission:a,pages:async()=>({items:rows}),observedAt:at});assert.equal(first.events.length,4);assert.equal(displayBoard(first)[0].replies.length,2);assert.equal(displayBoard(first)[0].support,1);
 const replay=row(p,keypairs[0].privateKey,105,later);const next=mergeBoard(first,[replay],[],later,'current',a);assert.deepEqual(next.events,first.events);
 const frozen=await collectBrainstorm({previous:first,enabled:false,admission:a,pages:async()=>{throw Error('no')},observedAt:later});assert.equal(frozen.state,'enrollment changed');assert.deepEqual(frozen.events,first.events);
});
