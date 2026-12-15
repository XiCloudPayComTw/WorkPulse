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
const code=await readFile('artifacts/fixed-person-dian-role-lab/Code.gs','utf8'),html=await readFile('artifacts/fixed-person-dian-role-lab/Index.html','utf8'),owner='owner@example.test',secret='D'.repeat(32);
const rpc=['wpFixedLabResume','wpFixedDianDispatchStatus','wpFixedDianDispatchRead','wpFixedDianDispatchSave','wpFixedDianDispatchHistory'];
function bridge(mode){const calls=rpc.map(name=>name+':(...args)=>call('+JSON.stringify(name)+',args)').join(',');return '<script>window.google={script:{run:{withSuccessHandler(ok){return {withFailureHandler(fail){const call=(name,args)=>fetch("/rpc/'+mode+'",{method:"POST",body:JSON.stringify({name,args})}).then(async r=>{if(!r.ok)throw Error("rpc");return r.json()}).then(ok,fail);return {'+calls+'};}}}}}};</script>';}
function driver(width){return `<!doctype html><html><body style="margin:0"><iframe id="f" style="width:${width}px;height:900px;border:0"></iframe><script>
(async()=>{
const f=document.getElementById('f'),d=()=>f.contentDocument,$=id=>d().getElementById(id),phase=()=>d().body.dataset.phase,check=(v,m)=>{if(!v)throw Error(m)};
const wait=async(fn,m)=>{const start=performance.now();while(!fn()){if(performance.now()-start>10000)throw Error('timeout '+m+' phase='+phase());await new Promise(r=>setTimeout(r,25));}};
const open=async(mode='dispatch')=>{const p=new Promise(r=>f.addEventListener('load',r,{once:true}));f.src='/'+mode+'?reload='+Math.random();await p;};
const api=async(path,body)=>{const r=await fetch(path,{method:'POST',body:JSON.stringify(body||{})});check(r.ok,path);return r.json();};
const connect=async(phaseName='ready')=>{$('connect').click();await wait(()=>phase()===phaseName&&!$('connect').disabled,'connect '+phaseName);};
const field=(n,v)=>{n.value=v;n.dispatchEvent(new Event('input',{bubbles:true}));};
try{
 await open();await connect('disconnected');check($('editor').hidden,'unauthorized hidden');
 const credential=await api('/device');localStorage.setItem('workpulse:fixed-dian-role-lab:device:v1:'+credential.scope,credential.token);
 await open();await connect();check(!$('editor').hidden&&!$('fields').disabled,'editor');
 field($('location'),'測試現場');field(d().querySelector('[data-work]'),'施工');field(d().querySelector('[data-people]'),'測試員工');
 $('save').click();await wait(()=>phase()==='ready'&&$('revision').textContent==='版本 1','first save');
 $('preview').click();check(!$('capture').hidden&&$('card').textContent.includes('測試現場'),'capture');
 $('back').click();$('history').click();await wait(()=>phase()==='ready'&&$('history-list').textContent.includes('測試現場'),'history');
 field($('note'),'第二版');await api('/lose');$('save').click();await wait(()=>phase()==='pending','lost reply');const p=JSON.parse($('pending-text').textContent);
 await open();await connect('pending');check(JSON.parse($('pending-text').textContent).requestId===p.requestId,'same pending');
 $('retry').click();await wait(()=>phase()==='ready'&&$('revision').textContent==='版本 2','replay');check($('note').value==='第二版','persisted');
 await api('/role',{role:'dispatch-viewer'});await open();await connect();check($('fields').disabled&&$('save').disabled,'viewer readonly');
 await api('/revoke');await open();await connect('disconnected');check($('editor').hidden,'revoked');
 await open('owner-dispatch');await connect();check($('note').value==='第二版','owner');
 check(d().documentElement.scrollWidth<=f.contentWindow.innerWidth+2,'overflow');
 await api('/result',{ok:true,width:${width}});
}catch(e){await api('/result',{ok:false,width:${width},message:e.message});}
})();</script></body></html>`;}
async function run(width){
const props={WP_FIXED_DIAN_LAB_ENABLED:'true',WP_FIXED_DIAN_LAB_OWNER:owner,WP_FIXED_DIAN_LAB_NAMESPACE:'b'.repeat(32),WP_FIXED_DIAN_LAB_ACCESS_MODE:'shared-code',WP_FIXED_DIAN_LAB_ACCESS_CODE:secret,WP_FIXED_DIAN_LAB_SIGNING_KEY:'K'.repeat(48),WORKPULSE_DIAN_FIXED_DEVICE_CANDIDATE_ENABLED:'true',WP_FIXED_DIAN_LAB_ROSTER:JSON.stringify([{id:'test-a',name:'測試點石成金',active:true}])};
let active='',locked=false,lose=false,finish,child,timer;
const ctx=vm.createContext({HtmlService:{createHtmlOutput:content=>({setTitle:()=>content}),createHtmlOutputFromFile:()=>({setTitle:()=>html})},PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]??null,setProperty:(k,v)=>{assert.ok(locked);props[k]=v;}})},Session:{getActiveUser:()=>({getEmail:()=>active}),getEffectiveUser:()=>({getEmail:()=>owner})},Utilities:{getUuid:randomUUID,base64EncodeWebSafe:b=>Buffer.from(b).toString('base64url'),computeHmacSha256Signature:(v,k)=>createHmac('sha256',k).update(v).digest(),DigestAlgorithm:{SHA_256:'sha256'},Charset:{UTF_8:'utf8'},computeDigest:(_,v)=>Array.from(createHash('sha256').update(v).digest())},LockService:{getScriptLock:()=>({waitLock:()=>{assert.equal(locked,false);locked=true;},tryLock:()=>{if(locked)return false;locked=true;return true;},releaseLock:()=>{assert.ok(locked);locked=false;}})}});
vm.runInContext(code,ctx);

