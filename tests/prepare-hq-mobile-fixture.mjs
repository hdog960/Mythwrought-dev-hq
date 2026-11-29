// Synthetic browser-only fixture. Never deploy or persist as actual HQ evidence.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {registry,git} from '../config/sources.mjs';
import {isSnapshot} from '../src/model.mjs';
const old=JSON.parse(await readFile('data/snapshot.json','utf8'));
const t=new Date().toISOString(), head='a'.repeat(40), source='https://github.com/hdog960/Mythwrought/issues/538#issuecomment-1';
const developers=registry.map(({reportSources,ownershipSource,checkpointSource,scopePaths,...d})=>({...d,
 registeredSources:reportSources.map(s=>git(s.repository,'/issues/'+s.number)),head:d.id==='gameplay'?head:null,
 reportFeedState:d.id==='gameplay'?'ok':null,requiredGate:d.id==='gameplay'?{head,state:'clear',source}:null}));
const fixture={...old,generatedAt:t,developers,reports:[],dependencies:[],handoffs:[],health:{...old.health,lastAttempt:t,lastSuccess:t}};
if(!isSnapshot(fixture))throw Error('Browser fixture invalid');
await mkdir('.local',{recursive:true});await writeFile('.local/snapshot.json',JSON.stringify(fixture));
