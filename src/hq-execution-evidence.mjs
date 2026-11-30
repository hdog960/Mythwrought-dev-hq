// Pure reconciliation of sanitized observations; provenance is a caller claim, not authentication.
const validSource = s => typeof s === 'string' && /^https:\/\/github\.com\/hdog960\/Mythwrought-dev-hq\/issues\/7#issuecomment-[1-9]\d*$/.test(s);
const roleIds = new Set(['personal-hq-lead', 'business-hq-liaison', 'personal-hq-review', 'business-hq-reconciliation']);
const statuses = new Set(['completed', 'failed', 'in_progress', 'no_update']);
const provenance = new Set(['scheduler-observed', 'reported', 'fixture']);
// Producers must normalize UTC observations to millisecond precision before publication.
function ts(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?Z$/.test(s)) return NaN;
  const n = Date.parse(s);
  if (!Number.isFinite(n)) return NaN;
  const canonical = s.replace(/(?:\.(\d{1,3}))?Z$/, (_, f) => '.' + (f ?? '').padEnd(3, '0') + 'Z');
  return new Date(n).toISOString() === canonical ? n : NaN;
}
const unknown = reason => ({state:'unknown', reason, delivery:'unknown'});
const isRow = r => r !== null && typeof r === 'object' && !Array.isArray(r);
const fields = ['status','provenance','resultMatched','resultAvailable','truncated','failure','requiresAction','source'];
function same(a,b) {
  return fields.every(k => a[k] === b[k]) && (a.completedAt === b.completedAt ||
    (Number.isFinite(ts(a.completedAt)) && ts(a.completedAt) === ts(b.completedAt)));
}
function validate(records, now, maxAgeMs) {
  if (!Array.isArray(records) || !Number.isFinite(now) || !Number.isFinite(maxAgeMs) || maxAgeMs <= 0) throw new TypeError('Invalid evidence input');
}
function reconcile(rows, now, maxAgeMs) {
  const candidates = rows.filter(r => isRow(r) && validSource(r.source));
  if (candidates.some(r => !Number.isFinite(ts(r.observedAt)) || ts(r.observedAt) > now)) return unknown('invalid-observation-time');
  candidates.sort((a,b) => ts(b.observedAt) - ts(a.observedAt));
  const r = candidates[0];
  if (!r) return unknown('no-valid-observation');
  if (candidates.some(x => ts(x.observedAt) === ts(r.observedAt) && !same(x,r))) return unknown('conflicting-observations');
  const observed = ts(r.observedAt);
  const completed = ts(r.completedAt);
  const out = {source:r.source, observedAt:new Date(observed).toISOString(),
    provenance:provenance.has(r.provenance) ? r.provenance : 'unknown', delivery:'unknown',
    recordedStatus:statuses.has(r.status) ? r.status : 'unknown',
    observationFreshness:now-observed >= maxAgeMs ? 'stale' : 'fresh',
    completedAt:Number.isFinite(completed) && completed <= observed ? new Date(completed).toISOString() : null,
    completionFreshness:Number.isFinite(completed) && completed <= observed ? (now-completed >= maxAgeMs ? 'stale' : 'fresh') : 'unknown'};
  const result = (state,reason) => ({...out,state,reason});
  if (out.observationFreshness === 'stale') return result('stale','expired-observation');
  if (r.provenance !== 'scheduler-observed') return result('unknown','not-direct-observation');
  if (r.status === 'failed') return result('failed','recorded-failure');
  if (r.status === 'in_progress') return result('in_progress','recorded-in-progress');
  if (r.status === 'no_update') return result('no_update','recorded-no-update');
  if (r.status !== 'completed') return result('unknown','unknown-status');
  if (!out.completedAt) return result('unknown','invalid-completion-time');
  if (out.completionFreshness === 'stale') return result('stale','expired-completion');
  if (r.requiresAction === true) return result('completed-metadata-only','action-required');
  if (r.failure === true) return result('completed-metadata-only','result-failure');
  if (r.truncated === true) return result('completed-metadata-only','result-truncated');
  if (r.resultAvailable !== true) return result('completed-metadata-only','result-unavailable');
  if (r.resultMatched !== true) return result('completed-metadata-only','result-mismatch');
  if (r.truncated !== false || r.failure !== false || r.requiresAction !== false) return result('completed-metadata-only','result-not-clean');
  return result('completed-result-matched','clean-matched-result');
}
// Legacy API is for a single pre-scoped role and rejects role-tagged inputs.
export function reconcileExecutionEvidence(records,{now=Date.now(),maxAgeMs=86400000}={}) {
  validate(records,now,maxAgeMs);
  if (records.some(r => isRow(r) && Object.hasOwn(r,'id'))) return unknown('role-scope-required');
  return reconcile(records,now,maxAgeMs);
}
// B1's public role key is `id`. Retired/planned keys cannot yield active execution evidence.
export function reconcileRoleExecutionEvidence(id,records,{now=Date.now(),maxAgeMs=86400000}={}) {
  validate(records,now,maxAgeMs);
  if (!roleIds.has(id)) return unknown('ineligible-role');
  return {id,...reconcile(records.filter(r => isRow(r) && r.id === id),now,maxAgeMs)};
}
