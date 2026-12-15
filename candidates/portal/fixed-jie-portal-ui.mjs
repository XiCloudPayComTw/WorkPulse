import {createFixedPortalNavigation} from './fixed-portal-navigation.mjs';
const $=id=>document.getElementById(id),scope=document.body.dataset.scope,owner=document.body.dataset.owner==='true',key='workpulse:fixed-role-lab:device:v1:'+scope;
let token=null,epoch=0,busy=false;
const msg=s=>{$('status').textContent=s;};
const views={attendance:'attendance',entry:'journal',history:'journal',insights:'report',artwork:'artwork',team:'permissions',audit:'owner-attendance-audit'};
function clearView(){$('launch').hidden=true;$('link').removeAttribute('href');}
function clear(){epoch++;controller.invalidate();$('routes').replaceChildren();$('workspace').hidden=true;}
function status(){const current=token;return new Promise((resolve,reject)=>{let done=false;const finish=(ok,v)=>{if(done)return;done=true;clearTimeout(timer);try{if(ok&&(owner||localStorage.getItem(key)===current))resolve(v);else reject(Error('身分未確認'));}catch{reject(Error('身分未確認'));}};const timer=setTimeout(()=>finish(false),30000);try{google.script.run.withSuccessHandler(v=>finish(true,v)).withFailureHandler(()=>finish(false)).wpFixedLabPortalStatus(current);}catch{finish(false);}});}
function validate(s){if(s?.allowed!==true||s.companyId!=='jie'||s.mode!=='isolated-jie-portal'||s.owner!==owner||s.deviceScope!==scope||(owner?s.employeeId!==null:typeof s.employeeId!=='string')||!Array.isArray(s.grants))throw Error('入口權限未確認');return s;}
const controller=createFixedPortalNavigation({readGrant:async req=>{const s=validate(await status());const matches=s.grants.filter(g=>g?.companyId===req.companyId&&g.service===req.service);return matches.length===1?matches[0]:null;},clearView,showView:r=>{const v=views[r.id];if(!v)return;const view=owner&&!['permissions','owner-attendance-audit'].includes(v)?'owner-'+v:v;
 $('launch-title').textContent=r.label;$('link').href='?view='+encodeURIComponent(view);$('launch').hidden=false;}});
function render(){const s=controller.snapshot();$('routes').replaceChildren();for(const r of s.routes){const b=document.createElement('button');b.textContent=r.label;b.onclick=()=>action(async()=>{if(!await controller.open(r.id))msg('功能未授權或已撤權');else msg('功能權限已確認');render();});$('routes').append(b);}$('workspace').hidden=!s.companyId;$('empty').hidden=s.routes.length!==0;}
async function action(fn){if(busy)return;busy=true;$('connect').disabled=true;try{await fn();}catch(e){clear();msg(e.message||'入口未確認');}finally{busy=false;$('connect').disabled=false;}}
$('connect').onclick=()=>action(async()=>{clear();const e=epoch;if(!/^[A-Za-z0-9_-]{43}$/.test(scope))throw Error('裝置範圍不符');token=owner?null:localStorage.getItem(key);if(!owner&&!/^v3\.[a-f0-9]{32}\.[A-Za-z0-9_-]{43}$/.test(token||''))throw Error('請先完成裝置核定');validate(await status());if(e!==epoch)return;await controller.selectCompany('jie');if(e!==epoch)return;render();msg(owner?'最高管理員已確認':'固定員工已確認');});
addEventListener('storage',e=>{if(e.key===key){clear();msg('裝置憑證已變更，請重新驗證');}});
