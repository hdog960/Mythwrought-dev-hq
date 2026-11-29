import { isSha } from './model.mjs';
import { liveReportSources } from './live-report-sources.mjs';

export const reportFreshMs=300000;
export const metadataFreshMs=420000;
export const freshFeed=(feed,now,limit=metadataFreshMs)=>feed?.state==='ok'&&
  now-Date.parse(feed.observedAt)>=0&&now-Date.parse(feed.observedAt)<=limit;
const enrolled=new Set([...liveReportSources.map(d=>d.branch),'dev/codex/veilreach-corrective','main']);
const game='https://github.com/hdog960/Mythwrought/';

export function projectBranchRefs(data) {
  if(!Array.isArray(data)||data.length>4000)throw Error('Invalid or oversized branch reference feed');
  const found=new Map(), conflicts=new Set();
  for(const row of data) {
    if(typeof row.ref!=='string'||!row.ref.startsWith('refs/heads/')||row.object?.type!=='commit'||!isSha(row.object.sha))continue;
    const branch=row.ref.slice(11);
    if(!enrolled.has(branch))continue;
    if(found.has(branch)&&found.get(branch)!==row.object.sha)conflicts.add(branch);
    found.set(branch,row.object.sha);
  }
  return [...found].filter(([branch])=>!conflicts.has(branch)).map(([branch,head])=>({branch,head}));
}

export function observedAssignmentHead(developer,live,now=Date.now()) {
  if(developer?.repository?.toLowerCase()!=='hdog960/mythwrought'||!developer.branch)return null;
  const ref=freshFeed(live?.refs,now)?live.refs.rows.find(r=>r.branch===developer.branch):null;
  if(developer.pr!=null) {
    const pull=freshFeed(live?.pulls,now)?live.pulls.rows.find(p=>p.number===developer.pr&&p.branch===developer.branch):null;
    // Do not fall back to a branch when a PR-bound assignment has missing/conflicting evidence.
    if(!pull||ref&&ref.head!==pull.head)return null;
    return {head:pull.head,kind:'PR',source:game+'pull/'+developer.pr};
  }
  return ref?{head:ref.head,kind:'branch',source:game+'commit/'+ref.head}:null;
}
