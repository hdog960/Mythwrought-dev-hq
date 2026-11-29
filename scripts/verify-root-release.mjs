// Branch-based Pages fallback must serve the same source shell as the Actions build.
import {readFile,readdir} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
async function files(dir,prefix=''){
 const entries=await readdir(dir,{withFileTypes:true});
 return (await Promise.all(entries.map(e=>{const p=prefix?prefix+'/'+e.name:e.name;return e.isDirectory()?files(join(dir,e.name),p):p;}))).flat().sort();
}
const paths=(await files('src')).filter(p=>p!=='sw-template.js');
const hash=createHash('sha256');
for(const path of paths){
 const bytes=await readFile(join('src',path));hash.update(path).update(bytes);
 assert.deepEqual(await readFile(path),bytes,'Root/source mismatch: '+path);
}
const template=await readFile('src/sw-template.js','utf8');hash.update(template);
const version=hash.digest('hex').slice(0,16);
const actual=JSON.parse(await readFile('version.json','utf8'));
assert.equal(actual.version,version);
assert.match(actual.head,/^[a-f0-9]{40}$/);
assert.equal(execFileSync('git',['rev-parse',actual.head+':src'],{encoding:'utf8'}).trim(),execFileSync('git',['rev-parse','HEAD:src'],{encoding:'utf8'}).trim(),'Version source tree mismatch');
assert.equal(await readFile('sw.js','utf8'),template.replace('__CACHE_VERSION__',version).replace('__SHELL_ASSETS__',JSON.stringify(['./',...paths.map(p=>'./'+p)])));
console.log('Verified exact root release shell',paths.length,'files',version,actual.head);
