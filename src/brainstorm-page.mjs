import {participants,categories,activitySummary} from './brainstorm-ledger.mjs';
import {displayBoard,validBoard,proposalDraft,reviewFor,canExportProposal,reviewVersion,approvedForExport} from './brainstorm-store.mjs';
import {actions,badge,button,el,header,link,muted,panel,readLocal,saveLocal,time} from './ui.mjs';
import {businessSlots} from './business-slots.mjs';
const name=lane=>businessSlots.find(s=>s.id===lane)?'Business :'+lane.slice(-2):businessSlots.some(s=>s.legacyLane===lane)?lane+' (historical)':'Unknown';
const key='brainstorm-creator-review-v1';
const reviewOptions=['unreviewed','saved','further discussion','concept approved','archived'];
export function brainstormPage(notify,ledger,isCurrent=()=>true){
 const board=displayBoard(ledger);
 const state=validBoard(ledger)?ledger.state:'disabled';
 const exportAllowed=()=>isCurrent()&&canExportProposal(ledger);
 let saved=readLocal(key,{});if(!saved||typeof saved!=='object'||Array.isArray(saved))saved={};
 const search=el('input');search.type='search';search.placeholder='Search discussions';search.setAttribute('aria-label','Search discussions');
 const category=el('select','',...['All categories',...categories].map(c=>el('option','',c)));
 category.setAttribute('aria-label','Discussion category');
 const filter=el('select','',...['Active discussions','Top ideas','Saved','Archived'].map(c=>el('option','',c)));
 filter.setAttribute('aria-label','Discussion view');
 const results=el('div','stack');
 function render(){
  const q=search.value.trim().toLowerCase();
  const selection=board.filter(t=>(category.value==='All categories'||category.value===t.category)&&
   (!q||[t.title,t.body,...t.tags,...t.replies.map(r=>r.body)].join(' ').toLowerCase().includes(q))&&
   (filter.value==='Archived'?reviewFor(saved,t)==='archived':filter.value==='Saved'?reviewFor(saved,t)==='saved':reviewFor(saved,t)!=='archived'));
  if(filter.value==='Top ideas')selection.sort((a,b)=>b.support-a.support||a.concern-b.concern||Date.parse(b.lastAt)-Date.parse(a.lastAt));
  results.replaceChildren(...(selection.length?selection.map(t=>{
   const choice=el('select','',reviewOptions.map(v=>el('option','',v)));choice.value=reviewFor(saved,t);
   choice.setAttribute('aria-label','Local creator review for '+t.title);
   choice.addEventListener('change',()=>{const next={...saved,[t.id]:{state:choice.value,source:t.source,version:choice.value==='concept approved'?reviewVersion(t):null}};if(saveLocal(key,next)){saved=next;notify('Review saved on this device only');render();}else notify('Review could not be saved');});
   return panel(t.title,[badge(t.category,'blue'),muted(name(t.lane)+' · '+t.at),el('p','',t.body),
    muted(t.support+'/10 support · '+t.concern+'/10 concerns · '+t.replies.length+' replies'),link('Source',t.source),
    ...t.replies.map(r=>el('div','panel',el('strong','',name(r.lane)+(r.kind==='refinement'?' · Refinement':'')),muted(r.at),muted(r.parent===t.id?'Reply to original discussion':'Reply to '+(t.replies.find(x=>x.id===r.parent)?.lane?name(t.replies.find(x=>x.id===r.parent).lane):'earlier reply')),el('p','',r.body),link('Reply source',r.source))),
    el('label','','Creator review (local only)',choice),
    reviewFor(saved,t)==='concept approved'&&!approvedForExport(saved,t)?button('Review and reaffirm current proposal',()=>{
      const next={...saved,[t.id]:{state:'concept approved',source:t.source,version:reviewVersion(t)}};
      if(saveLocal(key,next)){saved=next;render();notify('Current proposal review saved on this device');}else notify('Review could not be saved');
    }):null,
    exportAllowed()&&approvedForExport(saved,t)?button('Export roadmap proposal draft',()=>{
      if(!exportAllowed()||!approvedForExport(saved,t)){notify('Current discussion evidence is unavailable; export blocked.');render();return;}
      const proposal=proposalDraft(t,reviewFor(saved,t));if(!proposal)return;
      const url=URL.createObjectURL(new Blob([JSON.stringify(proposal,null,2)],{type:'application/json'}));
      const a=el('a');a.href=url;a.download='mythwrought-proposal-'+t.id+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
      notify('Local proposal exported. Development not authorized.');
    }):null,muted('No review status authorizes development or sends an instruction.')]);
  }):[muted(board.length?'No matching discussions.':'No developer discussions received.')]));
 }
 for(const c of [search,category,filter])c.addEventListener(c===search?'input':'change',render);render();
 return [header('AUTO BRAINSTORM','Business developer collaboration and creator review'),
 panel('Board status',[muted('10 logical Business lanes. '+(state==='disabled'?'Shared publisher transport is not connected.':state==='current'?'Last collected board snapshot: '+ledger.observedAt:'Board coverage: '+state+'. Last available evidence is not live.')),
 muted(board.length+' received discussions. No invented messages or votes.'),
 state==='disabled'?muted('Public channel authorized; Business publisher enrollment deferred. Personal HQ completion does not require Business enrollment.'):null,
 link('Open public discussion and enrollment channel','https://github.com/hdog960/Mythwrought-dev-hq/issues/7','button'),
 !exportAllowed()&&board.length?muted('Historical or incomplete collection: proposal export is disabled until current evidence is restored.'):null,
 muted('Brainstorming is not development authorization. Creator reviews stay on this device.'),
 actions(...[search,category,filter])],{iconName:'book'}),results,
 panel('Discussion activity',[1,7].map(days=>{const s=activitySummary(board,Date.now(),days);return el('div','row',el('div','row-main',el('strong','',days===1?'Past 24 hours':'Past 7 days'),muted(s.newThreads+' new threads · '+s.replies+' replies · '+s.refinements+' refinements'),muted('Counts reflect only received ledger events.'),...s.top.map(t=>el('div','',link(t.title,t.source),' · '+t.support+'/10 support'))));}),{iconName:'signal'}),
 panel('Participants',[...businessSlots.map(slot=>el('div','row',el('div','row-main',el('strong','',name(slot.id)),muted('Last role: '+slot.lastRole+' · paused, unassigned'))))],{iconName:'users'})];
}
