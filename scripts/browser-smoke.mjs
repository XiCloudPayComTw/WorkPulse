/**
 * Real Chromium smoke test for local WorkPulse routes without adding production
 * dependencies. CI's ubuntu-latest image includes Google Chrome.
 * Run: npm run smoke:browser
 */
import {spawn,spawnSync,execFileSync} from 'node:child_process';
import {readFile,writeFile,rm,mkdtemp} from 'node:fs/promises';
import {createServer} from 'node:http';
import {Script} from 'node:vm';
import {tmpdir} from 'node:os';
import {randomUUID} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {nativePwaSmoke} from './pwa-smoke.mjs';
import {gasBrowserSmoke} from './gas-browser-smoke.mjs';
import {browserPageTiming} from './performance/browser-timing.mjs';
import {browserLifecycleStress,realTimeRouteProbe} from './performance/lifecycle-stress.mjs';
import {buildApplicationBundle,injectApplicationBundle} from './frontend/react-bundle.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const browser=['google-chrome','google-chrome-stable','chromium','chromium-browser']
 .find(name=>spawnSync('which',[name],{encoding:'utf8'}).status===0);
if(!browser)throw new Error('Chromium/Google Chrome 未安裝，無法執行真實瀏覽器測試');
const port=Number(process.env.WORKPULSE_SMOKE_PORT||5287);
const fileName=`workpulse-browser-smoke-${process.pid}.html`;
const testFile=join(root,fileName);
const frameName=`workpulse-viewport-${process.pid}.html`,frameFile=join(root,frameName);
// Native storage operations need wall-clock time, not Chrome's virtual-time budget.
async function nativeVaultSmoke(){
 const token=randomUUID(),profile=await mkdtemp(join(tmpdir(),'workpulse-vault-smoke-'));
 const source=await readFile(join(root,'src/services/offline-vault.js'),'utf8');
 let child,timer,settle;
 const result=new Promise((resolve,reject)=>{settle={resolve,reject};});
 const probe=`<!doctype html><html><body><output id="vault-result">waiting</output><script type="module">
 import {createOfflineVault} from '/src/services/offline-vault.js';
 const memory=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)}};
 const prefs=memory(),make=()=>{const s=memory();return createOfflineVault({session:()=>s,preferences:()=>prefs,signal(){}})};
 const key='workpulse:field-recovery:v1',scope='native-smoke';
 let step='enable',outcome;
 try{
  const a=make();await a.configure(scope);if(!await a.enable())throw Error(a.status().failure||'enable failed');
  step='persist';a.storage().setItem(key,'native test');if(!await a.flush())throw Error(a.status().failure||'flush failed');
  step='lock';const b=make();await b.configure(scope);if(b.status().phase!=='locked')throw Error('second vault not locked');
  step='restore';await a.configure('');const c=make();await c.configure(scope);if(c.storage().getItem(key)!=='native test')throw Error(c.status().failure||'native restore failed: '+c.status().phase);
  step='clear';if(!await c.disable())throw Error(c.status().failure||'clear failed');await c.configure('');
  const d=make();await d.configure(scope);if(d.storage().getItem(key)!==null)throw Error('data not cleared');outcome='PASS';
 }catch(e){outcome='FAIL '+step+': '+e.message;}
 document.querySelector('#vault-result').textContent=outcome;
 await fetch('/result/'+${JSON.stringify(token)}+'?value='+encodeURIComponent(outcome),{cache:'no-store'});
 </script></body></html>`;
 const listener=createServer((req,res)=>{
  const u=new URL(req.url,'http://localhost');
  if(u.pathname==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});res.end(probe);return;}
  if(u.pathname==='/src/services/offline-vault.js'){res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8'});res.end(source);return;}
  if(u.pathname==='/result/'+token&&req.method==='GET'){const value=u.searchParams.get('value')||'missing result';res.writeHead(204);res.end();settle.resolve(value);return;}
  res.writeHead(404);res.end();
 });
 try{
  await new Promise((resolve,reject)=>{listener.once('error',reject);listener.listen(0,'127.0.0.1',resolve);});
  child=spawn(browser,['--headless=new','--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--no-first-run','--no-default-browser-check','--disable-extensions','--user-data-dir='+profile,'http://127.0.0.1:'+listener.address().port+'/'],{cwd:root,stdio:'ignore'});
  child.once('error',settle.reject);child.once('exit',(code,signal)=>settle.reject(Error('Native browser exited before reporting: '+(signal||code))));
  timer=setTimeout(()=>settle.reject(Error('Native IndexedDB / Web Locks check timed out waiting for browser result')),45000);
  const outcome=await result;if(outcome!=='PASS')throw Error('Native IndexedDB / Web Locks check failed: '+outcome);
  console.log('Native IndexedDB / Web Locks check passed (wall clock)');
 }finally{
  clearTimeout(timer);
  if(child&&child.exitCode===null&&child.signalCode===null){child.kill('SIGTERM');await Promise.race([new Promise(resolve=>child.once('exit',resolve)),delay(2000)]);if(child.exitCode===null&&child.signalCode===null){child.kill('SIGKILL');await Promise.race([new Promise(resolve=>child.once('exit',resolve)),delay(1000)]);}}
  listener.closeAllConnections();await new Promise(resolve=>listener.close(()=>resolve()));
  await rm(profile,{recursive:true,force:true,maxRetries:3,retryDelay:100});
 }
}
const applicationCode=await buildApplicationBundle();
const reactFile='workpulse-app-smoke-'+process.pid+'.js';
const reactPath=join(root,reactFile);
const html=injectApplicationBundle(await readFile(join(root,'index.html'),'utf8'),'/'+reactFile);
const bootstrap=`<script>
 window.__wpSmokeErrors=[];
 // Track active observers, not just calls to disconnect, across synthetic visibility changes.
 window.__wpActiveObservers=new Set();
 const NativeResizeObserver=window.ResizeObserver;
 if(NativeResizeObserver)window.ResizeObserver=class extends NativeResizeObserver{
  observe(target,options){super.observe(target,options);window.__wpActiveObservers.add(this);}
  disconnect(){super.disconnect();window.__wpActiveObservers.delete(this);}
 };
 if(location.hash==='#/insights'){const now=new Date(),date=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-01';localStorage.setItem('workpulse:v1',JSON.stringify({version:1,mode:'local',employees:[{id:'me',name:'展示使用者'}],projects:[],categories:['其他'],journals:[{id:'report-stress',date,employeeId:'me',tasks:Array.from({length:85},(_,i)=>({id:'rt'+i,category:'其他',title:'其他',description:'工作'+i,result:'<img src=x onerror=alert(1)>',status:'done',hours:1}))}]}));localStorage.setItem('workpulse:selected-person:v1','me');}
 // Deterministic history fixture even on the first day of a calendar month.
 if(location.hash==='#/history'){const now=new Date(),month=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');const people=[{id:'me',name:'展示使用者'},...Array.from({length:6},(_,i)=>({id:'stress'+i,name:'測試人員'+i}))];const journals=[...people.map((p,i)=>({id:'history-'+i,date:month+'-01',employeeId:p.id,tasks:[{id:'t'+i,category:'其他',description:'Z'.repeat(1800)+' <img src=x onerror=alert(1)>',status:'done',hours:1}]})),{id:'history-next',date:month+'-02',employeeId:'me',tasks:[{id:'next',category:'其他',description:'測試',status:'doing',hours:2}]}];localStorage.setItem('workpulse:v1',JSON.stringify({version:1,mode:'local',employees:people,projects:[],categories:['其他'],journals}));localStorage.setItem('workpulse:selected-person:v1','me');}
 if(location.hash==='#/entry'){const now=new Date(),date=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0');localStorage.setItem('workpulse:v1',JSON.stringify({version:1,mode:'local',employees:[{id:'me',name:'展示使用者'}],projects:[],categories:['其他','展店設計'],journals:[{id:'existing-day',date,employeeId:'me',note:'原備註',tomorrow:'原計畫',tasks:[{id:'existing-task',category:'其他',title:'其他',description:'已正式儲存的工作',status:'done',hours:1}]}]}));localStorage.setItem('workpulse:selected-person:v1','me');}
 if(location.hash==='#/attendance'){const now=new Date(),date=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-01';const person={id:'me',name:'展示使用者'},today=date.slice(0,8)+String(now.getDate()).padStart(2,'0');localStorage.setItem('workpulse:v1',JSON.stringify({version:1,mode:'local',employees:[person,{id:'peer',name:'整批測試乙'}],projects:[],categories:['其他'],journals:[{id:'daily-two',date:today,employeeId:'me',note:'保留補充',tomorrow:'保留計畫',tasks:[{id:'daily-a',category:'其他',title:'其他',description:'Z'.repeat(500),status:'done',hours:1},{id:'daily-b',category:'其他',title:'其他',description:'第二項',status:'doing',hours:2}]}]}));localStorage.setItem('workpulse:selected-person:v1','me');localStorage.setItem('workpulse-attendance-v1',JSON.stringify([{date,employeeId:'me',dayType:'workday',startTime:'09:00',endTime:'17:00',workedMinutes:480,overtimeMinutes:0,breakMinutes:0,leaveType:'none',leaveMinutes:0,notes:'完整備註 <測試> '+ '長文字'.repeat(40),revision:1}]));}
 window.addEventListener('error',e=>window.__wpSmokeErrors.push(e.message));
 window.addEventListener('unhandledrejection',e=>window.__wpSmokeErrors.push(String(e.reason)));
 </script>`;
