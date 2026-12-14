// 以真 Chromium 核對獨立驗收包，確保未連線且各本機功能有資料。
import {spawnSync,execFileSync} from 'node:child_process';
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const browser=['google-chrome','google-chrome-stable','chromium','chromium-browser'].find(x=>spawnSync('which',[x]).status===0);
if(!browser)throw Error('Chromium missing');
const out=resolve('artifacts/workpulse-simulation'),profile=await mkdtemp(join(tmpdir(),'wp-demo-')),probe=join(out,'probe.html');
const html=await readFile(join(out,'index.html'),'utf8');
// DOM 探針只加入臨時驗收檔，不隨展示包提供。
const source=`<script>window.addEventListener('load',()=>setTimeout(()=>{
const r=location.hash.slice(2),q=s=>document.querySelector(s),body=document.body;
const store=JSON.parse(localStorage.getItem('workpulse:v1')),rows=JSON.parse(localStorage.getItem('workpulse-attendance-v1'));
const markers={insights:'[data-react-report=true]',attendance:'[data-react-attendance=true]',entry:'[data-react-journal=true]',history:'[data-react-history=true]',settings:'[data-react-settings=true]',dispatch:'.wp-brief-editor'};
let ok=document.documentElement.dataset.demoIsolated==='true'&&store.journals.length>0&&rows.length>0&&!!q(markers[r])&&typeof google==='undefined';
if(r==='entry')ok=ok&&q('[data-field=description][data-task="0"]')?.value.includes('模擬工作');
if(r==='dispatch')ok=ok&&q('[data-brief-field=location]')?.value==='模擬案場 A';
body.dataset.demoSmoke=ok?'passed':'failed';
},300));</script>`;
try{
 await writeFile(probe,html.replace('</body>',()=>source+'</body>'));
 for(const route of ['insights','attendance','entry','history','settings','dispatch']){
  const dom=execFileSync(browser,['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--no-first-run','--user-data-dir='+profile,'--window-size=1366,900','--virtual-time-budget=2000','--dump-dom',pathToFileURL(probe).href+'#/'+route],{encoding:'utf8',timeout:30000,stdio:['ignore','pipe','ignore']});
  assert.match(dom,/data-demo-smoke="passed"/,'模擬驗收 '+route+' '+dom.match(/data-demo-smoke="[^"]+"/)?.[0]);
 }
 console.log('原網站獨立模擬驗收：6/6 路由');
}finally{await rm(probe,{force:true});await rm(profile,{recursive:true,force:true});}
