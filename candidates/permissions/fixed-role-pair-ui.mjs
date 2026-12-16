// WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1
// Test-only browser credential recovery; bearer credentials are not hardware-bound.
const $=id=>document.getElementById(id),scope=document.body.dataset.scope;
const validScope=/^[A-Za-z0-9_-]{43}$/.test(scope);
const storageKey='workpulse:fixed-role-lab:device:v1:'+scope;
let storage,locks;try{storage=globalThis.localStorage;locks=navigator.locks;}catch{}
let grant=null,busy=false,phase='empty';
const tokenValid=t=>typeof t==='string'&&/^v3\.[a-f0-9]{32}\.[A-Za-z0-9_-]{43}$/.test(t);
const call=(name,...args)=>new Promise((resolve,reject)=>{try{google.script.run.withSuccessHandler(resolve).withFailureHandler(()=>reject(Error('rpc')))[name](...args);}catch{reject(Error('rpc'));}});
function message(text){$('status').textContent=text;}
function render(){
 document.body.dataset.phase=phase;
 $('unlock').disabled=busy||phase!=='empty';$('key').disabled=busy||phase!=='empty';
 $('choose').hidden=phase!=='choose';$('person').disabled=busy;$('pair').disabled=busy||phase!=='choose';
 $('check').hidden=!['pending','active','invalid','unavailable'].includes(phase);$('check').disabled=busy;
 $('forget').hidden=phase!=='invalid';$('forget').disabled=busy||phase!=='invalid';
}
function read(){const raw=storage.getItem(storageKey);if(raw===null)return null;if(!tokenValid(raw))throw Error('storage-invalid');return raw;}
function write(token){if(!tokenValid(token)||read()!==null)throw Error('storage-occupied');storage.setItem(storageKey,token);if(read()!==token)throw Error('storage-write');}
async function run(fn){
 if(busy)return;busy=true;render();
 try{if(!validScope||!storage||typeof locks?.request!=='function')throw Error('storage-unavailable');await locks.request(storageKey,{mode:'exclusive'},fn);}
 catch{grant=null;phase='unavailable';message('操作或瀏覽器儲存未確認；保留現有憑證，請重新核對。');}
 finally{busy=false;render();}
}
async function resume(){
 grant=null;const token=read();$('ref').textContent='';
 if(!token){phase='empty';message('請由管理員輸入測試金鑰。');return;}
 phase='unavailable';const r=await call('wpFixedLabResume',token,scope);
 if(r?.status==='pending'){phase='pending';$('ref').textContent='完整配對 ID：'+r.deviceId;message('等待管理員核定，重新開啟頁面仍可核對。');}
 else if(r?.status==='active'){phase='active';$('ref').textContent='配對 ID：'+r.deviceId;message('已核定：'+r.employeeId+'｜美工瀏覽 '+(r.artworkRead?'允許':'拒絕')+'｜美工編輯 '+(r.artworkWrite?'允許':'拒絕')+'｜到期 '+new Date(r.expiresAt).toLocaleString('zh-TW'));}
 else if(r?.status==='invalid'){phase='invalid';message('伺服器確認此憑證無效、已撤銷、員工停用或到期。請聯絡管理員。');}
 else message('暫時無法核對憑證，已保留原資料，不會重新配對。');
}
$('unlock').onclick=()=>run(async()=>{
 if(read()!==null){await resume();return;}
 const key=$('key').value;$('key').value='';
 try{const r=await call('wpFixedLabUnlock',key);grant=r.token;$('person').replaceChildren();for(const p of r.people){const o=document.createElement('option');o.value=p.id;o.textContent=p.name+'（'+p.id+'）';$('person').append(o);}phase='choose';message('請選擇測試人員。');}
 catch{grant=null;phase='empty';message('金鑰驗證未成功，請核對測試設定。');}
});
$('pair').onclick=()=>run(async()=>{if(read()!==null){await resume();return;}if(!grant)return;const r=await call('wpFixedLabPair',$('person').value,grant);write(r.token);grant=null;await resume();});
$('check').onclick=()=>run(resume);
$('forget').onclick=()=>run(async()=>{await resume();if(phase!=='invalid')return;storage.removeItem(storageKey);if(read()!==null)throw Error('storage-clear');await resume();});
addEventListener('storage',e=>{if(e.key===storageKey)run(resume);});
render();run(resume);
