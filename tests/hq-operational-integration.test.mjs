// Candidate acceptance: supply exact checkout paths; absent candidates are explicit skips.
// HQ_P1_APP, HQ_BASE_APP, HQ_B1_MODULE, HQ_B2_MODULE are local file paths.
// All injected observations are FIXTURES, never live scheduler evidence.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const env=process.env;
const load=key=>import(pathToFileURL(resolve(env[key])).href);
const now=Date.parse('2026-11-30T01:30:00Z');
const fixture={id:'personal-hq-review',source:'https://github.com/hdog960/Mythwrought-dev-hq/issues/7#issuecomment-7293488309',observedAt:'2026-11-30T01:00:00Z',completedAt:'2026-11-30T00:59:00Z',enabled:true,execution:'completed',status:'completed',provenance:'fixture',resultAvailable:true,resultMatched:true,truncated:false,failure:false,requiresAction:false};
test('P1 static candidate: separate route and explicit unavailable state',{skip:!env.HQ_P1_APP},async()=>{
 const src=await readFile(env.HQ_P1_APP,'utf8');
 assert.match(src,/\['hq-operations',\s*'HQ operations'/);
 assert.match(src,/sub === 'hq-operations'\) content = hqOperationsPage\(\)/);
 const page=src.slice(src.indexOf('function hqOperationsPage()'),src.indexOf('function moreIndex()'));
 for(const label of ['Operational evidence unavailable','No live execution','Configured','Observed','Planned','Retired','Unknown','Stale','#553','distinct workstreams','same-ID repairs','production qualification','explicit provenance','ingestion disabled','Eight brainstorming roles remain inactive']) assert.ok(page.includes(label),label);
 assert.doesNotMatch(page,/buildOperationalRoster\(|snapshot\s*=/);
});
test('P1 static candidate: legacy source unchanged outside owned route additions',{skip:!env.HQ_P1_APP||!env.HQ_BASE_APP},async()=>{
 const [candidate,base]=await Promise.all([readFile(env.HQ_P1_APP,'utf8'),readFile(env.HQ_BASE_APP,'utf8')]);
 const restored=candidate.replace(/^.*\['hq-operations', 'HQ operations'.*\n/m,'').replace(/function hqOperationsPage\(\) \{[\s\S]*?\n\}\n\n/,'').replace(/  if \(route === 'more' && sub === 'hq-operations'\) content = hqOperationsPage\(\);\n  else if/,'  if');
 assert.equal(restored,base);
});
test('B1 fixture: operational roles are not game assignments or active task counts',{skip:!env.HQ_B1_MODULE},async()=>{
 const {buildOperationalRoster}=await load('HQ_B1_MODULE');
 const rows=buildOperationalRoster({now,observations:[fixture]});
 assert.equal(new Set(rows.map(r=>r.id)).size,22);
 for(const [kind,count] of [['configured',4],['retired',10],['planned',8]]) assert.equal(rows.filter(r=>r.lifecycle===kind).length,count);
 assert.ok(rows.every(r=>r.enabled===null&&r.execution==='unknown'));
 const row=rows.find(r=>r.id===fixture.id);
 assert.equal(row.provenance,'fixture');assert.equal(row.reason,'fixture-only');
 assert.ok(rows.filter(r=>r.lifecycle==='retired').every(r=>r.historicalSource));
});
test('B1/B2 synthetic scheduler-shaped fixture: metadata is not matched result or delivery',{skip:!env.HQ_B1_MODULE||!env.HQ_B2_MODULE},async()=>{
 const {buildOperationalRoster}=await load('HQ_B1_MODULE');
 const {reconcileRoleExecutionEvidence}=await load('HQ_B2_MODULE');
 const synthetic={...fixture,provenance:'scheduler-observed',requiresAction:true};
 const row=buildOperationalRoster({now,observations:[synthetic]}).find(r=>r.id===fixture.id);
 const result=reconcileRoleExecutionEvidence(fixture.id,[synthetic],{now});
 assert.equal(row.execution,'completed');assert.equal(result.state,'completed-metadata-only');
 assert.equal(result.reason,'action-required');assert.equal(row.delivery,'unknown');assert.equal(result.delivery,'unknown');
 assert.equal(reconcileRoleExecutionEvidence(fixture.id,[fixture],{now}).state,'unknown');
 assert.equal(reconcileRoleExecutionEvidence(fixture.id,[{...synthetic,id:'business-hq-liaison'}],{now}).state,'unknown');
 const stale=buildOperationalRoster({now,maxAgeMs:1800000,observations:[synthetic]}).find(r=>r.id===fixture.id);
 assert.equal(stale.freshness,'stale');assert.equal(stale.execution,'unknown');assert.equal(stale.recordedStatus,'completed');
 assert.equal(reconcileRoleExecutionEvidence(fixture.id,[synthetic],{now,maxAgeMs:1800000}).state,'stale');
});
