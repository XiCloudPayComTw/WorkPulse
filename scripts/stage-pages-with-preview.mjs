// Final Pages container: preserve verified root bytes; add only reviewed static preview.
import {cp,mkdir,readFile,writeFile,rm,readdir,lstat} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
const root=resolve('dist'),preview=resolve('artifacts/workpulse-pages-preview'),out=resolve('artifacts/workpulse-pages-site');
const expected=['.nojekyll','index.html','demo-seed.js','demo-app.js','artwork-entry.js','artwork-entry.css','preview-roles.js','preview-roles.css','artwork-preview.html','favicon.svg','styles/admin.css','styles/attendance.css','styles/base.css','styles/cloud.css','styles/daily-work.css','styles/field-mobile.css','styles/index.css','styles/legacy-review.css','styles/payroll.css','styles/reports.css','styles/stability.css','使用說明.txt'].sort();
async function inventory(root,prefix=''){
 const files={};for(const name of await readdir(join(root,prefix))){
  const rel=prefix+name,p=join(root,rel),s=await lstat(p);
  assert.ok(!s.isSymbolicLink(),'symlink '+rel);
  if(s.isDirectory())Object.assign(files,await inventory(root,rel+'/'));
  else{assert.ok(s.isFile(),'nonfile '+rel);files[rel]=createHash('sha256').update(await readFile(p)).digest('hex');}
 }return Object.fromEntries(Object.entries(files).sort(([a],[b])=>a.localeCompare(b,'en')));
}
const manifest=JSON.parse(await readFile(join(preview,'preview-version.json'),'utf8'));
const sha=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
assert.equal(manifest.version,1);assert.equal(manifest.sourceCommit,sha);
assert.equal(manifest.simulation,true);assert.equal(manifest.production,false);assert.equal(manifest.realBackend,false);
assert.deepEqual(Object.keys(manifest.files).sort(),expected);
const incoming=await inventory(preview);
assert.deepEqual(Object.keys(incoming).sort(),[...expected,'preview-version.json'].sort());
for(const p of expected)assert.equal(incoming[p],manifest.files[p],'preview checksum '+p);
for(const p of ['index.html','artwork-preview.html']){
 const html=await readFile(join(preview,p),'utf8');
 assert.match(html,/connect-src 'none'/);assert.doesNotMatch(html,/workpulse-pwa-build|rel=["']manifest["']|https:\/\/script\.google\.com\/macros\/s\//i);
}
const before=await inventory(root);assert.ok(before['index.html']);assert.ok(before['sw.js']);
assert.ok(Object.keys(before).every(p=>!p.startsWith('preview/')&&p!=='preview'));
await rm(out,{recursive:true,force:true});await mkdir(out,{recursive:true});
await cp(root,out,{recursive:true});await cp(preview,join(out,'preview'),{recursive:true});
const after=await inventory(out),actualRoot={},actualPreview={};
for(const [p,h] of Object.entries(after)){if(p.startsWith('preview/'))actualPreview[p.slice(8)]=h;else actualRoot[p]=h;}
assert.deepEqual(actualRoot,before,'original Pages root changed');
assert.deepEqual(actualPreview,incoming,'preview copied incorrectly');
assert.deepEqual(await inventory(root),before,'dist changed');
console.log('Pages staged: original root byte-identical; preview verified '+sha+' at /preview/; no GAS files');
