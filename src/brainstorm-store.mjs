import {isId,isISO,isRecord} from './model.mjs';
import {participants,validateEvent,parsePublisherEvent,approvedEnrollment,publicBoardEnabled,projectBoard} from './brainstorm-ledger.mjs';
const max=5000;
const keys=Object.keys;
export const emptyBoard=(state='disabled',observedAt=null)=>({schemaVersion:1,state,observedAt,events:[],conflicts:[]});
const allowedState=['disabled','current','partial','unavailable','capacity reached'];
export function validBoard(value){
 return isRecord(value)&&keys(value).every(k=>['schemaVersion','state','observedAt','events','conflicts'].includes(k))&&value.schemaVersion===1&&
 allowedState.includes(value.state)&&(value.observedAt===null||isISO(value.observedAt))&&Array.isArray(value.events)&&value.events.length<=max&&
 value.events.every(validateEvent)&&new Set(value.events.map(e=>e.id)).size===value.events.length&&
 Array.isArray(value.conflicts)&&value.conflicts.length<=max&&value.conflicts.every(isId)&&new Set(value.conflicts).size===value.conflicts.length&&
 value.events.every(e=>!value.conflicts.includes(e.id))&&(value.state!=='disabled'||(!value.events.length&&!value.conflicts.length));
}
export function validEnrollment(enrollment){
 return Array.isArray(enrollment)&&enrollment.length>0&&enrollment.length<=10&&enrollment.every(x=>isRecord(x)&&participants.includes(x.lane)&&
 Number.isSafeInteger(x.publisher)&&x.publisher>0&&Number.isSafeInteger(x.issue)&&x.issue>0)&&
 new Set(enrollment.map(x=>x.lane)).size===enrollment.length&&new Set(enrollment.map(x=>x.publisher)).size===enrollment.length;
}
const belongs=(event,enrollment)=>enrollment.some(x=>x.lane===event.lane&&new RegExp('^https://github\\.com/hdog960/Mythwrought-dev-hq/issues/'+x.issue+'#issuecomment-[1-9][0-9]*$').test(event.source));
const equal=(a,b)=>JSON.stringify(Object.fromEntries(keys(a).sort().map(k=>[k,a[k]])))===JSON.stringify(Object.fromEntries(keys(b).sort().map(k=>[k,b[k]])));
export function mergeBoard(previous,rows,enrollment,observedAt,state='current'){
 if(!validEnrollment(enrollment)||!isISO(observedAt)||!Array.isArray(rows)||!['current','partial','unavailable'].includes(state))throw Error('Invalid board collection boundary');
 const prior=validBoard(previous)?previous:emptyBoard();
 const byId=new Map(prior.events.filter(e=>belongs(e,enrollment)).map(e=>[e.id,e]));
 const conflicts=new Set(prior.conflicts);
 const bySource=new Map([...byId.values()].map(e=>[e.source,e.id]));
 for(const row of rows){
  const next=parsePublisherEvent(row,enrollment);
  if(!next)continue;
  const priorId=bySource.get(next.source);
  if(priorId&&priorId!==next.id){conflicts.add(priorId);conflicts.add(next.id);byId.delete(priorId);byId.delete(next.id);continue;}
  if(conflicts.has(next.id))continue;
  const old=byId.get(next.id);
  if(old&&!equal(old,next)){byId.delete(next.id);conflicts.add(next.id);continue;}
  byId.set(next.id,next);bySource.set(next.source,next.id);
 }
 const events=[...byId.values()].filter(e=>!conflicts.has(e.id)).sort((a,b)=>Date.parse(a.at)-Date.parse(b.at)||a.id.localeCompare(b.id));
 if(events.length>max||conflicts.size>max){
  // Do not silently truncate or erase accepted history. Fail closed until
  // a creator-approved archive boundary can be established.
  return emptyBoard('capacity reached',observedAt);
 }
 return {schemaVersion:1,state,observedAt,events,conflicts:[...conflicts].sort()};
}
export function displayBoard(value){
 return validBoard(value)?projectBoard(value.events):[];
}
export async function collectBrainstorm({previous,pages,observedAt,enrollment=approvedEnrollment,enabled=publicBoardEnabled}){
 if(!enabled||!validEnrollment(enrollment))return emptyBoard();
 const issues=[...new Set(enrollment.map(x=>x.issue))];
 const results=await Promise.allSettled(issues.map(n=>pages('/repos/hdog960/Mythwrought-dev-hq/issues/'+n+'/comments',{maxPages:3})));
 const rows=results.flatMap(r=>r.status==='fulfilled'&&Array.isArray(r.value?.items)?r.value.items:[]);
 const available=results.filter(r=>r.status==='fulfilled'&&Array.isArray(r.value?.items)).length;
 const state=available===0?'unavailable':available!==issues.length||results.some(r=>r.value?.limited)?'partial':'current';
 return mergeBoard(previous,rows,enrollment,observedAt,state);
}
export function proposalDraft(thread,review,now=new Date().toISOString()){
 if(review!=='concept approved'||!thread||!validateEvent(Object.fromEntries(['id','kind','lane','at','thread','source','title','body','category','tags'].map(k=>[k,thread[k]])))||!isISO(now))return null;
 return {schemaVersion:1,type:'creator-roadmap-proposal-draft',thread:thread.id,title:thread.title,category:thread.category,source:thread.source,
  discussion:thread.body,refinements:thread.replies.filter(r=>r.kind==='refinement').map(r=>({body:r.body,source:r.source})),createdAt:now,developmentAuthorized:false};
}
