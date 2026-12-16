// Real Chromium, built three-file lab, same-origin iframe and local GAS service stubs.
import {createServer} from 'node:http';
import {spawn,spawnSync} from 'node:child_process';
import {readFile,mkdir,mkdtemp,rm,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {createHmac,createHash,randomUUID} from 'node:crypto';
const browser=['google-chrome','google-chrome-stable','chromium','chromium-browser'].find(x=>spawnSync('which',[x]).status===0);
if(!browser)throw Error('Chromium missing');
const code=await readFile('artifacts/fixed-person-artwork-lab/Code.gs','utf8'),html=await readFile('artifacts/fixed-person-artwork-lab/Index.html','utf8');
const owner='owner@example.test',testCode='C'.repeat(32);
const ownerRpc=['wpFixedLabRead','wpFixedLabSave','wpFixedLabApprove','wpFixedLabRevoke'],pairRpc=['wpFixedLabUnlock','wpFixedLabPair','wpFixedLabResume'];
const artworkRpc=['wpFixedLabArtworkStatus','wpFixedLabArtworkRead','wpFixedLabArtworkExecute'];
const rpcFor=mode=>mode==='owner'?ownerRpc:mode==='pair'?pairRpc:artworkRpc;
function bridge(mode){
 const calls=rpcFor(mode).map(name=>name+':(...args)=>call('+JSON.stringify(name)+',args)').join(',');
 return '<script>window.google={script:{run:{withSuccessHandler(ok){return {withFailureHandler(fail){const call=(name,args)=>fetch("/rpc/'+mode+'",{method:"POST",body:JSON.stringify({name,args})}).then(async r=>{if(!r.ok)throw Error("rpc");return r.json()}).then(ok,fail);return {'+calls+'};}}}}}};</script>';
}
function driver(width){return `<!doctype html><html><body style="margin:0"><iframe id="f" style="width:${width}px;height:900px;border:0"></iframe><script>
(async()=>{
const f=document.getElementById('f'),d=()=>f.contentDocument,$=id=>d().getElementById(id),body=()=>d().body.dataset,phase=()=>body().phase,check=(v,m)=>{if(!v)throw Error(m)};
const wait=async(fn,m)=>{const start=performance.now();while(!fn()){if(performance.now()-start>10000)throw Error('timeout '+m+' phase='+phase()+' sync='+body().syncStatus);await new Promise(r=>setTimeout(r,25));}};
const open=async(mode)=>{const p=new Promise(r=>f.addEventListener('load',r,{once:true}));f.src='/'+mode+'?reload='+Math.random();await p;};
const ready=()=>body().syncStatus==='ready'&&!$('sync-refresh').disabled;
const go=tab=>d().querySelector('[data-tab='+tab+']').click();
const state=async()=>await(await fetch('/state')).json();
const connect=async()=>{$('connect').click();await wait(ready,'artwork connect');};
const form=async(kind,values,revision,index=0)=>{
 const f=d().querySelectorAll('[data-form='+kind+']')[index];check(f,'missing form '+kind);f.closest('details')?.setAttribute('open','');
 for(const [k,v] of Object.entries(values))f.elements[k].value=v;
 check(f.checkValidity()&&!f.querySelector('button[type=submit]').disabled,'invalid or blocked form '+kind);f.requestSubmit();
 await wait(()=>ready()&&Number(body().syncRevision)===revision,kind+' '+revision);
};
const ownerReady=async()=>{await open('owner');$('refresh').click();await wait(()=>phase()==='idle'&&!$('enabled').disabled,'owner read');};
const role=(name,value)=>{const input=[...$('roles').querySelectorAll('label')].find(x=>x.textContent.includes(name)).querySelector('input');if(input.checked!==value)input.click();};
const saveRole=async(revision)=>{$('save').click();await wait(()=>phase()==='idle'&&body().revision===String(revision)&&!$('enabled').disabled,'role save');};
let ref;
try{
 await open('artwork');$('connect').click();await wait(()=>!$('connect').disabled&&$('sync-message').textContent.includes('無法建立'),'no token');
 await open('pair');await wait(()=>phase()==='empty'&&!$('unlock').disabled,'empty');
 $('key').value='${testCode}';$('unlock').click();await wait(()=>phase()==='choose'&&!$('pair').disabled,'unlock');
 $('pair').click();await wait(()=>phase()==='pending'&&!$('check').disabled,'pending');ref=$('ref').textContent.match(/[a-f0-9]{32}/)[0];
 await ownerReady();const entry=$('devices').querySelector('input'),button=$('devices').querySelector('button');entry.value=ref;entry.dispatchEvent(new Event('input',{bubbles:true}));button.click();
 await wait(()=>$('devices').textContent.includes('已核定')&&phase()==='idle'&&!$('enabled').disabled,'approve');
 $('enabled').click();role('美工瀏覽者',true);await saveRole(1);
 await open('artwork');await connect();check($('write-mode').textContent.includes('僅讀取'),'viewer');go('projects');check(d().querySelector('[data-form=case] button').disabled,'viewer write blocked');
 check((await state()).revision===0,'viewer no events');
 await ownerReady();role('美工瀏覽者',false);role('美工編輯者',true);await saveRole(2);
 await open('artwork');await connect();check($('write-mode').textContent.includes('寫入已啟用'),'editor');
 $('month').value='2026-12';$('month').dispatchEvent(new Event('change'));
 go('projects');await form('case',{storeId:'__new',newStoreName:'測試店',title:'測試案件',date:'2026-12-10',dueDate:''},1);
 await form('custom',{title:'測試任務',category:'測試'},2);
 d().querySelector('[data-action=complete]').click();await wait(()=>ready()&&body().syncRevision==='3','task complete');
 go('templates');await form('template',{title:'圖貼',category:'機台'},4);
 const data=await state(),familyId=data.templates[0].id,storeId=data.stores[0].id;
 go('printing');await form('print-product',{familyId,sku:'LAB-1',name:'測試圖貼',specification:'A4',material:'貼紙',version:'1',unit:'張'},5);
 const productId=(await state()).products[0].id;
 await form('print-batch',{productId,date:'2026-12-10',planned:'10',printed:'10',vendor:'測試印刷'},6);
 const batchId=(await state()).batches[0].id;
 go('stock');await form('stock-movement',{batchId,date:'2026-12-10',quantity:'10'},7,0);check(body().stock==='10','receipt');
 await fetch('/lose',{method:'POST'});
 const issue=d().querySelectorAll('[data-form=stock-movement]')[1];issue.closest('details').open=true;
 for(const [k,v] of Object.entries({kind:'issue',productId,storeId,date:'2026-12-10',quantity:'2'}))issue.elements[k].value=v;
 issue.requestSubmit();await wait(()=>body().syncStatus==='uncertain'&&!$('sync-retry').disabled,'lost committed response');
 const id=body().syncPending;check(id&&body().stock==='10','preserve snapshot');check((await state()).revision===8,'committed once');
 await fetch('/downgrade',{method:'POST'});
 await open('artwork');$('connect').click();await wait(()=>body().syncStatus==='uncertain'&&!$('sync-retry').disabled,'viewer recover pending');
 check(body().syncPending===id&&$('write-mode').textContent.includes('僅讀取'),'same pending under downgrade');
 $('sync-retry').click();await wait(ready,'viewer replay');check(body().syncRevision==='8','replayed once');
 $('month').value='2026-12';$('month').dispatchEvent(new Event('change'));check(body().stock==='8','stock confirmed');
 go('statistics');check(!!d().querySelector('[data-demand-report=true]'),'statistics');go('overview');
 go('projects');check(d().querySelector('[data-form=case] button').disabled,'downgraded form blocked');
 check((await state()).revision===8,'no duplicate');check(d().documentElement.scrollWidth<=f.contentWindow.innerWidth+2,'overflow');
 // Upgrade and then revoke while the old editor page stays open: server, not button visibility, must deny.
 await ownerReady();role('美工瀏覽者',false);role('美工編輯者',true);await saveRole(4);
 await open('artwork');await connect();go('templates');await fetch('/revoke',{method:'POST'});
 const stale=d().querySelector('[data-form=template]');stale.elements.title.value='不應寫入';stale.elements.category.value='測試';check(!stale.querySelector('button').disabled,'stale editor visible');stale.requestSubmit();
 await wait(()=>body().syncStatus==='uncertain'&&!$('sync-retry').disabled,'revoked write denied');check((await state()).revision===8,'revocation prevented append');
 await open('artwork');$('connect').click();await wait(()=>!$('connect').disabled&&$('sync-message').textContent.includes('無法建立'),'revoked reconnect');
 await open('owner-artwork');await connect();check($('write-mode').textContent.includes('寫入已啟用'),'owner explicit');check(body().syncRevision==='8','owner reads');
 await fetch('/result',{method:'POST',body:JSON.stringify({ok:true,width:${width},revision:8})});
}catch(e){await fetch('/result',{method:'POST',body:JSON.stringify({ok:false,width:${width},message:e.message})});}
})();</script></body></html>`;}
async function run(width){
 let active='',locked=false,now=1800000000000,lose=false,child,timer,finish;
 const ns='b'.repeat(32),events=[['workpulse:jie:artwork:events:v1']],guard=[['workpulse:jie:artwork:fixed-role:v1:'+ns]];
 function sheet(name,rows){return {getName:()=>name,getLastRow:()=>rows.length,getLastColumn:()=>1,getRange:(r,c,n,w)=>({getValues:()=>rows.slice(r-1,r-1+n),getFormulas:()=>Array.from({length:n},()=>[''])}),appendRow:r=>{assert.ok(locked);assert.equal(name,'ArtworkEvents');rows.push(r);}};}
 const sheets=[sheet('LabGuard',guard),sheet('ArtworkEvents',events)],book={getSheets:()=>sheets,getSheetByName:n=>sheets.find(s=>s.getName()===n)};
 const props={WP_FIXED_LAB_ARTWORK_ENABLED:'true',WORKPULSE_ARTWORK_FIXED_ROLE_CANDIDATE_ENABLED:'true',WORKPULSE_ARTWORK_INTEGRATION_WRITES_ENABLED:'true',WORKPULSE_ARTWORK_SHEET_ID:'test-artwork',WORKPULSE_ARTWORK_INTEGRATION_NAMESPACE:ns,WP_FIXED_LAB_ENABLED:'true',WP_FIXED_LAB_OWNER:owner,WP_FIXED_LAB_NAMESPACE:'a'.repeat(32),WP_FIXED_LAB_ACCESS_MODE:'shared-code',WP_FIXED_LAB_ACCESS_CODE:testCode,WP_FIXED_LAB_SIGNING_KEY:'K'.repeat(48),WORKPULSE_FIXED_DEVICE_CANDIDATE_ENABLED:'true',WP_FIXED_LAB_ROSTER:JSON.stringify([{id:'test-a',name:'測試員工 A',active:true}])};
 class Clock extends Date{constructor(...a){super(...(a.length?a:[now]));}static now(){return now;}}
 const ctx=vm.createContext({Date:Clock,SpreadsheetApp:{openById:id=>{assert.equal(id,'test-artwork');return book;},flush:()=>{}},HtmlService:{createHtmlOutput:content=>({setTitle:()=>content}),createHtmlOutputFromFile:()=>({setTitle:()=>html})},PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]??null,setProperty:(k,v)=>{assert.ok(locked);props[k]=v;}})},Session:{getActiveUser:()=>({getEmail:()=>active}),getEffectiveUser:()=>({getEmail:()=>owner})},Utilities:{getUuid:randomUUID,base64EncodeWebSafe:b=>Buffer.from(b).toString('base64url'),computeHmacSha256Signature:(v,k)=>createHmac('sha256',k).update(v).digest(),DigestAlgorithm:{SHA_256:'sha256'},Charset:{UTF_8:'utf8'},computeDigest:(_,v)=>Array.from(createHash('sha256').update(v).digest())},LockService:{getScriptLock:()=>({waitLock:()=>{assert.equal(locked,false);locked=true;},tryLock:()=>{if(locked)return false;locked=true;return true;},releaseLock:()=>{assert.ok(locked);locked=false;}})}});
 vm.runInContext(code,ctx);
 const result=new Promise(r=>{finish=r;});
 const server=createServer(async(req,res)=>{
  const send=(v,status=200)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(v));};
  try{
   const p=new URL(req.url,'http://localhost').pathname;
   if(['/','/pair','/owner','/artwork','/owner-artwork'].includes(p)){
    const mode=p.slice(1);active=['owner','owner-artwork'].includes(mode)?owner:'';
    const view=mode==='owner'?'permissions':mode==='pair'?undefined:mode;
    const page=p==='/'?driver(width):ctx.doGet(view?{parameter:{view}}:{}).replace('</head>',bridge(mode)+'</head>');
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});res.end(page);return;
   }
   if(p==='/state'){const r=ctx.WorkPulseArtworkServer.replayArtworkEvents(events.slice(1).map(x=>JSON.parse(x[0])));send({...r.state,revision:r.revision});return;}
   if(p==='/lose'){lose=true;send({});return;}
   // A second administrator session changes actual server state while the employee page stays open.
   if(p==='/downgrade'||p==='/revoke'){
    active=owner;const snapshot=ctx.wpFixedLabRead();assert.ok(snapshot.ok);
    if(p==='/downgrade'){const r=ctx.wpFixedLabSave({companyId:'jie',employeeId:'test-a',expectedRevision:snapshot.revision,requestId:'browser-downgrade-1',active:true,roles:['artwork-viewer'],grants:[]},snapshot.scope);assert.ok(r.ok);}
    else{const device=snapshot.devices.find(x=>x.status==='active');assert.ok(ctx.wpFixedLabRevoke(device.deviceId,device.employeeId,snapshot.scope).ok);}
    send({});return;
   }
   let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>100000)throw Error('size');}
   if(p==='/result'){send({});finish(JSON.parse(raw));return;}
   const mode=p.startsWith('/rpc/')?p.slice(5):null;
   if(!['owner','pair','artwork','owner-artwork'].includes(mode)){send({},404);return;}
   const {name,args}=JSON.parse(raw);if(!rpcFor(mode).includes(name)){send({},403);return;}
   active=['owner','owner-artwork'].includes(mode)?owner:'';
   const r=ctx[name](...args);
   if(lose&&name==='wpFixedLabArtworkExecute'){lose=false;send({},503);return;}
   send(r);
  }catch{send({},400);}
 });
 const profile=await mkdtemp(join(tmpdir(),'wp-fixed-artwork-browser-'));
 try{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  child=spawn(browser,['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--no-first-run','--user-data-dir='+profile,'--window-size='+width+',900','http://127.0.0.1:'+server.address().port],{stdio:'ignore'});
  child.once('error',e=>finish({ok:false,message:e.message}));child.once('exit',c=>finish({ok:false,message:'Chrome exit '+c}));timer=setTimeout(()=>finish({ok:false,message:'browser timeout'}),150000);
  const r=await result;assert.equal(r.ok,true,JSON.stringify(r));assert.equal(events.length,9);assert.ok(events.slice(1).every(x=>JSON.parse(x[0]).actor==='employee:test-a'));return {...r,verifiedEmployeeEvents:8};
 }finally{clearTimeout(timer);if(child&&child.exitCode===null){child.kill('SIGTERM');await new Promise(r=>{child.once('exit',r);setTimeout(r,1500).unref();});}server.closeAllConnections();await new Promise(r=>server.close(r));await rm(profile,{recursive:true,force:true,maxRetries:3,retryDelay:100});}
}
const results=[];for(const width of [1024,1366])results.push(await run(width));
await mkdir('artifacts/fixed-person-artwork-review',{recursive:true});await writeFile('artifacts/fixed-person-artwork-review/browser-report.json',JSON.stringify({syntheticGas:true,realBrowserStorage:true,results},null,2));
console.log('Fixed-person artwork six-page Chromium: 2/2 passed (local GAS and Sheets stubs)');
