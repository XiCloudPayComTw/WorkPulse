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
const code=await readFile('artifacts/fixed-person-role-lab/Code.gs','utf8'),html=await readFile('artifacts/fixed-person-role-lab/Index.html','utf8');
const owner='owner@example.test',testCode='C'.repeat(32);
const ownerRpc=['wpFixedLabRead','wpFixedLabSave','wpFixedLabApprove','wpFixedLabRevoke'],pairRpc=['wpFixedLabUnlock','wpFixedLabPair','wpFixedLabResume'];
function bridge(mode){
 const calls=(mode==='owner'?ownerRpc:pairRpc).map(name=>name+':(...args)=>call('+JSON.stringify(name)+',args)').join(',');
 return '<script>window.google={script:{run:{withSuccessHandler(ok){return {withFailureHandler(fail){const call=(name,args)=>fetch("/rpc/'+mode+'",{method:"POST",body:JSON.stringify({name,args})}).then(async r=>{if(!r.ok)throw Error("rpc");return r.json()}).then(ok,fail);return {'+calls+'};}}}}}};</script>';
}
function driver(width){return `<!doctype html><html><body style="margin:0"><iframe id="f" style="width:${width}px;height:900px;border:0"></iframe><script>
(async()=>{
const f=document.getElementById('f'),d=()=>f.contentDocument,$=id=>d().getElementById(id),phase=()=>d().body.dataset.phase,check=(v,m)=>{if(!v)throw Error(m)};
const wait=async(fn,m)=>{const start=performance.now();while(!fn()){if(performance.now()-start>10000)throw Error('timeout '+m+' phase='+phase());await new Promise(r=>setTimeout(r,25));}};
const open=async(mode)=>{const p=new Promise(r=>f.addEventListener('load',r,{once:true}));f.src='/'+mode+'?reload='+Math.random();await p;};
const ready=async()=>{await wait(()=>phase()==='idle'&&!$('enabled').disabled,'owner read');};
const clickDevice=()=>{const entry=$('devices').querySelector('input'),button=$('devices').querySelector('button');check(entry&&button,'device controls');entry.value=ref;entry.dispatchEvent(new Event('input',{bubbles:true}));check(!button.disabled,'device confirmation');button.click();};
let ref;
try{
 await open('pair');await wait(()=>phase()==='empty'&&!$('unlock').disabled,'empty');
 $('key').value='${testCode}';$('unlock').click();await wait(()=>phase()==='choose'&&!$('pair').disabled,'unlock');
 $('pair').click();await wait(()=>phase()==='pending'&&!$('check').disabled,'pending');ref=$('ref').textContent.match(/[a-f0-9]{32}/)[0];
 await open('pair');await wait(()=>phase()==='pending'&&!$('check').disabled,'pending restore');check($('ref').textContent.includes(ref),'same pairing');
 await open('owner');$('refresh').click();await ready();check($('employee').textContent.includes('測試員工 A'),'real name');
 clickDevice();await wait(()=>$('devices').textContent.includes('已核定')&&phase()==='idle'&&!$('enabled').disabled,'approve');
 $('enabled').click();const role=[...$('roles').querySelectorAll('label')].find(x=>x.textContent.includes('美工編輯者'));check(role,'role label');role.querySelector('input').click();check(!$('save').disabled,'role save');$('save').click();
 await wait(()=>phase()==='idle'&&d().body.dataset.revision==='1'&&!$('enabled').disabled,'save role');
 await open('pair');await wait(()=>phase()==='active'&&!$('check').disabled,'active restore');check($('status').textContent.includes('美工編輯 允許'),'role applies');
 await fetch('/advance',{method:'POST'});$('check').click();await wait(()=>phase()==='active'&&!$('check').disabled,'renew');
 await fetch('/lose',{method:'POST'});$('check').click();await wait(()=>phase()==='unavailable'&&!$('check').disabled,'unavailable');check($('forget').hidden,'no forget on unknown');
 await open('pair');await wait(()=>phase()==='active'&&!$('check').disabled,'recover after outage');
 await open('owner');$('refresh').click();await ready();clickDevice();await wait(()=>$('devices').textContent.includes('已撤銷')&&phase()==='idle'&&!$('enabled').disabled,'revoke');
 await open('pair');await wait(()=>phase()==='invalid'&&!$('forget').disabled,'revoked restore');$('forget').click();await wait(()=>phase()==='empty'&&!$('unlock').disabled,'clear invalid');
 await fetch('/result',{method:'POST',body:JSON.stringify({ok:true,width:${width}})});
}catch(e){await fetch('/result',{method:'POST',body:JSON.stringify({ok:false,width:${width},message:e.message})});}
})();</script></body></html>`;}
async function run(width){
 let active='',locked=false,now=1800000000000,lose=false,child,timer,finish,renewals=0;
 const props={WP_FIXED_LAB_ENABLED:'true',WP_FIXED_LAB_OWNER:owner,WP_FIXED_LAB_NAMESPACE:'a'.repeat(32),WP_FIXED_LAB_ACCESS_MODE:'shared-code',WP_FIXED_LAB_ACCESS_CODE:testCode,WP_FIXED_LAB_SIGNING_KEY:'K'.repeat(48),WORKPULSE_FIXED_DEVICE_CANDIDATE_ENABLED:'true',WP_FIXED_LAB_ROSTER:JSON.stringify([{id:'test-a',name:'測試員工 A',active:true}])};
 class Clock extends Date{constructor(...a){super(...(a.length?a:[now]));}static now(){return now;}}
 const ctx=vm.createContext({Date:Clock,HtmlService:{createHtmlOutput:content=>({setTitle:()=>content}),createHtmlOutputFromFile:()=>({setTitle:()=>html})},PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]??null,setProperty:(k,v)=>{assert.ok(locked);props[k]=v;}})},Session:{getActiveUser:()=>({getEmail:()=>active}),getEffectiveUser:()=>({getEmail:()=>owner})},Utilities:{getUuid:randomUUID,base64EncodeWebSafe:b=>Buffer.from(b).toString('base64url'),computeHmacSha256Signature:(v,k)=>createHmac('sha256',k).update(v).digest(),DigestAlgorithm:{SHA_256:'sha256'},Charset:{UTF_8:'utf8'},computeDigest:(_,v)=>Array.from(createHash('sha256').update(v).digest())},LockService:{getScriptLock:()=>({waitLock:()=>{assert.equal(locked,false);locked=true;},tryLock:()=>{if(locked)return false;locked=true;return true;},releaseLock:()=>{assert.ok(locked);locked=false;}})}});
 vm.runInContext(code,ctx);
 const result=new Promise(r=>{finish=r;});
 const server=createServer(async(req,res)=>{
  const send=(v,status=200)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(v));};
  try{
   const p=new URL(req.url,'http://localhost').pathname;
   if(p==='/'||p==='/pair'||p==='/owner'){
    active=p==='/owner'?owner:'';
    const page=p==='/'?driver(width):ctx.doGet(p==='/owner'?{parameter:{view:'permissions'}}:{}).replace('</head>',bridge(p==='/owner'?'owner':'pair')+'</head>');
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});res.end(page);return;
   }
   if(p==='/advance'){now+=16*86400000;send({});return;}
   if(p==='/lose'){lose=true;send({});return;}
   let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>100000)throw Error('size');}
   if(p==='/result'){send({});finish(JSON.parse(raw));return;}
   const mode=p==='/rpc/owner'?'owner':p==='/rpc/pair'?'pair':null;
   if(!mode){send({},404);return;}
   const {name,args}=JSON.parse(raw);if(!(mode==='owner'?ownerRpc:pairRpc).includes(name)){send({},403);return;}
   active=mode==='owner'?owner:'';
   if(lose&&name==='wpFixedLabResume'){lose=false;send({},503);return;}
   const before=props.WORKPULSE_FIXED_DEVICE_CANDIDATE_V1,r=ctx[name](...args);
   if(name==='wpFixedLabResume'&&r.status==='active'&&before!==props.WORKPULSE_FIXED_DEVICE_CANDIDATE_V1)renewals++;
   send(r);
  }catch{send({},400);}
 });
 const profile=await mkdtemp(join(tmpdir(),'wp-fixed-browser-'));
 try{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  child=spawn(browser,['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--no-first-run','--user-data-dir='+profile,'--window-size='+width+',900','http://127.0.0.1:'+server.address().port],{stdio:'ignore'});
  child.once('error',e=>finish({ok:false,message:e.message}));child.once('exit',c=>finish({ok:false,message:'Chrome exit '+c}));timer=setTimeout(()=>finish({ok:false,message:'browser timeout'}),90000);
  const r=await result;assert.equal(r.ok,true,JSON.stringify(r));assert.equal(renewals,1);return {...r,renewals};
 }finally{clearTimeout(timer);if(child&&child.exitCode===null){child.kill('SIGTERM');await new Promise(r=>{child.once('exit',r);setTimeout(r,1500).unref();});}server.closeAllConnections();await new Promise(r=>server.close(r));await rm(profile,{recursive:true,force:true,maxRetries:3,retryDelay:100});}
}
const results=[];for(const width of [1024,1366])results.push(await run(width));
await mkdir('artifacts/fixed-person-role-review',{recursive:true});await writeFile('artifacts/fixed-person-role-review/browser-report.json',JSON.stringify({syntheticGas:true,realBrowserStorage:true,results},null,2));
console.log('Fixed-person console and browser recovery Chromium: 2/2 passed (local GAS stubs)');
