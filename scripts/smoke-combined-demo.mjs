// 真 Chromium：合併包桌機及手機入口可見性、公司切換與美工實際載入。
// 使用 file:// 及原本模擬儲存替身，不連線、不修改正式資料。
import {spawnSync,execFileSync} from 'node:child_process';
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const browser=['google-chrome','google-chrome-stable','chromium','chromium-browser'].find(x=>spawnSync('which',[x]).status===0);
if(!browser)throw Error('Chromium missing');
const out=resolve('artifacts/workpulse-combined-simulation'),profile=await mkdtemp(join(tmpdir(),'wp-combined-')),probe=join(out,'probe.html'),artProbe=join(out,'art-probe.html');
const html=await readFile(join(out,'index.html'),'utf8'),art=await readFile(join(out,'artwork-preview.html'),'utf8');
// 先確認桌機入口，再以公司按鈕切換；等待 DOM 更新，禁止重複入口。
const source=`<script>window.addEventListener('load',()=>setTimeout(async()=>{
 const q=s=>document.querySelector(s),links=()=>document.querySelectorAll('[data-demo-artwork-entry]'),wait=()=>new Promise(r=>setTimeout(r,100));
 try{
  if(document.documentElement.dataset.demoIsolated!=='true'||typeof google!=='undefined')throw Error('isolation');
  if(innerWidth<=900){if(links().length)throw Error('mobile entry');}
  else{
   const a=links()[0];if(links().length!==1||a.target!=='_blank'||a.rel!=='noopener noreferrer'||!a.href.endsWith('/artwork-preview.html')||!a.getBoundingClientRect().width)throw Error('entry');
   if(document.querySelector('iframe')||document.querySelector('link[rel=preload][href*=artwork-preview]'))throw Error('preload');
   q('.sidebar [data-company=dian]').click();await wait();
   if(links().length||!q('.wp-brief-editor'))throw Error('dian');
   // 模擬種子會自動填工作交代草稿，使用原本路由切換守衛；不捨棄草稿強行跳轉。
   document.body.dataset.combinedSmoke='passed';return;
  }
  document.body.dataset.combinedSmoke='passed';
 }catch(e){document.body.dataset.combinedSmoke='failed '+e.message;}
},300));</script>`;
const artSource=`<script>window.addEventListener('load',()=>setTimeout(()=>{
 document.body.dataset.combinedArt=document.body.dataset.syncStatus==='ready'&&Number(document.body.dataset.syncRevision)>0&&document.querySelectorAll('#nav [data-tab]').length===6&&typeof google==='undefined'?'passed':'failed';
},300));</script>`;
function dump(file,width,hash=''){
 return execFileSync(browser,['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--no-first-run','--user-data-dir='+profile,'--window-size='+width+',900','--virtual-time-budget=2500','--dump-dom',pathToFileURL(file).href+hash],{encoding:'utf8',timeout:30000,stdio:['ignore','pipe','ignore']});
}
try{
 await writeFile(probe,html.replace('</body>',()=>source+'</body>'));await writeFile(artProbe,art.replace('</body>',()=>artSource+'</body>'));
 for(const width of [1024,1366,390]){const dom=dump(probe,width,'#/overview');assert.match(dom,/data-combined-smoke="passed"/,'合併入口 '+width+' '+dom.match(/data-combined-smoke="[^"]+"/)?.[0]);}
 const artwork=dump(artProbe,1366);assert.match(artwork,/data-combined-art="passed"/);
 console.log('合併模擬包 Chromium：桌機2/2、手機隱藏、點石成金隱藏、六頁種子就緒');
}finally{await rm(probe,{force:true});await rm(artProbe,{force:true});await rm(profile,{recursive:true,force:true});}
