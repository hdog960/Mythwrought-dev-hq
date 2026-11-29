import { isId,isISO,isRecord,sourceLink } from './model.mjs';
import { publicText } from './report-contract.mjs';

// The ten existing Business automation slots; no private scheduler IDs.
// Logical lane validation is NOT independent authentication of an author.
export const participants=Object.freeze(['water-engine','lava-physics','acid-physics','amber-sap-physics','liquid-resonance-physics','water-world','lava-world','acid-world','amber-sap-world','liquid-resonance-world']);
export const categories=Object.freeze(['World & Exploration','Progression & Crafting','Combat & Skills','Creatures & Ecology','Dungeons & Discovery','Magic & Lore','Quality of Life','Other']);
const kinds=['thread','reply','vote'];
const content=(v,max)=>typeof v==='string'&&publicText(v,max)!==null;
const base=['id','kind','lane','at','thread','source'];
const fields={thread:[...base,'title','body','category','tags'],reply:[...base,'parent','body'],vote:[...base,'stance']};
export function validateEvent(e){
 if(!isRecord(e)||!kinds.includes(e.kind)||!Object.keys(e).every(k=>fields[e.kind].includes(k))||
 !isId(e.id)||!participants.includes(e.lane)||!isISO(e.at)||!isId(e.thread)||
 !sourceLink(e.source)||!e.source.startsWith('https://github.com/hdog960/Mythwrought-dev-hq/'))return false;
 if(e.kind==='thread')return e.id===e.thread&&content(e.title,120)&&content(e.body,3000)&&categories.includes(e.category)&&
  Array.isArray(e.tags)&&e.tags.length<=8&&e.tags.every(t=>content(t,40));
 if(e.kind==='reply')return isId(e.parent)&&content(e.body,3000);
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
  if(e.kind==='reply'){
   const parent=replies.get(e.parent);
   if(e.parent!==t.id&&(!parent||parent.thread!==t.id||Date.parse(parent.at)>Date.parse(e.at)))continue;
   replies.set(e.id,e);t.replies.push(e);
  }else t.votes.set(e.lane,e);
  if(Date.parse(e.at)>Date.parse(t.lastAt))t.lastAt=e.at;
 }
 return [...threads.values()].map(t=>({...t,votes:[...t.votes.values()],support:[...t.votes.values()].filter(v=>v.stance==='support').length,
 concern:[...t.votes.values()].filter(v=>v.stance==='concern').length})).sort((a,b)=>Date.parse(b.lastAt)-Date.parse(a.lastAt));
}
// Empty initial repository-owned ledger; no fabricated developer messages.
// A future authenticated transport must supply immutable, consented events.
export const boardEvents=Object.freeze([]);
