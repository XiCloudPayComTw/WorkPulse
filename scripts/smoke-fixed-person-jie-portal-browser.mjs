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
const code=await readFile('artifacts/fixed-person-jie-portal-lab/Code.gs','utf8'),html=await readFile('artifacts/fixed-person-jie-portal-lab/Index.html','utf8'),deployment='https://script.google.com/macros/s/isolated-test/exec';
const rpc=['wpFixedLabResume','wpFixedLabPortalStatus','wpFixedLabAttendanceStatus','wpFixedLabAttendanceRead'];
function bridge(mode){const calls=rpc.map(name=>name+':(...args)=>call('+JSON.stringify(name)+',args)').join(',');return '<script>window.google={script:{run:{withSuccessHandler(ok){return {withFailureHandler(fail){const call=(name,args)=>fetch("/rpc/'+mode+'",{method:"POST",body:JSON.stringify({name,args})}).then(async r=>{if(!r.ok)throw Error("rpc");return r.json()}).then(ok,fail);return {'+calls+'};}}}}}};</script>';}
function driver(width){return `<!doctype html><html><body style="margin:0"><iframe id="f" style="width:${width}px;height:900px;border:0"></iframe><script>
(async()=>{
const f=document.getElementById('f'),d=()=>f.contentDocument,$=id=>d().getElementById(id),check=(v,m)=>{if(!v)throw Error(m)};
const wait=async(fn,m)=>{const start=performance.now();while(!fn()){if(performance.now()-start>10000)throw Error('timeout '+m);await new Promise(r=>setTimeout(r,25));}};
const open=async(mode)=>{const p=new Promise(r=>f.addEventListener('load',r,{once:true}));f.src='/'+mode+'?reload='+Math.random();await p;};
const api=async(path,body)=>{const r=await fetch(path,{method:'POST',body:JSON.stringify(body||{})});check(r.ok,path);return r.json();};
const connect=async()=>{$('connect').click();await wait(()=>!$('connect').disabled,'connect');};
const routes=()=>[...$('routes').querySelectorAll('[data-route]')].map(x=>x.dataset.route).sort().join(',');
const click=async id=>{d().querySelector('[data-route="'+id+'"]').click();await wait(()=>!$('connect').disabled,'route '+id);};
try{
 await open('portal');await connect();check($('workspace').hidden,'no device');
 const p=await api('/device');localStorage.setItem('workpulse:fixed-role-lab:device:v1:'+p.scope,p.token);
 await open('portal');await connect();check(routes()==='attendance,entry,history','staff navigation');await click('attendance');
 check(!$('launch').hidden&&$('link').getAttribute('href')==='${deployment}?view=attendance','absolute link');
 await open('attendance');await connect();await wait(()=>!$('selection').hidden,'same token attendance');check($('person').value==='test-a','same device identity');
 await api('/role',{roles:['staff','artwork-editor']});await open('portal');await connect();check(routes()==='artwork,attendance,entry,history','union');
 await api('/role',{roles:['accountant']});await click('entry');check($('launch').hidden&&!routes().includes('entry'),'stale menu denied');
 await connect();check(routes()==='attendance,insights','accountant menu');
 await api('/revoke');await click('attendance');check($('launch').hidden,'revoked link denied');await connect();check($('workspace').hidden,'revoked no menu');
 await open('owner-portal');await connect();check(routes().includes('team')&&routes().includes('audit'),'owner menu');check(!routes().includes('settings'),'unwired settings hidden');
 check(d().documentElement.scrollWidth<=f.contentWindow.innerWidth+2,'overflow');
 await api('/result',{ok:true,width:${width}});
}catch(e){await api('/result',{ok:false,width:${width},message:e.message});}
})();</script></body></html>`;}
async function run(width){
const owner='owner@example.test',secret='C'.repeat(32),ns='b'.repeat(32),bookId='test-attendance-book';
const props={WP_FIXED_LAB_ENABLED:'true',WP_FIXED_LAB_OWNER:owner,WP_FIXED_LAB_NAMESPACE:'a'.repeat(32),WP_FIXED_LAB_ACCESS_MODE:'shared-code',WP_FIXED_LAB_ACCESS_CODE:secret,WP_FIXED_LAB_SIGNING_KEY:'K'.repeat(48),WORKPULSE_FIXED_DEVICE_CANDIDATE_ENABLED:'true',WP_FIXED_LAB_ROSTER:JSON.stringify([{id:'test-a',name:'測試員工 A',active:true},{id:'test-b',name:'測試員工 B',active:true}]),WP_FIXED_LAB_ATTENDANCE_ENABLED:'true',WP_FIXED_LAB_ATTENDANCE_BOOK:bookId,WP_FIXED_LAB_ATTENDANCE_MONTH:'2026-12',WORKPULSE_ATTENDANCE_FIXED_ROLE_CANDIDATE_ENABLED:'true',WORKPULSE_ATTENDANCE_FIXED_ROLE_TEST_WRITES:'true',WORKPULSE_ATTENDANCE_FIXED_ROLE_TEST_NAMESPACE:ns};
let active='',locked=false,opens=0,writes=0,lose=false,denyLock=null,finish,child,timer;
Object.assign(props,{WP_FIXED_LAB_JOURNAL_ENABLED:'true',WP_FIXED_LAB_JOURNAL_BOOK:'test-journal-book',WP_FIXED_LAB_JOURNAL_MONTH:'2026-12',WORKPULSE_JOURNAL_FIXED_ROLE_CANDIDATE_ENABLED:'true',WORKPULSE_JOURNAL_FIXED_ROLE_TEST_WRITES:'true',WORKPULSE_JOURNAL_FIXED_ROLE_TEST_NAMESPACE:ns,WP_FIXED_LAB_ARTWORK_ENABLED:'true',WORKPULSE_ARTWORK_FIXED_ROLE_CANDIDATE_ENABLED:'true',WORKPULSE_ARTWORK_SHEET_ID:'test-artwork-book',WORKPULSE_ARTWORK_INTEGRATION_NAMESPACE:ns,WORKPULSE_ARTWORK_INTEGRATION_WRITES_ENABLED:'true'});
const core=await readFile('apps-script/shared/Core.gs','utf8'),hctx=vm.createContext({});vm.runInContext(core.slice(core.indexOf('var WP_HEADERS='),core.indexOf('var WP_CATEGORIES=')),hctx);
const books=new Map(),stores=new Map();
function book(id,module,names){
 const data={LabGuard:[['workpulse:jie:'+module+':fixed-role:v1:'+ns+(module==='artwork'?'':':2026-12')]]};
 for(const n of names.slice(1))data[n]=[Array.from(hctx.WP_HEADERS[n]|| (n==='ArtworkEvents'?['workpulse:jie:artwork:events:v1']:['requestId','actor','employeeId','date',module==='journal'?'journalId':'attendanceId','revision','digest']))];
 const sheets=names.map((name,index)=>({getName:()=>name,getSheetId:()=>index,getLastRow:()=>data[name].length,getLastColumn:()=>data[name][0].length,getRange:(r,c,n,w)=>({getValues:()=>data[name].slice(r-1,r-1+n).map(x=>x.slice(c-1,c-1+w)),getFormulas:()=>Array.from({length:n},()=>Array(w).fill(''))}),appendRow:r=>{assert.ok(locked);data[name].push(r);}}));
 books.set(id,{getId:()=>id,getSheets:()=>sheets,getSheetByName:n=>sheets.find(x=>x.getName()===n)});stores.set(id,{data,names});return data;
}
const attendance=book(bookId,'attendance',['LabGuard','Attendance','Requests','Audit','FixedAttendanceRequests']);
const journal=book('test-journal-book','journal',['LabGuard','Journals','Tasks','Requests','Audit','FixedJournalRequests']);
book('test-artwork-book','artwork',['LabGuard','ArtworkEvents']);
const ctx=vm.createContext({ScriptApp:{getService:()=>({getUrl:()=>deployment})},HtmlService:{createHtmlOutput:content=>({setTitle:()=>content}),createHtmlOutputFromFile:()=>({setTitle:()=>html})},PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]??null,getProperties:()=>({...props}),setProperty:(k,v)=>{assert.ok(locked);props[k]=v;}})},Session:{getActiveUser:()=>({getEmail:()=>active}),getEffectiveUser:()=>({getEmail:()=>owner})},Utilities:{getUuid:randomUUID,base64EncodeWebSafe:b=>Buffer.from(b).toString('base64url'),computeHmacSha256Signature:(v,k)=>createHmac('sha256',k).update(v).digest(),DigestAlgorithm:{SHA_256:'sha256'},Charset:{UTF_8:'utf8'},computeDigest:(_,v)=>Array.from(createHash('sha256').update(v).digest())},LockService:{getScriptLock:()=>({waitLock:()=>{assert.equal(locked,false);locked=true;if(denyLock)denyLock();},tryLock:()=>{if(locked)return false;locked=true;return true;},releaseLock:()=>{assert.ok(locked);locked=false;}})},SpreadsheetApp:{openById:id=>{assert.ok(books.has(id),'unconfigured book');opens++;return books.get(id);},flush:()=>{}},Sheets:{Spreadsheets:{batchUpdate:(batch,id)=>{
 assert.ok(locked);const {data,names}=stores.get(id);assert.equal(batch.requests.length,id===bookId?4:5);
 const next=JSON.parse(JSON.stringify(data));
 for(const op of batch.requests){const a=op.appendCells||op.updateCells,n=names[op.appendCells?a.sheetId:a.start.sheetId],rows=a.rows.map(r=>r.values.map(c=>{assert.ok(!('formulaValue' in c.userEnteredValue));return c.userEnteredValue.stringValue??c.userEnteredValue.numberValue;}));if(op.appendCells)next[n].push(...rows);else next[n][a.start.rowIndex]=rows[0];}
 Object.assign(data,next);writes++;
}}}});
vm.runInContext(code,ctx);
const own=fn=>{const prior=active;active=owner;try{return fn();}finally{active=prior;}};
function pair(id){const g=ctx.wpFixedLabUnlock(secret),p=ctx.wpFixedLabPair(id,g.token);own(()=>{const s=ctx.wpFixedLabRead();assert.ok(ctx.wpFixedLabApprove(p.deviceId,id,s.scope).ok);});return p.token;}
function role(id,roles,grants=[]){own(()=>{const s=ctx.wpFixedLabRead();assert.ok(ctx.wpFixedLabSave({companyId:'jie',employeeId:id,active:true,roles,grants,expectedRevision:s.revision,requestId:'attendance-lab-role-'+s.revision},s.scope).ok);});}

