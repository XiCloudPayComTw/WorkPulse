import {createServer} from 'node:http';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {spawn,spawnSync} from 'node:child_process';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import assert from 'node:assert/strict';
const root=resolve('artifacts/workpulse-pages-preview'),prefix='/WorkPulse/preview/';
const manifest=JSON.parse(await readFile(join(root,'preview-version.json'),'utf8'));
const browser=['google-chrome','google-chrome-stable','chromium','chromium-browser'].find(x=>spawnSync('which',[x]).status===0);assert.ok(browser);
const profile=await mkdtemp(join(tmpdir(),'wp-online-preview-'));
const driver=String.raw`<!doctype html><html><head><meta charset="utf-8"></head><body><iframe id="app" width="1366" height="900"></iframe><script>
localStorage.setItem('workpulse:v1','outside-sentinel');
const frame=document.getElementById('app');
let stage='boot';
const wait=async(name,fn)=>{stage=name;document.body.dataset.stage=name;for(let i=0;i<120;i++){if(fn())return;await new Promise(r=>setTimeout(r,50));}throw Error('not-ready: '+name);};
(async()=>{try{
 frame.src='./index.html#/overview';
 await wait('app-entry',()=>frame.contentDocument?.documentElement.dataset.demoIsolated==='true'&&frame.contentDocument?.querySelector('[data-demo-artwork-entry]'));
 const d=frame.contentDocument,w=frame.contentWindow;
 if(localStorage.getItem('workpulse:v1')!=='outside-sentinel'||w.localStorage.getItem('workpulse:v1')==='outside-sentinel'||typeof w.google!=='undefined')throw Error('isolation');
 if(d.querySelector('meta[name=workpulse-pwa-build]'))throw Error('pwa');
 d.querySelector('.nav-list [data-view=history]').click();await wait('history-compact',()=>d.querySelectorAll('#history-results [data-action=toggle-day]').length>1);
 const dates=()=>[...d.querySelectorAll('#history-results [data-action=toggle-day]')],expanded=()=>dates().filter(x=>x.getAttribute('aria-expanded')==='true');
 if(expanded().length!==0)throw Error('history initially expanded');dates()[0].click();if(expanded().length!==1)throw Error('history open');dates()[1].click();if(expanded().length!==1||expanded()[0].dataset.date!==dates()[1].dataset.date)throw Error('history single day');dates()[1].click();if(expanded().length!==0)throw Error('history close');
 d.querySelector('.nav-list [data-view=settings]').click();await wait('admin-settings',()=>d.querySelector('#page-content > #preview-role-panel:not([hidden])'));
 const panel=d.getElementById('preview-role-panel');if(panel.open||d.querySelector('[data-preview-admin-entry]')||w.getComputedStyle(d.querySelector('#page-content')).display==='none')throw Error('settings integration');panel.querySelector('summary').click();if(!panel.open)throw Error('settings role expand');
 if(panel.querySelector('.role-workspace')?.children.length!==3)throw Error('admin columns');
 const actor=panel.querySelector('[aria-label="模擬操作身分"]');actor.value='sim-dev';actor.dispatchEvent(new w.Event('change'));
 const save=[...panel.querySelectorAll('button')].find(b=>b.textContent==='儲存模擬角色');if(!save.disabled)throw Error('employee edit');
 const capability=panel.querySelector('[aria-label="測試能力"]');capability.value='accounting.calculate';capability.dispatchEvent(new w.Event('change'));
 [...panel.querySelectorAll('button')].find(b=>b.textContent==='測試權限').click();if(panel.querySelector('[data-allowed]')?.dataset.allowed!=='true')throw Error('role decision');
 w.localStorage.setItem('workpulse:selected-person:v1','sim-dev');if(localStorage.getItem('workpulse-preview:data:v1:workpulse:selected-person:v1')!=='sim-dev')throw Error('preview persistence');
 if(localStorage.getItem('workpulse:v1')!=='outside-sentinel')throw Error('root changed');
 // Owner edits a real draft, cancels, then saves. Verify persisted permission and company-filtered history.
 actor.value='owner';actor.dispatchEvent(new w.Event('change'));
 panel.querySelector('[data-employee-id="sim-design"]').click();
 const company=panel.querySelector('[aria-label="公司"]'),accountant=()=>panel.querySelector('.role-choice-grid input[value=accountant]');
 accountant().click();if(panel.dataset.dirty!=='true'||!company.disabled||save.disabled||!panel.querySelector('[data-employee-id="sim-dev"]').disabled)throw Error('role draft guard');
 [...panel.querySelectorAll('button')].find(b=>b.textContent==='取消變更').click();
 if(accountant().checked||company.disabled||panel.dataset.dirty!=='false')throw Error('cancel role draft');
 accountant().click();save.click();
 if(panel.dataset.dirty!=='false'||!JSON.parse(w.localStorage.getItem('workpulse-preview-roles:v1')).memberships.find(m=>m.employeeId==='sim-design').roles.includes('accountant'))throw Error('save role draft');
 if(!panel.querySelector('[data-audit-action="role-save"]'))throw Error('role audit');
 actor.value='sim-design';actor.dispatchEvent(new w.Event('change'));
 capability.value='accounting.calculate';capability.dispatchEvent(new w.Event('change'));
 [...panel.querySelectorAll('button')].find(b=>b.textContent==='測試權限').click();if(panel.querySelector('[data-allowed]')?.dataset.allowed!=='true')throw Error('saved role grant');
 company.value='dian';company.dispatchEvent(new w.Event('change'));
 if(actor.value==='owner'||panel.querySelectorAll('.role-member').length!==2||panel.querySelector('[data-audit-action="role-save"]'))throw Error('company role scope');
 company.value='jie';company.dispatchEvent(new w.Event('change'));
 const artButton=d.querySelector('[data-demo-artwork-entry]');if(artButton.tagName!=='BUTTON')throw Error('new tab entry');artButton.click();
 await wait('artwork-ready',()=>d.querySelector('#wp-preview-artwork-frame')?.contentDocument?.body?.dataset.syncStatus==='ready');
 const af=d.querySelector('#wp-preview-artwork-frame'),ad=af.contentDocument;
 if(af.hidden||ad.documentElement.dataset.wpEmbedded!=='true'||ad.querySelectorAll('#nav [data-tab]').length!==6)throw Error('embedded workspace');
 if(d.querySelector('.wp-preview-slider').style.getPropertyValue('--slide-color')!=='#1769d3'||ad.querySelector('#nav .wp-preview-slider')?.style.getPropertyValue('--slide-color')!=='#1769d3')throw Error('unified nav color');
 if(w.getComputedStyle(d.querySelector('#page-content')).display!=='none'||af.contentWindow.getComputedStyle(ad.querySelector('.rail')).display!=='none')throw Error('duplicate shell');
 ad.querySelector('[data-tab=projects]').click();await wait('projects',()=>ad.body.dataset.view==='projects');
 if(!ad.querySelector('#nav .wp-preview-slider'))throw Error('subnav slider');
 const cards=[...ad.querySelectorAll('.library-panel [data-library-id]')];
 if(cards.length!==96||new Set(cards.map(c=>c.dataset.libraryId)).size!==96)throw Error('catalog count');
 const visibleCards=()=>[...ad.querySelectorAll('.library-panel .library-group:not([hidden]) [data-library-id]')];
 const visible=visibleCards();if(visible.length!==5||new Set(visible.map(c=>[c.offsetWidth,c.offsetHeight].join('x'))).size!==1)throw Error('category card size');
 const tab=ad.querySelector('[data-catalog-category="店內圖貼"]');if(!tab)throw Error('category tabs');tab.click();if(visibleCards().length!==12||tab.getAttribute('aria-pressed')!=='true')throw Error('category switch');
 if(!cards.some(c=>c.textContent.includes('QR CORD貼'))||!ad.querySelector('.catalog-spare'))throw Error('catalog metadata');
 const aw=af.contentWindow,drag=ad.querySelector('.library-panel .library-group:not([hidden]) [draggable=true]'),slot=ad.querySelector('[data-slot="0"]'),beforeTasks=ad.querySelectorAll('[data-task-id]').length;
 const transfer=new aw.DataTransfer();drag.dispatchEvent(new aw.DragEvent('dragstart',{bubbles:true,cancelable:true,dataTransfer:transfer}));
 slot.dispatchEvent(new aw.DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer:transfer}));
 if(!slot.classList.contains('over'))throw Error('insertion gap');
 slot.dispatchEvent(new aw.DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:transfer}));
 await wait('drag-insert',()=>ad.body.dataset.syncStatus==='ready'&&ad.querySelectorAll('[data-task-id]').length===beforeTasks+1);
 ad.querySelector('[data-tab=stock]').click();await wait('stock-controls',()=>ad.querySelector('[data-form="stock-quick"]'));
 const q=()=>ad.querySelector('[data-form="stock-quick"] input[name=target]'),original=Number(q().value);
 ad.querySelector('[data-form="stock-quick"] button[value=plus]').click();await wait('stock-increment',()=>ad.body.dataset.syncStatus==='ready'&&Number(q()?.value)===original+1);
 if(!ad.querySelector('[data-form="print-product"]'))throw Error('stock add form');
 ad.querySelector('[data-tab=overview]').click();await wait('charts',()=>ad.querySelector('.wp-chart-line')&&ad.querySelector('.wp-ring-segment'));
 if(!ad.querySelector('.wp-chart-line').getAttribute('d').includes('C'))throw Error('smooth curve');
 if(ad.querySelectorAll('.overview-right-stack>.panel').length!==2)throw Error('overview compact stack');
 ad.querySelector('[data-tab=templates]').click();await wait('catalog-compact',()=>ad.querySelector('.catalog-tabs')&&ad.querySelector('.catalog-add'));
 if(ad.querySelectorAll('.library-group:not([hidden])').length!==1)throw Error('catalog filtering');
 ad.querySelector('[data-tab=statistics]').click();await wait('demand-layout',()=>ad.querySelector('.demand-main')&&ad.querySelector('.demand-side'));
 if(!ad.querySelector('.demand-side .demand-chart'))throw Error('demand detail column');

 d.querySelector('.nav-list [data-view=attendance]').click();await wait('return-main',()=>af.hidden);
 if(w.getComputedStyle(d.querySelector('#page-content')).display==='none')throw Error('return main');
 d.querySelector('.nav-list [data-view=entry]').click();await wait('journal',()=>d.querySelector('.wp-entry-main .task-number-spot'));
 if(!w.getComputedStyle(d.querySelector('.task-number-spot'),'::before').content.includes('工作'))throw Error('journal task hierarchy');
 // The demo deliberately fills a draft on first entry. Exercise the real unsaved-data guard,
 // then save through the normal UI before switching companies.
 const description=d.querySelector('[data-task="0"][data-field=description]');
 if(!description)throw Error('journal description missing');
 description.value='模擬驗收：確認未儲存內容保護';description.dispatchEvent(new w.Event('input',{bubbles:true}));description.dispatchEvent(new w.Event('change',{bubbles:true}));
 d.querySelector('.sidebar [data-company=dian]').click();
 await wait('draft-switch-blocked',()=>d.querySelector('#toast-stack [role=alert]')?.textContent.includes('儲存或捨棄'));
 if(!d.querySelector('.wp-entry-main')||d.querySelector('.wp-brief-editor'))throw Error('unsaved guard bypassed');
 d.querySelector('[data-action=save-journal]').click();
 await wait('journal-saved',()=>d.querySelector('#toast-stack [role=status]')?.textContent.includes('工作日誌已儲存'));
 if(!JSON.parse(w.localStorage.getItem('workpulse:v1')).journals.some(j=>j.tasks.some(t=>t.description==='模擬驗收：確認未儲存內容保護')))throw Error('journal not persisted');
 d.querySelector('.sidebar [data-company=dian]').click();await wait('company-switch',()=>d.querySelector('.wp-brief-editor')&&!d.querySelector('[data-demo-artwork-entry]'));
 if(d.querySelector('[data-demo-artwork-entry]'))throw Error('company');
 await wait('dian-settings-entry',()=>d.querySelector('[data-preview-dian-settings]'));
 d.querySelector('[data-preview-dian-settings]').click();if(panel.hidden||!panel.closest('.main')||!d.querySelector('.wp-preview-admin-open'))throw Error('dian settings page');
 d.querySelector('.nav-list [data-view=dispatch]').click();if(!panel.hidden)throw Error('return dispatch');
 // Reload the isolated site in the same browser, not merely a different adapter object.
 frame.src='./index.html?probe=reload#/overview';
 await wait('reload-preview',()=>frame.contentDocument!==d&&frame.contentDocument?.documentElement.dataset.demoIsolated==='true'&&frame.contentDocument?.querySelector('[data-demo-artwork-entry]'));
 const reloaded=frame.contentWindow.localStorage;
 if(!JSON.parse(reloaded.getItem('workpulse:v1')).journals.some(j=>j.tasks.some(t=>t.description==='模擬驗收：確認未儲存內容保護')))throw Error('journal lost on reload');
 if(!JSON.parse(reloaded.getItem('workpulse-preview-roles:v1')).audit.some(x=>x.action==='allowed'))throw Error('role audit lost on reload');
 if(localStorage.getItem('workpulse:v1')!=='outside-sentinel')throw Error('root changed after reload');
 document.body.dataset.result='pass';
}catch(e){document.body.dataset.result='fail';document.body.dataset.reason=stage+' | '+e.message;}})();
</script></body></html>`;
const server=createServer(async(req,res)=>{try{
 const path=new URL(req.url,'http://localhost').pathname;if(!path.startsWith(prefix))throw Error('path');
 const p=decodeURIComponent(path.slice(prefix.length));if(p==='probe.html'){res.setHeader('content-type','text/html; charset=utf-8');res.end(driver);return;}
 if(!Object.hasOwn(manifest.files,p))throw Error('unknown');
 const ext=p.split('.').at(-1);res.setHeader('content-type',({html:'text/html; charset=utf-8',js:'text/javascript',css:'text/css',svg:'image/svg+xml'})[ext]||'text/plain');
 res.end(await readFile(join(root,p)));
}catch{res.statusCode=404;res.end('not found');}});
try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const url='http://127.0.0.1:'+server.address().port+prefix+'probe.html';
 const output=await new Promise((ok,fail)=>{
 const child=spawn(browser,['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--no-first-run','--user-data-dir='+profile,'--window-size=1440,1000','--virtual-time-budget=30000','--dump-dom',url],{stdio:['ignore','pipe','ignore']});
 let html='';child.stdout.on('data',s=>html+=s);const timer=setTimeout(()=>{child.kill();fail(Error('timeout'));},60000);child.on('error',e=>{clearTimeout(timer);fail(e);});child.on('exit',code=>{clearTimeout(timer);if(code===0)ok(html);else fail(Error('Chrome exit '+code));});});
 assert.match(output,/data-result="pass"/,output.match(/data-reason="[^"]+"/)?.[0]);
 console.log('HTTP subpath preview, original UI, company switch and same-origin storage isolation passed');
}finally{server.close();await rm(profile,{recursive:true,force:true});}
