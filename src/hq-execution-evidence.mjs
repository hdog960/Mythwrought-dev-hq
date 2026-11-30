// Pure evidence reconciliation. Caller supplies sanitized observations, never scheduler IDs.
const validSource=s=>typeof s==='string'&&/^https:\/\/github\.com\/hdog960\/Mythwrought-dev-hq\/issues\/7#issuecomment-\d+$/.test(s);
const ts=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/.test(s)?Date.parse(s):NaN;
export function reconcileExecutionEvidence(records,{now=Date.now(),maxAgeMs=86400000}={}){
 if(!Array.isArray(records)||!Number.isFinite(now)||!Number.isFinite(maxAgeMs)||maxAgeMs<=0)throw new TypeError('Invalid evidence input');
 const rows=records.filter(r=>r&&validSource(r.source)&&Number.isFinite(ts(r.observedAt))&&ts(r.observedAt)<=now).sort((a,b)=>ts(b.observedAt)-ts(a.observedAt));
 const r=rows[0];
 if(!r)return {state:'unknown',reason:'no-valid-observation'};
 const fields=['status','provenance','resultMatched','resultAvailable','truncated','failure','requiresAction','source','completedAt'];
 if(rows.some(x=>ts(x.observedAt)===ts(r.observedAt)&&fields.some(k=>x[k]!==r[k])))return {state:'unknown',reason:'conflicting-observations'};
 const out={source:r.source,observedAt:r.observedAt,provenance:['scheduler-observed','reported','fixture'].includes(r.provenance)?r.provenance:'unknown',delivery:'unknown'};
 const result=(state,reason)=>({...out,state,reason});
 if(now-ts(r.observedAt)>=maxAgeMs)return result('stale','expired-observation');
 if(r.provenance!=='scheduler-observed')return result('unknown','not-direct-observation');
 if(r.status==='failed')return result('failed','recorded-failure');
 if(r.status==='in_progress')return result('in_progress','recorded-in-progress');
 if(r.status==='no_update')return result('no_update','recorded-no-update');
 if(r.status!=='completed')return result('unknown','unknown-status');
 if(!Number.isFinite(ts(r.completedAt))||ts(r.completedAt)>ts(r.observedAt))return result('unknown','invalid-completion-time');
 if(r.resultAvailable!==true)return result('completed-metadata-only','result-unavailable');
 if(r.resultMatched!==true)return result('completed-metadata-only','result-mismatch');
 if(r.truncated!==false||r.failure!==false||r.requiresAction!==false)return result('completed-metadata-only','result-not-clean');
 return result('completed-result-matched','clean-matched-result');
}
