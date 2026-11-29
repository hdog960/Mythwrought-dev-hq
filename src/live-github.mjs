import { isSha, WORKFLOW_STATES } from './model.mjs';
import { projectLiveComments } from './live-reports.mjs';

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
    if (next.retryAt > now()) { next[key] = { ...previous?.[key], state: 'unavailable' }; return; }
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
      if (!response.ok) throw Error('HTTP ' + response.status);
      const rows = project(await response.json());
      next[key] = { state: 'ok', observedAt: new Date(now()).toISOString(), rows };
    } catch {
      next[key] = { ...previous?.[key], state: 'unavailable' };
    }
  }
  // Two calls per foreground cycle: reports every cycle, PRs and workflows alternate.
  // This bounds anonymous demand to the nominal 60/hour budget before backoff.
  if (reportPolling) await read('reports', '/issues/comments?sort=updated&direction=desc&per_page=100', projectLiveComments);
  const readPulls = !reportPolling || previous?.nextMetadata !== 'runs';
  if (readPulls) await read('pulls', '/pulls?state=open&sort=updated&direction=desc&per_page=100', data => {
    if (!Array.isArray(data)) throw Error('Invalid PR feed');
    return data.filter(p => Number.isSafeInteger(p.number) && p.number > 0 && p.state === 'open' &&
      p.head?.repo?.full_name?.toLowerCase() === 'hdog960/mythwrought' && isSha(p.head.sha) &&
      typeof p.head.ref === 'string').map(p => ({ number: p.number, head: p.head.sha, branch: p.head.ref }));
  });
  if (!reportPolling || !readPulls) await read('runs', '/actions/runs?per_page=100', data => {
    if (!Array.isArray(data?.workflow_runs)) throw Error('Invalid workflow feed');
    return data.workflow_runs.filter(r => Number.isSafeInteger(r.id) && r.id > 0 && isSha(r.head_sha) &&
      typeof r.head_branch === 'string' && r.head_repository?.full_name?.toLowerCase() === 'hdog960/mythwrought')
      .map(r => ({ id: r.id, branch: r.head_branch, head: r.head_sha, status: r.status }));
  });
  if (reportPolling) next.nextMetadata = readPulls ? 'runs' : 'pulls';
  return next;
}

export function liveAssignmentObservation(developer, live, now = Date.now()) {
  const fresh = feed => feed?.state === 'ok' && now - Date.parse(feed.observedAt) >= 0 &&
    now - Date.parse(feed.observedAt) <= 300000;
  if (developer.repository?.toLowerCase() !== 'hdog960/mythwrought' || !developer.branch)
    return { label: 'Live GitHub observation unavailable' };
  const pull = fresh(live?.pulls) ? live.pulls.rows.find(p => p.number === developer.pr && p.branch === developer.branch) : null;
  const head = pull?.head ?? null;
  const active = fresh(live?.runs) ? live.runs.rows.find(r => r.branch === developer.branch &&
    ['queued', 'in_progress', 'waiting', 'requested', 'pending'].includes(r.status)) : null;
  if (active) return { label: 'GitHub workflow ' + active.status.replace('_', ' ') + (head === active.head ? ' · current PR HEAD' : ' · branch activity'),
    source: 'https://github.com/hdog960/Mythwrought/actions/runs/' + active.id, head, active: true };
  if (head) return { label: head === developer.head ? 'Live PR HEAD matches snapshot' : 'New PR HEAD · snapshot behind',
    source: 'https://github.com/hdog960/Mythwrought/pull/' + developer.pr, head, active: false };
  return { label: 'Current PR HEAD not observed', head: null, active: false };
}
