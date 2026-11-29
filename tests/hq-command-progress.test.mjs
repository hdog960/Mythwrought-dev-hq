import {test} from 'node:test';
import assert from 'node:assert/strict';
import {roadmapCompletion} from '../src/hq-progress.mjs';
import {continuationReadiness} from '../src/hq-readiness.mjs';
const t='2026-11-29T02:00:00Z',now=Date.parse(t),head='a'.repeat(40),source='https://github.com/hdog960/Mythwrought/pull/543';
const dev={id:'gameplay',assignmentId:'gameplay-v1',head,repository:'hdog960/Mythwrought',branch:'dev/a',pr:543,reportFeedState:'ok',requiredGate:{head,state:'clear'}};
const report={assignmentId:dev.assignmentId,commit:head,reportedAt:t,reportId:'r1',source,execution:{state:'complete',readyToContinue:true,observedAt:t},nextObjective:'Next',continuation:'Continue',blockers:[]};
const snapshot={developers:[dev],reports:[report],dependencies:[],health:{lastAttempt:t,lastSuccess:t,sources:{}}};
const live={pulls:{state:'ok',observedAt:t,rows:[{number:543,branch:'dev/a',head}]},runs:{state:'ok',observedAt:t,rows:[]},reports:{state:'ok',observedAt:t,rows:[{kind:'report',report}]}};
test('readiness requires a positive attestation and rejects repeat clicks, active jobs and stale or changed evidence',()=>{
 const opts={snapshot,developer:dev,report,live,now};
 assert.equal(continuationReadiness(opts).ready,true);
 for(const patch of [{consumed:'r1'},{online:false},{cached:true},{checking:true},{now:now+300001},{developer:{...dev,creatorPaused:true}},{report:{...report,execution:{...report.execution,readyToContinue:false}}},{live:{...live,runs:{...live.runs,rows:[{id:7,branch:'dev/a',head,status:'queued'}]}}},{live:{...live,pulls:{...live.pulls,rows:[]}}}]) assert.equal(continuationReadiness({...opts,...patch}).ready,false);
});
test('roadmap measures actual milestone effort and does not fabricate an unknown percentage',()=>{
 assert.equal(roadmapCompletion([],dev).percent,null);
 const plan={revision:'v1',milestones:[{id:'a',label:'A',kind:'development',effort:1,complete:true},{id:'b',label:'B',kind:'qualification',effort:3,complete:false}]};
 const r={...report,roadmap:plan,roadmapRevision:'v1'};
 assert.equal(roadmapCompletion([r],dev).percent,25);
 assert.equal(roadmapCompletion([r],dev,'b'.repeat(40)).historical,true);
 const magic={assignmentId:'magic-v1',head:'c6a8b51ce297926fda1aa7b84e51bd3959457597'};
 assert.equal(roadmapCompletion([],magic).percent,0);
 assert.equal(roadmapCompletion([],magic).historical,true);
 assert.equal(roadmapCompletion([],magic,magic.head).historical,false);
 assert.equal(roadmapCompletion([],magic,'b'.repeat(40)).historical,true);
});

test('actual report quantities appear without fabricating a weighted roadmap percentage',()=>{
 const q={...report,quantitative:[{id:'forms',unit:'authored architectural forms',state:'implemented',amount:204,target:204},{id:'handoffs',unit:'functional prerequisites',state:'qualified',amount:0,target:3},{id:'invalid',unit:'invalid',state:'implemented',amount:4,target:2}]};
 const p=roadmapCompletion([q],dev,head);
 assert.equal(p.percent,null);assert.equal(p.historical,false);
 assert.deepEqual(p.scopedCounts,[{label:'authored architectural forms · implemented',amount:204,target:204},{label:'functional prerequisites · qualified',amount:0,target:3}]);
 assert.equal(roadmapCompletion([q],dev,'b'.repeat(40)).historical,true);
});
