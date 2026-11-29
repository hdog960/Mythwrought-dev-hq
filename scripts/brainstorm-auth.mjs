import {createHash,createPublicKey,verify} from 'node:crypto';
import {slotIds} from '../src/business-slots.mjs';
import {validateEvent} from '../src/brainstorm-ledger.mjs';
import {isId,isISO,isRecord} from '../src/model.mjs';
const owner=343768368,issue=7,root='https://github.com/hdog960/Mythwrought-dev-hq/issues/7';
const domain='mythwrought-hq/brainstorm/v2/hdog960/Mythwrought-dev-hq/issues/7';
const hex=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const exact=(v,keys)=>isRecord(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const canonical=v=>Array.isArray(v)?'['+v.map(canonical).join(',')+']':isRecord(v)?'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}':JSON.stringify(v);
const digest=v=>createHash('sha256').update(v).digest('hex');
export const contributionId=(lane,runDigest,sequence)=>'b-'+digest(canonical([domain,lane,runDigest,sequence]));
export const signingBytes=payload=>Buffer.from(canonical([domain,owner,issue,payload]),'utf8');
const receiptOK=v=>typeof v==='string'&&/^https:\/\/github\.com\/hdog960\/Mythwrought-dev-hq\/issues\/7#issuecomment-[1-9]\d*$/.test(v);
// Configuration must be reviewed against actual lane isolation or a trusted
// scheduler-result reader BEFORE enrollment. A receipt URL alone proves neither.
export function createSignedAdmission(enrollment){
 if(!Array.isArray(enrollment)||enrollment.length!==slotIds.length)return null;
 const records=new Map(),keys=new Map(),origins=new Set(),receipts=new Set(),ids=new Map();
 try{
  for(const r of enrollment){
   if(!exact(r,['lane','method','keyId','publicKey','originBinding','receipt'])||!slotIds.includes(r.lane)||records.has(r.lane)||
    !['isolated-lane','trusted-relay'].includes(r.method)||!isId(r.keyId)||!hex(r.originBinding)||origins.has(r.originBinding)||
    !receiptOK(r.receipt)||receipts.has(r.receipt)||typeof r.publicKey!=='string'||r.publicKey.length>1024)return null;
   const key=createPublicKey(r.publicKey);if(key.asymmetricKeyType!=='ed25519')return null;
   const fingerprint=digest(key.export({type:'spki',format:'der'}));
   const prior=keys.get(fingerprint),priorId=ids.get(r.keyId);
   if(prior&&(prior.method!=='trusted-relay'||r.method!=='trusted-relay'||prior.keyId!==r.keyId))return null;
   if(priorId&&priorId!==fingerprint)return null;
   keys.set(fingerprint,r);ids.set(r.keyId,fingerprint);origins.add(r.originBinding);receipts.add(r.receipt);records.set(r.lane,{...r,key,fingerprint});
  }
 }catch{return null;}
 const binding='signed-v2:'+digest(canonical([...records.values()].map(({lane,method,keyId,fingerprint,originBinding,receipt})=>({lane,method,keyId,fingerprint,originBinding,receipt})).sort((a,b)=>a.lane.localeCompare(b.lane))));
 function parse(row){
  if(!isRecord(row)||!Number.isSafeInteger(row.id)||row.id<=0||row.user?.id!==owner||row.author_association!=='OWNER'||
   row.issue_url!=='https://api.github.com/repos/hdog960/Mythwrought-dev-hq/issues/7'||row.html_url!==root+'#issuecomment-'+row.id||
   !isISO(row.created_at)||row.created_at!==row.updated_at||typeof row.body!=='string'||Buffer.byteLength(row.body)>12000)return null;
  const matches=[...row.body.matchAll(/^<!-- mythwrought-brainstorm:v2 -->\r?\n```json\r?\n([\s\S]*?)\r?\n```$/gm)];
  if(matches.length!==1)return null;
  let wrapper;try{wrapper=JSON.parse(matches[0][1]);}catch{return null;}
  if(!exact(wrapper,['payload','signature'])||typeof wrapper.signature!=='string'||!/^[A-Za-z0-9_-]{86}$/.test(wrapper.signature))return null;
  const p=wrapper.payload;if(!exact(p,['schemaVersion','lane','keyId','originBinding','runDigest','sequence','attestedAt','event'])||p.schemaVersion!==2)return null;
  const r=records.get(p.lane);if(!r||p.keyId!==r.keyId||p.originBinding!==r.originBinding||!hex(p.runDigest)||!Number.isSafeInteger(p.sequence)||p.sequence<0||p.sequence>1000||!isISO(p.attestedAt))return null;
  const age=Date.parse(row.created_at)-Date.parse(p.attestedAt);if(age<0||age>86400000)return null;
  if(!isRecord(p.event)||p.event.publish!==true||p.event.lane!==p.lane||p.event.id!==contributionId(p.lane,p.runDigest,p.sequence)||['source','at','auth'].some(k=>Object.hasOwn(p.event,k)))return null;
  const {publish,...event}=p.event;
  try{
   const bytes=signingBytes(p),sig=Buffer.from(wrapper.signature,'base64url');
   if(sig.toString('base64url')!==wrapper.signature||!verify(null,bytes,r.key,sig))return null;
   const out={...event,at:row.created_at,source:row.html_url,auth:{method:r.method,keyId:r.keyId,runDigest:p.runDigest,sequence:p.sequence,attestedAt:p.attestedAt,payloadDigest:digest(bytes)}};
   return validateEvent(out)?out:null;
  }catch{return null;}
 }
 return Object.freeze({binding,issues:[issue],parse,belongs:e=>Boolean(e.auth&&records.has(e.lane)&&e.auth.keyId===records.get(e.lane).keyId&&e.auth.method===records.get(e.lane).method&&receiptOK(e.source))});
}
