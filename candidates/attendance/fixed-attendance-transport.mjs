import {DAY_TYPES,LEAVE_TYPES,validateAttendanceDraft} from '../../src/features/attendance/attendance.js';
// WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1
// Isolated transport; never calls formal cloud.js or falls back to owner.
const id=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,120}$/.test(v);
const scopeValid=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const monthValid=v=>typeof v==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(v);
const tokenValid=v=>typeof v==='string'&&/^v3\.[a-f0-9]{32}\.[A-Za-z0-9_-]{43}$/.test(v);
const uniqueIds=v=>Array.isArray(v)&&v.length<=500&&v.every(id)&&new Set(v).size===v.length;
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
export function rangeMonths(s,start,end){
 const configured=s.rangeMonths||[s.month];if(!day(start)||!day(end)||start>end||(Date.parse(end)-Date.parse(start))/86400000>365||!Array.isArray(configured)||configured.length>12)return null;
 let cursor=start.slice(0,7),last=end.slice(0,7),result=[];
 while(cursor<=last){if(!configured.includes(cursor)||result.length>=12)return null;result.push(cursor);const y=Number(cursor.slice(0,4)),m=Number(cursor.slice(5));cursor=m===12?String(y+1).padStart(4,'0')+'-01':cursor.slice(0,5)+String(m+1).padStart(2,'0');}
 return result;
}
const validRange=v=>Array.isArray(v)&&v.length>=1&&v.length<=12&&v.every(monthValid)&&new Set(v).size===v.length&&v.every((x,i)=>!i||v[i-1]<x);
const rowKeys='breakMinutes,date,dayType,employeeId,endTime,id,leaveMinutes,leaveType,notes,overtimeMinutes,revision,startTime,updatedAt,workedMinutes';
const validRow=(r,month,target)=>{
 if(!r||Object.keys(r).sort().join(',')!==rowKeys||!id(r.id)||!day(r.date)||!r.date.startsWith(month+'-')||r.employeeId!==target||!Number.isSafeInteger(r.revision)||r.revision<1||typeof r.updatedAt!=='string'||typeof r.notes!=='string'||!Object.hasOwn(DAY_TYPES,r.dayType)||!Object.hasOwn(LEAVE_TYPES,r.leaveType)||typeof r.startTime!=='string'||typeof r.endTime!=='string'||!Number.isInteger(r.breakMinutes)||!Number.isInteger(r.leaveMinutes))return false;
 try{const c=validateAttendanceDraft(r);return (c.workedMinutes>0||c.leaveMinutes>0)&&c.workedMinutes===r.workedMinutes&&c.overtimeMinutes===r.overtimeMinutes;}catch{return false;}
};
const validatePayload=p=>{
 if(!p||Object.keys(p).sort().join(',')!=='breakMinutes,date,dayType,employeeId,endTime,expectedRevision,leaveMinutes,leaveType,notes,requestId,startTime'||!id(p.employeeId)||!day(p.date)||!id(p.requestId)||p.requestId.length<12||!Number.isSafeInteger(p.expectedRevision)||p.expectedRevision<0||typeof p.notes!=='string'||p.notes.length>1000||!Object.hasOwn(DAY_TYPES,p.dayType)||!Object.hasOwn(LEAVE_TYPES,p.leaveType)||typeof p.startTime!=='string'||typeof p.endTime!=='string'||!Number.isInteger(p.breakMinutes)||!Number.isInteger(p.leaveMinutes))throw Error('待確認出勤格式不符');
 const c=validateAttendanceDraft(p);if(!c.workedMinutes&&!c.leaveMinutes)throw Error('請填寫出勤時間或請假');
 return JSON.parse(JSON.stringify(p));
};

