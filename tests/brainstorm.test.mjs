import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registry} from '../config/sources.mjs';
import {participants,validateEvent,projectBoard,boardEvents,parsePublisherEvent,activitySummary} from '../src/brainstorm-ledger.mjs';
const source='https://github.com/hdog960/Mythwrought-dev-hq/issues/1',at='2026-11-29T02:00:00Z';
const t={id:'idea-a',thread:'idea-a',kind:'thread',lane:'business-slot-00',at,source,title:'Fixture idea',body:'Fixture proposal',category:'World & Exploration',tags:['world']};
const reply={id:'reply-a',thread:t.id,parent:t.id,kind:'reply',lane:'business-slot-06',at,source,body:'Fixture response'};
const vote={id:'vote-a',thread:t.id,kind:'vote',lane:'business-slot-06',at,source,stance:'support'};
test('board participants exactly match ten existing Business lanes; no fake messages',()=>{
 assert.deepEqual([...participants].sort(),registry.filter(d=>d.automationSlot).map(d=>d.id).sort());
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
 assert.equal(parsePublisherEvent(comment,[binding,{...binding,lane:'business-slot-06'}]),null);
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

import {collectBrainstorm,mergeBoard,displayBoard,proposalDraft,validBoard} from '../src/brainstorm-store.mjs';
test('disabled publishing never fetches a shared channel; future approved collection preserves immutable events',async()=>{
 let calls=0;
 const off=await collectBrainstorm({pages:async()=>{calls++;throw Error('must not read');},observedAt:at});
 assert.equal(off.state,'disabled');assert.equal(calls,0);
 const binding={lane:t.lane,publisher:123,issue:99};
 const {source:unused,at:unusedAt,...data}=t;
 const comment={id:5,user:{id:123},issue_url:'https://api.github.com/repos/hdog960/Mythwrought-dev-hq/issues/99',html_url:'https://github.com/hdog960/Mythwrought-dev-hq/issues/99#issuecomment-5',created_at:at,updated_at:at,
 body:'<!-- mythwrought-brainstorm:v1 -->\n```json\n'+JSON.stringify({...data,publish:true})+'\n```'};
 const first=await collectBrainstorm({enabled:true,enrollment:[binding],pages:async()=>({items:[comment],limited:false}),observedAt:at});
 assert.equal(validBoard(first),true);assert.equal(first.events.length,1);
 const second=await collectBrainstorm({enabled:true,enrollment:[binding],previous:first,pages:async()=>{throw Error('network');},observedAt:at});
 assert.equal(second.state,'unavailable');assert.deepEqual(second.events,first.events);
 const conflict={...comment,body:comment.body.replace('Fixture proposal','Changed proposal')};
 const third=mergeBoard(first,[conflict],[binding],at);
 assert.equal(third.events.length,0);assert.deepEqual(third.conflicts,[t.id]);
 assert.equal(mergeBoard(third,[comment],[binding],at).events.length,0);
 const thread=displayBoard(first)[0];
 assert.equal(proposalDraft(thread,'saved',at),null);
 const proposal=proposalDraft(thread,'concept approved',at);
 assert.equal(proposal.developmentAuthorized,false);assert.equal(proposal.source,comment.html_url);
});

import {reviewFor,canExportProposal} from '../src/brainstorm-store.mjs';
test('capacity and publisher reassignment freeze history rather than reset or reattribute',async()=>{
 const binding={lane:t.lane,publisher:123,issue:99};
 const {source:unused,at:unusedAt,...data}=t;
 const comment=n=>({id:n,user:{id:123},issue_url:'https://api.github.com/repos/hdog960/Mythwrought-dev-hq/issues/99',html_url:'https://github.com/hdog960/Mythwrought-dev-hq/issues/99#issuecomment-'+n,created_at:at,updated_at:at,
 body:'<!-- mythwrought-brainstorm:v1 -->\n```json\n'+JSON.stringify({...data,id:'idea-'+n,thread:'idea-'+n,publish:true})+'\n```'});
 const first=mergeBoard(null,Array.from({length:5000},(_,i)=>comment(i+1)),[binding],at);
 assert.equal(first.events.length,5000);
 const full=mergeBoard(first,[comment(5001)],[binding],at);
 assert.equal(full.state,'capacity reached');assert.deepEqual(full.events,first.events);assert.equal(canExportProposal(full),false);
 let calls=0;
 const changed=await collectBrainstorm({enabled:true,enrollment:[{...binding,publisher:124}],previous:first,observedAt:at,pages:async()=>{calls++;return {items:[]}}});
 assert.equal(changed.state,'enrollment changed');assert.equal(calls,0);assert.deepEqual(changed.events,first.events);assert.equal(canExportProposal(changed),false);
 const thread=displayBoard(first)[0];
 assert.equal(reviewFor({[thread.id]:'concept approved'},thread),'unreviewed');
 assert.equal(reviewFor({[thread.id]:{state:'concept approved',source:thread.source}},thread),'concept approved');
 assert.equal(reviewFor({[thread.id]:{state:'concept approved',source:thread.source+'x'}},thread),'unreviewed');
});

import {publicBoardSafe,reviewVersion,approvedForExport} from '../src/brainstorm-store.mjs';
test('public build fails closed when board publishing is disabled; export requires current time and exact reviewed refinements',()=>{
 const threadEvent={...t,source:source+'#issuecomment-1'};
 const r={...reply,source:source+'#issuecomment-2',kind:'refinement'};
 const ledger={schemaVersion:1,state:'current',observedAt:at,events:[threadEvent],conflicts:[]};
 assert.equal(publicBoardSafe(ledger),false);
 assert.equal(publicBoardSafe(ledger,true),true);
 assert.equal(publicBoardSafe({schemaVersion:1,state:'disabled',observedAt:null,events:[],conflicts:[]}),true);
 assert.equal(canExportProposal(ledger,Date.parse(at)),true);
 assert.equal(canExportProposal(ledger,Date.parse(at)+1800001),false);
 assert.equal(canExportProposal(ledger,Date.parse(at)-1),false);
 const thread=displayBoard(ledger)[0];
 const reviews={[thread.id]:{state:'concept approved',source:thread.source,version:reviewVersion(thread)}};
 assert.equal(approvedForExport(reviews,thread),true);
 assert.equal(approvedForExport(reviews,projectBoard([threadEvent,r])[0]),false);
});
test('byte capacity freezes before a large board consumes core HQ snapshot budget',()=>{
 const binding={lane:t.lane,publisher:123,issue:99};
 const {source:unused,at:unusedAt,...data}=t;
 const make=n=>({id:n,user:{id:123},issue_url:'https://api.github.com/repos/hdog960/Mythwrought-dev-hq/issues/99',html_url:'https://github.com/hdog960/Mythwrought-dev-hq/issues/99#issuecomment-'+n,created_at:at,updated_at:at,body:'<!-- mythwrought-brainstorm:v1 -->\n```json\n'+JSON.stringify({...data,id:'idea-'+n,thread:'idea-'+n,body:'x'.repeat(3000),publish:true})+'\n```'});
 const first=mergeBoard(null,[make(1)],[binding],at);
 const next=mergeBoard(first,Array.from({length:1500},(_,i)=>make(i+2)),[binding],at);
 assert.equal(next.state,'capacity reached');
 assert.deepEqual(next.events,first.events);
});

test('the shared creator account cannot be enrolled as an unsigned individual publisher',async()=>{
 const binding={lane:t.lane,publisher:343768368,issue:7};
 const {source:unused,at:unusedAt,...data}=t;
 const row={id:1,user:{id:343768368},issue_url:'https://api.github.com/repos/hdog960/Mythwrought-dev-hq/issues/7',html_url:'https://github.com/hdog960/Mythwrought-dev-hq/issues/7#issuecomment-1',created_at:at,updated_at:at,body:'<!-- mythwrought-brainstorm:v1 -->\n```json\n'+JSON.stringify({...data,publish:true})+'\n```'};
 assert.equal(parsePublisherEvent(row,[binding]),null);
 let reads=0;const board=await collectBrainstorm({enabled:true,enrollment:[binding],pages:async()=>{reads++;return {items:[row]}},observedAt:at});assert.equal(board.state,'disabled');assert.equal(reads,0);
});
