import { liveReportSources } from './live-report-sources.mjs';
import { parseReport, appendReports, reportKey } from './report-contract.mjs';
import { isISO, isSha, latestFor } from './model.mjs';
const root='https://api.github.com/repos/hdog960/Mythwrought/issues/';
const web='https://github.com/hdog960/Mythwrought/';
const fresh=(feed,now)=>feed?.state==='ok'&&now-Date.parse(feed.observedAt)>=0&&now-Date.parse(feed.observedAt)<=300000;
const matchHead=(developer,live,now)=>fresh(live?.pulls,now)?live.pulls.rows.find(p=>p.number===developer.pr&&p.branch===developer.branch)?.head??null:null;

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
      const heads=[...row.body.matchAll(/\b(?:exact\s+)?(?:official\s+)?HEAD\s*[:=]?\s*([a-f0-9]{40})\b/gi)].map(m=>m[1].toLowerCase());
      const unique=[...new Set(heads)];
      if(unique.length!==1||!isSha(unique[0]))continue;
      // Shared assignment sources cannot identify a legacy sender from owner ID alone.
      if(liveReportSources.filter(d=>d.reportSources.some(s=>s.number===n)).length!==1)continue;
      records.push({kind:'checkpoint',assignmentId:assignment.assignmentId,head:unique[0],source:row.html_url,observedAt:row.created_at});
    }
  }
  return records;
}

export function liveReportHistory(snapshot,live,now=Date.now()) {
  const published=snapshot?.reports??[];
  if(!fresh(live?.reports,now))return published;
  const existing=new Set(published.map(reportKey));
  const added=[];
  for(const record of live.reports.rows) {
    if(record.kind!=='report')continue;
    const r=record.report;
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
  const reports=live.reports.rows.filter(r=>r.kind==='report'&&r.report.assignmentId===developer.assignmentId).map(r=>r.report);
  const latest=latestFor(reports,developer.assignmentId);
  if(!latest||latest.reportId!==report.reportId||latest.commit!==head||
    latest.source!==report.source||latest.execution?.readyToContinue!==true||
    latest.execution?.state!=='complete'||latest.reportedAt!==report.reportedAt||
    latest.execution?.observedAt!==report.execution?.observedAt||
    latest.continuation!==report.continuation||latest.nextObjective!==report.nextObjective||
    !Array.isArray(latest.blockers)||latest.blockers.length)return false;
  const checkpoint=liveCheckpoint(developer,live,now);
  return !checkpoint||Date.parse(checkpoint.observedAt)<=Date.parse(report.reportedAt);
}