export function createFixedAttendanceTransport(run,{readCredential,owner=false,timeoutMs=90000,schedule=setTimeout,cancel=clearTimeout}={}){
 if(typeof readCredential!=='function'||typeof owner!=='boolean')throw Error('缺少身分轉接器');
 const token=owner?null:readCredential();
 if(!owner&&!tokenValid(token))throw Error('請先完成裝置核定');
 let capability=null;
 function current(){if(!owner&&readCredential()!==token)throw Error('裝置憑證已變更，請重新開啟');}
 function call(name,...args){
  return new Promise((resolve,reject)=>{
   let settled=false,timer;
   const finish=(ok,value)=>{if(settled)return;settled=true;cancel(timer);try{current();}catch{ok=false;}ok?resolve(value):reject(Error('出勤請求未確認，請保留原請求'));};
   timer=schedule(()=>finish(false),timeoutMs);
   try{current();run.withSuccessHandler(v=>finish(true,v)).withFailureHandler(()=>finish(false))[name](token,...args);}catch{finish(false);}
  });
 }
 async function connect(){
  const s=await call('wpFixedLabAttendanceStatus');
  if(s?.companyId!=='jie'||s.mode!=='isolated-attendance-lab'||s.allowed!==true||!scopeValid(s.scope)||!monthValid(s.month)||!uniqueIds(s.canReadIds)||!uniqueIds(s.canWriteIds)||s.canWriteIds.some(x=>!s.canReadIds.includes(x))||!Array.isArray(s.people)||s.people.length!==s.canReadIds.length||!uniqueIds(s.people.map(p=>p?.id))||s.people.some(p=>!s.canReadIds.includes(p.id)||typeof p.name!=='string')||!uniqueIds(s.canExportIds)||s.canExportIds.some(x=>!s.canReadIds.includes(x))||typeof s.canCalculate!=='boolean'||typeof s.canManageSettings!=='boolean'||s.canManageSettings!==owner||s.exportEnabled!==true||s.settingsEnabled!==false||(s.rangeMonths!==undefined&&(!validRange(s.rangeMonths)||!s.rangeMonths.includes(s.month)))||(s.scheduleEnabled!==undefined&&(typeof s.scheduleEnabled!=='boolean'||(!owner&&s.scheduleEnabled)))||(owner?s.employeeId!==null:!id(s.employeeId))||(capability&&(capability.scope!==s.scope||capability.month!==s.month)))throw Error('出勤權限或範圍未確認');
  capability=JSON.parse(JSON.stringify(s));return JSON.parse(JSON.stringify(s));
 }
 async function read(target,requestedMonth=capability?.month){
  const s=capability;if(!s||!s.canReadIds.includes(target)||!(s.rangeMonths||[s.month]).includes(requestedMonth))throw Error('出勤讀取未授權');
  const r=await call('wpFixedLabAttendanceRead',s.scope,requestedMonth,target);
  if(r?.companyId!=='jie'||r.scope!==s.scope||r.month!==requestedMonth||r.employeeId!==target||!Array.isArray(r.rows)||r.rows.length>31||!r.rows.every(x=>validRow(x,requestedMonth,target))||new Set(r.rows.map(x=>x.date)).size!==r.rows.length||!(r.expectedDays===null||Number.isInteger(r.expectedDays)&&r.expectedDays>=0&&r.expectedDays<=31)||!r.schedule||!Number.isSafeInteger(r.schedule.revision)||r.schedule.revision<0||!r.schedule.days||typeof r.schedule.days!=='object'||Array.isArray(r.schedule.days)||Object.entries(r.schedule.days).some(([d,v])=>!day(d)||!d.startsWith(requestedMonth+'-')||!Object.hasOwn(DAY_TYPES,v)))throw Error('出勤回應未確認');
  return {rows:r.rows,expectedDays:r.expectedDays,schedule:r.schedule};
 }
 async function save(p){
  p=validatePayload(p);
  const s=capability;if(!s||!s.canWriteIds.includes(p.employeeId)||!p.date.startsWith(s.month+'-'))throw Error('出勤寫入未授權');
  const r=await call('wpFixedLabAttendanceSave',s.scope,p);
  if(r?.ok!==true||r.scope!==s.scope||typeof r.deduplicated!=='boolean'||!validRow(r.row,s.month,p.employeeId)||r.row.date!==p.date||r.row.revision!==p.expectedRevision+1)throw Error('出勤儲存回應未確認');
  return r;
 }
 async function exportRows(target,startDate,endDate){
  const s=capability;
  if(!s?.exportEnabled||!s.canExportIds.includes(target)||!day(startDate)||!day(endDate)||startDate>endDate||!rangeMonths(s,startDate,endDate))throw Error('出勤匯出未授權');
  const r=await call('wpFixedLabAttendanceExport',s.scope,{employeeId:target,startDate,endDate});
  if(r?.companyId!=='jie'||r.scope!==s.scope||r.month!==s.month||r.employeeId!==target||r.startDate!==startDate||r.endDate!==endDate||!Array.isArray(r.rows)||r.rows.length>366||!r.rows.every(x=>validRow(x,x.date.slice(0,7),target)&&x.date>=startDate&&x.date<=endDate)||new Set(r.rows.map(x=>x.date)).size!==r.rows.length)throw Error('出勤匯出回應未確認');
  return {rows:r.rows};
 }
 async function saveSchedule(p){
 const s=capability;if(!owner||!s?.scheduleEnabled||!s.canReadIds.includes(p.employeeId)||!(s.rangeMonths||[s.month]).includes(p.month))throw Error('班表未授權');
 p=validateSchedule(p);const r=await call('wpFixedLabAttendanceScheduleSave',s.scope,p);
 if(r?.ok!==true||r.scope!==s.scope||typeof r.deduplicated!=='boolean'||r.schedule?.revision!==p.expectedRevision+1||JSON.stringify(r.schedule.days)!==JSON.stringify(p.days))throw Error('班表儲存未確認');
 return r;
 }
 return {connect,read,save,exportRows,saveSchedule};
}
// One immutable request per actor/workbook scope; never persist credentials or cloud snapshots.
export function createFixedAttendanceRecovery({storage,locks,scope,transport}){
 if(!scopeValid(scope)||!storage||typeof locks?.request!=='function')throw Error('瀏覽器交易儲存或鎖不可用');
 const key='workpulse:fixed-attendance-lab:pending:v1:'+scope;
 const validate=validatePayload;
 function load(){
  const raw=storage.getItem(key);if(raw===null)return null;if(raw.length>20000)throw Error('待確認請求超過容量');
  const r=JSON.parse(raw);if(r?.version!==1||r.scope!==scope||Object.keys(r).sort().join(',')!=='payload,scope,version')throw Error('待確認請求範圍不符');return validate(r.payload);
 }
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 function lock(fn){return locks.request(key,{mode:'exclusive',ifAvailable:true},l=>{if(!l)throw Error('另一分頁正在處理出勤');return fn();});}
 async function send(p){
  const result=await transport.save(p);
  if(!same(load(),p))throw Error('待確認請求已變更，不清除');
  storage.removeItem(key);if(load()!==null)throw Error('待確認請求清除未確認');return result;
 }
 return {load,submit:p=>lock(async()=>{p=validate(p);if(load()!==null)throw Error('已有待確認請求，請先核對');storage.setItem(key,JSON.stringify({version:1,scope,payload:p}));if(!same(load(),p))throw Error('持久儲存未確認，尚未送出');return send(p);}),retry:()=>lock(async()=>{const p=load();if(!p)throw Error('沒有待確認請求');return send(p);})};
}

