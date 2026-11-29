import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registry} from '../config/sources.mjs';
import {liveReportSources} from '../src/live-report-sources.mjs';
import {projectLiveComments,liveReportHistory,liveReadinessEvidence,liveCheckpoint} from '../src/live-reports.mjs';
import {readLiveAssignments} from '../src/live-github.mjs';
const t='2026-11-29T02:00:00Z', now=Date.parse(t), head='a'.repeat(40);
const d=liveReportSources.find(x=>x.id==='gameplay');
const source='https://github.com/hdog960/Mythwrought/issues/538#issuecomment-1';
const payload={schemaVersion:1,publish:true,reportId:'live-r1',developerId:d.id,assignmentId:d.assignmentId,category:d.category,sessionId:'s1',reportedAt:t,repository:d.repository,branch:d.branch,commit:head,pull:543,outcome:'development',execution:{state:'complete',observedAt:t,evidence:source,readyToContinue:true},blockers:[],nextObjective:'Next authorized work',continuation:'Continue from exact HEAD'};
const body='<!-- mythwrought-hq-report:v1 -->\n```json\n'+JSON.stringify(payload)+'\n```';
const row={id:1,issue_url:'https://api.github.com/repos/hdog960/Mythwrought/issues/538',html_url:source,user:{id:343768368},author_association:'OWNER',created_at:t,updated_at:t,body};
const developer={...d,head,reportFeedState:'ok'};
const snapshot={developers:[developer],reports:[]};
const projected=()=>projectLiveComments([row]);
const live=()=>({reports:{state:'ok',observedAt:t,rows:projected()},pulls:{state:'ok',observedAt:t,rows:[{number:543,branch:d.branch,head}]}});
test('public enrollment matches collector authority and only projects approved public identities',()=>{
 const expected=registry.filter(d=>!d.historical&&d.repository==='hdog960/Mythwrought'&&d.branch&&d.reportSources.length).map(d=>({id:d.id,assignmentId:d.assignmentId,category:d.category,repository:d.repository,branch:d.branch,pr:d.pr,reportSources:d.reportSources.map(s=>({repository:s.repository,number:s.number,publishers:s.publishers}))}));
 assert.deepEqual(liveReportSources,expected);
});
test('authenticated report is admitted only for a live exact branch head; unsafe comments do not unlock',()=>{
 assert.equal(projected().length,1);
 const r=projected()[0].report;
 assert.equal(r.provenance,'live-registered-public-comment');
 assert.equal(liveReportHistory(snapshot,live(),now).length,1);
 assert.equal(liveReadinessEvidence(developer,r,live(),now),true);
 assert.equal(liveReadinessEvidence(developer,r,live(),now+300001),false);
 assert.equal(liveReportHistory(snapshot,{...live(),pulls:{state:'ok',observedAt:t,rows:[]}},now).length,0);
 for(const patch of [{user:{id:1}},{author_association:'MEMBER'},{updated_at:'2026-11-29T02:01:00Z'},{html_url:'https://example.com/'},{issue_url:'https://api.github.com/repos/hdog960/Mythwrought/issues/541'}])assert.equal(projectLiveComments([{...row,...patch}]).length,0);
 const checkpoint=projectLiveComments([{...row,body:'Session 3 checkpoint exact HEAD '+head}])[0];
 assert.equal(checkpoint.kind,'checkpoint');
 const v=live();v.reports.rows.push({...checkpoint,observedAt:'2026-11-29T02:01:00Z'});
 assert.equal(liveCheckpoint(developer,v,now).exactLiveHead,true);
 assert.equal(liveReadinessEvidence(developer,r,v,now),false);
});
test('report-first alternating poll never makes more than two API calls per cycle',async()=>{
 const calls=[];
 const fetcher=async url=>{calls.push(url);return Response.json(url.includes('/actions/runs')?{workflow_runs:[]}:url.includes('/issues/comments')?[row]:[]);};
 const one=await readLiveAssignments({fetcher,now:()=>now,reportPolling:true});
 const two=await readLiveAssignments({fetcher,now:()=>now+120000,reportPolling:true,previous:one});
 assert.equal(calls.length,4);
 assert.match(calls[0],/issues\/comments/);assert.match(calls[1],/pulls/);
 assert.match(calls[2],/issues\/comments/);assert.match(calls[3],/actions\/runs/);
 assert.equal(two.reports.rows[0].kind,'report');assert.equal(Date.parse(two.pulls.observedAt),Date.parse(t));
});