const probe=`<script>
 window.addEventListener('load',()=>{
   setTimeout(async()=>{
    try{
     const title=document.querySelector('h1.page-title')?.textContent.trim()||'';
     const attendanceEditor=document.querySelector('.att-page .att-editor-fields');
     const route=location.hash.slice(2),reactMounted=!!document.querySelector('[data-react-mounted=true]');
     const deskHome='insights',homeMarker='[data-react-report=true]';
     const overviewCheck=route!=='overview'||!!document.querySelector(homeMarker)&&!document.querySelector('.hero,.wp-field-hero,.wp-storage-banner,.wp-desktop-overview')&&!!document.querySelector('[data-react-report-filters=true]');
     const date=document.querySelector('.top-actions .tiny-date'),person=document.querySelector('.wp-person-trigger'),rect=date?.getBoundingClientRect(),personRect=person?.getBoundingClientRect();
     const headerCheck=!!date&&!!person&&/^[0-9]{4}[/][0-9]{2}[/][0-9]{2} · 週[日一二三四五六]$/.test(date.textContent)&&date.tagName==='TIME'&&!date.querySelector('br')&&getComputedStyle(date).whiteSpace==='nowrap'&&rect.width>0&&rect.height>0&&rect.height<=26&&rect.left>=0&&rect.right<=innerWidth+1&&personRect.width>0&&personRect.right<=innerWidth+1;
     const workbenchView=!!document.querySelector(homeMarker);
     let workspaceCheck=!document.querySelector('[data-wp-workspace-tabs],.wp-storage-banner')&&!!document.querySelector('.wp-local-mode')&&!!document.querySelector('.wp-local-tools [data-action=export-migration]')&&!!document.querySelector('.nav-list [data-view="'+deskHome+'"]')&&(innerWidth<=900||!document.querySelector('.nav-list [data-view=overview]'))&&(!workbenchView||document.querySelector('.nav-list [aria-current=page]')?.dataset.view===deskHome);
     let settingsCheck='skip';
     if(route==='settings'){const host=document.querySelector('[data-react-settings=true]'),input=host?.querySelector('#new-category');if(input){input.value='生命週期測試';host.querySelector('[data-action=add-category]')?.click();const chip=[...document.querySelectorAll('.local-named-chip')].find(x=>x.textContent.includes('生命週期測試'));chip?.querySelector('[data-action=local-rename-start]')?.click();const rename=document.querySelector('[data-local-rename]');if(rename){rename.value='生命週期測試更新';document.querySelector('[data-action=local-rename-save]')?.click();}const saved=JSON.parse(localStorage.getItem('workpulse:v1')||'{}');const sections=[...document.querySelectorAll('.settings-grid>.soft-card')],visual=innerWidth<=900||sections.length===3&&sections.every((section,i)=>getComputedStyle(section).borderTopColor===['rgb(40, 123, 237)','rgb(22, 131, 99)','rgb(119, 68, 206)'][i]&&getComputedStyle(section).backgroundColor==='rgb(255, 255, 255)')&&!!document.querySelector('[data-action=reset-data]');settingsCheck=visual&&!!chip&&!!rename&&saved.categories?.includes('生命週期測試更新')&&!saved.categories?.includes('生命週期測試')&&!host.isConnected&&!!document.querySelector('[data-react-settings=true]')?'ok':'settings-add-rename';}}
     const primary=route==='attendance'?document.querySelector('.att-editor'):route==='entry'?document.querySelector('.wp-journal-work'):route==='history'?document.querySelector('.history-record'):null;
     const firstControl=route==='attendance'?document.querySelector('[data-att-date]'):route==='entry'?document.querySelector('.wp-task-fields:not([hidden])'):route==='history'?document.querySelector('.history-record [data-action=toggle-day][aria-expanded=false]'):null;
     const primaryOrder=route==='attendance'?!!primary&&!!(primary.compareDocumentPosition(document.querySelector('.att-calendar'))&Node.DOCUMENT_POSITION_PRECEDING)&&!!(primary.compareDocumentPosition(document.querySelector('.att-metrics'))&Node.DOCUMENT_POSITION_FOLLOWING):true;
     const primaryCheck=!['attendance','entry','history'].includes(route)||!!primary&&!!firstControl&&primaryOrder&&primary.getBoundingClientRect().width>0&&firstControl.getBoundingClientRect().width>0;
     const primaryTop=route==='attendance'?Math.round(document.querySelector('.att-calendar')?.getBoundingClientRect().top||0):primary?Math.round(primary.getBoundingClientRect().top):0;
     if(route==='attendance'&&[390,1366].includes(innerWidth)){
      const tab=v=>document.querySelector('[data-action=daily-tab][data-value='+v+']'),panel=v=>document.querySelector('[data-daily-panel='+v+']'),saved=()=>JSON.parse(localStorage.getItem('workpulse:v1')).journals.find(j=>j.id==='daily-two');
      const editor=panel('attendance').querySelector('.att-editor');
      tab('journal').click();document.querySelector('.wp-daily-saved-fold').open=true;await new Promise(r=>setTimeout(r,0));
      if(!panel('attendance').hidden||panel('journal').hidden||!editor.isConnected||document.querySelector('.wp-daily-saved-list').scrollWidth>document.querySelector('.wp-daily-saved-list').clientWidth+2)throw Error('daily tab or saved text overflow');
      document.querySelector('[data-action=daily-edit-journal][data-index="1"]').click();
      const input=document.querySelector('[data-task="1"][data-field=description]');
      if(!input||input.value!=='第二項')throw Error('daily saved item edit not opened');
      input.value='第二項已修正';input.dispatchEvent(new Event('input',{bubbles:true}));
      tab('attendance').click();tab('journal').click();
      if(input.value!=='第二項已修正'||!input.isConnected)throw Error('daily tab discarded draft');
      document.querySelector('[data-action=save-journal]').click();await new Promise(r=>setTimeout(r,0));
      if(saved()?.tasks[1]?.description!=='第二項已修正'||saved()?.tasks[0]?.id!=='daily-a')throw Error('daily edit not persisted or other task mutated');
      document.querySelector('.wp-daily-saved-fold').open=true;document.querySelector('[data-action=daily-delete-task][data-index="1"]').click();await new Promise(r=>setTimeout(r,0));
      const confirm=document.querySelector('.wp-confirm-dialog[open] button[value=ok]');if(!confirm)throw Error('daily delete missing confirmation');confirm.click();await new Promise(r=>setTimeout(r,0));
      if(saved()?.tasks.length!==2)throw Error('daily delete saved before confirmation');
      document.querySelector('[data-action=save-journal]').click();await new Promise(r=>setTimeout(r,0));
      if(saved()?.tasks.length!==1||saved()?.tasks[0]?.id!=='daily-a'||saved()?.note!=='保留補充'||saved()?.tomorrow!=='保留計畫')throw Error('daily delete not persisted or lost unrelated data');
      tab('attendance').click();
     }
     let journalLayoutCheck='skip',journalLayoutGeometry='';
     if(route==='entry'){
      const date=document.querySelector('#entry-date'),person=document.querySelector('#entry-employee'),visiblePerson=person?.getBoundingClientRect().height?person:person?.parentElement.querySelector('.wp-sheet-trigger');
      const d=date?.getBoundingClientRect(),p=visiblePerson?.getBoundingClientRect(),context=document.querySelector('.wp-entry-context')?.getBoundingClientRect(),desc=document.querySelector('[data-field=description]')?.getBoundingClientRect();
      const steps=[...document.querySelectorAll('.entry-grid .wp-step-number')].map(n=>n.textContent).join(',');
      const sameRow=window.innerWidth>600?Math.abs(d?.top-p?.top)<=1:p?.top>=d?.bottom;
      const fit=!!d&&!!p&&!!context&&d.height>=44&&Math.abs(d.height-p.height)<=1&&d.left>=context.left&&p.right<=context.right+1;
      const save=document.querySelector('.wp-entry-save [data-action=save-journal]'),saveRect=save?.getBoundingClientRect(),status=document.querySelector('#draft-save-status');
      const compactSave=!!save&&save.textContent.includes('儲存工作日誌')&&!!status?.textContent.trim()&&!document.querySelector('.entry-summary,.wp-entry-submit-head')&&(saveRect.width>0?saveRect.width<=240&&saveRect.height>=40:innerWidth<=900&&!document.querySelector('#wp-mobile-dock')?.hidden);
      const taskFirst=!!desc&&!!primary&&primary.querySelector('.section-title')?.textContent.includes('記錄當日工作')&&desc.top>=primaryTop&&compactSave&&!!(primary.compareDocumentPosition(save)&Node.DOCUMENT_POSITION_FOLLOWING)&&!!document.querySelector('.wp-journal-tabs [data-view=history]');
      const desktopJournal=innerWidth<=900||!!document.querySelector('.wp-task-state')&&getComputedStyle(document.querySelector('.wp-task-state')).display!=='none'&&getComputedStyle(document.querySelector('.task-card')).backgroundColor==='rgb(255, 255, 255)'&&!!document.querySelector('.wp-entry-main');
      journalLayoutCheck=fit&&sameRow&&steps==='1,2,3'&&taskFirst&&desktopJournal?'ok':'misaligned-or-workflow';journalLayoutGeometry=[d?.top,d?.height,p?.top,p?.height,desc?.top,context?.bottom].map(x=>Math.round(x)).join(',');
     }
     const attendance=Boolean(attendanceEditor?.querySelector('[data-att-date]'))&&['dayType','startTime','endTime','leaveType','leaveMinutes','notes'].every(key=>Boolean(attendanceEditor.querySelector('[data-att-field="'+key+'"]')));
     const noSalary=!document.querySelector('[data-att-salary],[data-att-monthly-pay],[data-att-preview-pay],[data-att-row-pay]');
     const exportButton=Boolean(document.querySelector('[data-action="payroll-start"]'));
     const fieldHome=document.querySelector('.wp-field-home');
     const mobileLauncher=Boolean(fieldHome&&getComputedStyle(fieldHome).display!=='none');
     const mobileTabs=[...document.querySelectorAll('.mobile-nav .nav-link')].map(x=>x.textContent.trim());
     const mobileAuthorizedTabs=mobileTabs.includes('統計分析')&&mobileTabs.includes('系統設定')&&mobileTabs.at(-1)==='系統設定'&&mobileTabs.at(-2)==='統計分析';
     const loading=Boolean(document.querySelector('.att-page')?.textContent.includes('正在讀取出勤資料'));
     const overflow=document.documentElement.scrollWidth>window.innerWidth+2;
     const nav=document.querySelector('.mobile-nav');
     const mobileFit=window.innerWidth>900||Boolean(nav&&nav.scrollWidth<=nav.clientWidth+2&&[...nav.querySelectorAll('.nav-link')].every(n=>n.getBoundingClientRect().height>=44));
     const field=document.querySelector('.main .input');
     const inputReadable=window.innerWidth>900||!field||parseFloat(getComputedStyle(field).fontSize)>=16;
     const temporalFields=[...document.querySelectorAll('.main input:is([type=date],[type=month],[type=time],[type=datetime-local])')].filter(x=>x.getClientRects().length&&x.closest('.form-group'));
     const temporalOverflow=temporalFields.filter(x=>{const a=x.getBoundingClientRect(),b=x.closest('.form-group').getBoundingClientRect(),card=x.closest('.soft-card,.task-card')?.getBoundingClientRect();return a.left<b.left-1||a.right>b.right+1||(card&&(a.left<card.left-1||a.right>card.right+1));}).map(x=>x.id||x.type).join(',');
     const failed=()=>window.__wpSmokeErrors.length>0;
     let personChoice='skip';
     if(location.hash.includes('/overview')){
       const menuButton=document.querySelector('[data-action="person-menu"]');
       const before=menuButton?.textContent.trim();
       menuButton?.click();
       const option=window.innerWidth<=900?[...document.querySelectorAll('.wp-bottom-sheet [data-sheet-value]')][1]:[...document.querySelectorAll('[data-action="person-select"]')][1];
       if(!option)personChoice='missing-option';
       else{
         const id=option.dataset.id||option.dataset.sheetValue;
         option.click();
         const stored=localStorage.getItem('workpulse:selected-person:v1');
         const after=document.querySelector('[data-action="person-menu"]')?.textContent.trim();
         const nav=document.querySelector('[data-action="navigate"][data-view="attendance"]');
         nav?.click();
         const inForm=document.querySelector('[data-att-person]')?.value;
         personChoice=(stored===id && inForm===id && after!==before)?'ok':'not-synced';
       }
     }
     let attendanceReactCheck='skip',attendanceSaveCheck='skip',attendanceRevokeCheck='skip',calendarCheck='skip',spacingCheck='skip',historyDomCheck='skip',historyReactCheck='skip',toastCheck='skip',noteCheck='skip',weekdayCheck='skip';
     if(route==='history'){const people=document.querySelector('select[data-filter="employee"]');if(people){people.value='all';people.dispatchEvent(new Event('change',{bubbles:true}));}const first=document.querySelector('[data-action="toggle-day"]'),sibling=document.querySelectorAll('.history-record')[1];if(first&&sibling){const before=first.getAttribute('aria-expanded');first.click();const after=first.getAttribute('aria-expanded'),same=document.querySelectorAll('.history-record')[1]===sibling;first.click();const second=sibling.querySelector('[data-action="toggle-day"]');if(second.getAttribute('aria-expanded')==='false')second.click();const details=sibling.querySelectorAll('.history-detail'),next=sibling.querySelector('[data-action="history-detail-page"][data-page="1"]');const longFits=details.length>0&&[...details].every(el=>el.isConnected&&el.clientWidth>0&&el.scrollWidth<=el.clientWidth+2)&&[...sibling.querySelectorAll('.history-task p')].some(el=>el.textContent.includes('Z'.repeat(1800))&&el.clientWidth>0&&el.scrollWidth<=el.clientWidth+2)&&document.documentElement.scrollWidth<=window.innerWidth+2;next?.click();const pageOk=longFits&&details.length===5&&!!next&&sibling.querySelectorAll('.history-detail').length===2;first.click();const single=first.getAttribute('aria-expanded')==='true'&&second.getAttribute('aria-expanded')==='false';first.click();historyDomCheck=before==='false'&&before!==after&&same&&first.isConnected&&first.getAttribute('aria-expanded')===before&&pageOk&&single?'ok':'replaced-or-page';}else historyDomCheck='missing';const jumpPanel=document.querySelector('.wp-history-jump-panel');if(jumpPanel&&!jumpPanel.open)jumpPanel.querySelector('summary')?.click();const jump=document.querySelector('#history-jump-date');if(jump){jump.value=jump.value.slice(0,7)+'-20';document.querySelector('[data-action="history-jump"]')?.click();const toast=document.querySelector('.toast.error [role="alert"]'),close=document.querySelector('[data-action="dismiss-toast"]');close?.click();toastCheck=toast&&close&&!document.querySelector('.toast')?'ok':'wrong-toast';}else toastCheck='missing-jump';}
     if(route==='history'&&innerWidth<=900){
       const exportButton=document.querySelector('.wp-history-filters [data-action=history-export-html]'),box=exportButton?.getBoundingClientRect();
       if(historyDomCheck==='ok'&&(!box||box.width<=0||box.height<=0||getComputedStyle(exportButton).visibility==='hidden'))historyDomCheck='mobile-history-export-hidden';
     }
     if(route==='attendance'){
       const cell=document.querySelector('.att-cal-day[data-date]');
       if(cell){const date=cell.dataset.date;cell.click();calendarCheck=document.querySelector('[data-att-date]')?.value===date?'ok':'wrong-date';}else calendarCheck='missing';
       // Calendar chips must fit their own date, not borrow space from neighboring days.
       const markerCells=[...document.querySelectorAll('.wp-daily-calendar .att-cal-day>.wp-daily-marker')];
       if(calendarCheck==='ok'&&(!markerCells.length||markerCells.some(marker=>{const a=marker.getBoundingClientRect(),b=marker.parentElement.getBoundingClientRect();return a.width<=0||a.left<b.left-2||a.right>b.right+2||marker.scrollWidth>marker.clientWidth+2;})))calendarCheck='daily-marker-overflow';
       if(window.innerWidth>=900){const fold=document.querySelector('.wp-daily-fold');if(fold)fold.open=true;const note=document.querySelector('[data-att-note]');if(note){note.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,pointerType:'mouse',clientX:30,clientY:40}));const tip=document.querySelector('#wp-att-note-tooltip'),left=tip?.style.left;note.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,pointerType:'mouse',clientX:80,clientY:60}));const full=tip?.textContent===note.textContent&&tip?.style.left!==left&&tip?.textContent.includes('<測試>')&&!tip?.querySelector('測試');note.dispatchEvent(new PointerEvent('pointerout',{bubbles:true,pointerType:'mouse',relatedTarget:document.body}));noteCheck=full&&!document.querySelector('#wp-att-note-tooltip')?'ok':'incorrect';}else noteCheck='missing';}
       if(!document.querySelector('.att-editor-time [data-att-field=startTime]')||!document.querySelector('.att-editor-time [data-att-field=endTime]')||!document.querySelector('[data-att-lunch]')||!document.querySelector('.att-editor-time [data-att-field=breakMinutes]'))calendarCheck='time-group-missing';
       if(document.querySelector('[data-att-config],[data-att-schedule]')||!document.querySelector('.att-metrics')?.textContent.includes('實際出勤天數'))calendarCheck='legacy-settings';
       if(innerWidth>900){const summary=document.querySelector('.att-metrics'),layout=document.querySelector('.att-layout'),month=document.querySelector('.att-calendar-month'),legend=document.querySelector('.att-status-legend'),holiday=document.querySelector('.att-holiday-legend'),steps=[...document.querySelectorAll('.att-month-step')];const palette=holiday?[...holiday.children].map(x=>getComputedStyle(x).backgroundColor):[];if(!summary||summary.children.length!==5||!layout.classList.contains('wp-daily-layout')||!month?.textContent.includes('月')||legend?.children.length!==6||new Set(palette).size!==4||steps.length!==2||!steps.every(x=>x.getBoundingClientRect().width>0)||document.querySelectorAll('.att-cal-day.selected[aria-pressed=true]').length!==1)calendarCheck='desktop-attendance-layout';}
       const time=document.querySelector('.att-editor-time [data-att-field=startTime]');time?.click();const clock=document.querySelector('.wp-att-clock[open]');const fits=clock&&clock.getBoundingClientRect().width<=window.innerWidth&&clock.getBoundingClientRect().height<=window.innerHeight;clock?.querySelector('[data-clock-quick="08:30"]')?.click();clock?.querySelector('button[type=submit]')?.click();if(!fits||document.querySelector('.wp-att-clock[open]')||!document.querySelector('[data-att-field=startTime]')?.value.endsWith(':30'))calendarCheck='clock-selection';
       const editor=document.querySelector('[data-react-attendance=true]'),metrics=document.querySelector('.att-metrics'),table=document.querySelector('.att-scroll'),notes=document.querySelector('[data-att-field=notes]');
       const setField=(key,value)=>{const el=document.querySelector('[data-att-field="'+key+'"]');el.value=value;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));};
       setField('dayType','workday');setField('startTime','09:00');setField('endTime','18:00');
       setField('breakMinutes','90');setField('endTime','18:35');
       const manualRest=document.querySelector('[data-att-field=breakMinutes]')?.value==='90'&&document.querySelector('.att-preview')?.textContent.includes('0.08 小時');
       setField('breakMinutes','60');setField('endTime','18:00');
       const preview=document.querySelector('.att-preview')?.textContent.includes('8 小時')&&document.querySelector('[data-att-lunch]')?.textContent.includes('60 分鐘');
       const optional=document.querySelector('.wp-daily-att-extra');if(optional)optional.open=true;
       const leave=document.querySelector('[data-att-field=leaveType]');
       let sheetOk=true;
       if(window.innerWidth<=900){const trigger=leave?.nextElementSibling;trigger?.click();const sheet=document.querySelector('.wp-bottom-sheet[open]');sheet?.querySelector('[data-sheet-value=familyCare]')?.click();sheetOk=!!sheet&&leave?.value==='familyCare'&&!document.querySelector('.wp-bottom-sheet')&&trigger?.textContent.includes('家庭照顧假');}
       else setField('leaveType','familyCare');
       setField('leaveMinutes','120');const beforeReset=document.querySelector('[data-att-field=leaveMinutes]')?.value==='120';
       setField('leaveType','none');const reset=document.querySelector('[data-att-field=leaveMinutes]');
       if(optional)optional.open=true;notes?.focus();if(notes){notes.value='React 測試 <安全>';notes.setSelectionRange(3,3);notes.dispatchEvent(new Event('input',{bubbles:true}));}
       const preserved=editor?.isConnected&&metrics?.isConnected&&table?.isConnected&&notes?.isConnected&&document.activeElement===notes&&notes.selectionStart===3;
       attendanceReactCheck=manualRest&&preview&&sheetOk&&beforeReset&&reset?.disabled&&reset.value==='0'&&preserved&&!!document.querySelector('[data-action=attendance-discard]')?'ok':'editor-rebuilt-or-invalid';

     }
     if(route==='entry'){const value=document.querySelector('#entry-date')?.value,expected=value?'星期'+'日一二三四五六'[new Date(value+'T00:00:00Z').getUTCDay()]:'';weekdayCheck=expected&&document.querySelector('[data-field=description]')?.value===''&&document.querySelector('.entry-grid .tag')?.textContent==='追加工作'&&document.querySelector('#entry-weekday')?.textContent===expected&&!document.querySelector('.quick-tools,[data-action=save-template],[data-action=description-show]')&&document.querySelector('#draft-save-status')?'ok':'wrong-weekday-or-quick-tools';}
     if(route==='entry'||route==='history'){
       const entry=route==='entry';
       const section=entry?document.querySelector('.wp-journal-work.section-space'):document.querySelector('.section-head.section-space');
       const heading=entry?section?.querySelector(':scope > .section-head'):section;
       const previous=section?.previousElementSibling;
       const minimum=entry?12:window.innerWidth<=900?26:32;
       const actualGap=previous&&heading?heading.getBoundingClientRect().top-previous.getBoundingClientRect().bottom:0;
       const tools=entry?section?.querySelector('.wp-task-tools'):null;
       // 新版把收合工具放進標題同一列，檢查控制項無重疊與無過度留白。
       const compact=entry&&heading?.contains(tools)&&[...heading.children].every((el,i,all)=>{
        const box=el.getBoundingClientRect();
        return box.right<=heading.getBoundingClientRect().right+1&&all.slice(i+1).every(peer=>{
         const b=peer.getBoundingClientRect();return Math.min(box.right,b.right)<=Math.max(box.left,b.left)+1||Math.min(box.bottom,b.bottom)<=Math.max(box.top,b.top)+1;
        });
       })&&actualGap<=22;
       spacingCheck=section&&heading&&previous&&parseFloat(getComputedStyle(section).marginTop)>=minimum&&actualGap>=minimum-0.5&&(!entry||compact)?'ok':['missing-gap',actualGap,section&&getComputedStyle(section).marginTop,heading?.contains(tools),...[heading,...(heading?.children||[])].map(el=>{
        const r=el?.getBoundingClientRect();return r?[r.left,r.right,r.top,r.bottom].map(Math.round).join(','):'missing';
       })].join('/');
     }
     let dockCheck='skip',sheetCheck='skip',searchCheck='skip',collapseCheck='skip',journalReactCheck='skip',journalSaveCheck='skip';
     // The overview person-choice probe navigates to the daily workspace; do not mutate its draft in a different route's scenario.
     if(window.innerWidth<=900&&route==='entry'){
       const dock=document.querySelector('#wp-mobile-dock'),before=document.querySelectorAll('.task-card').length;
       dock?.querySelector('[data-dock="add"]')?.click();
       dockCheck=dock&&!dock.hidden&&document.querySelectorAll('.task-card').length===before+1?'ok':'missing-dock';
       const first=document.querySelector('[data-action="task-collapse"]');first?.click();const closed=first?.getAttribute('aria-expanded')==='false'&&document.querySelector('#task-0-fields')?.hidden;first?.click();collapseCheck=closed&&first?.getAttribute('aria-expanded')==='true'&&!document.querySelector('#task-0-fields')?.hidden?'ok':'wrong-collapse';
       const trigger=document.querySelector('select[data-field="category"] + .wp-sheet-trigger');trigger?.click();
       const sheet=document.querySelector('.wp-bottom-sheet[open]'),choice=sheet?.querySelector('[data-sheet-value]:not([aria-pressed="true"]):not(:disabled)');
       if(choice){const search=sheet.querySelector('.wp-sheet-search');if(search){search.value='zz_no_match_123';search.dispatchEvent(new Event('input',{bubbles:true}));const hidden=[...sheet.querySelectorAll('.wp-sheet-option')].every(x=>x.hidden);search.value=choice.textContent;search.dispatchEvent(new Event('input',{bubbles:true}));searchCheck=hidden&&!choice.hidden?'ok':'wrong-filter';}else searchCheck='missing-search';const value=choice.dataset.sheetValue;choice.click();sheetCheck=!document.querySelector('.wp-bottom-sheet')&&document.querySelector('select[data-field="category"]')?.value===value?'ok':'wrong-option';}else sheetCheck='missing-sheet';
     }
     if(route==='entry'){
       const host=document.querySelector('[data-react-journal=true]'),header=document.querySelector('[data-react-mounted=true]'),first=document.querySelector('.task-card'),firstText=first?.querySelector('[data-field=description]'),supplement=document.querySelector('[data-draft=note]');
       const fill=(el,value)=>{if(!el)return;el.value=value;el.dispatchEvent(new Event('input',{bubbles:true}));};
       firstText?.focus();fill(firstText,'第一項 <測試>');firstText?.setSelectionRange(3,3);
       const focusKept=document.activeElement===firstText&&firstText?.selectionStart===3&&firstText?.isConnected;
       fill(first?.querySelector('[data-field=hours]'),'2');fill(supplement,'新增補充');
       if(document.querySelectorAll('.task-card').length===1)document.querySelector('.wp-journal-work [data-action=add-task]')?.click();
       const second=document.querySelectorAll('.task-card')[1],secondText=second?.querySelector('[data-field=description]');
       fill(secondText,'第二項 <測試>');fill(second?.querySelector('[data-field=hours]'),'3');
       const beforeAdd=document.querySelectorAll('.task-card').length;
       document.querySelector('.wp-journal-work [data-action=add-task]')?.click();
       const stable=host?.isConnected&&header?.isConnected&&first?.isConnected&&second?.isConnected&&supplement?.isConnected&&document.querySelectorAll('.task-card').length===beforeAdd+1&&firstText?.value==='第一項 <測試>'&&secondText?.value==='第二項 <測試>';
       document.querySelector('.task-card:last-child [data-action=remove-task]')?.click();
       first?.querySelector('[data-action=remove-task]')?.click();
       const renumbered=document.querySelector('.task-card')===second&&secondText?.isConnected&&secondText?.dataset.task==='0'&&secondText?.value==='第二項 <測試>';
       second?.querySelector('[data-action=task-collapse]')?.click();
       const collapsed=second?.querySelector('.wp-task-fields')?.hidden===true;
       second?.querySelector('[data-action=task-collapse]')?.click();
       const expanded=second?.querySelector('.wp-task-fields')?.hidden===false;
       fill(document.querySelector('[data-draft=tomorrow]'),'接續測試');
       await new Promise(resolve=>setTimeout(resolve,520));
       const draft=JSON.parse(localStorage.getItem('workpulse:v0.5:draft:local-device')||'{}').rows?.[0]?.draft;
       const draftOk=draft?.tasks?.length===1&&draft.tasks[0].description==='第二項 <測試>'&&draft.note==='新增補充'&&draft.tomorrow==='接續測試';
       journalReactCheck=focusKept&&stable&&renumbered&&collapsed&&expanded&&draftOk&&document.querySelectorAll('.task-card').length===1&&draft.tasks[0].hours===3&&!document.querySelector('.entry-summary')?'ok':'journal-state-or-dom';
       document.querySelector('[data-action=save-journal]')?.click();
       const saved=JSON.parse(localStorage.getItem('workpulse:v1')||'{}').journals?.find(j=>j.employeeId==='me'&&j.date===draft?.date);
       journalSaveCheck=saved?.tasks?.length===2&&saved.tasks[0].description==='已正式儲存的工作'&&saved.tasks[1].description==='第二項 <測試>'&&saved.tasks[1].hours===3&&saved.note.includes('原備註')&&saved.note.includes('新增補充')&&saved.tomorrow.includes('接續測試')&&!host?.isConnected&&!!document.querySelector('[data-react-journal=true]')&&document.querySelector('[data-field=description]')?.value===''&&!localStorage.getItem('workpulse:v0.5:draft:local-device')?'ok':'append-or-clear-failed';
     }
     if(route==='history'){
       const host=document.querySelector('[data-react-history=true]'),query=document.querySelector('[data-filter=query]'),header=document.querySelector('[data-react-mounted=true]'),status=document.querySelector('#status-filter');
       const collapsed=host?.querySelectorAll('.history-detail').length===0;
       const openFirst=()=>{const button=host?.querySelector('[data-action=toggle-day]');if(button?.getAttribute('aria-expanded')==='false')button.click();};
       const setQuery=async value=>{query.value=value;query.dispatchEvent(new Event('input',{bubbles:true}));await new Promise(resolve=>setTimeout(resolve,220));};
       query?.focus();await setQuery('ZZZZ');openFirst();const found=host?.querySelectorAll('.history-record').length===1&&host.querySelectorAll('.history-detail').length===5&&document.querySelector('#history-count')?.textContent==='1 個工作日';
       const safe=[...host?.querySelectorAll('.history-task p')||[]].some(p=>p.textContent.includes('<img src=x onerror=alert(1)>')&&!p.querySelector('img'));
       const keepsFocus=query?.isConnected&&document.activeElement===query&&host?.isConnected&&header?.isConnected;
       await setQuery('no-match-9321');const empty=host?.textContent.includes('找不到符合的紀錄')&&document.querySelector('#history-count')?.textContent==='0 個工作日';
       await setQuery('');const restored=host?.querySelectorAll('.history-record').length===2;
       status.value='doing';status.dispatchEvent(new Event('change',{bubbles:true}));openFirst();const filtered=host?.querySelectorAll('.history-record').length===1&&host.querySelector('.history-task')?.textContent.includes('測試')&&status.isConnected&&header?.isConnected;
       status.value='all';status.dispatchEvent(new Event('change',{bubbles:true}));
       openFirst();const matchTotal=document.querySelector('#history-match-total'),desktopHistory=innerWidth<=900||!!matchTotal&&getComputedStyle(matchTotal).display!=='none'&&matchTotal.textContent.includes('項')&&!!host?.querySelector('.wp-history-task-number')&&!!document.querySelector('.wp-history-filter-head');
       historyReactCheck=collapsed&&safe&&found&&keepsFocus&&empty&&restored&&filtered&&desktopHistory&&host?.querySelectorAll('.history-record').length===2?'ok':'search-filter-or-dom';
     }
     let exportCheck='skip';
     if(route==='attendance'&&window.innerWidth>900){
       document.querySelector('[data-action="payroll-start"]')?.click();
       const modal=document.querySelector('.payroll-modal');
       exportCheck=modal&&modal.querySelector('[data-payroll-person]')&&modal.querySelector('[data-payroll-start]')&&modal.querySelector('[data-payroll-pay-date]')&&!modal.querySelector('input[type="number"]')?'ok':'missing-export';
       if(exportCheck==='ok'){
         modal.querySelector('[data-action="payroll-confirm"]')?.click();
         if(!modal.querySelector('[data-action="payroll-export-html"]')||!modal.querySelector('[data-action="payroll-export"]')||!modal.querySelector('.payroll-preview'))exportCheck='missing-preview';
         if(exportCheck==='ok'){
          const tile=modal.querySelector('.payroll-stats>div');if(!tile||getComputedStyle(tile).boxShadow!=='none')throw Error('payroll preview legacy shadow');
          // 從實際 Vite bundle 截取下載 Blob，確認離線腳本不依賴被壓縮後的外部閉包。
          let blob=null;const create=URL.createObjectURL,click=HTMLAnchorElement.prototype.click;
          try{URL.createObjectURL=function(b){blob=b;return create.call(URL,b);};HTMLAnchorElement.prototype.click=function(){};modal.querySelector('[data-action="payroll-export-html"]').click();}
          finally{URL.createObjectURL=create;HTMLAnchorElement.prototype.click=click;}
          if(!blob||blob.type!=='text/html;charset=utf-8')exportCheck='missing-html-blob';
          else{
           const f=document.createElement('iframe');f.style.cssText='position:fixed;left:-2000px;top:0;width:1366px;height:768px';const content=await blob.text();
           await new Promise(resolve=>{f.onload=resolve;f.srcdoc=content;document.body.append(f);});
           try{
            const doc=f.contentDocument,win=f.contentWindow,mode=doc.querySelector('#field-mode'),wage=doc.querySelector('#field-wage');
            if(!mode||!wage||!doc.querySelector('#field-base')||doc.querySelectorAll('[data-tab]').length!==3||doc.querySelector('#confirm')?.disabled!==true)exportCheck='offline-html-runtime';
            else{
             const change=(id,value,type='input')=>{const el=doc.querySelector('#'+id);el.value=value;el.dispatchEvent(new win.Event(type));};
             const wageGuide=[...doc.querySelectorAll('#guidance-items button')].find(b=>b.textContent.includes('薪制與約定工資'));
             wageGuide?.click();if(!doc.querySelector('#wrap-wage').classList.contains('guidance-focus'))throw Error('precise payroll field spotlight missing');
             if(win.getComputedStyle(doc.querySelector('#wrap-wage')).animationDuration!=='1s'&&win.getComputedStyle(doc.querySelector('#wrap-wage')).animationDuration!=='3s')throw Error('payroll spotlight duration missing');
             doc.querySelector('[data-panel=schedule-panel]').click();
             const scheduleMode=doc.querySelector('#field-scheduleMode');
             if(scheduleMode){
              const sd=doc.querySelector('#field-expectedDays'),sh=doc.querySelector('#field-expectedHours');
              if(scheduleMode.value!=='auto'||!sd.disabled||!sh.disabled||!sd.value||Number(sh.value)!==Number(sd.value)*8||doc.querySelector('#field-scheduleChecked').checked)throw Error('schedule default or explicit confirmation missing');
              change('field-scheduleMode','manual','change');if(sd.disabled||sh.disabled)throw Error('schedule manual override missing');
              change('field-scheduleMode','auto','change');if(!sd.disabled||!sh.disabled)throw Error('schedule restore missing');
             }
             doc.querySelector('#drawer-close').click();
             change('field-mode','monthly','change');change('field-wage','48000');change('field-allowance','0');change('field-attendanceTarget','0');change('field-regularAdditional','0');doc.querySelector('#field-wageBasisChecked').click();
             if(!doc.querySelector('#references').textContent.includes('200')||!doc.querySelector('#field-base').disabled||doc.querySelector('#field-base').value!=='48000'||doc.querySelector('#field-laborGrade').tagName!=='SELECT'||doc.querySelector('#field-healthGrade').tagName!=='SELECT')exportCheck='offline-html-calculate';
             // 全勤與實發同區、獎金只輸入一次，工資性質跟隨金額而不重複加發。
             if(!doc.querySelector('#attendance-fields #field-attendanceTarget')||!doc.querySelector('#attendance-fields #field-attendanceBonus')||doc.querySelectorAll('#field-bonus').length!==1||doc.querySelector('#wage-panel'))throw Error('payroll duplicated wage inputs');
             change('field-bonus','2400');change('field-otherGross','1200');change('field-regularAdditionalMode','all','change');doc.querySelector('#field-wageBasisChecked').click();
             if(!doc.querySelector('#wrap-regularAdditional').hidden||!doc.querySelector('#classification-summary').textContent.includes('3,600')||!doc.querySelector('#references').textContent.includes('215'))throw Error('payroll bonus classification not linked');
             change('field-bonus','0');change('field-otherGross','0');change('field-regularAdditionalMode','none','change');doc.querySelector('#field-wageBasisChecked').click();
             const insuranceData=JSON.parse(doc.querySelector('#wp-payroll-data').textContent).insurance;
             if(insuranceData?.labor?.length){
              doc.querySelector('[data-panel=insurance-panel]').click();
              change('field-insuranceWage','35000');change('field-dependents','0','change');
              if(doc.querySelector('#field-laborGrade').value!=='36300'||doc.querySelector('#field-labor').value!=='')throw Error('unconfirmed grade applied as premium');
              doc.querySelector('#field-standardInsurance').click();
              if(Number(doc.querySelector('#field-labor').value)!==Math.round(36300*insuranceData.laborRate*.2))throw Error('confirmed labor grade not calculated');
              if(insuranceData.health?.length&&Number(doc.querySelector('#field-health').value)!==563)throw Error('confirmed health grade not calculated');
              if(insuranceData.healthDraft&&doc.querySelector('#field-health').value!=='')throw Error('draft health premium calculated');
              doc.querySelector('#drawer-close').click();
             }
             if(doc.documentElement.scrollWidth>win.innerWidth+2)exportCheck='offline-html-desktop-overflow';
             doc.querySelector('[data-tab=attendance]').click();
             if(!doc.querySelector('#daily table')||!doc.querySelector('#calculation table')||!doc.querySelector('.row-detail'))exportCheck='offline-html-detail';
             doc.querySelector('[data-filter=review]').click();if(!doc.querySelector('#filter-count').textContent.includes('/'))exportCheck='offline-html-filter';
             f.style.width='390px';if(doc.documentElement.scrollWidth>win.innerWidth+2)exportCheck='offline-html-mobile-overflow';
             f.style.width='1366px';doc.querySelector('[data-tab=overview]').click();
             change('field-reviewNote','PRIVATE_ACCOUNTING_ONLY');change('field-employeeNote','員工可見補充');
             let saved=null;const oldCreate=win.URL.createObjectURL,oldClick=win.HTMLAnchorElement.prototype.click;
             try{win.URL.createObjectURL=function(b){saved=b;return oldCreate.call(win.URL,b);};win.HTMLAnchorElement.prototype.click=function(){};doc.querySelector('#save').click();}
             finally{win.URL.createObjectURL=oldCreate;win.HTMLAnchorElement.prototype.click=oldClick;}
             if(!saved)exportCheck='offline-html-save';
             else {
              const copy=await saved.text(),parsed=new DOMParser().parseFromString(copy,'text/html'),payload=JSON.parse(parsed.querySelector('#wp-payroll-data').textContent);
              if(payload.inputs.wage!=='48000'||payload.inputs.mode!=='monthly'||payload.inputs.baseMode!=='auto'||insuranceData?.labor?.length&&(payload.inputs.laborGrade!=='36300'||payload.inputs.standardInsurance!==true))exportCheck='offline-html-reopen-data';
              const reopened=document.createElement('iframe');reopened.style.cssText='position:fixed;left:-2000px;top:0;width:1366px;height:768px';
              try{await new Promise(resolve=>{reopened.onload=resolve;reopened.srcdoc=copy;document.body.append(reopened);});if(reopened.contentDocument.querySelector('#field-base')?.value!=='48000')exportCheck='offline-html-reopen-runtime';}finally{reopened.remove();}
             }
             // 同一份實際匯出 HTML，以非完整月測試明確選擇及確認門檻。
             const partialDoc=new DOMParser().parseFromString(content,'text/html'),partialPayload=JSON.parse(partialDoc.querySelector('#wp-payroll-data').textContent);
             partialPayload.documentId+='-partial-probe';partialPayload.report.isPartialMonth=true;partialPayload.inputs={...partialPayload.inputs,mode:'monthly',wage:'48000',baseMode:'manual',base:'',partialBaseChecked:false,partialBaseReason:''};
             partialDoc.querySelector('#wp-payroll-data').textContent=JSON.stringify(partialPayload).replace(/[<>&]/g,c=>String.fromCharCode(92)+'u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
             const partial=document.createElement('iframe');partial.style.cssText='position:fixed;left:-2000px;top:0;width:1366px;height:768px';
             try{
              await new Promise(resolve=>{partial.onload=resolve;partial.srcdoc='<!doctype html>'+partialDoc.documentElement.outerHTML;document.body.append(partial);});
              const pd=partial.contentDocument,pw=partial.contentWindow,select=pd.querySelector('#field-baseMode'),base=pd.querySelector('#field-base'),reason=pd.querySelector('#field-partialBaseReason'),check=pd.querySelector('#field-partialBaseChecked');
              const ins=partialPayload.insurance;
              if(ins?.labor?.length){
               pd.querySelector('[data-panel=insurance-panel]').click();
               const changeGrade=(id,value,type='input')=>{const el=pd.querySelector('#'+id);el.value=value;el.dispatchEvent(new pw.Event(type));};
               changeGrade('field-insuranceWage','35000');
               const labor=pd.querySelector('#field-laborGrade'),health=pd.querySelector('#field-healthGrade');
               const numbers=el=>[...el.options].filter(o=>/^[0-9]+$/.test(o.value)).map(o=>Number(o.value));
               if(labor.value!=='36300'||numbers(labor).length!==5||!numbers(health).includes(36300))throw Error('partial period adjacent grade choices missing');
               pd.querySelector('#grade-list-toggle').click();if(numbers(labor).length!==ins.labor.length)throw Error('full insurance grade list missing');
               changeGrade('field-laborGrade','38200','change');changeGrade('field-insuranceWage','40000');
               if(labor.value!=='38200')throw Error('actual insurance selection overwritten by recommendation');
               pd.querySelector('#field-standardInsurance').click();
               if(pd.querySelector('#field-labor').value!=='')throw Error('partial-month insurance estimated automatically');
               pd.querySelector('#drawer-close').click();
              }
              if(!select||select.value!=='manual'||select.querySelector('option[value=auto]').disabled)throw Error('partial monthly selection unavailable: '+JSON.stringify({value:select?.value,disabled:select?.querySelector('option[value=auto]')?.disabled,mode:pd.querySelector('#field-mode')?.value}));
              select.value='auto';select.dispatchEvent(new pw.Event('change'));
              if(!base.disabled||base.value!==''||pd.querySelector('#wrap-partialBaseReason').hidden||pd.querySelector('#confirm').disabled!==true)throw Error('partial monthly confirmation missing');
              const baseChecked=pd.querySelector('#field-baseConditionChecked');baseChecked.click();
              if(!pd.querySelector('#guidance-items button')||pd.querySelector('#wrap-base').dataset.source!=='missing'||!base.placeholder.includes('48,000'))throw Error('partial monthly guidance missing');
              reason.value='本期依約全額給付';reason.dispatchEvent(new pw.Event('input'));check.click();
              if(!baseChecked.checked)throw Error('partial reason reset unrelated base condition');
              if(base.value!=='48000')throw Error('partial monthly confirmed amount missing');
              reason.value='已修改理由';reason.dispatchEvent(new pw.Event('input'));
              if(check.checked||base.value!==''||!baseChecked.checked)throw Error('partial monthly stale confirmation');
             }finally{partial.remove();}
             doc.querySelector('[data-tab=notice]').click();
             const notice=doc.querySelector('#notice-sheet');
             if(!notice.textContent.includes('員工可見補充')||!notice.textContent.includes('尚未核定')||notice.textContent.includes('PRIVATE_ACCOUNTING_ONLY')||notice.querySelector('button'))exportCheck='offline-html-notice-privacy';
             let png=null;try{
              await new Promise(resolve=>{
               const timer=setTimeout(resolve,8000);
               win.URL.createObjectURL=function(b){png=b;clearTimeout(timer);resolve();return oldCreate.call(win.URL,b);};
               win.HTMLAnchorElement.prototype.click=function(){};
               doc.querySelector('#notice-png').click();
              });
             }finally{win.URL.createObjectURL=oldCreate;win.HTMLAnchorElement.prototype.click=oldClick;}
             if(!png||png.type!=='image/png')exportCheck='offline-html-png:'+(png?.type||'未下載')+':'+doc.querySelector('#capture-feedback')?.textContent;
             else{const bytes=new Uint8Array(await png.arrayBuffer()),view=new DataView(bytes.buffer);if(bytes[0]!==137||bytes[1]!==80||view.getUint32(16)!==1080||view.getUint32(20)!==1920)exportCheck='offline-html-png-dimensions';}
            }
            if(innerWidth===1366&&exportCheck==='ok'){
             const note=doc.querySelector('#field-employeeNote');note.value='補充說明'.repeat(400);note.dispatchEvent(new win.Event('input'));
             let long=null;const oldCreate=win.URL.createObjectURL,oldClick=win.HTMLAnchorElement.prototype.click;
             try{
              await new Promise(resolve=>{
               const timer=setTimeout(resolve,8000);
               win.URL.createObjectURL=function(b){long=b;clearTimeout(timer);resolve();return oldCreate.call(win.URL,b);};
               win.HTMLAnchorElement.prototype.click=function(){};doc.querySelector('#notice-png').click();
              });
             }finally{win.URL.createObjectURL=oldCreate;win.HTMLAnchorElement.prototype.click=oldClick;}
             if(long?.type!=='application/zip')throw Error('long notice ZIP missing '+(long?.type||doc.querySelector('#capture-feedback')?.textContent));
             const bytes=new Uint8Array(await long.arrayBuffer()),view=new DataView(bytes.buffer);let offset=0,pages=0;
             while(offset+30<=bytes.length&&view.getUint32(offset,true)===0x04034b50){
              const size=view.getUint32(offset+18,true),start=offset+30+view.getUint16(offset+26,true)+view.getUint16(offset+28,true);
              if(size<24||start+size>bytes.length||view.getUint32(start)!==0x89504e47||view.getUint32(start+16)!==1080||view.getUint32(start+20)!==1920)throw Error('long notice page dimensions');
              pages++;offset=start+size;
             }
             if(pages<2)throw Error('long notice pagination');
            }
            // 實際整批下載並切換成員，確認重建介面後兩人的離線輸入各自保留。
            if(innerWidth===1366&&exportCheck==='ok'){
             const pick=modal.querySelector('[data-payroll-person]');
             pick.value='';pick.dispatchEvent(new Event('change',{bubbles:true}));
             modal.querySelector('[data-action=payroll-confirm]').click();
             let batch=null;
             try{URL.createObjectURL=b=>{batch=b;return create.call(URL,b);};HTMLAnchorElement.prototype.click=function(){};modal.querySelector('[data-action=payroll-export-html]').click();}
             finally{URL.createObjectURL=create;HTMLAnchorElement.prototype.click=click;}
             if(!batch)throw Error('batch missing blob');
             const html=await batch.text();await new Promise(resolve=>{f.onload=resolve;f.srcdoc=html;});
             const byId=id=>f.contentDocument.getElementById(id);
             if(byId('team-list').querySelectorAll('button').length!==2||byId('team').hidden)throw Error('batch roster');
             const switchTo=i=>{byId('member').value=i;byId('member').dispatchEvent(new f.contentWindow.Event('change'));};
             switchTo(0);byId('field-wage').value='42222';byId('field-wage').dispatchEvent(new f.contentWindow.Event('input'));
             switchTo(1);if(byId('field-wage').value||!byId('field-overtime').disabled)throw Error('batch isolation');
             f.contentDocument.querySelector('[data-panel]').click();if(!byId('drawer').open)throw Error('batch drawer');
             byId('drawer-close').click();switchTo(0);if(byId('field-wage').value!=='42222')throw Error('batch restore');
             byId('team-open').click();let batchSaved=null;const bw=f.contentWindow,origCreate=bw.URL.createObjectURL,origClick=bw.HTMLAnchorElement.prototype.click;
             try{bw.URL.createObjectURL=b=>{batchSaved=b;return origCreate.call(bw.URL,b);};bw.HTMLAnchorElement.prototype.click=function(){};byId('team-save').click();}
             finally{bw.URL.createObjectURL=origCreate;bw.HTMLAnchorElement.prototype.click=origClick;}
             if(!batchSaved)throw Error('batch save missing');
             const batchDoc=new DOMParser().parseFromString(await batchSaved.text(),'text/html'),batchData=JSON.parse(batchDoc.querySelector('#wp-payroll-data').textContent);
             if(batchData.inputs.wage!=='42222'||batchData.others[0].inputs.wage||!batchData.savedAt)throw Error('batch saved snapshot');
             await new Promise(resolve=>{f.onload=resolve;f.srcdoc=html;});
             switchTo(0);if(byId('field-wage').value!=='42222')throw Error('batch F5 restoration');
             // 合成可核定資料，驗證真正的核定、鎖定、儲存及重新載入，不只草稿金額。
             batchData.documentId+='-approval-smoke';delete batchData.savedAt;
             Object.assign(batchData.inputs,{mode:'monthly',wage:'42222',allowance:0,attendanceTarget:0,attendanceBonusManual:false,regularAdditional:0,wageBasisChecked:true,
              payDate:batchData.report.endDate,baseMode:'manual',base:42222,baseReason:'測試核對',rosterChecked:true,coverageChecked:true,bonus:0,otherGross:0,
              overtimeManual:true,overtime:100000,overtimeReason:'測試人工核對',leaveDeductManual:true,leaveDeduct:0,leaveDeductReason:'測試核對',
              laborManual:true,labor:0,laborReason:'測試核對',employmentManual:true,employment:0,employmentReason:'測試核對',healthManual:true,health:0,healthReason:'測試核對',
              pension:0,tax:0,otherDeduct:0,reviewAttendance:true,reviewPay:true,reviewDeduct:true,reviewChecked:true,reviewNote:'測試核對完成',confirmed:false});
             batchDoc.querySelector('#wp-payroll-data').textContent=JSON.stringify(batchData).replace(/[<>&]/g,c=>String.fromCharCode(92)+'u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
             const approvalHtml='<!doctype html>'+batchDoc.documentElement.outerHTML;
             await new Promise(resolve=>{f.onload=resolve;f.srcdoc=approvalHtml;});switchTo(0);
             if(byId('confirm').disabled)throw Error('approval disabled: '+byId('errors').textContent);
             byId('confirm').click();if(byId('revoke').hidden||!byId('field-wage').disabled||!byId('field-reviewNote').disabled)throw Error('approval lock');
             byId('team-open').click();const sw=f.contentWindow,uc=sw.URL.createObjectURL,ac=sw.HTMLAnchorElement.prototype.click;
             try{sw.URL.createObjectURL=b=>uc.call(sw.URL,b);sw.HTMLAnchorElement.prototype.click=function(){};byId('team-save').click();}
             finally{sw.URL.createObjectURL=uc;sw.HTMLAnchorElement.prototype.click=ac;}
             await new Promise(resolve=>{f.onload=resolve;f.srcdoc=approvalHtml;});switchTo(0);
             if(byId('revoke').hidden||!byId('field-wage').disabled||!byId('status').textContent.includes('已核定'))throw Error('approval restoration');
             byId('revoke').click();if(byId('field-wage').disabled||!byId('revoke').hidden||!byId('confirm').disabled)throw Error('approval revoke');
            }
           }finally{f.remove();}
          }
         }
       }
       modal?.querySelector('[data-action="payroll-close"]')?.click();
     }
     if(route==='attendance'){
       const date=document.querySelector('[data-att-date]')?.value,host=document.querySelector('[data-react-attendance=true]');
       document.querySelector('[data-action=attendance-save]')?.click();
       await new Promise(resolve=>setTimeout(resolve,0));
       const saved=JSON.parse(localStorage.getItem('workpulse-attendance-v1')||'[]').find(r=>r.employeeId==='me'&&r.date===date);
       attendanceSaveCheck=saved?.notes==='React 測試 <安全>'&&saved.workedMinutes===480&&saved.breakMinutes===60&&saved.revision===2&&!host?.isConnected&&!!document.querySelector('[data-react-attendance=true]')&&document.querySelector('[data-att-field=notes]')?.value===saved.notes&&!document.querySelector('[data-action=attendance-discard]')?'ok':'save-or-remount-failed';
       document.querySelector('[data-action=attendance-clear-times]')?.click();
       const cleared=document.querySelector('[data-att-field=startTime]')?.value===''&&document.querySelector('[data-att-field=endTime]')?.value===''&&document.querySelector('[data-att-field=breakMinutes]')?.value==='0'&&document.querySelector('[data-att-field=notes]')?.value===saved?.notes;
       document.querySelector('[data-action=attendance-save]')?.click();await new Promise(resolve=>setTimeout(resolve,0));
       if(!document.querySelector('.att-notice')?.textContent.includes('尚未送出')||JSON.parse(localStorage.getItem('workpulse-attendance-v1')||'[]').find(r=>r.employeeId==='me'&&r.date===date)?.revision!==2)throw Error('empty attendance must not overwrite saved row');
       document.querySelector('[data-action=attendance-revoke]')?.click();document.querySelector('.wp-confirm-dialog button[value=cancel]')?.click();await new Promise(resolve=>setTimeout(resolve,0));
       const unchanged=JSON.parse(localStorage.getItem('workpulse-attendance-v1')||'[]').find(r=>r.employeeId==='me'&&r.date===date)?.revision===2;
       document.querySelector('[data-action=attendance-revoke]')?.click();document.querySelector('.wp-confirm-dialog button[value=ok]')?.click();await new Promise(resolve=>setTimeout(resolve,0));
       const cancelled=JSON.parse(localStorage.getItem('workpulse-attendance-v1')||'[]').find(r=>r.employeeId==='me'&&r.date===date);
       const revoked=cancelled?.revoked===true&&cancelled.revision===3&&!document.querySelector('[data-action=attendance-revoke]')&&document.querySelector('[data-att-field=startTime]')?.value==='';
       document.querySelector('[data-action=attendance-refresh]')?.click();await new Promise(resolve=>setTimeout(resolve,0));
       attendanceRevokeCheck=cleared&&unchanged&&revoked&&!document.querySelector('[data-action=attendance-revoke]')?'ok':'clear-revoke-refresh';

     }
     const skip=document.querySelector('[data-action="skip-content"]');skip?.click();const focusCheck=Boolean(skip&&document.activeElement?.matches('.page-title,.wp-field-hero h2,#page-content'));
     const liveNav=document.querySelector('.mobile-nav'),liveDock=document.querySelector('#wp-mobile-dock');const requiredBottom=(liveNav?.getBoundingClientRect().height||0)+(liveDock&&!liveDock.hidden?liveDock.getBoundingClientRect().height:0);const bottomFit=window.innerWidth>900||parseFloat(getComputedStyle(document.querySelector('.shell')).paddingBottom)>=requiredBottom;
     const copyCheck=new Event('copy',{bubbles:true,cancelable:true});
     const titleElement=document.querySelector('h1.page-title');
     titleElement?.dispatchEvent(copyCheck);
     const copyBlocked=Boolean(titleElement&&copyCheck.defaultPrevented);
     let reportReactCheck='skip',reportFilterCheck='skip';
     if(route==='insights'){const host=document.querySelector('[data-react-report=true]'),detail=host?.querySelector('.report-detail'),toolbar=document.querySelector('.report-toolbar'),next=detail?.querySelector('.wp-history-pagination button:last-child');const count=()=>detail?.querySelectorAll('tbody tr').length;const trend=host?.querySelector('.wp-daily-trend'),bars=trend?.querySelectorAll('.wp-trend-plot li'),trendRows=trend?.querySelectorAll('tbody tr');const first=!!bars?.length&&bars.length<=20&&bars.length===trendRows?.length&&host.querySelectorAll('.report-metric-icon').length===4&&count()===40&&detail?.textContent.includes('85 項')&&!!host?.querySelector('[data-action=report-export-xlsx]')&&!detail?.querySelector('img');next?.click();await new Promise(resolve=>setTimeout(resolve,0));const second=count()===40;next?.click();await new Promise(resolve=>setTimeout(resolve,0));reportReactCheck=first&&second&&count()===5&&next.disabled&&toolbar?.isConnected&&host?.isConnected?'ok':'report-page-or-host';const filters=document.querySelector('[data-react-report-filters=true]'),status=filters?.querySelector('[data-report-filter=status]');if(status){status.value='doing';status.dispatchEvent(new Event('change',{bubbles:true}));const filtered=document.querySelector('[data-react-report=true] .report-detail')?.textContent.includes('0 項');const all=document.querySelector('[data-report-filter=status]');all.value='all';all.dispatchEvent(new Event('change',{bubbles:true}));reportFilterCheck=filtered&&!filters.isConnected&&document.querySelector('[data-react-report=true] .report-detail')?.textContent.includes('85 項')&&document.querySelector('[data-react-report-filters=true] [data-report-filter=status]')?.value==='all'?'ok':'report-filter-state';}}
     if(route==='insights'&&innerWidth>900){
       const report=document.querySelector('[data-react-report=true]'),shellBefore=document.querySelector('[data-wp-shell=react]');
       document.querySelector('.nav-list [data-view=attendance]')?.click();await new Promise(resolve=>setTimeout(resolve,0));document.querySelector('.wp-daily-section-head [data-view=history],.wp-journal-tabs [data-view=history]')?.click();await new Promise(resolve=>setTimeout(resolve,0));
       const history=document.querySelector('[data-react-history=true]');
       const left=!!history&&!report?.isConnected;
       document.querySelector('.nav-list [data-view=insights]')?.click();await new Promise(resolve=>setTimeout(resolve,0));
       workspaceCheck=workspaceCheck&&left&&!history?.isConnected&&!!document.querySelector('[data-react-report=true]')&&document.querySelector('.nav-list [aria-current=page]')?.dataset.view==='insights'&&shellBefore===document.querySelector('[data-wp-shell=react]');
     }
     const shell=document.querySelector('[data-wp-shell=react]'),desktopNav=document.querySelector('.nav-list[data-react-navigation=true]'),mobileNav=document.querySelector('.mobile-nav[data-react-navigation=true]'),sharedHeader=document.querySelector('[data-react-mounted=true]'),pageHost=document.querySelector('#page-content'),dockHost=document.querySelector('#wp-mobile-dock'),oldChild=pageHost?.firstElementChild;
     const current=desktopNav?.querySelector('[aria-current=page]')?.dataset.view,target=current===deskHome?'attendance':deskHome;
     const navHost=window.innerWidth<=900?mobileNav:desktopNav,button=navHost?.querySelector('[data-view="'+target+'"]'),stableButton=navHost?.querySelector('[data-view="attendance"]');
     button?.click();await new Promise(resolve=>setTimeout(resolve,0));
     const firstSwitch=!!shell&&!!desktopNav&&!!mobileNav&&!!sharedHeader&&!!pageHost&&!!dockHost&&shell===document.querySelector('[data-wp-shell=react]')&&desktopNav===document.querySelector('.nav-list')&&mobileNav===document.querySelector('.mobile-nav')&&sharedHeader===document.querySelector('[data-react-mounted=true]')&&pageHost===document.querySelector('#page-content')&&dockHost===document.querySelector('#wp-mobile-dock')&&!oldChild?.isConnected&&stableButton===navHost?.querySelector('[data-view="attendance"]')&&desktopNav.querySelectorAll('[aria-current=page]').length===1&&mobileNav.querySelectorAll('[aria-current=page]').length===1&&desktopNav.querySelector('[aria-current=page]')?.dataset.view===target&&mobileNav.querySelector('[aria-current=page]')?.dataset.view===target;
     navHost?.querySelector('[data-view="attendance"]')?.click();await new Promise(resolve=>setTimeout(resolve,0));
     const entryHost=document.querySelector('[data-react-journal=true]'),entryActive=!!entryHost&&desktopNav?.querySelector('[aria-current=page]')?.dataset.view==='attendance'&&dockHost?.hidden===true;
     const personTrigger=document.querySelector('.wp-person-trigger'),personMenu=document.querySelector('.wp-person-menu');
     personTrigger?.click();const menuOpened=window.innerWidth<=900?!!document.querySelector('.wp-bottom-sheet[open]'):!!personMenu&&!personMenu.hidden;
     document.querySelector('.wp-daily-section-head [data-view=history],.wp-journal-tabs [data-view=history]')?.click();await new Promise(resolve=>setTimeout(resolve,0));
     const unchangedActions=!!personTrigger&&personTrigger===document.querySelector('.wp-person-trigger')&&menuOpened&&(window.innerWidth<=900?!document.querySelector('.wp-bottom-sheet'):personMenu.hidden&&personTrigger.getAttribute('aria-expanded')==='false');
     const shellCheck=unchangedActions&&firstSwitch&&entryActive&&!entryHost?.isConnected&&!!document.querySelector('[data-react-history=true]')&&shell===document.querySelector('[data-wp-shell=react]')&&dockHost?.hidden===true&&desktopNav?.querySelector('[aria-current=page]')?.dataset.view==='attendance'&&document.querySelector('.wp-journal-tabs [aria-current=page]')?.dataset.view==='history'?'ok':'shell-rebuilt-or-nav';
     // The shell must have at most one active bottom observer; suspend and restore it.
     const regionKeys=()=>window.WorkPulseReact.activeRegions().slice().sort().join(',');
     let repeatedRoutes=regionKeys()==='desktop,header,history,mobile';
     for(let cycle=0;cycle<3;cycle++){const previous=document.querySelector('[data-react-history=true]');navHost?.querySelector('[data-view="'+deskHome+'"]')?.click();await new Promise(resolve=>setTimeout(resolve,0));const overview=document.querySelector(homeMarker);navHost?.querySelector('[data-view=attendance]')?.click();await new Promise(resolve=>setTimeout(resolve,0));document.querySelector('.wp-daily-section-head [data-view=history],.wp-journal-tabs [data-view=history]')?.click();await new Promise(resolve=>setTimeout(resolve,0));repeatedRoutes=repeatedRoutes&&!!previous&&!previous.isConnected&&!!overview&&!overview.isConnected&&!!document.querySelector('[data-react-history=true]')&&window.__wpActiveObservers.size<2&&regionKeys()==='desktop,header,history,mobile';}
     const observedBefore=window.__wpActiveObservers.size;
     Object.defineProperty(document,'visibilityState',{configurable:true,value:'hidden'});
     document.dispatchEvent(new Event('visibilitychange'));
     const stopped=window.__wpActiveObservers.size===0;
     Object.defineProperty(document,'visibilityState',{configurable:true,value:'visible'});
     document.dispatchEvent(new Event('visibilitychange'));
     const resumed=window.__wpActiveObservers.size;
     delete document.visibilityState;
     const observerCheck=stopped&&observedBefore<2&&resumed===(window.innerWidth<=900?1:0);
     // Company switch and collapse use the existing shell; only exercise the clean overview fixture.
     if(route==='overview'){
       const desk=innerWidth>900,selector=()=>document.querySelector(desk?'.wp-company-rail':'.wp-mobile-company');
       const toggle=document.querySelector('.wp-sidebar-toggle'),main=document.querySelector('.main');
       const normalWidth=main.getBoundingClientRect().width;
       // Image decoding and animation completion require wall-clock time. The CDP
       // lifecycle test checks both; this virtual-time probe checks DOM/layout.
       if(desk){
         const top=document.querySelector('.main .wp-top-features .nav-list'),logos=[...selector().querySelectorAll('img.wp-company-logo')];
         workspaceCheck=workspaceCheck&&!!top&&getComputedStyle(top).display==='flex'&&getComputedStyle(document.body).backgroundColor==='rgb(255, 255, 255)'&&logos.length===2&&logos.every(img=>img.getAttribute('src')?.startsWith('data:image/webp;base64,')&&img.width===32&&img.height===32);
       }
       let fold=true;
       if(desk){
         toggle?.click();
         fold=toggle?.getAttribute('aria-expanded')==='false'&&main.getBoundingClientRect().width>normalWidth&&getComputedStyle(document.querySelector('.wp-workspace-columns')).display==='none'&&getComputedStyle(document.querySelector('.wp-top-features')).display!=='none';
         toggle?.click();
         fold=fold&&toggle?.getAttribute('aria-expanded')==='true'&&Math.abs(main.getBoundingClientRect().width-normalWidth)<1;
       }else{
         selector()?.querySelector('summary')?.click();
         fold=selector()?.open===true;
       }
       const third=selector()?.querySelector('[data-company=third]');
       const oldShell=document.querySelector('[data-wp-shell=react]');
       selector()?.querySelector('[data-company=dian]')?.click();await new Promise(resolve=>setTimeout(resolve,0));
       const preview=!!document.querySelector('[data-wp-daily-brief]')&&document.querySelector('.nav-list [aria-current=page]')?.dataset.view==='dispatch'&&document.querySelector('.mobile-nav [aria-current=page]')?.dataset.view==='dispatch'&&!document.querySelector('.wp-person-trigger')&&!document.querySelector('.nav-list [data-view=attendance]')&&document.querySelector('[data-wp-shell=react]')===oldShell;
       const briefEditor=document.querySelector('.wp-brief-editor'),briefTask=briefEditor?.querySelector('.wp-brief-edit-task');
       const briefVisual=!desk||!!briefEditor&&!!briefTask&&getComputedStyle(briefEditor).backgroundColor==='rgb(255, 255, 255)'&&getComputedStyle(briefEditor).borderTopColor==='rgb(209, 53, 85)'&&getComputedStyle(briefTask).backgroundColor==='rgb(255, 255, 255)';
       const fill=(field,value,index)=>{const input=document.querySelector('[data-brief-field="'+field+'"]'+(index===undefined?'':'[data-index="'+index+'"]'));if(!input)return false;input.value=value;input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));return true;};
       document.querySelector('[data-action=brief-preview]')?.click();
       const validation=!!document.querySelector('#wp-brief-error')?.textContent;
       let filled=fill('date','2026-12-09')&&fill('duration','pm')&&fill('location','範例工程現場')&&fill('work','放樣與尺寸確認',0)&&fill('people','人員 A、人員 B',0);
       document.querySelector('[data-action=brief-add]')?.click();
       filled=filled&&fill('work','材料清點',1)&&fill('people','人員 C',1)&&fill('note','注意工具');
       const weekday=document.querySelector('#wp-brief-weekday')?.textContent==='星期三';
       document.querySelector('[data-action=brief-preview]')?.click();await new Promise(resolve=>setTimeout(resolve,0));
       const card=document.querySelector('.wp-brief-card'),items=card?.querySelectorAll('.wp-brief-item');
       const screenshot=!!card&&items.length===2&&items[0].textContent.includes('放樣與尺寸確認')&&items[0].textContent.includes('人員 A、人員 B')&&items[1].textContent.includes('材料清點')&&items[1].textContent.includes('人員 C')&&card.textContent.includes('下午半天')&&card.textContent.includes('注意工具')&&!card.querySelector('input,textarea,select,button')&&getComputedStyle(document.querySelector('.sidebar')).display==='none'&&getComputedStyle(document.querySelector('.mobile-nav')).display==='none'&&card.getBoundingClientRect().width<=innerWidth&&(innerHeight<800||card.getBoundingClientRect().height+16<=innerHeight);
       const captureVisual=!!card&&!document.querySelector('.wp-brief-editor,.wp-brief-roster')&&(!desk||getComputedStyle(card).borderTopColor==='rgb(209, 53, 85)'&&getComputedStyle(card).backgroundColor==='rgb(255, 255, 255)');
       document.querySelector('[data-action=brief-edit]')?.click();await new Promise(resolve=>setTimeout(resolve,0));
       const editBack=document.querySelector('[data-brief-field=people][data-index="1"]')?.value==='人員 C'&&!document.querySelector('.wp-dispatch-capture-mode');
       workspaceCheck=workspaceCheck&&briefVisual&&validation&&filled&&weekday&&screenshot&&editBack&&captureVisual;
       if(!desk)selector()?.querySelector('summary')?.click();
       selector()?.querySelector('[data-company=jie]')?.click();await new Promise(resolve=>setTimeout(resolve,0));
       const restored=!!document.querySelector('[data-react-attendance=true]')&&!!document.querySelector('.wp-person-trigger')&&document.querySelector('.nav-list [aria-current=page]')?.dataset.view==='attendance'&&document.querySelector('[data-wp-shell=react]')===oldShell;
       workspaceCheck=workspaceCheck&&fold&&third?.disabled===true&&preview&&restored;
     }

     const output=document.createElement('output');
     output.id='workpulse-smoke-result';
     output.dataset.title=title;output.dataset.reactMounted=reactMounted?'1':'0';output.dataset.primaryCheck=primaryCheck?'1':'0';output.dataset.primaryTop=String(primaryTop);
     output.dataset.attendance=attendance?'1':'0';output.dataset.noSalary=noSalary?'1':'0';output.dataset.exportButton=exportButton?'1':'0';output.dataset.exportCheck=exportCheck;
     output.dataset.mobileLauncher=mobileLauncher?'1':'0';
     output.dataset.mobileAuthorizedTabs=mobileAuthorizedTabs?'1':'0';
     output.dataset.loading=loading?'1':'0';
     output.dataset.temporalOverflow=temporalOverflow;output.dataset.overflow=overflow?'1':'0';output.dataset.mobileFit=mobileFit?'1':'0';output.dataset.inputReadable=inputReadable?'1':'0';
     output.dataset.failed=failed()?'1':'0';
     output.dataset.headerCheck=headerCheck?'1':'0';output.dataset.workspaceCheck=workspaceCheck?'1':'0';output.dataset.personChoice=personChoice;output.dataset.overviewCheck=overviewCheck?'1':'0';output.dataset.settingsCheck=settingsCheck;output.dataset.observerCheck=observerCheck?'1':'0';output.dataset.observerCounts=[observedBefore,resumed].join(',');output.dataset.reportReactCheck=reportReactCheck;output.dataset.reportFilterCheck=reportFilterCheck;output.dataset.repeatedRoutes=repeatedRoutes?'1':'0';output.dataset.shellCheck=shellCheck;output.dataset.shellStages=[firstSwitch,entryActive,!entryHost?.isConnected,!!document.querySelector('[data-react-history=true]'),shell===document.querySelector('[data-wp-shell=react]'),dockHost?.hidden===true].map(Boolean).join(',');
     output.dataset.copyBlocked=copyBlocked?'1':'0';
     output.dataset.journalLayoutCheck=journalLayoutCheck;output.dataset.journalLayoutGeometry=journalLayoutGeometry;output.dataset.noteCheck=noteCheck;output.dataset.weekdayCheck=weekdayCheck;output.dataset.journalReactCheck=journalReactCheck;output.dataset.journalSaveCheck=journalSaveCheck;output.dataset.calendarCheck=calendarCheck;output.dataset.attendanceReactCheck=attendanceReactCheck;output.dataset.attendanceSaveCheck=attendanceSaveCheck;output.dataset.attendanceRevokeCheck=attendanceRevokeCheck;output.dataset.dockCheck=dockCheck;output.dataset.collapseCheck=collapseCheck;output.dataset.sheetCheck=sheetCheck;output.dataset.searchCheck=searchCheck;output.dataset.storageBanner=document.querySelector('.wp-local-mode')?.textContent.trim()==='測試環境 · 未同步'&&document.querySelector('.wp-local-mode')?.title.includes('正式操作請使用 GAS 網址，勿輸入機密資料')?'1':'0';output.dataset.height=String(window.innerHeight);
     output.dataset.focusCheck=focusCheck?'1':'0';output.dataset.bottomFit=bottomFit?'1':'0';output.dataset.spacingCheck=spacingCheck;output.dataset.historyDomCheck=historyDomCheck;output.dataset.historyReactCheck=historyReactCheck;output.dataset.toastCheck=toastCheck;
     output.dataset.width=String(window.innerWidth);
     output.dataset.errors=window.__wpSmokeErrors.join(' // ').slice(0,250);
     document.body.appendChild(output);
     if(window.parent!==window)window.parent.document.body.appendChild(output.cloneNode(true));
    }catch(error){
     const output=document.createElement('output');output.id='workpulse-smoke-error';
     output.dataset.message=String(error?.stack||error).slice(0,1000);
     document.body.appendChild(output);
     if(window.parent!==window)window.parent.document.body.appendChild(output.cloneNode(true));
    }
   },850);
 });
 </script>`;
