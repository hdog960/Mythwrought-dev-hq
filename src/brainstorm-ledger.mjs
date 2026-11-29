import { isId,isISO,isRecord,sourceLink } from './model.mjs';
import { publicText } from './report-contract.mjs';

// The ten existing Business automation slots; no private scheduler IDs.
// Logical lane validation is NOT independent authentication of an author.
import {slotIds,historicalLaneIds,slotForLane} from './business-slots.mjs';
export const participants=slotIds;
export const categories=Object.freeze(['World & Exploration','Progression & Crafting','Combat & Skills','Creatures & Ecology','Dungeons & Discovery','Magic & Lore','Quality of Life','Other']);
const kinds=['thread','reply','vote','refinement'];
const content=(v,max)=>typeof v==='string'&&publicText(v,max)!==null;
const base=['id','kind','lane','at','thread','source','auth'];
const hex64=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
function validAuth(v){return isRecord(v)&&Object.keys(v).length===6&&['isolated-lane','trusted-relay'].includes(v.method)&&isId(v.keyId)&&hex64(v.runDigest)&&hex64(v.payloadDigest)&&Number.isSafeInteger(v.sequence)&&v.sequence>=0&&isISO(v.attestedAt);}
const fields={thread:[...base,'title','body','category','tags'],reply:[...base,'parent','body'],refinement:[...base,'parent','body'],vote:[...base,'stance']};
export function validateEvent(e){
 if(!isRecord(e)||!kinds.includes(e.kind)||!Object.keys(e).every(k=>fields[e.kind].includes(k))||
 !isId(e.id)||![...participants,...historicalLaneIds].includes(e.lane)||!isISO(e.at)||!isId(e.thread)||
 (Object.hasOwn(e,'auth')&&(!participants.includes(e.lane)||!validAuth(e.auth)))||
 !sourceLink(e.source)||!e.source.startsWith('https://github.com/hdog960/Mythwrought-dev-hq/'))return false;
 if(e.kind==='thread')return e.id===e.thread&&content(e.title,120)&&content(e.body,3000)&&categories.includes(e.category)&&
  Array.isArray(e.tags)&&e.tags.length<=8&&e.tags.every(t=>content(t,40));
 if(e.kind==='reply'||e.kind==='refinement')return isId(e.parent)&&content(e.body,3000);
 return ['support','concern','neutral'].includes(e.stance);
}
export function projectBoard(events){
 if(!Array.isArray(events)||events.length>5000)throw Error('Invalid board ledger');
 const groups=new Map(), conflicts=new Set();
 for(const e of events){if(!validateEvent(e))continue;const old=groups.get(e.id);
  if(old&&JSON.stringify(old)!==JSON.stringify(e))conflicts.add(e.id);else groups.set(e.id,e);}
 const ordered=[...groups.values()].filter(e=>!conflicts.has(e.id)).sort((a,b)=>Date.parse(a.at)-Date.parse(b.at)||a.id.localeCompare(b.id));
 const threads=new Map(), replies=new Map();
 for(const e of ordered)if(e.kind==='thread')threads.set(e.id,{...e,replies:[],votes:new Map(),lastAt:e.at});
 for(const e of ordered){const t=threads.get(e.thread);
  if(!t||e.kind==='thread'||Date.parse(e.at)<Date.parse(t.at))continue;
  if(e.kind==='reply'||e.kind==='refinement'){
   const parent=replies.get(e.parent);
   if(e.parent!==t.id&&(!parent||parent.thread!==t.id||Date.parse(parent.at)>Date.parse(e.at)))continue;
   replies.set(e.id,e);t.replies.push(e);
  }else t.votes.set(slotForLane(e.lane),e);
  if(Date.parse(e.at)>Date.parse(t.lastAt))t.lastAt=e.at;
 }
 return [...threads.values()].map(t=>({...t,votes:[...t.votes.values()],support:[...t.votes.values()].filter(v=>v.stance==='support').length,
 concern:[...t.votes.values()].filter(v=>v.stance==='concern').length})).sort((a,b)=>Date.parse(b.lastAt)-Date.parse(a.lastAt));
}
// Empty initial repository-owned ledger; no fabricated developer messages.
// A future authenticated transport must supply immutable, consented events.
export const boardEvents=Object.freeze([]);

// Read-only enrollment contract. Distinct public identities must be explicitly
// approved by the creator; a shared owner login is not ten authenticated lanes.
export const approvedEnrollment=Object.freeze([]);
// Explicit creator approval of a PUBLIC export is independently required.
// Do not turn this on merely because a publisher can authenticate.
export const publicBoardEnabled=false;
export function parsePublisherEvent(row,enrollment=approvedEnrollment){
 if(!isRecord(row)||row.user?.id===343768368||!Number.isSafeInteger(row.id)||row.id<=0||
  !isISO(row.created_at)||row.created_at!==row.updated_at||
  typeof row.body!=='string'||new TextEncoder().encode(row.body).length>12000)return null;
 const records=enrollment.filter(x=>isRecord(x)&&participants.includes(x.lane)&&Number.isSafeInteger(x.publisher)&&x.publisher>0&&Number.isSafeInteger(x.issue)&&x.issue>0);
 const candidates=records.filter(x=>x.publisher===row.user?.id&&row.issue_url==='https://api.github.com/repos/hdog960/Mythwrought-dev-hq/issues/'+x.issue);
 if(candidates.length!==1||records.filter(x=>x.publisher===candidates[0].publisher).length!==1||
  records.filter(x=>x.lane===candidates[0].lane).length!==1)return null;
 const binding=candidates[0];
 const source='https://github.com/hdog960/Mythwrought-dev-hq/issues/'+binding.issue+'#issuecomment-'+row.id;
 if(row.html_url!==source)return null;
 const match=[...row.body.matchAll(/^<!-- mythwrought-brainstorm:v1 -->\r?\n```json\r?\n([\s\S]*?)\r?\n```$/gm)];
 if(match.length!==1)return null;
 let value;try{value=JSON.parse(match[0][1]);}catch{return null;}
 if(!isRecord(value)||value.publish!==true||value.lane!==binding.lane||
  Object.hasOwn(value,'source')||Object.hasOwn(value,'at')||Object.hasOwn(value,'auth'))return null;
 const {publish,...rest}=value;
 const event={...rest,at:row.created_at,source};
 return validateEvent(event)?event:null;
}
export function activitySummary(threads,now=Date.now(),days=7){
 if(!Number.isFinite(now)||![1,7].includes(days))throw Error('Invalid summary window');
 const from=now-days*86400000;
 const recent=at=>Date.parse(at)>=from&&Date.parse(at)<=now;
 const active=threads.filter(t=>recent(t.at)||t.replies.some(r=>recent(r.at))||t.votes.some(v=>recent(v.at)));
 const replies=active.flatMap(t=>t.replies.filter(r=>recent(r.at)));
 return {days,newThreads:active.filter(t=>recent(t.at)).length,replies:replies.filter(r=>r.kind==='reply').length,
  refinements:replies.filter(r=>r.kind==='refinement').length,activeThreads:active.length,
  top:active.slice().sort((a,b)=>b.support-a.support||a.concern-b.concern||Date.parse(b.lastAt)-Date.parse(a.lastAt)).slice(0,5)};
}
