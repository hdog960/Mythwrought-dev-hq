import { businessSlots } from './business-slots.mjs';
export const operationalRoles = Object.freeze([
 ...businessSlots.map(s=>Object.freeze({id:s.id,name:s.lastRole,workspace:'business',lifecycle:'retired',legacyLane:s.legacyLane,polish:s.polish,historicalMinute:s.minute})),
 ...[['personal-hq-lead','Personal HQ Lead','personal',0],['business-hq-liaison','Business HQ Liaison','business',15],['personal-hq-review','Personal HQ Review','personal',30],['business-hq-reconciliation','Business HQ Reconciliation','business',45]].map(([id,name,workspace,minute])=>Object.freeze({id,name,workspace,minute,lifecycle:'configured'})),
 ...[4,12,19,23,27,34,42,55].map((minute,i)=>Object.freeze({id:'brainstorm-planned-'+(i+1),name:'Prospective brainstorm '+(i+1),workspace:'business',minute,lifecycle:'planned'}))
]);
const sourceOK=s=>typeof s==='string'&&/^https:\/\/github\.com\/hdog960\/(?:Mythwrought-dev-hq|Mythwrought)\/issues\/\d+#issuecomment-\d+$/.test(s);
const time=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/.test(s)?Date.parse(s):NaN;
export function buildOperationalRoster({observations=[],now=Date.now(),maxAgeMs=86400000}={}){
 if(!Number.isFinite(now)||!Number.isFinite(maxAgeMs)||maxAgeMs<=0)throw new RangeError('Invalid freshness bounds');
 if(!Array.isArray(observations))throw new TypeError('Observations must be an array');
 return operationalRoles.map(role=>{
 const candidates=observations.filter(o=>o?.id===role.id&&sourceOK(o.source)&&['reported','scheduler-observed','fixture'].includes(o.provenance)&&Number.isFinite(time(o.observedAt))&&time(o.observedAt)<=now).sort((a,b)=>time(b.observedAt)-time(a.observedAt));
 const o=candidates[0];
 const conflict=!!o&&candidates.some(c=>time(c.observedAt)===time(o.observedAt)&&(c.enabled!==o.enabled||c.execution!==o.execution||c.provenance!==o.provenance||c.source!==o.source));
 const e=conflict?null:o;
 const freshness=!e?'unknown':now-time(e.observedAt)>=maxAgeMs?'stale':'fresh';
 const current=role.lifecycle==='configured'&&freshness==='fresh';
 return {...role,enabled:current&&e.provenance!=='fixture'&&typeof e.enabled==='boolean'?e.enabled:null,execution:current&&e.provenance==='scheduler-observed'&&['completed','failed','in_progress','no_update'].includes(e.execution)?e.execution:'unknown',freshness,provenance:e?.provenance??'unknown',source:e?.source??null,observedAt:e?.observedAt??null,conflict};
 });
}