export function validateSchedule(p){
 if(!p||Object.keys(p).sort().join(',')!=='days,employeeId,expectedRevision,month,requestId'||!id(p.employeeId)||!monthValid(p.month)||!id(p.requestId)||p.requestId.length<12||!Number.isSafeInteger(p.expectedRevision)||p.expectedRevision<0||!p.days||typeof p.days!=='object'||Array.isArray(p.days)||Object.keys(p.days).length>31)throw Error('班表請求不符');
 const days={};for(const k of Object.keys(p.days).sort()){if(!day(k)||!k.startsWith(p.month+'-')||!Object.hasOwn(DAY_TYPES,p.days[k]))throw Error('班表日期或日別不符');days[k]=p.days[k];}
 return {employeeId:p.employeeId,month:p.month,days,expectedRevision:p.expectedRevision,requestId:p.requestId};
}
export function createFixedScheduleRecovery({storage,locks,scope,transport}){
 if(!scopeValid(scope)||!storage||typeof locks?.request!=='function')throw Error('班表交易儲存不可用');
 const key='workpulse:fixed-schedule-lab:pending:v1:'+scope;
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 function load(){const raw=storage.getItem(key);if(raw===null)return null;if(raw.length>8000)throw Error('班表待確認容量異常');const r=JSON.parse(raw);if(r?.scope!==scope||r.version!==1)throw Error('班表待確認範圍不符');return validateSchedule(r.payload);}
 async function send(p){const r=await transport.saveSchedule(p);if(!same(load(),p))throw Error('班表原請求已變更');storage.removeItem(key);if(load()!==null)throw Error('班表清除未確認');return r;}
 const lock=fn=>locks.request(key,{mode:'exclusive',ifAvailable:true},l=>{if(!l)throw Error('另一分頁正在處理班表');return fn();});
 return {load,submit:p=>lock(async()=>{p=validateSchedule(p);if(load())throw Error('已有待確認班表');storage.setItem(key,JSON.stringify({version:1,scope,payload:p}));if(!same(load(),p))throw Error('班表持久化未確認');return send(p);}),retry:()=>lock(async()=>{const p=load();if(!p)throw Error('無待確認班表');return send(p);})};
}
