import {isId,isISO,isRecord} from './model.mjs';
import {participants,validateEvent,parsePublisherEvent,approvedEnrollment,publicBoardEnabled,projectBoard} from './brainstorm-ledger.mjs';
const max=5000;
// Reserve half of the existing 8 MB public snapshot limit for core HQ evidence.
const boardByteLimit=4_000_000;
const byteLength=value=>new TextEncoder().encode(JSON.stringify(value)).byteLength;
const keys=Object.keys;
export const emptyBoard=(state='disabled',observedAt=null)=>({schemaVersion:1,state,observedAt,events:[],conflicts:[]});
const allowedState=['disabled','current','partial','unavailable','capacity reached','enrollment changed'];
const frozen=state=>['capacity reached','enrollment changed'].includes(state);
const bindingKey=enrollment=>JSON.stringify(enrollment.map(({lane,publisher,issue})=>[lane,publisher,issue]).sort((a,b)=>a[0].localeCompare(b[0])));
export function validBoard(value){
 return isRecord(value)&&keys(value).every(k=>['schemaVersion','state','observedAt','events','conflicts','binding'].includes(k))&&value.schemaVersion===1&&
 allowedState.includes(value.state)&&(value.binding===undefined||typeof value.binding==='string'&&value.binding.length<=2000)&&(value.observedAt===null||isISO(value.observedAt))&&Array.isArray(value.events)&&value.events.length<=max&&
 value.events.every(validateEvent)&&new Set(value.events.map(e=>e.id)).size===value.events.length&&
 Array.isArray(value.conflicts)&&value.conflicts.length<=max&&value.conflicts.every(isId)&&new Set(value.conflicts).size===value.conflicts.length&&
 value.events.every(e=>!value.conflicts.includes(e.id))&&(value.state!=='disabled'||(!value.events.length&&!value.conflicts.length));
}
export function validEnrollment(enrollment){
 return Array.isArray(enrollment)&&enrollment.length>0&&enrollment.length<=10&&enrollment.every(x=>isRecord(x)&&participants.includes(x.lane)&&
 Number.isSafeInteger(x.publisher)&&x.publisher>0&&x.publisher!==343768368&&Number.isSafeInteger(x.issue)&&x.issue>0)&&
 new Set(enrollment.map(x=>x.lane)).size===enrollment.length&&new Set(enrollment.map(x=>x.publisher)).size===enrollment.length;
}
const belongs=(event,enrollment)=>enrollment.some(x=>x.lane===event.lane&&new RegExp('^https://github\\.com/hdog960/Mythwrought-dev-hq/issues/'+x.issue+'#issuecomment-[1-9][0-9]*$').test(event.source));
const equal=(a,b)=>JSON.stringify(Object.fromEntries(keys(a).sort().map(k=>[k,a[k]])))===JSON.stringify(Object.fromEntries(keys(b).sort().map(k=>[k,b[k]])));
export function mergeBoard(previous,rows,enrollment,observedAt,state='current',admission=null){
 if((!admission&&!validEnrollment(enrollment))||!isISO(observedAt)||!Array.isArray(rows)||!['current','partial','unavailable'].includes(state))throw Error('Invalid board collection boundary');
 const prior=validBoard(previous)?previous:emptyBoard();
 const binding=admission?.binding??bindingKey(enrollment);
 // Stop admission on reassignment or capacity until an explicitly reviewed
 // archive/migration. Keep earlier public-consented records as history.
 if(frozen(prior.state))return prior;
 if((prior.events.length||prior.conflicts.length)&&prior.binding!==binding)return {...prior,state:'enrollment changed',observedAt};
 const byId=new Map(prior.events.filter(e=>admission?admission.belongs(e):belongs(e,enrollment)).map(e=>[e.id,e]));
 const conflicts=new Set(prior.conflicts);
 const bySource=new Map([...byId.values()].map(e=>[e.source,e.id]));
 for(const row of [...rows].sort((a,b)=>Date.parse(a?.created_at)-Date.parse(b?.created_at)||a?.id-b?.id)){
  const next=admission?admission.parse(row):parsePublisherEvent(row,enrollment);
  if(!next)continue;
  const priorId=bySource.get(next.source);
  if(priorId&&priorId!==next.id){conflicts.add(priorId);conflicts.add(next.id);byId.delete(priorId);byId.delete(next.id);continue;}
  if(conflicts.has(next.id))continue;
  const old=byId.get(next.id);
  // The same valid signed contribution copied to a new owner comment is a replay, not a second vote or a conflicting message.
  if(old?.auth&&next.auth&&old.auth.payloadDigest===next.auth.payloadDigest)continue;
  if(old&&!equal(old,next)){byId.delete(next.id);conflicts.add(next.id);continue;}
  byId.set(next.id,next);bySource.set(next.source,next.id);
 }
 const events=[...byId.values()].filter(e=>!conflicts.has(e.id)).sort((a,b)=>Date.parse(a.at)-Date.parse(b.at)||a.id.localeCompare(b.id));
 const candidate={schemaVersion:1,state,observedAt,events,conflicts:[...conflicts].sort(),binding};
 if(events.length>max||conflicts.size>max||byteLength(candidate)>boardByteLimit){
  // Do not silently truncate or erase accepted history. Fail closed until
  // a creator-approved archive boundary can be established.
  return {...prior,binding,state:'capacity reached',observedAt};
 }
 return candidate;
}
export function displayBoard(value){
 return validBoard(value)?projectBoard(value.events):[];
}
export async function collectBrainstorm({previous,pages,observedAt,enrollment=approvedEnrollment,enabled=publicBoardEnabled,admission=null}){
 if(!enabled||(!admission&&!validEnrollment(enrollment)))return validBoard(previous)&&(previous.events.length||previous.conflicts.length)?{...previous,state:'enrollment changed'}:emptyBoard();
 if(validBoard(previous)){
  if(frozen(previous.state))return previous;
  if((previous.events.length||previous.conflicts.length)&&previous.binding!==(admission?.binding??bindingKey(enrollment)))return {...previous,state:'enrollment changed',observedAt};
 }
 const issues=admission?.issues??[...new Set(enrollment.map(x=>x.issue))];
 const results=await Promise.allSettled(issues.map(n=>pages('/repos/hdog960/Mythwrought-dev-hq/issues/'+n+'/comments',{maxPages:3})));
 const rows=results.flatMap(r=>r.status==='fulfilled'&&Array.isArray(r.value?.items)?r.value.items:[]);
 const available=results.filter(r=>r.status==='fulfilled'&&Array.isArray(r.value?.items)).length;
 const state=available===0?'unavailable':available!==issues.length||results.some(r=>r.value?.limited)?'partial':'current';
 return mergeBoard(previous,rows,enrollment,observedAt,state,admission);
}
export function proposalDraft(thread,review,now=new Date().toISOString()){
 if(review!=='concept approved'||!thread||!validateEvent(Object.fromEntries(['id','kind','lane','at','thread','source','title','body','category','tags'].map(k=>[k,thread[k]])))||!isISO(now))return null;
 return {schemaVersion:1,type:'creator-roadmap-proposal-draft',thread:thread.id,title:thread.title,category:thread.category,source:thread.source,
  discussion:thread.body,refinements:thread.replies.filter(r=>r.kind==='refinement').map(r=>({body:r.body,source:r.source})),createdAt:now,developmentAuthorized:false};
}

