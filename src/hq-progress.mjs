import { roadmapProgress } from './estimates.mjs';
import { latestFor } from './model.mjs';

// Source-bound review, not a substitute for newly authenticated reports.
// Overall acceptance percentages are included only when explicitly stated.
const game = 'https://github.com/hdog960/Mythwrought/blob/';
const reviewed = Object.freeze({
  'builder-manual-v1': {head:'1241a1e98299d4a516ad54c668f83c9964f5573b',source:'https://github.com/hdog960/Mythwrought/issues/507#issuecomment-7250695002',percent:null,detail:'Session 29: 257/360 3B authored; 60/60 barracks authored',scope:'Scoped authoring, not overall catalog acceptance',scopedCounts:[{label:'3B authored',amount:257,target:360},{label:'Barracks authored',amount:60,target:60},{label:'Gatehouses authored',amount:2,target:60},{label:'City walls authored',amount:0,target:45},{label:'Institutions authored',amount:285,target:285}]},
  'magic-v1': {head:'c6a8b51ce297926fda1aa7b84e51bd3959457597',path:'docs/age-of-arcana/SESSION_04.md',percent:0,detail:'0% fully qualified roadmap weights; MA0–2 partial, MA3 audit only',scope:'0/3 integration-ready'},
  'wildlife-v1': {head:'e856cc48f21dbddafcf77064005d9c3504cb74a9',path:'docs/age-of-the-hunt/SESSION_05.md',percent:0,detail:'0% accepted; WH0–8 partial, WH9 pending',scope:'0/3 live readiness'},
  'survival-v1': {head:'4bb2f01ab3c76e9bd32a1a9e6b66d9ea24ec1068',path:'docs/age-of-endurance/SESSION_02.md',percent:0,detail:'0% formal weighted phases; separate 12–16% engineering estimate',scope:'0/3 readiness'},
  'gathering-v1': {head:'df9bbb481de77d58436a43043dc4220bf68f0f1d',path:'docs/age-of-harvest/SESSION_03.md',percent:null,detail:'GH0–GH3 partial; overall acceptance percentage not stated',scope:'0/3 early functional handoffs ready'},
  'dungeon-v1': {head:'7756e26ba3e9a8287782f696f8ed7ea6192d8967',path:'docs/forgotten-depths/SESSION_29.md',percent:null,detail:'Overall roadmap acceptance not stated',scope:'204/204 authored architectural signatures; 0 final accepted architecture'}
});

export function roadmapCompletion(reports, developer, liveHead = null, checkpoint = null) {
  const current = liveHead || developer.head;
  const latest = latestFor(reports, developer.assignmentId);
  const plan = roadmapProgress(reports, developer.assignmentId);
  if (plan && latest && !(checkpoint?.exactLiveHead&&checkpoint.metrics?.length&&latest.commit!==liveHead)) {
    const total = plan.milestones.reduce((sum, m) => sum + m.effort, 0);
    const done = plan.milestones.filter(m => m.complete);
    const weight = done.reduce((sum,m) => sum + m.effort, 0);
    if (Number.isFinite(total) && total > 0 && Number.isFinite(weight)) return {
      percent: Math.min(100, Math.floor(weight / total * 100)), detail: done.length + '/' + plan.milestones.length + ' milestones · effort-weighted',
      scope: 'Roadmap progress, not release acceptance', source: latest.source, head: latest.commit,
      historical: !current || latest.commit !== current || (latest.provenance==='live-registered-public-comment'&&!liveHead) || (developer.reportFeedState !== 'ok' && latest.provenance !== 'live-registered-public-comment'),
    };
  }
  if(checkpoint?.exactLiveHead&&checkpoint.head===liveHead&&checkpoint.metrics?.length){
    const m=checkpoint.metrics.find(x=>x.kind==='formal')??checkpoint.metrics[0];
    return {percent:m.percent,detail:m.detail,scope:m.kind==='formal'?'Formal credit, not engineering estimate':'Scoped authoring count, not whole roadmap',source:checkpoint.source,head:checkpoint.head,historical:false,scopedCounts:m.scopedCounts??[]};
  }
  const item = reviewed[developer.assignmentId];
  if (item) return {percent:item.percent,detail:item.detail,scope:item.scope,
    source:item.source??game + item.head + '/' + item.path,head:item.head,historical:!liveHead || item.head !== liveHead,scopedCounts:item.scopedCounts??[]};
  return {percent:null,detail:'No verified complete roadmap baseline',scope:null,source:null,head:null,historical:false};
}