import {projectBranchRefs,observedAssignmentHead} from '../src/live-heads.mjs';
import {roadmapCompletion} from '../src/hq-progress.mjs';
test('branch-only refs are allowlisted and PR conflicts fail closed',()=>{
 const builder=liveReportSources.find(x=>x.id==='builder');
 const rows=projectBranchRefs([{ref:'refs/heads/'+builder.branch,object:{type:'commit',sha:head}},{ref:'refs/heads/unrelated-private-lane',object:{type:'commit',sha:head}}]);
 assert.deepEqual(rows,[{branch:builder.branch,head}]);
 const refs={state:'ok',observedAt:t,rows};
 assert.equal(observedAssignmentHead(builder,{refs},now).head,head);
 assert.equal(observedAssignmentHead(builder,{refs},now+420001),null);
 assert.equal(observedAssignmentHead(developer,{...live(),refs:{...refs,rows:[{branch:d.branch,head:'b'.repeat(40)}]}},now),null);
 assert.equal(projectBranchRefs([{ref:'refs/heads/'+builder.branch,object:{type:'commit',sha:head}},{ref:'refs/heads/'+builder.branch,object:{type:'commit',sha:'b'.repeat(40)}}]).length,0);
});
test('actual legacy checkpoint formats produce scoped evidence, never readiness',()=>{
 const builder=liveReportSources.find(x=>x.id==='builder');
 const b={...row,issue_url:'https://api.github.com/repos/hdog960/Mythwrought/issues/507',html_url:'https://github.com/hdog960/Mythwrought/issues/507#issuecomment-1',
 body:'MASTER BUILDER DEV / Personal SESSION 25 — source batch. Candidate qualification before expected-head nonforce promotion '+('b'.repeat(40))+' → '+head+' tree '+('c'.repeat(40))+'. 3B245/360 authored,barracks50/60,small20/20. Historical acceptance unchanged.'};
 const cp=projectLiveComments([b])[0];
 assert.equal(cp.kind,'checkpoint');assert.equal(cp.head,head);
 const v={reports:{state:'ok',observedAt:t,rows:[cp]},refs:{state:'ok',observedAt:t,rows:[{branch:builder.branch,head}]}};
 const proof=liveCheckpoint(builder,v,now);
 assert.equal(proof.exactLiveHead,true);
 const value=roadmapCompletion([],builder,head,proof);
 assert.equal(value.percent,null);assert.match(value.detail,/245\/360/);assert.match(value.detail,/50\/60/);
 assert.equal(liveReadinessEvidence(builder,payload,v,now),false);
 const magic=liveReportSources.find(x=>x.id==='magic');
 const m={...row,issue_url:'https://api.github.com/repos/hdog960/Mythwrought/issues/541',html_url:'https://github.com/hdog960/Mythwrought/issues/541#issuecomment-1',body:'## Session09 — candidate promoted\n safely promoted official branch expected-head nonforce from '+('b'.repeat(40))+' to '+head+' tree '+('c'.repeat(40))+'. 0/3 ready, 0% fully qualified phase weights.'};
 const record=projectLiveComments([m])[0];
 assert.equal(record.head,head);assert.equal(record.metrics[0].percent,0);
 const wrong={...record,exactLiveHead:false};
 assert.notEqual(roadmapCompletion([],magic,head,wrong).source,record.source);
 assert.equal(roadmapCompletion([],magic,head,{...record,exactLiveHead:true}).source,record.source);
});
test('third rotation reads refs, no extra request and repeated report IDs fail closed',async()=>{
 const calls=[];
 const fetcher=async url=>{calls.push(url);return Response.json(url.includes('/matching-refs/')?[]:url.includes('/issues/comments')?[row]:url.includes('/actions/runs')?{workflow_runs:[]}:[]);};
 let state=null;
 for(let i=0;i<3;i++)state=await readLiveAssignments({fetcher,now:()=>now+i*120000,previous:state,reportPolling:true});
 assert.equal(calls.length,6);assert.match(calls[5],/matching-refs/);
 const v=live(),other={...v.reports.rows[0].report,source:'https://github.com/hdog960/Mythwrought/issues/538#issuecomment-2'};
 v.reports.rows.push({kind:'report',report:other});
 assert.equal(liveReportHistory(snapshot,v,now).length,0);
 assert.equal(liveReadinessEvidence(developer,v.reports.rows[0].report,v,now),false);
});

