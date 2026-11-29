import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registry} from '../config/sources.mjs';
import {participants,validateEvent,projectBoard,boardEvents,parsePublisherEvent,activitySummary} from '../src/brainstorm-ledger.mjs';
const source='https://github.com/hdog960/Mythwrought-dev-hq/issues/1',at='2026-11-29T02:00:00Z';
const t={id:'idea-a',thread:'idea-a',kind:'thread',lane:'water-engine',at,source,title:'Fixture idea',body:'Fixture proposal',category:'World & Exploration',tags:['world']};
const reply={id:'reply-a',thread:t.id,parent:t.id,kind:'reply',lane:'lava-physics',at,source,body:'Fixture response'};
const vote={id:'vote-a',thread:t.id,kind:'vote',lane:'lava-physics',at,source,stance:'support'};
test('board participants exactly match ten existing Business lanes; no fake messages',()=>{
 assert.deepEqual([...participants].sort(),registry.filter(d=>d.category==='automatic'&&d.branch?.startsWith('business/liquids/')).map(d=>d.id).sort());
 assert.equal(projectBoard(boardEvents).length,0);
 for(const change of [{lane:'gameplay'},{lane:'resources-materials'},{source:'https://example.com/'},{body:'password: secret123'},{authorization:true}])assert.equal(validateEvent({...t,...change}),false);
});
test('threads, replies and distinct lane votes; conflicting IDs and orphan replies denied',()=>{
 const board=projectBoard([t,reply,vote,{...vote,id:'vote-b',stance:'concern',at:'2026-11-29T02:01:00Z'}, {...reply,id:'orphan',parent:'missing'}]);
 assert.equal(board.length,1);assert.equal(board[0].replies.length,1);assert.equal(board[0].support,0);assert.equal(board[0].concern,1);
 assert.equal(projectBoard([t,{...t,title:'conflicting'},reply]).length,0);
});

test('publisher enrollment denies unapproved or shared identities and edited comments',()=>{
 const binding={lane:t.lane,publisher:123,issue:99};
 const {source:ignored,at:ignoredAt,...data}=t;
 const comment={id:5,user:{id:123},issue_url:'https://api.github.com/repos/hdog960/Mythwrought-dev-hq/issues/99',html_url:'https://github.com/hdog960/Mythwrought-dev-hq/issues/99#issuecomment-5',created_at:at,updated_at:at,
 body:'<!-- mythwrought-brainstorm:v1 -->\n```json\n'+JSON.stringify({...data,publish:true})+'\n```'};
 assert.equal(parsePublisherEvent(comment),null);
 assert.equal(parsePublisherEvent(comment,[binding]).id,t.id);
 assert.equal(parsePublisherEvent(comment,[binding,{...binding,lane:'lava-physics'}]),null);
 assert.equal(parsePublisherEvent({...comment,updated_at:'2026-11-29T02:01:00Z'},[binding]),null);
});
test('refinement history and period summaries remain evidence-based',()=>{
 const revision={...reply,id:'refine-a',kind:'refinement',parent:reply.id,at:'2026-11-29T02:01:00Z'};
 const board=projectBoard([t,reply,revision,vote]);
 assert.equal(board[0].replies.length,2);
 const summary=activitySummary(board,Date.parse('2026-11-29T02:02:00Z'),1);
 assert.deepEqual([summary.newThreads,summary.replies,summary.refinements],[1,1,1]);
 assert.equal(activitySummary([],Date.parse(at),7).activeThreads,0);
});
