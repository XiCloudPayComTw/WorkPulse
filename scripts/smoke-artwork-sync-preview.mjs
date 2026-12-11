// 真實 Chromium 同步驗收：兩種桌機寬度、斷線、重送、衝突、任務完成及截圖。
import {spawnSync,execFileSync} from 'node:child_process';
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const browser=['google-chrome','google-chrome-stable','chromium','chromium-browser'].find(x=>spawnSync('which',[x]).status===0);
if(!browser)throw Error('Chromium missing');
const out=resolve('artifacts/artwork-sync-preview'),html=await readFile(join(out,'artwork-sync-preview.html'),'utf8'),tmp=await mkdtemp(join(tmpdir(),'wp-artwork-sync-'));
const probe=`<script>(async()=>{
 const b=document.body,$=id=>document.getElementById(id),require=(v,m)=>{if(!v)throw Error(m);};
 const wait=async()=>{for(let i=0;i<8;i++)await Promise.resolve();};
 try{
 await wait();require(b.dataset.syncStatus==='ready'&&b.dataset.syncStock==='10','initial');
 $('fault').value='offline';$('issue').click();await wait();require(b.dataset.syncStatus==='uncertain'&&b.dataset.syncStock==='10'&&$('issue').disabled,'offline');
 const original=b.dataset.syncPending;require(original.length>0&&$('refresh').disabled,'pending guard');
 $('retry').click();await wait();require(b.dataset.syncStatus==='ready'&&b.dataset.syncStock==='8','retry');
 $('fault').value='lost';$('issue').click();await wait();require(b.dataset.syncStatus==='uncertain'&&b.dataset.syncStock==='8','lost response');
 const n=Number($('event-count').textContent);$('retry').click();await wait();require(b.dataset.syncStock==='6'&&Number($('event-count').textContent)===n,'deduplicated');
 $('other').click();$('issue').click();await wait();require(b.dataset.syncStatus==='rejected'&&b.dataset.syncStock==='6','conflict');
 $('refresh').click();await wait();require(b.dataset.syncStatus==='ready'&&b.dataset.syncStock==='5','refresh');
 $('complete').click();await wait();require($('progress').textContent.includes('100%')&&b.dataset.syncStock==='5','task');
 require(document.documentElement.scrollWidth<=innerWidth+2,'overflow');
 b.dataset.syncSmoke='passed';
 }catch(error){b.dataset.syncSmoke='failed '+error.message;}
})();</script>`;
try{
 const file=join(tmp,'probe.html');await writeFile(file,html.replace('</body>',()=>probe+'</body>'));
 for(const width of [1024,1366]){
  const args=['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--no-first-run','--user-data-dir='+join(tmp,'profile-'+width),'--window-size='+width+',900','--virtual-time-budget=2000'];
  const dom=execFileSync(browser,[...args,'--dump-dom',pathToFileURL(file).href],{encoding:'utf8',timeout:30000,stdio:['ignore','pipe','ignore']});
  assert.match(dom,/data-sync-smoke="passed"/,'同步驗收 '+width+' '+dom.match(/data-sync-smoke="[^"]+"/)?.[0]);
  const png=join(out,width+'-sync.png');execFileSync(browser,[...args,'--screenshot='+png,pathToFileURL(join(out,'artwork-sync-preview.html')).href],{timeout:30000,stdio:'ignore'});
  const bytes=await readFile(png);assert.equal(bytes.readUInt32BE(16),width);assert.equal(bytes.readUInt32BE(20),900);
 }
 console.log('美工同步模擬 Chromium：2/2 桌機尺寸通過');
}finally{await rm(tmp,{recursive:true,force:true});}