// Creator review is bound to both immutable ID and source; an old approval
// must not attach to an unrelated reused ID. Legacy string reviews are safe
// to re-review, not to promote automatically.
export function reviewFor(reviews,thread){
 const record=Object.hasOwn(reviews??{},thread.id)?reviews[thread.id]:null;
 return record?.source===thread.source&&['unreviewed','saved','further discussion','concept approved','archived'].includes(record.state)?record.state:'unreviewed';
}
export function canExportProposal(board,now=Date.now()){
 const age=now-Date.parse(board?.observedAt);
 return validBoard(board)&&board.state==='current'&&age>=0&&age<=30*60_000;
}
// Source validation is separate from the authorization to publish. A stale or
// tampered local snapshot cannot accidentally export a populated disabled board.
export function publicBoardSafe(board,enabled=publicBoardEnabled){
 if(board==null)return true; // backwards-compatible snapshots
 if(!validBoard(board)||byteLength(board)>boardByteLimit)return false;
 if(!enabled)return board.state==='disabled'&&!board.events.length&&!board.conflicts.length&&board.binding===undefined;
 return board.events.every(e=>/^https:\/\/github\.com\/hdog960\/Mythwrought-dev-hq\/issues\/[1-9]\d*#issuecomment-[1-9]\d*$/.test(e.source));
}
// Re-approval is required after a refinement changes what would be exported.
export function reviewVersion(thread){
 return JSON.stringify([thread.id,thread.source,thread.title,thread.body,thread.category,thread.replies.filter(r=>r.kind==='refinement').map(r=>[r.id,r.source,r.body])]);
}
export function approvedForExport(reviews,thread){
 return reviewFor(reviews,thread)==='concept approved'&&reviews[thread.id]?.version===reviewVersion(thread);
}
