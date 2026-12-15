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
const code=await readFile('artifacts/fixed-person-journal-lab/Code.gs','utf8'),html=await readFile('artifacts/fixed-person-journal-lab/Index.html','utf8');
const owner='owner@example.test',secret='C'.repeat(32),ns='b'.repeat(32),bookId='test-journal-book';
const ownerRpc=['wpFixedLabRead','wpFixedLabSave','wpFixedLabApprove','wpFixedLabRevoke'],pairRpc=['wpFixedLabUnlock','wpFixedLabPair','wpFixedLabResume'];
const journalRpc=['wpFixedLabJournalStatus','wpFixedLabJournalRead','wpFixedLabJournalSave'];
const reportRpc=['wpFixedLabReportStatus','wpFixedLabReportRead'];
const rpcFor=mode=>mode==='owner'?ownerRpc:mode==='pair'?pairRpc:mode.endsWith('report')?reportRpc:journalRpc;
function bridge(mode){
 const calls=rpcFor(mode).map(name=>name+':(...args)=>call('+JSON.stringify(name)+',args)').join(',');
 return '<script>window.google={script:{run:{withSuccessHandler(ok){return {withFailureHandler(fail){const call=(name,args)=>fetch("/rpc/'+mode+'",{method:"POST",body:JSON.stringify({name,args})}).then(async r=>{if(!r.ok)throw Error("rpc");return r.json()}).then(ok,fail);return {'+calls+'};}}}}}};</script>';
}
function driver(width){return `<!doctype html><html><body style="margin:0"><iframe id="f" style="width:${width}px;height:900px;border:0"></iframe><script>
(async()=>{
const f=document.getElementById('f'),d=()=>f.contentDocument,$=id=>d().getElementById(id),phase=()=>d().body.dataset.phase,check=(v,m)=>{if(!v)throw Error(m)};
const wait=async(fn,m)=>{const start=performance.now();while(!fn()){if(performance.now()-start>10000)throw Error('timeout '+m+' phase='+phase());await new Promise(r=>setTimeout(r,25));}};
const open=async(mode)=>{const p=new Promise(r=>f.addEventListener('load',r,{once:true}));f.src='/'+mode+'?reload='+Math.random();await p;};
const api=async(path,body)=>{const r=await fetch(path,{method:'POST',body:JSON.stringify(body||{})});check(r.ok,'test fixture '+path);return r.json();};
const use=async(id)=>{const r=await api('/device',{id});localStorage.setItem('workpulse:fixed-role-lab:device:v1:'+r.scope,r.token);await open('journal');};
const connect=async(expected='ready')=>{$('connect').click();await wait(()=>phase()===expected&&!$('connect').disabled,'connect '+expected);};
const field=(key,value,index=0)=>{const node=$('tasks').children[index].querySelector('[data-key='+key+']');node.value=value;};
const person=id=>{$('person').value=id;$('person').dispatchEvent(new Event('change'));};
const append=(name)=>{$('append').click();field('title',name);field('hours','2');};
const commit=async(version)=>{$('save').click();await wait(()=>phase()==='ready'&&$('summary').textContent.includes('版本 '+version),'commit '+version);};
try{
 await open('journal');$('connect').click();await wait(()=>phase()==='disconnected'&&!$('connect').disabled,'no credential');check($('selection').hidden,'unauthorized hidden');
 await use('test-a');await connect();check($('person').options.length===1&&$('person').value==='test-a','own roster');
 append('員工本人工作');$('note').value='原備註';await commit(1);check($('record').textContent.includes('員工本人工作'),'first read');
 append('員工追加工作');$('note').value='追加備註';await commit(2);check($('record').textContent.includes('員工本人工作')&&$('record').textContent.includes('員工追加工作')&&$('record').textContent.includes('追加備註'),'append preserved');
 await use('test-b');await connect();check($('person').options.length===2,'manager roster');person('test-a');
 $('edit').click();field('title','主管修改本人工作');await api('/lose');$('save').click();await wait(()=>phase()==='pending'&&!$('retry').disabled,'lost reply');
 const original=JSON.parse($('pending-content').textContent);check(original.employeeId==='test-a'&&original.expectedRevision===2,'original request');
 check((await api('/state')).writes===3,'committed once');
 await open('journal');await connect('pending');check(JSON.parse($('pending-content').textContent).requestId===original.requestId,'persistent original');
 check((await api('/state')).writes===3,'no automatic replay');
 $('retry').click();await wait(()=>phase()==='ready'&&$('status').textContent.includes('原請求已確認'),'manual retry');
 person('test-a');check($('summary').textContent.includes('版本 3')&&$('record').textContent.includes('主管修改本人工作'),'confirmed manager edit');
 await api('/role',{id:'test-b',roles:['accountant'],grants:[]});await open('report');await connect();
 check(!$('report').hidden&&$('metrics').textContent.includes('工作項目')&&$('groups').textContent.includes('測試員工 A'),'accountant report');
 check(!d().body.textContent.includes('主管修改本人工作')&&!d().body.textContent.includes('原備註'),'aggregate only');
 await open('journal');await connect('disconnected');check($('selection').hidden,'accountant no journal detail');
 await use('test-a');await open('report');await connect('disconnected');check($('report').hidden,'staff no report');await use('test-b');
 await api('/role',{id:'test-b',roles:[],grants:['journal.read.all']});await open('journal');await connect();person('test-a');
 check($('append').disabled&&$('edit').disabled&&$('record').textContent.includes('主管修改本人工作'),'readonly full content');
 await api('/role',{id:'test-b',roles:['operations-manager'],grants:[]});await open('journal');await connect();person('test-a');append('不應寫入');
 await api('/revoke',{id:'test-b'});check(!$('save').disabled,'stale editor');$('save').click();await wait(()=>phase()==='pending','revoked write unknown');
 check((await api('/state')).writes===3,'server denied stale write');
 await open('journal');await connect('disconnected');check($('selection').hidden&&$('pending').hidden,'revoked reconnect hides data');
 await open('owner-journal');await connect();person('test-a');check($('record').textContent.includes('主管修改本人工作'),'owner reads');
 check(d().documentElement.scrollWidth<=f.contentWindow.innerWidth+2,'desktop overflow');
 await api('/result',{ok:true,width:${width},writes:3});
}catch(e){await api('/result',{ok:false,width:${width},message:e.message});}
})();</script></body></html>`;}
async function run(width){
const props={WP_FIXED_LAB_ENABLED:'true',WP_FIXED_LAB_OWNER:owner,WP_FIXED_LAB_NAMESPACE:'a'.repeat(32),WP_FIXED_LAB_ACCESS_MODE:'shared-code',WP_FIXED_LAB_ACCESS_CODE:secret,WP_FIXED_LAB_SIGNING_KEY:'K'.repeat(48),WORKPULSE_FIXED_DEVICE_CANDIDATE_ENABLED:'true',WP_FIXED_LAB_ROSTER:JSON.stringify([{id:'test-a',name:'測試員工 A',active:true},{id:'test-b',name:'測試員工 B',active:true}]),WP_FIXED_LAB_JOURNAL_ENABLED:'true',WP_FIXED_LAB_JOURNAL_BOOK:bookId,WP_FIXED_LAB_JOURNAL_MONTH:'2026-12',WORKPULSE_JOURNAL_FIXED_ROLE_CANDIDATE_ENABLED:'true',WORKPULSE_JOURNAL_FIXED_ROLE_TEST_WRITES:'true',WORKPULSE_JOURNAL_FIXED_ROLE_TEST_NAMESPACE:ns};
let active='',locked=false,opens=0,writes=0,lose=false,denyLock=null,child,timer,finish;
const data={LabGuard:[['workpulse:jie:journal:fixed-role:v1:'+ns+':2026-12']]};
const names=['LabGuard','Journals','Tasks','Requests','Audit','FixedJournalRequests'];
const sheets=names.map((name,id)=>({getName:()=>name,getSheetId:()=>id,getLastRow:()=>data[name].length,getLastColumn:()=>data[name][0].length,getRange:(r,c,n,w)=>({getValues:()=>data[name].slice(r-1,r-1+n).map(x=>x.slice(c-1,c-1+w)),getFormulas:()=>Array.from({length:n},()=>Array(w).fill(''))})}));
const book={getId:()=>bookId,getSheets:()=>sheets,getSheetByName:n=>sheets.find(x=>x.getName()===n)};
const ctx=vm.createContext({HtmlService:{createHtmlOutput:content=>({setTitle:()=>content}),createHtmlOutputFromFile:()=>({setTitle:()=>html})},PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]??null,setProperty:(k,v)=>{assert.ok(locked);props[k]=v;}})},Session:{getActiveUser:()=>({getEmail:()=>active}),getEffectiveUser:()=>({getEmail:()=>owner})},Utilities:{getUuid:randomUUID,base64EncodeWebSafe:b=>Buffer.from(b).toString('base64url'),computeHmacSha256Signature:(v,k)=>createHmac('sha256',k).update(v).digest(),DigestAlgorithm:{SHA_256:'sha256'},Charset:{UTF_8:'utf8'},computeDigest:(_,v)=>Array.from(createHash('sha256').update(v).digest())},LockService:{getScriptLock:()=>({waitLock:()=>{assert.equal(locked,false);locked=true;if(denyLock)denyLock();},tryLock:()=>{if(locked)return false;locked=true;return true;},releaseLock:()=>{assert.ok(locked);locked=false;}})},SpreadsheetApp:{openById:id=>{assert.equal(id,bookId);opens++;return book;}},Sheets:{Spreadsheets:{batchUpdate:(batch,id)=>{
 assert.ok(locked);assert.equal(id,bookId);assert.equal(batch.requests.length,5);
 const next=JSON.parse(JSON.stringify(data));
 for(const op of batch.requests){const a=op.appendCells||op.updateCells,n=names[op.appendCells?a.sheetId:a.start.sheetId],rows=a.rows.map(r=>r.values.map(c=>{assert.ok(!('formulaValue' in c.userEnteredValue));return c.userEnteredValue.stringValue??c.userEnteredValue.numberValue;}));if(op.appendCells)next[n].push(...rows);else next[n][a.start.rowIndex]=rows[0];}
 Object.assign(data,next);writes++;if(lose)throw Error('lost');
}}}});
vm.runInContext(code,ctx);
for(const name of names.slice(1))data[name]=[Array.from(name==='FixedJournalRequests'?ctx.WP_FIXED_JOURNAL_INDEX_HEADERS_:ctx.WP_HEADERS[name])];
const own=fn=>{const prior=active;active=owner;try{return fn();}finally{active=prior;}};
function pair(id){const g=ctx.wpFixedLabUnlock(secret),p=ctx.wpFixedLabPair(id,g.token);own(()=>{const s=ctx.wpFixedLabRead();assert.ok(ctx.wpFixedLabApprove(p.deviceId,id,s.scope).ok);});return p.token;}
function role(id,roles,grants=[]){own(()=>{const s=ctx.wpFixedLabRead();assert.ok(ctx.wpFixedLabSave({companyId:'jie',employeeId:id,active:true,roles,grants,expectedRevision:s.revision,requestId:'journal-lab-role-'+s.revision},s.scope).ok);});}

 const devices=new Map();for(const id of ['test-a','test-b']){devices.set(id,pair(id));role(id,id==='test-a'?['staff']:['operations-manager']);}
 const result=new Promise(r=>{finish=r;});
 const server=createServer(async(req,res)=>{
  const send=(v,status=200)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(v));};
  try{
   const path=new URL(req.url,'http://localhost').pathname;
   if(['/','/journal','/owner-journal','/report','/owner-report'].includes(path)){
    const mode=path.slice(1);active=mode.startsWith('owner-')?owner:'';
    const page=path==='/'?driver(width):ctx.doGet({parameter:{view:mode}}).replace('</head>',bridge(mode)+'</head>');
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});res.end(page);return;
   }
   let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>710000)throw Error('size');}
   const input=JSON.parse(raw||'{}');
   if(path==='/result'){send({});finish(input);return;}
   if(path==='/state'){send({writes});return;}
   if(path==='/lose'){lose=true;send({});return;}
   if(path==='/device'){assert.ok(devices.has(input.id));send({token:devices.get(input.id),scope:ctx.wpFixedDeviceContext_().scope});return;}
   if(path==='/role'){role(input.id,input.roles,input.grants);send({});return;}
   if(path==='/revoke'){own(()=>{const s=ctx.wpFixedLabRead(),r=s.devices.find(x=>x.employeeId===input.id&&x.status==='active');assert.ok(ctx.wpFixedLabRevoke(r.deviceId,r.employeeId,s.scope).ok);});send({});return;}
   const mode=path.slice(5);if(!['journal','owner-journal','report','owner-report'].includes(mode)||!rpcFor(mode).includes(input.name)){send({},403);return;}
   active=mode.startsWith('owner-')?owner:'';
   try{send(ctx[input.name](...input.args));}finally{if(input.name==='wpFixedLabJournalSave')lose=false;}
  }catch(e){send({},400);}
 });
 const profile=await mkdtemp(join(tmpdir(),'wp-fixed-journal-browser-'));
 try{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  child=spawn(browser,['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--no-first-run','--user-data-dir='+profile,'--window-size='+width+',900','http://127.0.0.1:'+server.address().port],{stdio:'ignore'});
  child.once('error',e=>finish({ok:false,message:e.message}));child.once('exit',c=>finish({ok:false,message:'Chrome exit '+c}));timer=setTimeout(()=>finish({ok:false,message:'browser timeout'}),150000);
  const r=await result;assert.equal(r.ok,true,JSON.stringify(r));assert.equal(writes,3);assert.equal(data.Journals.length,2);assert.equal(data.Journals[1][3],3);assert.deepEqual(data.Audit.slice(1).map(x=>x[2]),['employee:test-a','employee:test-a','employee:test-b']);assert.equal(data.FixedJournalRequests.length,4);return r;
 }finally{clearTimeout(timer);if(child&&child.exitCode===null){child.kill('SIGTERM');await new Promise(r=>{child.once('exit',r);setTimeout(r,1500).unref();});}server.closeAllConnections();await new Promise(r=>server.close(r));await rm(profile,{recursive:true,force:true,maxRetries:3,retryDelay:100});}
}

const results=[];for(const width of [1024,1366])results.push(await run(width));
await mkdir('artifacts/fixed-person-journal-review',{recursive:true});await writeFile('artifacts/fixed-person-journal-review/browser-report.json',JSON.stringify({syntheticGas:true,actualBundle:true,realBrowserStorage:true,results},null,2));
console.log('Fixed-person journal Chromium 2/2 passed (synthetic GAS/Sheets)');
