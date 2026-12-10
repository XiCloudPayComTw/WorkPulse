import {spawnSync,execFileSync} from 'node:child_process';
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const browser=['google-chrome','google-chrome-stable','chromium','chromium-browser'].find(x=>spawnSync('which',[x]).status===0);
if(!browser)throw Error('Chromium missing');
const out=resolve('artifacts/artwork-preview'),html=await readFile(join(out,'artwork-preview.html'),'utf8'),tmp=await mkdtemp(join(tmpdir(),'artwork-preview-'));
const probe=`<script>
try{
 const b=document.body,$=id=>document.getElementById(id),require=(v,m)=>{if(!v)throw Error(m);};
 require(b.dataset.view==='overview'&&Number(b.dataset.printed)>0,'initial data');
 require(document.querySelectorAll('.metric').length===4,'metrics');
 const printed=b.dataset.printed;
 $('unit').value='卷';$('unit').dispatchEvent(new Event('change'));
 require(b.dataset.unit==='卷'&&Number(b.dataset.printed)<Number(printed),'unit filter');
 $('month').value='2026-07';$('month').dispatchEvent(new Event('change'));
 require(Number(b.dataset.printed)>0,'month filter');
 for(const tab of ['projects','templates','printing','statistics','overview']){
  document.querySelector('[data-tab='+tab+']').click();
  require(b.dataset.view===tab&&document.querySelector('[aria-current=page]').dataset.tab===tab,'navigation '+tab);
 }
 $('mode').click();require(b.dataset.empty==='true'&&b.dataset.stock==='0'&&document.querySelector('.empty'),'empty state');
 $('mode').click();require(b.dataset.empty==='false'&&Number(b.dataset.printed)>0,'restore');
 require(document.documentElement.scrollWidth<=innerWidth+2,'page overflow');
 b.dataset.smoke='passed';
}catch(e){document.body.dataset.smoke='failed '+e.message;}
</script>`;
try{
 const test=join(tmp,'probe.html');await writeFile(test,html.replace('</body>',()=>probe+'</body>'));
 for(const width of [1024,1366]){
  const args=['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--no-first-run','--user-data-dir='+join(tmp,'profile-'+width),'--window-size='+width+',900'];
  const dom=execFileSync(browser,[...args,'--dump-dom',pathToFileURL(test).href],{encoding:'utf8',timeout:30000,stdio:['ignore','pipe','ignore']});
  assert.match(dom,/data-smoke="passed"/,'Artwork preview probe '+width+' '+dom.match(/data-smoke="[^"]+"/)?.[0]);
  const png=join(out,width+'-overview.png');
  execFileSync(browser,[...args,'--screenshot='+png,pathToFileURL(join(out,'artwork-preview.html')).href],{timeout:30000,stdio:'ignore'});
  const bytes=await readFile(png);assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');assert.equal(bytes.readUInt32BE(16),width);assert.equal(bytes.readUInt32BE(20),900);
 }
 console.log('Artwork preview real Chrome: 2/2 desktop widths, five tabs, unit/month filters, empty/restore, screenshots');
}finally{await rm(tmp,{recursive:true,force:true});}
