import {spawnSync,execFileSync} from 'node:child_process';
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const browser=['google-chrome','google-chrome-stable','chromium','chromium-browser'].find(x=>spawnSync('which',[x]).status===0);
if(!browser)throw Error('Chromium missing');
const out=resolve('artifacts/permission-candidate'),html=await readFile(join(out,'permission-console.html'),'utf8'),tmp=await mkdtemp(join(tmpdir(),'wp-permission-'));
const probe='<script>(()=>{const $=id=>document.getElementById(id),b=document.body,ok=(v,m)=>{if(!v)throw Error(m)};try{ok(b.dataset.company==="jie","initial");$("role-accountant").click();ok(b.dataset.dirty==="true"&&$("company").disabled,"dirty guard");$("cancel").click();ok(b.dataset.dirty==="false","cancel");$("role-artwork-editor").click();$("grant-artwork.write").click();ok($("save").disabled,"dependency");$("grant-artwork.read").click();ok(!$("save").disabled,"dependency resolved");$("save").click();ok(b.dataset.revision==="1"&&$("audit").textContent.includes("版本 1"),"save");$("company").value="dian";$("company").dispatchEvent(new Event("change"));ok(b.dataset.company==="dian"&&!$("audit").textContent.includes("版本 1"),"company isolation");$("role-dispatch-viewer").click();$("fault").value="before";$("save").click();const pending=b.dataset.pending;ok(b.dataset.phase==="uncertain"&&pending&&$("cancel").disabled&&$("company").disabled,"unknown guard");$("retry").click();ok(b.dataset.phase==="idle"&&b.dataset.revision==="2","before retry");$("role-dispatch-viewer").click();$("fault").value="lost";$("save").click();ok(b.dataset.phase==="uncertain"&&b.dataset.pending!==pending,"lost response");$("retry").click();ok(b.dataset.revision==="3"&&$("audit").querySelectorAll("article").length===2,"no duplicate audit");$("role-dispatch-viewer").click();$("fault").value="conflict";$("save").click();ok(b.dataset.phase==="conflict"&&$("save").disabled,"conflict");$("review").click();ok(b.dataset.phase==="reviewed"&&$("comparison").textContent.includes("最新版本 4"),"review");$("discard").click();ok(b.dataset.phase==="idle"&&b.dataset.revision==="4"&&b.dataset.dirty==="false","discard");ok(document.documentElement.scrollWidth<=innerWidth+2,"overflow");b.dataset.permissionSmoke="passed"}catch(e){b.dataset.permissionSmoke="failed "+e.message}})();</script>';
try{
 const file=join(tmp,'probe.html');await writeFile(file,html.replace('</body>',()=>probe+'</body>'));
 for(const width of [1024,1366]){
  const args=['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--no-first-run','--window-size='+width+',900','--virtual-time-budget=2000'];
  const dom=execFileSync(browser,[...args,'--user-data-dir='+join(tmp,'probe-'+width),'--dump-dom',pathToFileURL(file).href],{encoding:'utf8',timeout:45000,stdio:['ignore','pipe','ignore']});
  assert.match(dom,/data-permission-smoke="passed"/,'permission smoke '+width+' '+dom.match(/data-permission-smoke="[^"]+"/)?.[0]);
  const png=join(out,width+'-permission.png');execFileSync(browser,[...args,'--user-data-dir='+join(tmp,'shot-'+width),'--screenshot='+png,pathToFileURL(join(out,'permission-console.html')).href],{timeout:45000,stdio:'ignore'});
  const bytes=await readFile(png);assert.equal(bytes.readUInt32BE(16),width);assert.equal(bytes.readUInt32BE(20),900);
 }
 console.log('Permission console Chromium: 2/2 desktop viewports passed');
}finally{await rm(tmp,{recursive:true,force:true,maxRetries:12,retryDelay:200});}
