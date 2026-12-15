// WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1
// Isolated transport; never calls formal cloud.js or falls back to owner.
const id=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,120}$/.test(v);
const scopeValid=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const monthValid=v=>typeof v==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(v);
const tokenValid=v=>typeof v==='string'&&/^v3\.[a-f0-9]{32}\.[A-Za-z0-9_-]{43}$/.test(v);
const uniqueIds=v=>Array.isArray(v)&&v.length<=500&&v.every(id)&&new Set(v).size===v.length;
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
const validJournal=(j,month,ids)=>j&&id(j.id)&&day(j.date)&&j.date.startsWith(month+'-')&&ids.includes(j.employeeId)&&Number.isSafeInteger(j.revision)&&j.revision>0&&typeof j.note==='string'&&typeof j.tomorrow==='string'&&Array.isArray(j.tasks)&&j.tasks.length>0&&j.tasks.length<=100&&j.tasks.every(t=>t&&id(t.id)&&['title','project','category','description','result','status'].every(k=>typeof t[k]==='string')&&Number.isFinite(t.hours)&&t.hours>=0&&t.hours<=24);
export function createFixedJournalTransport(run,{readCredential,owner=false,timeoutMs=90000,schedule=setTimeout,cancel=clearTimeout}={}){
 if(typeof readCredential!=='function'||typeof owner!=='boolean')throw Error('缺少身分轉接器');
 const token=owner?null:readCredential();
 if(!owner&&!tokenValid(token))throw Error('請先完成裝置核定');
 let capability=null;
 function current(){if(!owner&&readCredential()!==token)throw Error('裝置憑證已變更，請重新開啟');}
 function call(name,...args){
  return new Promise((resolve,reject)=>{
   let settled=false,timer;
   const finish=(ok,value)=>{if(settled)return;settled=true;cancel(timer);try{current();}catch{ok=false;}ok?resolve(value):reject(Error('日誌請求未確認，請保留原請求'));};
   timer=schedule(()=>finish(false),timeoutMs);
   try{current();run.withSuccessHandler(v=>finish(true,v)).withFailureHandler(()=>finish(false))[name](token,...args);}catch{finish(false);}
  });
 }
 async function connect(){
  const s=await call('wpFixedLabJournalStatus');
  if(s?.companyId!=='jie'||s.mode!=='isolated-journal-lab'||s.allowed!==true||!scopeValid(s.scope)||!monthValid(s.month)||!uniqueIds(s.canReadIds)||!uniqueIds(s.canWriteIds)||s.canWriteIds.some(x=>!s.canReadIds.includes(x))||!Array.isArray(s.people)||s.people.length!==s.canReadIds.length||!uniqueIds(s.people.map(p=>p?.id))||s.people.some(p=>!s.canReadIds.includes(p.id)||typeof p.name!=='string')||!Array.isArray(s.projects)||!Array.isArray(s.categories)||[...s.projects,...s.categories].some(x=>typeof x!=='string')||(owner?s.employeeId!==null:!id(s.employeeId))||(capability&&(capability.scope!==s.scope||capability.month!==s.month)))throw Error('日誌權限或範圍未確認');
  capability=JSON.parse(JSON.stringify(s));return JSON.parse(JSON.stringify(s));
 }
 async function read(target=null){
  const s=capability;if(!s||target!==null&&!s.canReadIds.includes(target))throw Error('日誌讀取未授權');
  const r=await call('wpFixedLabJournalRead',s.scope,s.month,target);
  const allowed=target===null?s.canReadIds:[target];
  if(r?.companyId!=='jie'||r.scope!==s.scope||r.month!==s.month||!Array.isArray(r.journals)||r.journals.length>1500||!r.journals.every(j=>validJournal(j,s.month,allowed))||new Set(r.journals.map(j=>j.date+':'+j.employeeId)).size!==r.journals.length)throw Error('日誌回應未確認');
  return r.journals;
 }
 async function save(p){
  const s=capability;if(!s||!s.canWriteIds.includes(p.employeeId)||!day(p.date)||!p.date.startsWith(s.month+'-'))throw Error('日誌寫入未授權');
  const r=await call('wpFixedLabJournalSave',s.scope,p);
  if(r?.ok!==true||r.scope!==s.scope||typeof r.deduplicated!=='boolean'||!validJournal(r.journal,s.month,[p.employeeId])||r.journal.date!==p.date||r.journal.revision!==p.expectedRevision+1)throw Error('日誌儲存回應未確認');
  return r;
 }
 return {connect,read,save};
}
// One immutable request per actor/workbook scope; never persist credentials or cloud snapshots.
export function createFixedJournalRecovery({storage,locks,scope,transport}){
 if(!scopeValid(scope)||!storage||typeof locks?.request!=='function')throw Error('瀏覽器交易儲存或鎖不可用');
 const key='workpulse:fixed-journal-lab:pending:v1:'+scope;
 const validate=p=>{
  if(!p||Object.keys(p).sort().join(',')!=='date,employeeId,expectedRevision,note,requestId,tasks,tomorrow'||!id(p.employeeId)||!day(p.date)||!id(p.requestId)||p.requestId.length<12||!Number.isSafeInteger(p.expectedRevision)||p.expectedRevision<0||typeof p.note!=='string'||typeof p.tomorrow!=='string'||!Array.isArray(p.tasks)||p.tasks.length<1||p.tasks.length>100||p.tasks.some(t=>!t||Object.keys(t).sort().join(',')!=='category,description,hours,id,project,result,status,title'||!id(t.id)||['category','description','project','result','status','title'].some(k=>typeof t[k]!=='string')||!Number.isFinite(t.hours)||t.hours<0||t.hours>24))throw Error('待確認請求格式不符');
  const json=JSON.stringify(p);if(json.length>700000)throw Error('待確認請求超過容量');return JSON.parse(json);
 };
 function load(){
  const raw=storage.getItem(key);if(raw===null)return null;if(raw.length>710000)throw Error('待確認請求超過容量');
  const r=JSON.parse(raw);if(r?.version!==1||r.scope!==scope||Object.keys(r).sort().join(',')!=='payload,scope,version')throw Error('待確認請求範圍不符');return validate(r.payload);
 }
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 function lock(fn){return locks.request(key,{mode:'exclusive',ifAvailable:true},l=>{if(!l)throw Error('另一分頁正在處理日誌');return fn();});}
 async function send(p){
  const result=await transport.save(p);
  if(!same(load(),p))throw Error('待確認請求已變更，不清除');
  storage.removeItem(key);if(load()!==null)throw Error('待確認請求清除未確認');return result;
 }
 return {load,submit:p=>lock(async()=>{p=validate(p);if(load()!==null)throw Error('已有待確認請求，請先核對');storage.setItem(key,JSON.stringify({version:1,scope,payload:p}));if(!same(load(),p))throw Error('持久儲存未確認，尚未送出');return send(p);}),retry:()=>lock(async()=>{const p=load();if(!p)throw Error('沒有待確認請求');return send(p);})};
}
