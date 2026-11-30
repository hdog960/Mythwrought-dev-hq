import { businessSlots, businessRosterSource, businessObservedAt } from './business-slots.mjs';
export const operationalRoles = Object.freeze([
 ...businessSlots.map(s=>Object.freeze({id:s.id,name:s.lastRole,workspace:'business',lifecycle:'retired',legacyLane:s.legacyLane,polish:s.polish,historicalMinute:s.minute,historicalSource:businessRosterSource,historicalObservedAt:businessObservedAt})),
 ...[['personal-hq-lead','Personal HQ Lead','personal',0],['business-hq-liaison','Business HQ Liaison','business',15],['personal-hq-review','Personal HQ Review','personal',30],['business-hq-reconciliation','Business HQ Reconciliation','business',45]].map(([id,name,workspace,minute])=>Object.freeze({id,name,workspace,minute,lifecycle:'configured'})),
 ...[4,12,19,23,27,34,42,55].map((minute,i)=>Object.freeze({id:'brainstorm-planned-'+(i+1),name:'Prospective brainstorm '+(i+1),workspace:'business',minute,lifecycle:'planned'}))
]);
// Match the B2 public evidence envelope; caller provenance is not authentication.
const sourceOK=s=>typeof s==='string'&&/^https:\/\/github\.com\/hdog960\/Mythwrought-dev-hq\/issues\/7#issuecomment-[1-9]\d*$/.test(s);
const provenances=new Set(['reported','scheduler-observed','fixture']);
const statuses=new Set(['completed','failed','in_progress','no_update']);
function time(s){
 if(typeof s!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?Z$/.test(s))return NaN;
 const n=Date.parse(s);
 const canonical=s.replace(/(?:\.(\d{1,3}))?Z$/,(_,f)=>'.'+(f??'').padEnd(3,'0')+'Z');
 return Number.isFinite(n)&&new Date(n).toISOString()===canonical?n:NaN;
}
const validRow=o=>o!==null&&typeof o==='object'&&!Array.isArray(o);
const same=(a,b)=>['enabled','execution','provenance','source'].every(k=>a[k]===b[k]);
export function buildOperationalRoster({observations=[],now=Date.now(),maxAgeMs=86400000}={}){
 if(!Number.isFinite(now)||!Number.isFinite(maxAgeMs)||maxAgeMs<=0)throw new RangeError('Invalid freshness bounds');
 if(!Array.isArray(observations))throw new TypeError('Observations must be an array');
 return operationalRoles.map(role=>{
 const candidates=observations.filter(o=>validRow(o)&&o.id===role.id&&sourceOK(o.source)&&provenances.has(o.provenance));
 const invalidTime=candidates.some(o=>!Number.isFinite(time(o.observedAt))||time(o.observedAt)>now);
 candidates.sort((a,b)=>time(b.observedAt)-time(a.observedAt));
 const o=invalidTime?null:candidates[0];
 const conflict=!!o&&candidates.some(c=>time(c.observedAt)===time(o.observedAt)&&!same(c,o));
 const e=conflict?null:o;
 const freshness=!e?'unknown':now-time(e.observedAt)>=maxAgeMs?'stale':'fresh';
 const current=role.lifecycle==='configured'&&freshness==='fresh';
 const recordedEnabled=e&&e.provenance!=='fixture'&&typeof e.enabled==='boolean'?e.enabled:null;
 const recordedStatus=e?.provenance==='scheduler-observed'&&statuses.has(e.execution)?e.execution:'unknown';
 const enabled=current?recordedEnabled:null;
 const execution=current?recordedStatus:'unknown';
 const reason=invalidTime?'invalid-observation-time':conflict?'conflicting-observations':!e?'no-valid-observation':freshness==='stale'?'expired-observation':role.lifecycle!=='configured'?'ineligible-role':e.provenance==='fixture'?'fixture-only':e.provenance==='reported'?'reported-only':'scheduler-metadata-only';
 return {...role,enabled,configurationState:enabled===null?'unknown':enabled?'enabled':'disabled',execution,recordedEnabled,recordedStatus,freshness,observationFreshness:freshness,provenance:e?.provenance??'unknown',source:e?.source??null,observedAt:e?new Date(time(e.observedAt)).toISOString():null,conflict,reason,delivery:'unknown'};
 });
}
