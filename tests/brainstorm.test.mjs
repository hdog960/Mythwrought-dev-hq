import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registry} from '../config/sources.mjs';
import {participants,validateEvent,projectBoard,boardEvents} from '../src/brainstorm-ledger.mjs';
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