test('new material checkpoint formats retain exact official HEAD and scoped authoring bars',()=>{
 const builder=liveReportSources.find(x=>x.id==='builder');
 const b={...row,issue_url:'https://api.github.com/repos/hdog960/Mythwrought/issues/507',html_url:'https://github.com/hdog960/Mythwrought/issues/507#issuecomment-1',
 body:'MASTER BUILDER DEV / Personal SESSION 26 — material work. Candidate-specific qualification before expected-head nonforce promotion '+('b'.repeat(40))+' → '+head+' tree'+('c'.repeat(40))+'. 3B248/360 authored,barracks53/60,small20/20,medium20/20,large13/20,large3 3/5,institutions285/285 authored.'};
 const cp=projectLiveComments([b])[0];
 assert.equal(cp.head,head);
 const result=roadmapCompletion([],builder,head,{...cp,exactLiveHead:true});
 assert.equal(result.percent,null);
 assert.equal(result.scopedCounts.length,6);
 assert.deepEqual(result.scopedCounts.map(x=>x.amount),[248,53,20,20,13,285]);
 const gi={...row,body:'Session09 material checkpoint — exact prior HEAD'+('b'.repeat(40))+'; official branch and PR543 readback exact'+head+'; 0/4 functional, 0 completed phase weight.'};
 const g=projectLiveComments([gi])[0];
 assert.equal(g.head,head);assert.equal(g.metrics[0].percent,0);
 assert.equal(projectLiveComments([{...b,body:'Session26 Personal Master reservation: exact HEAD '+head}])[0].kind,'reservation');
});

import {liveProgressCheckpoint} from '../src/live-reports.mjs';
import {branchEvidence} from '../scripts/branch-evidence.mjs';
test('same-head progress survives newer coordination without promoting readiness',()=>{
 const gh=liveReportSources.find(x=>x.id==='gathering');
 const comment={...row,issue_url:'https://api.github.com/repos/hdog960/Mythwrought/issues/540',html_url:'https://github.com/hdog960/Mythwrought/issues/540#issuecomment-1',body:'Session11 substantive checkpoint — Official #547 exact HEAD'+head+', parent'+('b'.repeat(40))+'. GH0–GH8 partial, strict0/3 functional and 0% weighted.'};
 const cp=projectLiveComments([comment])[0];
 assert.equal(cp.head,head);assert.equal(cp.metrics[0].percent,0);
 const next={...cp,head:null,metrics:[],observedAt:'2026-11-29T02:01:00Z'};
 const data={reports:{state:'ok',observedAt:t,rows:[cp,next]},pulls:{state:'ok',observedAt:t,rows:[{number:547,branch:gh.branch,head}]}};
 assert.equal(liveCheckpoint(gh,data,now+60000).exactLiveHead,false);
 assert.equal(liveProgressCheckpoint(gh,data,now+60000).head,head);
 assert.equal(liveProgressCheckpoint(gh,data,now+60000).metrics[0].percent,0);
});
test('branch-only evidence never claims a clear creator gate',()=>{
 const empty={status:'fulfilled',value:{items:[],limited:false}};
 const d={head};
 assert.equal(branchEvidence(d,[empty,empty],t).state,'no checks observed');
 assert.equal(branchEvidence(d,[empty,{status:'rejected'}],t).state,'coverage unavailable');
 const pass={status:'fulfilled',value:{items:[{head_sha:head,status:'completed',conclusion:'success'}],limited:false}};
 assert.equal(branchEvidence(d,[pass,empty],t).state,'results observed; creator gate unverified');
});

test('a newer or simultaneous work reservation invalidates readiness but retains progress evidence',()=>{
 const r=projected()[0].report;
 const newer='2026-11-29T02:01:00Z';
 const reservation=projectLiveComments([{...row,id:2,html_url:source.replace('-1','-2'),created_at:newer,updated_at:newer,body:'Session12 pre-authoring reservation under creator transfer: exact HEAD '+head}])[0];
 assert.equal(reservation.kind,'reservation');
 const v=live();v.reports.rows.push(reservation);
 assert.equal(liveReadinessEvidence(developer,r,v,now+60000),false);
 reservation.observedAt=t;assert.equal(liveReadinessEvidence(developer,r,v,now),false);
 reservation.observedAt='2026-11-29T01:59:00Z';assert.equal(liveReadinessEvidence(developer,r,v,now),true);
});

test('completed barracks and next gatehouse authoring scope are not lost on checkpoint format change',()=>{
 const builder=liveReportSources.find(x=>x.id==='builder');
 const b={...row,issue_url:'https://api.github.com/repos/hdog960/Mythwrought/issues/507',html_url:'https://github.com/hdog960/Mythwrought/issues/507#issuecomment-1',
 body:'MASTER BUILDER DEV / Personal SESSION 29 — material work. Candidate-specific qualification before expected-head nonforce promotion '+('b'.repeat(40))+' → '+head+' tree '+('c'.repeat(40))+'. 3B257/360 authored,barracks60/60 (20/20 each size),gatehouses2/60,small gatehouses2/20,city walls0/45,institutions285/285 authored.'};
 const cp=projectLiveComments([b])[0];
 const result=roadmapCompletion([],builder,head,{...cp,exactLiveHead:true});
 assert.equal(result.percent,null);
 assert.deepEqual(result.scopedCounts.map(x=>x.amount),[257,60,285,20,20,20,2,2,0]);
});
