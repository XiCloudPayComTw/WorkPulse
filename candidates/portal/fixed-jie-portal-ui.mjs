import {resumeFixedEntry,callFixedResume} from '../permissions/fixed-entry-resume.mjs';
import {createFixedPortalNavigation} from './fixed-portal-navigation.mjs';
const $=id=>document.getElementById(id),scope=document.body.dataset.scope,owner=document.body.dataset.owner==='true',key='workpulse:fixed-role-lab:device:v1:'+scope;
let token=null,epoch=0,busy=false,lastStatusError=null;
const deployment=document.body.dataset.url;$('readiness').hidden=!owner;
const msg=s=>{$('status').textContent=s;};
const views={attendance:'attendance',entry:'journal',history:'journal',insights:'report',artwork:'artwork',team:'permissions',audit:'owner-attendance-audit'};
function clearView(){$('launch').hidden=true;$('link').removeAttribute('href');}
function clear(){epoch++;controller.invalidate();$('routes').replaceChildren();$('workspace').hidden=true;}
function status(service=null){const current=token;lastStatusError=null;return new Promise((resolve,reject)=>{let done=false;const finish=(ok,v)=>{if(done)return;done=true;clearTimeout(timer);try{if(ok&&(owner||localStorage.getItem(key)===current)){resolve(v);return;}lastStatusError=Error(ok?'裝置身分已變更':v==='timeout'?'權限查詢逾時（90 秒），請核對 GAS 執行紀錄':'權限查詢未確認，請核對 GAS 執行紀錄');reject(lastStatusError);}catch{lastStatusError=Error('身分未確認');reject(lastStatusError);}};const timer=setTimeout(()=>finish(false,'timeout'),90000);try{google.script.run.withSuccessHandler(v=>finish(true,v)).withFailureHandler(()=>finish(false)).wpFixedLabPortalStatus(current,service);}catch{finish(false);}});}
function validate(s){if(s?.allowed!==true||s.companyId!=='jie'||s.mode!=='isolated-jie-portal'||s.owner!==owner||s.deviceScope!==scope||(owner?s.employeeId!==null:typeof s.employeeId!=='string')||!Array.isArray(s.grants)){lastStatusError=Error('入口權限未確認');throw lastStatusError;}return s;}
const controller=createFixedPortalNavigation({readGrants:async company=>{if(company!=='jie')throw Error('公司不符');return validate(await status()).grants;},readGrant:async req=>{const s=validate(await status(req.service));const matches=s.grants.filter(g=>g?.companyId===req.companyId&&g.service===req.service);return matches.length===1?matches[0]:null;},clearView,showView:r=>{const v=views[r.id];if(!v)return;const view=owner&&!['permissions','owner-attendance-audit'].includes(v)?'owner-'+v:v;
 $('launch-title').textContent=r.label;$('link').href=deployment+'?view='+encodeURIComponent(view);$('launch').hidden=false;}});
function render(){const s=controller.snapshot();$('routes').replaceChildren();for(const r of s.routes){const b=document.createElement('button');b.textContent=r.label;b.dataset.route=r.id;b.onclick=()=>action(async()=>{msg('正在重新核對功能權限…');if(!await controller.open(r.id))msg(lastStatusError?.message||'功能未授權或已撤權');else msg('功能權限已確認');render();});$('routes').append(b);}$('workspace').hidden=!s.companyId;$('empty').hidden=s.routes.length!==0;}
async function action(fn){if(busy)return;busy=true;$('connect').disabled=true;$('readiness').disabled=true;try{await fn();}catch(e){clear();msg(e.message||'入口未確認');}finally{busy=false;$('connect').disabled=false;$('readiness').disabled=false;}}
$('connect').onclick=()=>action(async()=>{clear();lastStatusError=null;msg('正在向 Google 確認身分與權限…');const e=epoch;if(!/^[A-Za-z0-9_-]{43}$/.test(scope))throw Error('裝置範圍不符');token=owner?null:localStorage.getItem(key);if(!owner&&!/^v3\.[a-f0-9]{32}\.[A-Za-z0-9_-]{43}$/.test(token||''))throw Error('請先完成裝置核定');if(!/^https:\/\/script\.google\.com\/(?:a\/macros\/[A-Za-z0-9.-]+\/|macros\/)s\/[A-Za-z0-9_-]+\/(?:exec|dev)$/.test(deployment))throw Error('部署網址未確認');if(!owner)await resumeFixedEntry({token,scope,readCredential:()=>localStorage.getItem(key),resume:(t,s)=>callFixedResume(google.script.run,t,s)});if(e!==epoch)return;await controller.selectCompany('jie');if(e!==epoch)return;if(!controller.snapshot().companyId)throw lastStatusError||Error('入口未確認');render();msg(owner?'最高管理員已確認':'固定員工已確認');});
addEventListener('storage',e=>{if(e.key===key){clear();msg('裝置憑證已變更，請重新驗證');}});

$('readiness').onclick=()=>action(async()=>{
 $('readiness-result').textContent='正在唯讀檢查各測試工作簿…';
 if(!owner)throw Error('管理員未確認');
 let result;try{result=await new Promise((resolve,reject)=>{let done=false;const finish=(ok,v)=>{if(done)return;done=true;clearTimeout(timer);if(ok)resolve(v);else reject(Error(v==='timeout'?'唯讀預檢逾時（120 秒），請核對 GAS 執行紀錄':'預檢未確認'));};const timer=setTimeout(()=>finish(false,'timeout'),120000);try{google.script.run.withSuccessHandler(v=>finish(true,v)).withFailureHandler(()=>finish(false)).wpFixedLabPortalReadiness(null);}catch{finish(false);}});}catch(e){$('readiness-result').textContent=e.message;return;}
 if(result?.companyId!=='jie'||result.ready!==true||result.mode!=='isolated-readiness'||result.testWritesDisabled!==true||![result.journalBooks,result.attendanceBooks,result.artworkBooks,result.activePeople].every(n=>Number.isSafeInteger(n)&&n>0)){$('readiness-result').textContent='預檢未通過：請核對隔離工作簿、測試名冊與所有寫入旗標。';return;}
 $('readiness-result').textContent='唯讀預檢通過：日誌 '+result.journalBooks+' 簿、出勤 '+result.attendanceBooks+' 簿、美工 '+result.artworkBooks+' 簿、測試人員 '+result.activePeople+' 位。尚非正式實機驗收完成。';
});

{
 const peer=document.body.dataset.peer,link=document.getElementById('peer-company'),ownerView=document.body.dataset.owner==='true';
 if(/^https:\/\/script\.google\.com\/(?:a\/macros\/[A-Za-z0-9.-]+\/|macros\/)s\/[A-Za-z0-9_-]+\/exec$/.test(peer||'')){
  link.href=peer+'?view='+ (ownerView?'owner-dispatch':'dispatch');link.hidden=false;
 }
}
