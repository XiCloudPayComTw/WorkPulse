// 實際 Chromium + 同源 iframe + 真瀏覽器儲存與鎖；RPC 只在本機合成服務。
import {createServer} from 'node:http';
import {spawn,spawnSync} from 'node:child_process';
import {readFile,mkdir,mkdtemp,rm,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import assert from 'node:assert/strict';
import {createPermissionStore,createInitialPermissionState} from '../candidates/permissions/store.mjs';
const browser=['google-chrome','google-chrome-stable','chromium','chromium-browser'].find(x=>spawnSync('which',[x]).status===0);
if(!browser)throw Error('Chromium missing');
const code=await readFile('artifacts/artwork-integration-lab/Code.gs','utf8');
const first=code.split('\n')[0],prefix='var WP_ARTWORK_LAB_PERMISSION_HTML=';
assert.ok(first.startsWith(prefix)&&first.endsWith(';'));
const html=JSON.parse(first.slice(prefix.length,-1));
const bridge=`<script>window.google={script:{run:{withSuccessHandler(ok){return {withFailureHandler(fail){
const call=(name,args)=>fetch('/rpc',{method:'POST',body:JSON.stringify({name,args})}).then(async r=>{if(!r.ok)throw Error('lost');return r.json()}).then(ok,fail);
return {wpArtworkLabPermissionRead:(...a)=>call('read',a),wpArtworkLabPermissionSave:(...a)=>call('save',a)};
}}}}}};</script>`;
function driver(width){return `<!doctype html><html><body style="margin:0"><iframe id="f" style="width:${width}px;height:900px;border:0"></iframe><script>
(async()=>{
const f=document.getElementById('f'),d=()=>f.contentDocument,$=id=>d().getElementById(id),b=()=>d().body.dataset,check=(v,m)=>{if(!v)throw Error(m)};
const wait=async(fn,m)=>{const start=performance.now();while(!fn()){if(performance.now()-start>8000)throw Error('timeout '+m);await new Promise(r=>setTimeout(r,20));}};
const open=async()=>{const p=new Promise(r=>f.addEventListener('load',r,{once:true}));f.src='/lab?reload='+Math.random();await p;};
const state=async()=>await(await fetch('/state')).json();
try{
 await open();check((await state()).calls===0,'no auto connect');$('refresh').click();await wait(()=>b().phase==='idle'&&!$('enabled').disabled,'read');
 $('enabled').click();check(!$('save').disabled,'editable');await fetch('/lose',{method:'POST'});$('save').click();
 await wait(()=>b().phase==='uncertain'&&!$('retry').disabled,'lost');const id=b().pending;check(id&&$('comparison').textContent.includes(id),'pending visible');check((await state()).revision===1,'committed once');
 await open();check((await state()).calls===2,'no auto retry');$('refresh').click();await wait(()=>b().phase==='uncertain'&&!$('retry').disabled,'restore');
 check(b().pending===id&&$('comparison').textContent.includes('e1'),'original');check((await state()).calls===2,'restore local only');
 $('retry').click();await wait(()=>b().phase==='idle'&&b().revision==='1'&&!$('enabled').disabled,'confirm');
 check((await state()).revision===1&&!$('enabled').checked,'no duplicate');check(!b().pending,'clear');check(d().documentElement.scrollWidth<=f.contentWindow.innerWidth+2,'overflow');
 await fetch('/result',{method:'POST',body:JSON.stringify({ok:true,width:${width},revision:1})});
}catch(e){await fetch('/result',{method:'POST',body:JSON.stringify({ok:false,width:${width},message:e.message})});}
})();</script></body></html>`;}
async function run(width){
 let state=createInitialPermissionState({companies:[{companyId:'jie',ownerEmail:'owner@example.test',allowedDomain:'example.test'}],accounts:[{principalId:'p1',email:'a@example.test',active:true}],roster:[{companyId:'jie',employeeId:'e1',active:true}],memberships:[{companyId:'jie',principalId:'p1',employeeId:'e1',active:true,roles:['artwork-editor'],grants:[]}]});
 let calls=0,lose=false,child,timer;const scope='a'.repeat(64),store=createPermissionStore({readSession:()=>({activeEmail:'owner@example.test',effectiveEmail:'owner@example.test'}),readState:()=>state,compareAndSwap:(v,next)=>{if(v!==state.revision)return false;state=next;return true;}});
 let finish;const result=new Promise(r=>{finish=r;});
 const server=createServer(async(req,res)=>{const send=(v,status=200)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(v));};
 try{const p=new URL(req.url,'http://localhost').pathname;
 if(p==='/'||p==='/lab'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});res.end(p==='/'?driver(width):html.replace('</head>',bridge+'</head>'));return;}
 if(p==='/state'){send({calls,revision:state.revision});return;}
 if(p==='/lose'){lose=true;send({});return;}
 let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>100000)throw Error('size');}
 if(p==='/result'){send({});finish(JSON.parse(raw));return;}
 if(p!=='/rpc'){send({},404);return;}calls++;const {name,args}=JSON.parse(raw);
 if(name==='read'){send({scope,...store.readCompany('jie')});return;}
 if(name==='save'&&args[1]===scope){const r=store.saveMembership(args[0]);if(lose){lose=false;send({},500);}else send(r);return;}
 send({},403);
 }catch{send({},400);}});
 const profile=await mkdtemp(join(tmpdir(),'wp-permission-live-'));
 try{await new Promise(r=>server.listen(0,'127.0.0.1',r));child=spawn(browser,['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--no-first-run','--user-data-dir='+profile,'--window-size='+width+',900','http://127.0.0.1:'+server.address().port],{stdio:'ignore'});
 child.once('error',e=>finish({ok:false,message:e.message}));child.once('exit',code=>finish({ok:false,message:'Chrome exit '+code}));timer=setTimeout(()=>finish({ok:false,message:'browser timeout'}),45000);
 const r=await result;assert.equal(r.ok,true,JSON.stringify(r));return r;
 }finally{clearTimeout(timer);if(child&&child.exitCode===null){child.kill('SIGTERM');await new Promise(r=>{child.once('exit',r);setTimeout(r,1500).unref();});}server.closeAllConnections();await new Promise(r=>server.close(r));await rm(profile,{recursive:true,force:true,maxRetries:3,retryDelay:100});}
}
const results=[];for(const width of [1024,1366])results.push(await run(width));
await mkdir('artifacts/permission-live-review',{recursive:true});await writeFile('artifacts/permission-live-review/browser-report.json',JSON.stringify({syntheticRpc:true,realBrowserStorage:true,results},null,2));
console.log('Permission live console Chromium: 2/2 desktop viewports passed (synthetic GAS RPC)');