props.WP_FIXED_DIAN_LAB_DISPATCH_ENABLED='true';props.WP_FIXED_DIAN_LAB_DISPATCH_MONTH='2026-12';props.WP_FIXED_DIAN_LAB_DISPATCH_WRITES='true';
const grant=ctx.wpFixedLabUnlock(secret),p=ctx.wpFixedLabPair('test-a',grant.token);
const own=fn=>{const before=active;active=owner;try{return fn();}finally{active=before;}};
own(()=>{const s=ctx.wpFixedLabRead();assert.ok(ctx.wpFixedLabApprove(p.deviceId,'test-a',s.scope).ok);});
function role(name){own(()=>{const s=ctx.wpFixedLabRead();assert.ok(ctx.wpFixedLabSave({companyId:'dian',employeeId:'test-a',active:true,roles:[name],grants:[],expectedRevision:s.revision,requestId:'dian-browser-role-'+s.revision},s.scope).ok);});}role('dispatch-editor');
const result=new Promise(r=>{finish=r;});
const server=createServer(async(req,res)=>{
 const send=(v,status=200)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(v));};
 try{const path=new URL(req.url,'http://localhost').pathname;
 if(['/','/dispatch','/owner-dispatch'].includes(path)){const mode=path.slice(1);active=mode==='owner-dispatch'?owner:'';const page=path==='/'?driver(width):ctx.doGet({parameter:{view:mode}}).replace('</head>',bridge(mode)+'</head>');res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});res.end(page);return;}
 let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>45000)throw Error('size');}const input=JSON.parse(raw||'{}');
 if(path==='/result'){send({});finish(input);return;}if(path==='/device'){send({token:p.token,scope:ctx.wpFixedDeviceContext_().scope});return;}if(path==='/role'){role(input.role);send({});return;}if(path==='/lose'){lose=true;send({});return;}if(path==='/revoke'){own(()=>{const s=ctx.wpFixedLabRead();assert.ok(ctx.wpFixedLabRevoke(p.deviceId,'test-a',s.scope).ok);});send({});return;}
 const mode=path.slice(5);if(!['dispatch','owner-dispatch'].includes(mode)||!rpc.includes(input.name)){send({},403);return;}active=mode==='owner-dispatch'?owner:'';
 const v=ctx[input.name](...input.args);if(input.name==='wpFixedDianDispatchSave'&&lose){lose=false;send({},503);return;}send(v);
 }catch{send({},400);}
});
 const profile=await mkdtemp(join(tmpdir(),'wp-fixed-dian-dispatch-browser-'));
 try{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  child=spawn(browser,['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--no-first-run','--user-data-dir='+profile,'--window-size='+width+',900','http://127.0.0.1:'+server.address().port],{stdio:'ignore'});
  child.once('error',e=>finish({ok:false,message:e.message}));child.once('exit',c=>finish({ok:false,message:'Chrome exit '+c}));timer=setTimeout(()=>finish({ok:false,message:'browser timeout'}),150000);
  const r=await result;assert.equal(r.ok,true,JSON.stringify(r));const stored=JSON.parse(props['WP_FIXED_DIAN_LAB_BRIEF_V1:2026-12-01']);assert.equal(stored.events.length,2);assert.equal(stored.events[1].actor,'employee:test-a');return r;
 }finally{clearTimeout(timer);if(child&&child.exitCode===null){child.kill('SIGTERM');await new Promise(r=>{child.once('exit',r);setTimeout(r,1500).unref();});}server.closeAllConnections();await new Promise(r=>server.close(r));await rm(profile,{recursive:true,force:true,maxRetries:3,retryDelay:100});}
}

const results=[];for(const width of [1024,1366])results.push(await run(width));
await mkdir('artifacts/fixed-person-dian-dispatch-review',{recursive:true});await writeFile('artifacts/fixed-person-dian-dispatch-review/browser-report.json',JSON.stringify({syntheticGas:true,actualBundle:true,realBrowserStorage:true,results},null,2));
console.log('Dian dispatch Chromium 2/2 passed (synthetic GAS)');
