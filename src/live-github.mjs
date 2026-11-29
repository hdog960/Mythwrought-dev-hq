import { isSha, WORKFLOW_STATES } from './model.mjs';
import { projectLiveComments } from './live-reports.mjs';
import { projectBranchRefs, observedAssignmentHead, freshFeed } from './live-heads.mjs';

const endpoint = 'https://api.github.com/repos/hdog960/Mythwrought';
export const liveRefreshInterval = 15 * 60_000;

export async function readLiveGitHub({ fetcher = fetch, now = Date.now } = {}) {
  const read = async (path, parse) => {
    try {
      const response = await fetcher(endpoint + path, {
        cache: 'no-store', credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer',
        headers: { Accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(8_000),
      });
      if (!response.ok) {
        const retry = response.headers.get('retry-after');
        const reset = Number(response.headers.get('x-ratelimit-reset'));
        if (response.status === 429 || response.headers.get('x-ratelimit-remaining') === '0' || retry) {
          const retryMs = Number(retry) * 1000 + now();
          const retryAt = Math.max(now() + liveRefreshInterval, ...[retryMs, reset * 1000].filter(Number.isFinite));
          return { value: null, retryAt };
        }
        return { value: null };
      }
      return { value: parse(await response.json()) };
    } catch {
      return { value: null };
    }
  };
  const [head, ...queues] = await Promise.all([
    read('/git/ref/heads/main', payload => payload?.ref === 'refs/heads/main' && isSha(payload.object?.sha) ? payload.object.sha : null),
    ...WORKFLOW_STATES.map(state => read(`/actions/runs?status=${state}&per_page=1`, payload => {
      const count = payload?.total_count;
      return Array.isArray(payload?.workflow_runs) && Number.isSafeInteger(count) && count >= 0 ? count : null;
    })),
  ]);
  return { observedAt: new Date(now()).toISOString(), mainHead: head.value,
    workflowCounts: Object.fromEntries(WORKFLOW_STATES.map((state, index) => [state, queues[index].value])),
    retryAt: Math.max(0, head.retryAt ?? 0, ...queues.map(queue => queue.retryAt ?? 0)) };
}

export const assignmentRefreshInterval = 120000;

export async function readLiveAssignments({ fetcher = fetch, now = Date.now, previous = null, reportPolling = false } = {}) {
  const next = { ...previous, attemptedAt: new Date(now()).toISOString(), retryAt: 0 };
  async function read(key, path, project) {
    if (next.retryAt > now()) { next[key] = { ...previous?.[key], state: 'unavailable', failure:'Rate-limit backoff' }; return; }
    try {
      const response = await fetcher(endpoint + path, {
        cache: 'no-store', credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer',
        headers: { Accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(8000),
      });
      const remaining = response.headers.get('x-ratelimit-remaining');
      const reset = Number(response.headers.get('x-ratelimit-reset')) * 1000;
      const retry = Number(response.headers.get('retry-after')) * 1000;
      if (response.status === 403 || response.status === 429 || (remaining !== null && Number(remaining) <= 4) || retry > 0) {
        next.retryAt = Math.max(now() + assignmentRefreshInterval, Number.isFinite(reset) ? reset : 0, retry > 0 ? now() + retry : 0,
          response.status === 403 || response.status === 429 ? now() + 900000 : 0);
      }
      if (!response.ok) { next[key]={...previous?.[key],state:'unavailable',failure:'HTTP '+response.status};return; }
      const rows = project(await response.json());
      next[key] = { state: 'ok', observedAt: new Date(now()).toISOString(), rows };
    } catch (error) {
      next[key] = { ...previous?.[key], state: 'unavailable', failure:error?.name==='TimeoutError'||error?.name==='AbortError'?'Request deadline exceeded':'Network or invalid response' };
    }
  }
  // Two requests per foreground cycle: reports every cycle, three metadata feeds rotate.
  // Nominal 60/hour before quota reservation/backoff; no per-developer fan-out.
  if (reportPolling) await read('reports', '/issues/comments?sort=updated&direction=desc&per_page=100', projectLiveComments);
  const slot=reportPolling?(previous?.nextMetadata??'pulls'):'pulls';
  const readPulls=!reportPolling||slot==='pulls';
  if (readPulls) await read('pulls', '/pulls?state=open&sort=updated&direction=desc&per_page=100', data => {
    if (!Array.isArray(data)) throw Error('Invalid PR feed');
    return data.filter(p => Number.isSafeInteger(p.number) && p.number > 0 && p.state === 'open' &&
      p.head?.repo?.full_name?.toLowerCase() === 'hdog960/mythwrought' && isSha(p.head.sha) &&
      typeof p.head.ref === 'string').map(p => ({ number: p.number, head: p.head.sha, branch: p.head.ref }));
  });
  if (!reportPolling || slot==='runs') await read('runs', '/actions/runs?per_page=100', data => {
    if (!Array.isArray(data?.workflow_runs)) throw Error('Invalid workflow feed');
    return data.workflow_runs.filter(r => Number.isSafeInteger(r.id) && r.id > 0 && isSha(r.head_sha) &&
      typeof r.head_branch === 'string' && r.head_repository?.full_name?.toLowerCase() === 'hdog960/mythwrought')
      .map(r => ({ id: r.id, branch: r.head_branch, head: r.head_sha, status: r.status }));
  });
  if(reportPolling&&slot==='refs')await read('refs','/git/matching-refs/heads/',projectBranchRefs);
  if(reportPolling)next.nextMetadata=slot==='pulls'?'runs':slot==='runs'?'refs':'pulls';
  return next;
}

export function liveAssignmentObservation(developer, live, now = Date.now()) {
  const fresh = feed => freshFeed(feed,now);
  if (developer.repository?.toLowerCase() !== 'hdog960/mythwrought' || !developer.branch)
    return { label: 'Live GitHub observation unavailable' };
  const identity=observedAssignmentHead(developer,live,now);
  const head=identity?.head??null;
  const active = fresh(live?.runs) ? live.runs.rows.find(r => r.branch === developer.branch &&
    ['queued', 'in_progress', 'waiting', 'requested', 'pending'].includes(r.status)) : null;
  if (active) return { label: 'GitHub workflow ' + active.status.replace('_', ' ') + (head === active.head ? ' · current HEAD' : ' · branch activity'),
    source: 'https://github.com/hdog960/Mythwrought/actions/runs/' + active.id, head, active: true };
  if (head) return { label: head === developer.head ? 'Live '+identity.kind+' HEAD matches snapshot' : 'New '+identity.kind+' HEAD · snapshot behind',
    source: identity.source, head, active: false };
  return { label: 'Current '+(developer.pr!=null?'PR':'branch')+' HEAD not observed', head: null, active: false };
}
