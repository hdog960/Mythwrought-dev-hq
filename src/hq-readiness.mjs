import { freshState, handoffFrom } from './model.mjs';
import { liveAssignmentObservation } from './live-github.mjs';
import { liveReadinessEvidence } from './live-reports.mjs';
import { freshFeed } from './live-heads.mjs';

export function continuationReadiness({snapshot,developer,report,live,online=true,cached=false,checking=false,consumed=null,now=Date.now()}) {
  const deny = reason => ({ready:false,reason});
  if (!developer || developer.historical || handoffFrom(snapshot,developer.assignmentId)) return deny('Historical or unavailable assignment');
  if (developer.creatorPaused) return deny('Paused by creator');
  if (checking) return deny('Refreshing live evidence');
  if (!online || cached || freshState(snapshot,now)==='Stale snapshot') return deny('Offline or stale published evidence');
  if (developer.reportFeedState!=='ok' || !developer.head || report?.commit!==developer.head) return deny('No current exact-commit report');
  if (!liveReadinessEvidence(developer,report,live,now)) return deny('Fresh explicit owner report not confirmed in the live window');
  if (report.releaseReadiness==='fully accepted') return deny('Roadmap completed');
  if (consumed===report.reportId) return deny('Continuation already requested on this device; awaiting new report');
  if (report.execution?.state!=='complete' || report.execution.readyToContinue!==true) return deny('Developer has not explicitly reported readiness');
  const age=now-Date.parse(report.execution.observedAt);
  if (!(age>=0 && age<=7200000)) return deny('Readiness report expired');
  if (!report.nextObjective || !report.continuation || !Array.isArray(report.blockers) || report.blockers.length) return deny('Unresolved blocker or missing next objective');
  if (snapshot.dependencies.some(edge=>edge.assignment===developer.assignmentId && edge.state==='required' &&
      report.dependencyIds?.includes(edge.id))) return deny('Waiting for a reported dependency');
  if (developer.requiredGate?.state!=='clear' || developer.requiredGate?.head!==developer.head) return deny('Current required qualification not clear');
  const observation=liveAssignmentObservation(developer,live,now);
  if (observation.active) return deny('GitHub workflow still active');
  if (observation.head!==developer.head) return deny('Live exact assignment HEAD unavailable or changed');
  if(!freshFeed(developer.pr!=null?live?.pulls:live?.refs,now,300000)) return deny('Live assignment HEAD observation expired');
  // Readiness remains stricter than the six-minute metadata display rotation.
  if (!freshFeed(live?.runs,now,300000)) return deny('Live workflow observations unavailable');
  // A bounded feed cannot prove absence of unseen work. Positive readiness still
  // depends on the publisher and current required qualification.
  return {ready:true,reason:'Explicit readiness, exact HEAD and current qualification'};
}
