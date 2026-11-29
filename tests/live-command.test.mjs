import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readLiveAssignments, liveAssignmentObservation, assignmentRefreshInterval } from '../src/live-github.mjs';
import { registry } from '../config/sources.mjs';
const now = () => Date.parse('2026-11-29T01:47:00Z');
const head = 'a'.repeat(40), next = 'b'.repeat(40);
const dev = { repository: 'hdog960/Mythwrought', branch: 'dev/a', pr: 543, head };
test('two-minute feed, exact branch evidence, expiration and backoff', async () => {
  let calls=0;
  const live = await readLiveAssignments({now, fetcher: async (url, options) => {
    calls++; assert.equal(options.credentials, 'omit'); assert.equal(options.headers.Authorization, undefined);
    return Response.json(url.includes('/pulls?') ? [{number:543,state:'open',head:{ref:'dev/a',sha:next,repo:{full_name:'hdog960/Mythwrought'}}}] : {workflow_runs:[{id:4,head_branch:'dev/a',head_sha:next,status:'in_progress',head_repository:{full_name:'hdog960/Mythwrought'}}]});
  }});
  assert.equal(assignmentRefreshInterval,120000); assert.equal(calls,2);
  assert.equal(liveAssignmentObservation(dev,live,now()).head,next); assert.equal(liveAssignmentObservation(dev,live,now()).active,true);
  assert.equal(liveAssignmentObservation(dev,live,now()+300001).head,null);
  calls=0; const failed=await readLiveAssignments({now,previous:live,fetcher:async()=>{calls++;return new Response(null,{status:429,headers:{'Retry-After':'1200'}})}});
  assert.equal(calls,1); assert.equal(failed.retryAt,now()+1200000); assert.equal(failed.pulls.state,'unavailable'); assert.equal(failed.pulls.rows[0].head,next);
});
test('creator roster counts and pause identities',()=>{
  const manual=registry.filter(d=>d.category==='manual'&&!d.historical);
  assert.equal(manual.filter(d=>!d.creatorPaused).length,7);
  assert.deepEqual(manual.filter(d=>d.creatorPaused).map(d=>d.id).sort(),['ascension','beasts','resonance']);
  assert.equal(registry.filter(d=>d.category==='automatic').length,15);
  assert.equal(new Set(registry.map(d=>d.assignmentId)).size,registry.length);
});