const token=pair('test-a');role('test-a',['staff']);
const result=new Promise(r=>{finish=r;});
const server=createServer(async(req,res)=>{
 const send=(v,status=200)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(v));};
 try{const path=new URL(req.url,'http://localhost').pathname;
 if(['/','/portal','/owner-portal','/attendance'].includes(path)){const mode=path.slice(1);active=mode==='owner-portal'?owner:'';const page=path==='/'?driver(width):ctx.doGet({parameter:{view:mode}}).replace('</head>',bridge(mode)+'</head>');res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});res.end(page);return;}
 let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>45000)throw Error('size');}const input=JSON.parse(raw||'{}');
 if(path==='/result'){send({});finish(input);return;}if(path==='/device'){send({token,scope:ctx.wpFixedDeviceContext_().scope});return;}if(path==='/role'){role('test-a',input.roles);send({});return;}if(path==='/revoke'){own(()=>{const s=ctx.wpFixedLabRead(),r=s.devices.find(x=>x.employeeId==='test-a'&&x.status==='active');assert.ok(ctx.wpFixedLabRevoke(r.deviceId,r.employeeId,s.scope).ok);});send({});return;}
 const mode=path.slice(5);if(!['portal','owner-portal','attendance'].includes(mode)||!rpc.includes(input.name)){send({},403);return;}active=mode==='owner-portal'?owner:'';send(ctx[input.name](...input.args));
 }catch{send({},400);}
});
 const profile=await mkdtemp(join(tmpdir(),'wp-fixed-jie-portal-browser-'));
 try{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  child=spawn(browser,['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--no-first-run','--user-data-dir='+profile,'--window-size='+width+',900','http://127.0.0.1:'+server.address().port],{stdio:'ignore'});
  child.once('error',e=>finish({ok:false,message:e.message}));child.once('exit',c=>finish({ok:false,message:'Chrome exit '+c}));timer=setTimeout(()=>finish({ok:false,message:'browser timeout'}),150000);
  const r=await result;assert.equal(r.ok,true,JSON.stringify(r));assert.equal(writes,0);return r;
 }finally{clearTimeout(timer);if(child&&child.exitCode===null){child.kill('SIGTERM');await new Promise(r=>{child.once('exit',r);setTimeout(r,1500).unref();});}server.closeAllConnections();await new Promise(r=>server.close(r));await rm(profile,{recursive:true,force:true,maxRetries:3,retryDelay:100});}
}

const results=[];for(const width of [1024,1366])results.push(await run(width));
await mkdir('artifacts/fixed-person-jie-portal-review',{recursive:true});await writeFile('artifacts/fixed-person-jie-portal-review/browser-report.json',JSON.stringify({syntheticGas:true,actualBundle:true,realBrowserStorage:true,results},null,2));
console.log('Combined Jie portal Chromium 2/2 passed (synthetic GAS/Sheets)');
