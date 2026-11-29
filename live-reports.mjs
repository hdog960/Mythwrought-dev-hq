import { liveReportSources } from './live-report-sources.mjs';
import { parseReport, appendReports, reportKey } from './report-contract.mjs';
import { isISO, isSha, latestFor } from './model.mjs';
import { freshFeed,reportFreshMs,observedAssignmentHead } from './live-heads.mjs';
const root='https://api.github.com/repos/hdog960/Mythwrought/issues/';
const web='https://github.com/hdog960/Mythwrought/';
const fresh=(feed,now)=>freshFeed(feed,now,reportFreshMs);
const matchHead=(developer,live,now)=>observedAssignmentHead(developer,live,now)?.head??null;
const shaPattern='([a-f0-9]{40})';

// Narrow legacy parsing of known, explicit checkpoint wording. No execution
// attestation or new release authority is synthesized from free-form prose.
function legacyHead(body, assignment) {
  const intro=body.slice(0,2000);
  const promotions=[
    ...intro.matchAll(new RegExp('(?:expected-head nonforce promotion|branch promoted nonforce expected-head from|promoted official branch expected-head nonforce from)\\s*'+shaPattern+'\\s*(?:→|to)\\s*'+shaPattern+'\\s+tree','gi')),
  ].map(m=>m[2].toLowerCase());
  if(promotions.length)return new Set(promotions).size===1?promotions[0]:null;
  // Prefer an explicit official PR identity; a detached candidate HEAD must not
  // eclipse the unchanged official commit. Require the enrolled PR number.
  if(assignment?.pr){
    const official=[...intro.matchAll(new RegExp('(?:official (?:draft )?PR|official #)'+assignment.pr+'(?: (?:and candidate remain|remains))?\\s*(?:exact\\s*)?(?:HEAD\\s*)?'+shaPattern,'gi'))].map(m=>m[1].toLowerCase());
    if(official.length)return new Set(official).size===1?official[0]:null;
  }
  const matches=[...intro.matchAll(/\b(?:exact\s+)?(?:official\s+)?HEAD\s*[:=]?\s*([a-f0-9]{40})\b/gi),
    ...intro.matchAll(/\bofficial (?:draft )?PR\d+ (?:and candidate remain|remains) exact\s*([a-f0-9]{40})\b/gi),
    ...body.matchAll(/\bofficial branch and PR\d+ readback exact\s*([a-f0-9]{40})\b/gi),
    ...body.matchAll(/\bSE official PR545 remains\s*([a-f0-9]{40})\b/gi)].map(m=>m[1].toLowerCase());
  // Prefer explicit final official readback over references to prior HEADs.
  const final=[...body.matchAll(/\bofficial branch and PR\d+ readback exact\s*([a-f0-9]{40})\b/gi)].map(m=>m[1].toLowerCase());
  if(final.length)return new Set(final).size===1?final[0]:null;
  const unique=[...new Set(matches)];
  return unique.length===1?unique[0]:null;
}
function legacyMetrics(assignmentId,body) {
  const metrics=[];
  const patterns={
    'magic-v1':/\b(\d{1,3})% fully qualified phase weights\b/i,
    'wildlife-v1':/\b(\d{1,3})% formally accepted\b/i,
    'survival-v1':/\b(?:formal(?: phase credit)?\s*(\d{1,3})%|(\d{1,3})% fully qualified phase weights)\b/i,
    'gathering-v1':/\b(\d{1,3})% (?:weighted|strict)\b/i,
  };
  const pattern=patterns[assignmentId];
  const matches=pattern?[...body.matchAll(new RegExp(pattern.source,'gi'))]:[];
  if(matches.length===1&&Number(matches[0][1]??matches[0][2])<=100)metrics.push({kind:'formal',percent:Number(matches[0][1]??matches[0][2]),detail:'Explicit formal roadmap credit in owner checkpoint'});
  if(['gathering-v1','gameplay-v1'].includes(assignmentId)&&/\b0 (?:full (?:weighted phases|phase weights)|completed phase weights?)\b/i.test(body))
    metrics.push({kind:'formal',percent:0,detail:'Owner checkpoint explicitly reports zero fully credited phases'});
  if(assignmentId==='builder-manual-v1'){
    const m=body.match(/\b3B(\d+)\/360 authored,barracks(\d+)\/60(?=,|\s*\()/i);
    if(m&&Number(m[1])<=360&&Number(m[2])<=60){
      const scopedCounts=[{label:'3B authored',amount:Number(m[1]),target:360},{label:'Barracks authored',amount:Number(m[2]),target:60}];
      for(const [key,label,target] of [['small','Small barracks',20],['medium','Medium barracks',20],['large','Large barracks',20],['institutions','Institutions',285]]){
        const found=body.match(new RegExp('(?:^|,)'+key+'(\\d+)/'+target+'(?: authored)?(?=,|\\.|$)','i'));
        if(found&&Number(found[1])<=target)scopedCounts.push({label:label+' authored',amount:Number(found[1]),target});
      }
      if(Number(m[2])===60&&/\bbarracks60\/60\s*\(20\/20 each size\)/i.test(body))for(const label of ['Small barracks','Medium barracks','Large barracks'])if(!scopedCounts.some(x=>x.label===label+' authored'))scopedCounts.push({label:label+' authored',amount:20,target:20});
      for(const [key,label,target] of [['gatehouses','Gatehouses',60],['small gatehouses','Small gatehouses',20],['city walls','City walls',45]]){
        const found=body.match(new RegExp('(?:^|,)'+key+'(\\d+)/'+target+'(?=,|\\.|$)','i'));
        if(found&&Number(found[1])<=target)scopedCounts.push({label:label+' authored',amount:Number(found[1]),target});
      }
      metrics.push({kind:'scope',percent:null,detail:'3B '+m[1]+'/360 authored; barracks '+m[2]+'/60 authored. Not overall catalog acceptance.',scopedCounts});
    }
  }
  return metrics;
}

// Only structured, enrolled, owner-published, unedited comments become reports.
// Ordinary comments are reduced to exact checkpoint links, never readiness claims.
export function projectLiveComments(data) {
  if (!Array.isArray(data)) throw Error('Invalid comments feed');
  const records=[];
  for(const row of data) {
    if(!Number.isSafeInteger(row.id)||row.id<=0||row.author_association!=='OWNER'||
      !isISO(row.created_at)||!isISO(row.updated_at)||row.created_at!==row.updated_at||
      typeof row.body!=='string'||typeof row.issue_url!=='string'||!row.issue_url.startsWith(root))continue;
    const n=Number(row.issue_url.slice(root.length));
    if(!Number.isSafeInteger(n)||row.issue_url!==root+n)continue;
    const issueURL=web+'issues/'+n+'#issuecomment-'+row.id;
    const pullURL=web+'pull/'+n+'#issuecomment-'+row.id;
    if(row.html_url!==issueURL&&row.html_url!==pullURL)continue;
    for(const assignment of liveReportSources) {
      const source=assignment.reportSources.find(s=>s.number===n&&s.publishers.includes(row.user?.id));
      if(!source)continue;
      const report=parseReport(row.body,assignment,source,{publisher:row.user.id,createdAt:row.created_at,url:row.html_url});
      if(report) {
        // Live observations may not change ownership, decisions or release acceptance.
        const {decisions,ownership,physicalAcceptance,...safe}=report;
        records.push({kind:'report',report:{...safe,decisions:null,ownership:null,physicalAcceptance:null,provenance:'live-registered-public-comment'}});
        continue;
      }
      // A link-only legacy checkpoint is not parsed for progress or execution.
      // Restrict to one unambiguous explicit HEAD in a checkpoint/session heading.
      if(!/^\s*(?:#{1,6}\s*)?(?:(?:[A-Z /_-]+DEV\s*(?:\/\s*Personal)?\s*)?SESSION\s*\d+|Session\s*\d+)/i.test(row.body))continue;
      // Reservations are in-flight work notices, not completion checkpoints.
      if(/^\s*(?:#{1,6}\s*)?Session\s*\d+[^\n]{0,80}\breservation(?:\s*:|\s+under)/i.test(row.body)){
        if(liveReportSources.filter(d=>d.reportSources.some(s=>s.number===n)).length===1)
          records.push({kind:'reservation',assignmentId:assignment.assignmentId,source:row.html_url,observedAt:row.created_at});
        continue;
      }
      const head=legacyHead(row.body,assignment);
      // Shared assignment sources cannot identify a legacy sender from owner ID alone.
      if(liveReportSources.filter(d=>d.reportSources.some(s=>s.number===n)).length!==1)continue;
      records.push({kind:'checkpoint',assignmentId:assignment.assignmentId,head,source:row.html_url,observedAt:row.created_at,
        metrics:isSha(head)?legacyMetrics(assignment.assignmentId,row.body):[]});
    }
  }
  return records;
}

function uniqueLiveReports(live) {
  const groups=new Map();
  for(const row of live?.reports?.rows??[]){
    if(row.kind!=='report')continue;
    const key=reportKey(row.report),previous=groups.get(key);
    if(previous===undefined)groups.set(key,row.report);
    else if(previous===null||JSON.stringify(previous)!==JSON.stringify(row.report))groups.set(key,null);
  }
  return [...groups.values()].filter(Boolean);
}

export function liveReportHistory(snapshot,live,now=Date.now()) {
  const published=snapshot?.reports??[];
  if(!fresh(live?.reports,now))return published;
  const existing=new Set(published.map(reportKey));
  const added=[];
  for(const r of uniqueLiveReports(live)) {
    const d=snapshot?.developers.find(x=>x.assignmentId===r.assignmentId);
    if(!d||d.historical||r.commit!==matchHead(d,live,now)||existing.has(reportKey(r)))continue;
    added.push(r);
  }
  return appendReports(published,added);
}

export function liveCheckpoint(developer,live,now=Date.now()) {
  if(!fresh(live?.reports,now))return null;
  const head=matchHead(developer,live,now);
  const rows=live.reports.rows.filter(r=>r.kind==='checkpoint'&&r.assignmentId===developer.assignmentId)
    .sort((a,b)=>Date.parse(b.observedAt)-Date.parse(a.observedAt));
  const latest=rows[0];
  return latest?{...latest,exactLiveHead:!!head&&latest.head===head}:null;
}

export function liveReadinessEvidence(developer,report,live,now=Date.now()) {
  if(!report||!fresh(live?.reports,now))return false;
  const head=matchHead(developer,live,now);
  if(!head||head!==report.commit)return false;
  const reports=uniqueLiveReports(live).filter(r=>r.assignmentId===developer.assignmentId);
  // A conflicting ID anywhere in the current assignment window must not
  // accidentally expose an older ready report when the conflict is removed.
  const raw=live.reports.rows.filter(r=>r.kind==='report'&&r.report.assignmentId===developer.assignmentId).map(r=>r.report);
  if(raw.some(r=>!reports.some(s=>reportKey(s)===reportKey(r))))return false;
  const latest=latestFor(reports,developer.assignmentId);
  if(!latest||latest.reportId!==report.reportId||latest.commit!==head||
    latest.source!==report.source||latest.execution?.readyToContinue!==true||
    latest.execution?.state!=='complete'||latest.reportedAt!==report.reportedAt||
    latest.execution?.observedAt!==report.execution?.observedAt||
    latest.continuation!==report.continuation||latest.nextObjective!==report.nextObjective||
    latest.releaseReadiness!==report.releaseReadiness||JSON.stringify(latest.dependencyIds??null)!==JSON.stringify(report.dependencyIds??null)||
    !Array.isArray(latest.blockers)||latest.blockers.length)return false;
  const checkpoint=liveCheckpoint(developer,live,now);
  if(checkpoint&&Date.parse(checkpoint.observedAt)>Date.parse(report.reportedAt))return false;
  // An in-flight reservation is not progress, but it invalidates old readiness.
  // Equal timestamps are ambiguous and therefore fail closed.
  return !live.reports.rows.some(r=>r.kind==='reservation'&&r.assignmentId===developer.assignmentId&&Date.parse(r.observedAt)>=Date.parse(report.reportedAt));
}

// A coordination comment may supersede readiness, but must not erase prior
// progress evidence for the very same observed commit.
export function liveProgressCheckpoint(developer,live,now=Date.now()){
 if(!fresh(live?.reports,now))return null;
 const head=matchHead(developer,live,now);
 if(!head)return null;
 const records=live.reports.rows.filter(r=>r.kind==='checkpoint'&&r.assignmentId===developer.assignmentId&&r.head===head&&r.metrics?.length)
  .sort((a,b)=>Date.parse(b.observedAt)-Date.parse(a.observedAt));
 return records[0]?{...records[0],exactLiveHead:true}:null;
}
