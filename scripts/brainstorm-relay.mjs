import {createHmac,createPrivateKey,createPublicKey,sign} from 'node:crypto';
import {slotIds} from '../src/business-slots.mjs';
import {validateEvent} from '../src/brainstorm-ledger.mjs';
import {contributionId,signingBytes} from './brainstorm-auth.mjs';
import {isRecord} from '../src/model.mjs';
const root='https://github.com/hdog960/Mythwrought-dev-hq/issues/7';
const marker=/^<!-- mythwrought-brainstorm-proposal:v1 -->\r?\n```json\r?\n([\s\S]*?)\r?\n```$/gm;
const fields={thread:['kind','title','body','category','tags'],reply:['kind','thread','parent','body'],refinement:['kind','thread','parent','body'],vote:['kind','thread','stance']};
const exact=(v,keys)=>isRecord(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const timestamp=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(v)&&Number.isFinite(Date.parse(v))?Date.parse(v):null;
// This reference signer MUST run inside a separately verified trusted runtime.
// readTask is a privileged direct scheduler API adapter, not a user-supplied
// result, GitHub comment, or self-declared run. No such adapter/key custody is
// currently configured. Do not expose this function as a public signing API.
export function createTrustedRelay({bindings,privateKey,privacyKey,readTask,clock=Date.now}){
 if(!Array.isArray(bindings)||bindings.length!==slotIds.length||typeof readTask!=='function'||typeof clock!=='function'||!Buffer.isBuffer(privacyKey)||privacyKey.length<32)throw Error('Invalid private relay configuration');
 const key=typeof privateKey==='string'||Buffer.isBuffer(privateKey)?createPrivateKey(privateKey):privateKey;
 if(key?.type!=='private'||key.asymmetricKeyType!=='ed25519')throw Error('Invalid relay signing key');
 const publicDER=createPublicKey(key).export({type:'spki',format:'der'});
 const map=new Map(),tasks=new Set(),origins=new Set();
 for(const b of bindings){
  if(!isRecord(b)||!slotIds.includes(b.lane)||map.has(b.lane)||typeof b.taskId!=='string'||!b.taskId||tasks.has(b.taskId)||
    b.method!=='trusted-relay'||typeof b.originBinding!=='string'||!/^[a-f0-9]{64}$/.test(b.originBinding)||origins.has(b.originBinding)||
    typeof b.keyId!=='string'||!/^[-a-z0-9]{1,100}$/.test(b.keyId))throw Error('Invalid private lane binding');
  if(!createPublicKey(b.publicKey).export({type:'spki',format:'der'}).equals(publicDER))throw Error('Relay key mismatch');
  map.set(b.lane,Object.freeze({...b}));tasks.add(b.taskId);origins.add(b.originBinding);
 }
 // Only the trusted relay selects a slot. It retrieves the actual result
 // itself; callers cannot supply a message, run, timestamp or lane claim.
 return Object.freeze({async produce(lane){
  const b=map.get(lane);if(!b)return [];
  const task=await readTask(b.taskId);
  const run=task?.run_details?.last_run,result=task?.run_details?.latest_result;
  if(task?.id!==b.taskId||run?.recorded_status!=='completed'||typeof run.id!=='string'||!run.id||
    result?.run_id!==run.id||result.content_truncated!==false||result.is_failure_message!==false||result.requires_user_action!==false||
    typeof result.content_text!=='string'||Buffer.byteLength(result.content_text)>16000)return [];
  const completed=timestamp(run.completed_at),resultCompleted=timestamp(result.completed_at),now=clock();
  if(completed===null||completed!==resultCompleted||!Number.isFinite(now)||completed>now||now-completed>86400000)return [];
  const matches=[...result.content_text.matchAll(marker)];if(matches.length!==1)return [];
  let proposal;try{proposal=JSON.parse(matches[0][1]);}catch{return [];}
  if(!exact(proposal,['publish','events'])||proposal.publish!==true||!Array.isArray(proposal.events)||!proposal.events.length||proposal.events.length>4)return [];
  const runDigest=createHmac('sha256',privacyKey).update(JSON.stringify(['mythwrought-hq/relay-run/v1',b.taskId,run.id])).digest('hex');
  const attestedAt=new Date(completed).toISOString(),output=[];
  for(const [sequence,input] of proposal.events.entries()){
   if(!isRecord(input)||!Object.hasOwn(fields,input.kind)||!exact(input,fields[input.kind]))return [];
   const id=contributionId(lane,runDigest,sequence),event={...input,id,lane,thread:input.kind==='thread'?id:input.thread};
   // Validate public shape without creating a discussion or network request.
   if(!validateEvent({...event,source:root+'#issuecomment-1',at:attestedAt}))return [];
   const payload={schemaVersion:2,lane,keyId:b.keyId,originBinding:b.originBinding,runDigest,sequence,attestedAt,event:{...event,publish:true}};
   output.push({payload,signature:sign(null,signingBytes(payload),key).toString('base64url')});
  }
  return output;
 }});
}
