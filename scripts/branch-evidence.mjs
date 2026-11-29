import {isSha,isISO} from '../src/model.mjs';
export function branchEvidence(developer,inventory,observedAt){
 if(!isSha(developer.head)||!isISO(observedAt))throw Error('Invalid branch evidence identity');
 const checks=inventory?.[0],statuses=inventory?.[1];
 const complete=[checks,statuses].every(x=>x?.status==='fulfilled'&&!x.value?.limited&&Array.isArray(x.value?.items));
 const c=checks?.status==='fulfilled'?(checks.value.items??[]).filter(x=>x.head_sha===developer.head):[];
 const s=statuses?.status==='fulfilled'?(statuses.value.items??[]):[];
 const failures=c.some(x=>x.status==='completed'&&['failure','cancelled','timed_out','action_required','startup_failure','error'].includes(x.conclusion))||s.some(x=>['failure','error'].includes(x.state));
 const pending=c.some(x=>x.status!=='completed')||s.some(x=>x.state==='pending');
 return {head:developer.head,observedAt,checkCount:c.length,statusCount:s.length,
  state:failures?'failure observed':pending?'pending observed':!complete?'coverage unavailable':!c.length&&!s.length?'no checks observed':'results observed; creator gate unverified',
  source:'https://github.com/hdog960/Mythwrought/commit/'+developer.head};
}
