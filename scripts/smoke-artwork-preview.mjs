// 實際 Chromium 展示驗收：保留原有各項功能，新增印刷與案件操作。
import {spawnSync,execFileSync} from 'node:child_process';
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
// 尋找可使用的 Chromium，沒有瀏覽器立即回報。
const browser=['google-chrome','google-chrome-stable','chromium','chromium-browser'].find(x=>spawnSync('which',[x]).status===0);
if(!browser)throw Error('Chromium missing');
const out=resolve('artifacts/artwork-preview'),html=await readFile(join(out,'artwork-preview.html'),'utf8'),tmp=await mkdtemp(join(tmpdir(),'artwork-preview-'));
// 嵌入操作探針，測試六頁切換、單位、月份、空資料、拖曳及印刷。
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
 for(const tab of ['projects','templates','printing','stock','statistics','overview']){
  document.querySelector('[data-tab='+tab+']').click();
  require(b.dataset.view===tab&&document.querySelector('[aria-current=page]').dataset.tab===tab,'navigation '+tab);
 }
 $('mode').click();require(b.dataset.empty==='true'&&b.dataset.stock==='0'&&document.querySelector('.empty'),'empty state');
 $('mode').click();require(b.dataset.empty==='false'&&Number(b.dataset.printed)>0,'restore');
 document.querySelector('[data-tab=projects]').click();
 const list=()=>[...document.querySelectorAll('[data-task-id]')].map(n=>n.dataset.taskId);
 const percent=()=>document.querySelector('[data-project-percent]').dataset.projectPercent;
 const p0=percent(),ids=list(),first=ids[0];
 const check=document.querySelector('[data-action=complete][data-id="'+first+'"]');check.click();
 require(percent()!==p0,'progress changes');
 document.querySelector('[data-action=complete][data-id="'+first+'"]').click();require(percent()===p0,'progress restores');
 document.querySelector('[data-action=down][data-id="'+first+'"]').click();require(list()[1]===first,'keyboard-accessible reorder');
 const drag=(source,slot,drop=true)=>{
  const dt=new DataTransfer();source.dispatchEvent(new DragEvent('dragstart',{bubbles:true,cancelable:true,dataTransfer:dt}));
  const target=document.querySelector('[data-slot="'+slot+'"]');
  target.dispatchEvent(new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer:dt}));
  if(drop)target.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt}));else source.dispatchEvent(new DragEvent('dragend',{bubbles:true,dataTransfer:dt}));
 };
 drag(document.querySelector('[data-drag-kind=task][data-drag-id="'+first+'"]'),0);require(list()[0]===first,'task drop reorder');
 const before=list().length,source=document.querySelector('[data-drag-kind=template]');
 drag(source,0,false);require(list().length===before&&!document.querySelector('.dragging'),'cancel no mutation');
 drag(source,0);require(list().length===before+1,'template drop');const added=list()[0];
 document.querySelector('[data-action=remove][data-id="'+added+'"]').click();require(list().length===before,'remove');
 const custom=document.querySelector('[data-form=custom]');custom.elements.title.value='測試客製項目';custom.requestSubmit();require(list().length===before+1,'custom add');
 document.querySelector('[data-tab=templates]').click();
 const tf=document.querySelector('[data-form=template]');tf.elements.title.value='測試模板';tf.elements.category.value='測試分類';tf.requestSubmit();require(document.querySelector('.library-items').parentElement&&document.getElementById('content').textContent.includes('測試模板'),'template create');
 document.querySelector('[data-tab=projects]').click();require(list().length===before+1,'project state across tabs');
 const form=document.querySelector('[data-form=case]');form.elements.storeId.value='__new';form.elements.newStoreName.value='測試新店';form.elements.title.value='測試新案';form.requestSubmit();
 require(percent()==='none'&&list().length===0,'new case zero tasks');
 const add=document.querySelector('[data-action=add-template]:not(:disabled)');add.click();require(list().length===1&&percent()==='0','add fallback');
 document.querySelector('[data-action=complete]').click();require(percent()==='100','complete new case');
 // 印刷登記及實印更新不可增加庫存。
 $('unit').value='張';$('unit').dispatchEvent(new Event('change'));
 $('month').value='2026-12';$('month').dispatchEvent(new Event('change'));
 document.querySelector('[data-tab=printing]').click();
 const stock=b.dataset.stock,initialPrinted=Number(b.dataset.printed);
 const pf=document.querySelector('[data-form=print-product]');pf.elements.sku.value='TEST-SKU';pf.elements.name.value='測試印刷品';pf.elements.specification.value='A4';pf.elements.material.value='防水紙';pf.requestSubmit();
 require($('content').textContent.includes('TEST-SKU'),'product added');
 const bf=document.querySelector('[data-form=print-batch]');bf.elements.productId.value=[...bf.elements.productId.options].find(o=>o.textContent.includes('TEST-SKU')).value;bf.elements.planned.value='100';bf.elements.printed.value='40';bf.requestSubmit();
 require(Number(b.dataset.printed)===initialPrinted+40&&b.dataset.stock===stock,'print without receipt');
 const af=[...document.querySelectorAll('[data-form=print-actual]')].find(f=>f.closest('tr').textContent.includes('測試印刷品'));af.elements.printed.value='50';af.requestSubmit();require(Number(b.dataset.printed)===initialPrinted+50&&b.dataset.stock===stock,'actual update');
 // 實際庫存流水：點收、超額阻擋、指定店家出庫、退回及盤點。
 document.querySelector('[data-tab=stock]').click();
 const movementForms=()=>[...document.querySelectorAll('[data-form=stock-movement]')];
 const baseStock=Number(b.dataset.stock);
 let receipt=movementForms()[0];receipt.elements.batchId.value='b-partial';receipt.elements.quantity.value='10';receipt.requestSubmit();
 require(Number(b.dataset.stock)===baseStock+10,'receipt increases inventory');
 receipt=movementForms()[0];receipt.elements.batchId.value='b-partial';receipt.elements.quantity.value='999999';receipt.requestSubmit();
 require(Number(b.dataset.stock)===baseStock+10,'over receipt blocked');
 let issue=movementForms()[1];issue.elements.productId.value='p0';issue.elements.storeId.value='store-0';issue.elements.quantity.value='5';issue.requestSubmit();
 require(Number(b.dataset.stock)===baseStock+5,'store issue');
 issue=movementForms()[1];issue.elements.kind.value='return';issue.elements.productId.value='p0';issue.elements.storeId.value='store-0';issue.elements.quantity.value='2';issue.requestSubmit();
 require(Number(b.dataset.stock)===baseStock+7,'store return');
 const adjust=movementForms()[2];adjust.elements.productId.value='p0';adjust.elements.quantity.value='-1';adjust.elements.reason.value='測試盤點';adjust.requestSubmit();
 require(Number(b.dataset.stock)===baseStock+6,'adjustment');
 const filter=document.querySelector('[name=stockStore]');filter.value='store-0';filter.dispatchEvent(new Event('change'));
 require(Number(b.dataset.stock)===baseStock+6&&document.querySelector('[name=stockStore]').value==='store-0','store filter leaves stock unchanged');
 require(document.documentElement.scrollWidth<=innerWidth+2,'stock page overflow');
 // 需求頁驗證品項切換、單位隔離、首月無建議及空資料復原。
 document.querySelector('[data-tab=statistics]').click();
 require(document.querySelector('[data-demand-report=true]')&&document.querySelector('[data-restock]'),'demand report');
 const dp=document.querySelector('[name=demandProduct]');dp.value='p1';dp.dispatchEvent(new Event('change'));require(document.querySelector('[name=demandProduct]').value==='p1','demand SKU selection');
 $('month').value='2026-07';$('month').dispatchEvent(new Event('change'));require(!document.querySelector('[data-restock]'),'short history no recommendation');
 $('unit').value='卷';$('unit').dispatchEvent(new Event('change'));require(document.querySelector('[data-demand-report]').dataset.demandUnit==='卷'&&document.querySelector('[name=demandProduct]').value==='roll','demand unit isolation');
 $('mode').click();require(!document.querySelector('[name=demandProduct]')&&document.querySelector('.empty'),'demand empty');$('mode').click();
 require(document.querySelector('[name=demandProduct]')&&document.documentElement.scrollWidth<=innerWidth+2,'demand restore/layout');
 document.querySelector('[data-tab=overview]').click();require(document.body.dataset.view==='overview','dashboard return');
 require(document.documentElement.scrollWidth<=innerWidth+2,'page overflow');
 b.dataset.smoke='passed';
}catch(e){document.body.dataset.smoke='failed '+e.message;}
</script>`;
// 分別驗證 1024 與 1366 寬度，輸出實際截圖並核對 PNG 尺寸。
try{
 const test=join(tmp,'probe.html');await writeFile(test,html.replace('</body>',()=>probe+'</body>'));
 for(const width of [1024,1366]){
  const args=['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--no-first-run','--user-data-dir='+join(tmp,'profile-'+width),'--window-size='+width+',900'];
  const dom=execFileSync(browser,[...args,'--dump-dom',pathToFileURL(test).href],{encoding:'utf8',timeout:30000,stdio:['ignore','pipe','ignore']});
  assert.match(dom,/data-smoke="passed"/,'Artwork preview probe '+width+' '+dom.match(/data-smoke="[^"]+"/)?.[0]);
  const board=join(tmp,'board.html');await writeFile(board,html.replace('</body>','<script>document.querySelector("[data-tab=projects]").click();</script></body>'));
  const printing=join(tmp,'printing.html');await writeFile(printing,html.replace('</body>','<script>document.querySelector("[data-tab=printing]").click();</script></body>'));
  const stockPage=join(tmp,'stock.html');await writeFile(stockPage,html.replace('</body>','<script>document.querySelector("[data-tab=stock]").click();</script></body>'));
  const demandPage=join(tmp,'demand.html');await writeFile(demandPage,html.replace('</body>','<script>document.querySelector("[data-tab=statistics]").click();</script></body>'));
  for(const [view,file] of [['overview',join(out,'artwork-preview.html')],['projects',board],['printing',printing],['stock',stockPage],['statistics',demandPage]]){
   const png=join(out,width+'-'+view+'.png');
   execFileSync(browser,[...args,'--screenshot='+png,pathToFileURL(file).href],{timeout:30000,stdio:'ignore'});
   const bytes=await readFile(png);assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');assert.equal(bytes.readUInt32BE(16),width);assert.equal(bytes.readUInt32BE(20),900);
  }
 }
 console.log('Artwork preview real Chrome: 2/2 desktop widths, six tabs, unit/month filters, empty/restore, screenshots');
}finally{await rm(tmp,{recursive:true,force:true});}
