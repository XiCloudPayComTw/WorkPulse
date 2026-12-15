// Aggregate-only report transport; fixed credential, no fallback to journal RPC.
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
const int=v=>Number.isSafeInteger(v)&&v>=0;
const num=v=>Number.isFinite(v)&&v>=0;
const keys=(o,k)=>!!o&&Object.keys(o).sort().join(',')===k;
const group=r=>keys(r,'blocked,completed,days,doing,hours,id,label,rate,tasks')&&typeof r.id==='string'&&typeof r.label==='string'&&[r.tasks,r.completed,r.doing,r.blocked,r.days,r.rate].every(int)&&r.rate<=100&&r.completed+r.doing+r.blocked===r.tasks&&num(r.hours);
export function createFixedReportTransport(run,{readCredential,owner=false,timeoutMs=90000}={}){
 if(typeof readCredential!=='function'||typeof owner!=='boolean')throw Error('缺少身分轉接器');
 const token=owner?null:readCredential();if(!owner&&(typeof token!=='string'||!/^v3\.[a-f0-9]{32}\.[A-Za-z0-9_-]{43}$/.test(token)))throw Error('請先完成裝置核定');
 let scope='',month='',configured=[];
 function call(name,...args){return new Promise((resolve,reject)=>{
  let done=false;const current=()=>owner||readCredential()===token;
  const finish=(ok,value)=>{if(done)return;done=true;clearTimeout(timer);try{if(ok&&current())resolve(value);else reject(Error('統計權限或回應未確認'));}catch{reject(Error('統計憑證未確認'));}};
  const timer=setTimeout(()=>finish(false),timeoutMs);
  try{if(!current())throw Error('credential');run.withSuccessHandler(v=>finish(true,v)).withFailureHandler(()=>finish(false))[name](token,...args);}catch{finish(false);}
 });}
 async function connect(){
  const s=await call('wpFixedLabReportStatus');if(!keys(s,'allowed,companyId,mode,month,rangeMonths,scope')||s.allowed!==true||s.companyId!=='jie'||s.mode!=='isolated-report-lab'||typeof s.scope!=='string'||!/^[a-f0-9]{64}$/.test(s.scope)||typeof s.month!=='string'||!/^\d{4}-(0[1-9]|1[0-2])$/.test(s.month)||!Array.isArray(s.rangeMonths)||s.rangeMonths.length<1||s.rangeMonths.length>12||!s.rangeMonths.includes(s.month)||s.rangeMonths.some(x=>typeof x!=='string'||!/^\d{4}-(0[1-9]|1[0-2])$/.test(x))||new Set(s.rangeMonths).size!==s.rangeMonths.length||(scope&&(scope!==s.scope||month!==s.month||JSON.stringify(configured)!==JSON.stringify(s.rangeMonths))))throw Error('統計權限未確認');
  scope=s.scope;month=s.month;configured=s.rangeMonths.slice();return s;
 }
 async function read(start,end){
  if(!scope||!day(start)||!day(end)||start>end||(Date.parse(end)-Date.parse(start))/86400000>365)throw Error('統計日期不在授權月份');
  let cursor=start.slice(0,7);while(cursor<=end.slice(0,7)){if(!configured.includes(cursor))throw Error('統計日期缺少配置月份');const y=Number(cursor.slice(0,4)),m=Number(cursor.slice(5));cursor=m===12?String(y+1).padStart(4,'0')+'-01':cursor.slice(0,5)+String(m+1).padStart(2,'0');}
  const r=await call('wpFixedLabReportRead',scope,start,end),v=r?.report;
  if(!keys(r,'companyId,endDate,month,report,scope,startDate')||r.companyId!=='jie'||r.scope!==scope||r.month!==month||r.startDate!==start||r.endDate!==end||!keys(v,'byDay,byEmployee,byProject,completed,count,days,hours,pending,rate')||![v.count,v.completed,v.pending,v.days,v.rate].every(int)||v.count>10000||v.completed+v.pending!==v.count||v.rate>100||!num(v.hours)||![v.byDay,v.byEmployee,v.byProject].every(a=>Array.isArray(a)&&a.length<=10000&&a.every(group)&&new Set(a.map(x=>x.id)).size===a.length&&a.reduce((n,x)=>n+x.tasks,0)===v.count)||v.byDay.some(x=>!day(x.id)||x.id<start||x.id>end))throw Error('統計回應格式未確認');
  return v;
 }
 return {connect,read};
}
