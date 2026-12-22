import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import vm from 'node:vm';
import pkg from '../package.json' with {type:'json'};
import {APP_VERSION,assertAppRelease} from '../src/shared/release.js';
import {PAYROLL_HTML_VERSION} from '../src/features/payroll/payroll-html.js';
import {createJournalHtml} from '../src/features/reports/journal-html.js';
import {buildReport} from '../src/features/reports/reports.js';
import {releaseStamp} from '../scripts/frontend/release-stamp.mjs';
import {buildPwa} from '../scripts/build-pwa.mjs';
test('發行版本、薪資報表與 HTML 印記共用版本來源，混版阻擋啟動',()=>{
 assert.equal(APP_VERSION,'v'+pkg.version);
 assert.equal(PAYROLL_HTML_VERSION,APP_VERSION);
 const report=buildReport([{employeeId:'one',date:'2026-12-01',tasks:[{project:'範例',category:'現場',status:'done',hours:1,description:'測試'}]}],[{id:'one',name:'測試人員'}]);
 assert.ok(createJournalHtml(report,'12 月').includes(APP_VERSION));
 assert.ok(releaseStamp().includes('WORKPULSE_BUILD_VERSION='+JSON.stringify(APP_VERSION)));
 assert.doesNotThrow(()=>assertAppRelease(undefined));
 assert.doesNotThrow(()=>assertAppRelease(APP_VERSION));
 const root={setAttribute(key,value){this[key]=value;}};
 assert.throws(()=>assertAppRelease('v0.0.0',root),/release mismatch/);
 assert.equal(root.role,'alert');assert.match(root.textContent,/未清除本機資料/);
});
test('PWA 僅攔截本版完整資源網址，不將新版請求送入舊版快取',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'wp-release-'));
 try{
  await mkdir(join(dir,'src'));
  await writeFile(join(dir,'src','workpulse-app.js'),'const app=1');
  await writeFile(join(dir,'index.html'),'<head><!-- WORKPULSE_PWA_BUILD --></head>');
  const query='?v='+'a'.repeat(40),other='?v='+'b'.repeat(40);
  await buildPwa(dir,{assetQuery:query});
  const handlers={},scope='https://example.test/WorkPulse/';
  const worker=await readFile(join(dir,'sw.js'),'utf8');
  const hit={cached:true};
  vm.runInNewContext(worker,{URL,self:{registration:{scope},addEventListener:(name,fn)=>{handlers[name]=fn;}},caches:{open:async()=>({match:async()=>hit})}});
  function fetchResponse(path,method='GET',mode='cors'){
   let response;
   handlers.fetch({request:{method,url:scope+path,mode,headers:{has:()=>false}},respondWith:r=>{response=r;}});
   return response;
  }
  assert.equal(await fetchResponse('src/workpulse-app.js'+query),hit);
  assert.equal(await fetchResponse('index.html','GET','navigate'),hit);
  assert.equal(fetchResponse('src/workpulse-app.js'+other),undefined);
  assert.equal(fetchResponse('src/workpulse-app.js'),undefined);
  assert.equal(fetchResponse('src/workpulse-app.js'+query,'POST'),undefined);
  assert.equal(fetchResponse('private.json'+query),undefined);
 }finally{await rm(dir,{recursive:true,force:true});}
});