if(!html.includes('<head>')||!html.includes('</body>'))
 throw new Error('無法對網站 HTML 插入測試探針');
// Compile the actual cooked inline scripts, not just the surrounding Node module.
for(const [name,markup] of [['bootstrap',bootstrap],['probe',probe]]){
 new Script(markup.slice('<script>'.length,-'</script>'.length),{filename:`browser-smoke-${name}.js`});
}
await writeFile(reactPath,applicationCode);
await writeFile(testFile,html.replace('<head>','<head>'+bootstrap).replace('</body>',probe+'</body>'));
const server=spawn(process.execPath,['scripts/serve.mjs'],{
 cwd:root,env:{...process.env,PORT:String(port)},stdio:'ignore'});
try{
 let available=false;
 for(let attempt=0;attempt<50;attempt++){
  if(server.exitCode!==null)throw new Error('WorkPulse 本機伺服器提前退出');
  try{const res=await fetch(`http://127.0.0.1:${port}/${fileName}`);if(res.ok){available=true;break;}}
  catch{}
  await delay(100);
 }
 if(!available)throw new Error('WorkPulse 本機伺服器無法啟動');
 await browserPageTiming(browser,root,applicationCode);
 await browserLifecycleStress(browser,root,applicationCode);
 await gasBrowserSmoke(browser,root,port);
 await nativeVaultSmoke();
 execFileSync(process.execPath,['scripts/build.mjs'],{cwd:root,stdio:'inherit',timeout:30000});
 await nativePwaSmoke(browser,root);
 const routes=[
  ['overview','工作台'],['attendance','每日工作'],['entry','填寫工作日誌'],
  ['history','歷史工作紀錄'],['insights','工作台'],['settings','系統設定']];
 let count=0;const perfSamples=[],failures=[];
 // Chrome clamps its top-level window to 500px. A same-origin iframe gives an exact CSS viewport.
 for(const [width,height] of [[320,900],[360,900],[375,900],[390,900],[430,900],[768,900],[820,900],[1024,900],[1280,900],[1366,900],[1440,900],[1920,1080],[667,375],[844,390]]){
  for(const [route,title] of routes){
   const mobile=width<900;
   if(mobile)await writeFile(frameFile,`<!doctype html><html><body style="margin:0"><iframe title="Exact CSS viewport" style="display:block;border:0;width:${width}px;height:${height}px" src="/${fileName}#/${route}"></iframe></body></html>`);
   const url=`http://127.0.0.1:${port}/${mobile?frameName:fileName+'#/'+route}`;
   const started=performance.now();
   const output=route==='attendance'&&!mobile?await realTimeRouteProbe(browser,root,url,width,height):execFileSync(browser,[
    '--headless=new','--no-sandbox','--disable-gpu','--disable-dev-shm-usage',
    '--no-first-run','--no-default-browser-check','--disable-extensions',
    '--virtual-time-budget=5000','--window-size='+Math.max(width,500)+',1000',
    '--dump-dom',url
   ],{cwd:root,encoding:'utf8',maxBuffer:15*1024*1024,timeout:25000,stdio:['ignore','pipe','pipe']});
   const wallMs=Math.round(performance.now()-started);perfSamples.push({route,width,wallMs});
   const match=output.match(/<output id="workpulse-smoke-result"([^>]*)><\/output>/);
   if(!match){
    const diagnostic=output.match(/<output id="workpulse-smoke-error"([^>]*)><\/output>/);
    throw new Error(`${route}@${width}: 頁面未完成初始化或瀏覽器測試探針未載入${diagnostic?'；探針錯誤：'+diagnostic[1]:''}`);
   }
   const attrs=Object.fromEntries([...match[1].matchAll(/data-([\w-]+)="([^"]*)"/g)].map(([,k,v])=>[k,v]));
   if(Number(attrs.width)!==width)throw new Error(`${route}: expected exact ${width}px, got ${attrs.width}px`);
   const expected=['overview','insights'].includes(route)?'統計分析':title;
   if(attrs.title!==expected||attrs['react-mounted']!=='1'||attrs['overview-check']!=='1'||attrs['header-check']!=='1'||attrs['workspace-check']!=='1'||attrs['observer-check']!=='1'||attrs['repeated-routes']!=='1'||(route==='insights'&&attrs['report-filter-check']!=='ok')||(route==='settings'&&attrs['settings-check']!=='ok')||attrs['shell-check']!=='ok'||attrs['primary-check']!=='1'||(height>=800&&['attendance','entry','history'].includes(route)&&Number(attrs['primary-top'])>=height)||attrs.overflow==='1'||attrs['temporal-overflow']!==''||attrs.failed==='1'||attrs['mobile-fit']!=='1'||attrs['input-readable']!=='1'||attrs['storage-banner']!=='1'||(mobile&&Number(attrs.height)!==height)||
      attrs['copy-blocked']!=='1'||attrs['focus-check']!=='1'||attrs['bottom-fit']!=='1'||
      (route==='overview'&&attrs['person-choice']!=='ok')||(route==='insights'&&attrs['report-react-check']!=='ok')||
      (mobile&&route==='entry'&&(attrs['dock-check']!=='ok'||attrs['sheet-check']!=='ok'||attrs['search-check']!=='ok'||attrs['collapse-check']!=='ok'))||
      (mobile&&attrs['mobile-authorized-tabs']!=='1')||
      (route==='attendance'&&(attrs.attendance!=='1'||attrs.loading!=='0'||attrs['calendar-check']!=='ok'||attrs['attendance-react-check']!=='ok'||attrs['attendance-save-check']!=='ok'||attrs['attendance-revoke-check']!=='ok'||attrs['no-salary']!=='1'||attrs['export-button']!=='1'||(!mobile&&(attrs['export-check']!=='ok'||attrs['note-check']!=='ok'))))||
      (route==='entry'&&(attrs['journal-layout-check']!=='ok'||attrs['weekday-check']!=='ok'||attrs['journal-react-check']!=='ok'||attrs['journal-save-check']!=='ok'))||
      (route==='history'&&(attrs['history-dom-check']!=='ok'||attrs['history-react-check']!=='ok'||attrs['toast-check']!=='ok'))||
      (['entry','history'].includes(route)&&attrs['spacing-check']!=='ok'))
   {
    const failure=`${route}@${width}: ${JSON.stringify(attrs)}`;
    console.error('Route failed: '+failure);failures.push(route+'@'+width);continue;
   }
   console.log(`PASS ${route}, requested ${width}px, actual ${attrs.width}x${attrs.height}, no page overflow; browser process wall ${wallMs} ms`);
   count++;
  }
 }
 if(failures.length)throw new Error("Browser regression: "+failures.join(", "));
 const durations=perfSamples.map(x=>x.wallMs).sort((a,b)=>a-b);
 console.log('PERF local browser smoke (includes Chrome startup and test interactions; not production GAS): '+JSON.stringify({samples:perfSamples.length,medianMs:durations[Math.floor(durations.length/2)],p95Ms:durations[Math.ceil(durations.length*.95)-1],maxMs:durations.at(-1)}));
 console.log(`Real Chromium smoke tests passed: ${count}/${count}`);
}finally{
 server.kill('SIGTERM');
 await rm(testFile,{force:true});
 await rm(frameFile,{force:true});
 await rm(reactPath,{force:true});
}
