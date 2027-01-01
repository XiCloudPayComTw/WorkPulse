import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm} from 'node:fs/promises';
import {resolve,dirname,join} from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync,spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const script=fileURLToPath(new URL('../scripts/stage-pages-with-preview.mjs',import.meta.url));
const paths=['.nojekyll','index.html','demo-seed.js','demo-app.js','artwork-entry.js','artwork-entry.css','preview-roles.js','preview-roles.css','artwork-preview.html','favicon.svg','styles/admin.css','styles/attendance.css','styles/base.css','styles/cloud.css','styles/daily-work.css','styles/field-mobile.css','styles/index.css','styles/legacy-review.css','styles/payroll.css','styles/reports.css','styles/stability.css','使用說明.txt'];
test('Pages release staging accepts only the checked preview and preserves the original root',async()=>{
 const cwd=await mkdtemp(join(tmpdir(),'wp-stage-gate-'));
 try{
  const git=(...args)=>execFileSync('git',args,{cwd,encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
  git('init','-q');git('-c','user.name=Preview test','-c','user.email=preview@example.test','commit','--allow-empty','-m','fixture');
  const sha=git('rev-parse','HEAD');
  const root=join(cwd,'dist'),preview=join(cwd,'artifacts/workpulse-pages-preview'),out=join(cwd,'artifacts/workpulse-pages-site');
  await mkdir(root,{recursive:true});await writeFile(join(root,'index.html'),'ROOT-SENTINEL');await writeFile(join(root,'sw.js'),'// ROOT WORKER');
  const files={};for(const p of paths){const target=join(preview,p);await mkdir(dirname(target),{recursive:true});
   const content=p.endsWith('.html')?"<meta http-equiv=\"Content-Security-Policy\" content=\"connect-src 'none'\">":p;
   await writeFile(target,content);files[p]=createHash('sha256').update(content).digest('hex');
  }
  const manifest={version:1,sourceCommit:sha,simulation:true,production:false,realBackend:false,files};
  const manifestPath=join(preview,'preview-version.json');
  const save=()=>writeFile(manifestPath,JSON.stringify(manifest));await save();
  const run=()=>spawnSync(process.execPath,[script],{cwd,encoding:'utf8'});
  const ok=run();assert.equal(ok.status,0,ok.stderr);assert.equal(await readFile(join(out,'index.html'),'utf8'),'ROOT-SENTINEL');assert.equal(await readFile(join(out,'preview/demo-app.js'),'utf8'),'demo-app.js');
  manifest.sourceCommit='0'.repeat(40);await save();assert.notEqual(run().status,0,'reject wrong source commit');
  manifest.sourceCommit=sha;await save();await writeFile(join(preview,'demo-app.js'),'changed');assert.notEqual(run().status,0,'reject changed file');
  await writeFile(join(preview,'demo-app.js'),'demo-app.js');await writeFile(join(preview,'Code.gs'),'unexpected');assert.notEqual(run().status,0,'reject non-allowlisted file');
  assert.equal(await readFile(join(root,'index.html'),'utf8'),'ROOT-SENTINEL');assert.equal(await readFile(join(root,'sw.js'),'utf8'),'// ROOT WORKER');
 }finally{await rm(cwd,{recursive:true,force:true});}
});
