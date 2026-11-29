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
 assert.equal(registry.filter(d=>d.historical&&d.transferredTo==='liquid-v1'&&d.reportCutoff==='2026-11-29T04:30:48Z').length,10);assert.equal(registry.filter(d=>d.historical&&d.transferredTo==='polish-v1').length,6);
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

import {createTrustedRelay} from '../scripts/brainstorm-relay.mjs';
test('trusted relay signs only its independently read exact completed task result, never caller-supplied lane claims',async()=>{
 const relay=fixtures.map((x,i)=>({...x,method:'trusted-relay',keyId:fixtures[0].keyId,publicKey:fixtures[0].publicKey,taskId:'private-fixture-task-'+i}));
 const config=relay.map(({taskId,...r})=>r),admission=createSignedAdmission(config);
 const proposal={publish:true,events:[{kind:'thread',title:'Fixture only',body:'Controlled relay proposal',category:'Other',tags:[]}]};
 let actualTask='private-fixture-task-0',runId='private-fixture-run',resultRun=runId,completed=at,recorded='completed',truncated=false,body=proposal;
 const readTask=async id=>({id:actualTask,run_details:{last_run:{id:runId,recorded_status:recorded,completed_at:completed},latest_result:{run_id:resultRun,completed_at:completed,content_truncated:truncated,is_failure_message:false,requires_user_action:false,content_text:'<!-- mythwrought-brainstorm-proposal:v1 -->\n```json\n'+JSON.stringify(body)+'\n```'}}});
 const signer=createTrustedRelay({bindings:relay,privateKey:keypairs[0].privateKey,privacyKey:Buffer.alloc(32,7),readTask,clock:()=>Date.parse(later)});
 const out=await signer.produce(slotIds[0]);assert.equal(out.length,1);assert.equal(out[0].payload.lane,slotIds[0]);
 assert.equal(JSON.stringify(out).includes('private-fixture'),false);
 assert.deepEqual(await signer.produce(slotIds[0]),out);
 const comment=row(out[0].payload,keypairs[0].privateKey,301,later);
 const wrapper=JSON.parse(comment.body.match(/\n```json\n([\s\S]*?)\n```/)[1]);
 assert.equal(wrapper.signature,out[0].signature);assert.equal(admission.parse(comment).lane,slotIds[0]);
 assert.deepEqual(await signer.produce(slotIds[1]),[]);
 resultRun='wrong';assert.deepEqual(await signer.produce(slotIds[0]),[]);resultRun=runId;
 truncated=true;assert.deepEqual(await signer.produce(slotIds[0]),[]);truncated=false;
 recorded='in_progress';assert.deepEqual(await signer.produce(slotIds[0]),[]);recorded='completed';
 body={...proposal,publish:false};assert.deepEqual(await signer.produce(slotIds[0]),[]);
 body={...proposal,events:[{...proposal.events[0],lane:slotIds[1]}]};assert.deepEqual(await signer.produce(slotIds[0]),[]);
 body={...proposal,events:[{...proposal.events[0],body:'password: private-fixture-secret'}]};assert.deepEqual(await signer.produce(slotIds[0]),[]);
});

import {readFile} from 'node:fs/promises';
import {isSnapshot} from '../src/model.mjs';
test('historical branch Pages fallback preserves reviewed slot/assignment separation without claiming fresh observations',async()=>{
 const snapshot=JSON.parse(await readFile('data/snapshot.json','utf8'));
 assert.ok(isSnapshot(snapshot));
 assert.equal(snapshot.developers.filter(d=>d.automationSlot&&!d.historical).length,10);
 assert.equal(snapshot.developers.filter(d=>d.category==='automatic'&&!d.historical).length,15);
 assert.equal(snapshot.developers.filter(d=>d.category==='manual'&&!d.historical&&!d.creatorPaused).length,9);
 assert.equal(snapshot.developers.filter(d=>d.historical&&d.transferredTo==='liquid-v1').length,10);
 assert.equal(snapshot.developers.filter(d=>d.historical&&d.transferredTo==='polish-v1').length,6);
 assert.equal(snapshot.brainstorm.state,'disabled');
 assert.ok(snapshot.developers.every(d=>d.requiredGate===null&&d.head===null));
});
