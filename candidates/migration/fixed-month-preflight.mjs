// WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1
// Offline preflight for a COPY of one month, using decoded legacy table rows.
// No repair, fabricated actor/digest, logging raw content, or source mutation.
const id=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,120}$/.test(v);
const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
const revision=v=>Number.isSafeInteger(v)&&v>=1;
export function inspectFixedMigrationMonth(input){
 if(!input||!['journal','attendance'].includes(input.module)||typeof input.month!=='string'||!/^\d{4}-(0[1-9]|1[0-2])$/.test(input.month))throw Error('migration-input');
 const {module,month}=input,key=module==='journal'?'journalId':'attendanceId',names=['records','requests','audit','index',...(module==='journal'?['tasks']:[])];
 const issues=new Map(),flag=code=>issues.set(code,(issues.get(code)||0)+1);
 for(const n of names)if(!Array.isArray(input[n])||input[n].length>10000)throw Error('migration-table');
 const peopleDates=new Set(),recordIds=new Map(),requests=new Map(),audits=new Map(),indexes=new Map();
 const add=(map,k,r,issue)=>{if(!id(k)){flag('invalid-identifier');return;}if(map.has(k)){flag(issue);return;}map.set(k,r);};
 for(const r of input.records){
  if(!r||!id(r.employeeId)||!date(r.date)||!r.date.startsWith(month+'-')||!revision(r.revision)){flag('invalid-record');continue;}
  add(recordIds,r[key],r,'duplicate-record-id');const k=r.employeeId+':'+r.date;
  if(peopleDates.has(k))flag('duplicate-person-date');peopleDates.add(k);
  if(module==='attendance'&&r.overtimePay!==undefined&&r.overtimePay!==null&&r.overtimePay!=='')flag('legacy-pay-field');
 }
 for(const r of input.requests){if(!r||!revision(r.revision)){flag('invalid-request');continue;}add(requests,r.requestId,r,'duplicate-request');}
 for(const r of input.audit){if(!r||!revision(r.revision)){flag('invalid-audit');continue;}add(audits,r.requestId,r,'duplicate-audit-request');}
 for(const r of input.index){
  if(!r||!revision(r.revision)||!id(r.employeeId)||!date(r.date)||!r.date.startsWith(month+'-')||!id(r[key])||typeof r.digest!=='string'||!/^[a-f0-9]{64}$/.test(r.digest)||typeof r.actor!=='string'||!/^(employee:[A-Za-z0-9_-]{1,120}|owner:[^@\s]+@[^@\s]+)$/.test(r.actor)){flag('invalid-fixed-index');continue;}
  add(indexes,r.requestId,r,'duplicate-fixed-index');
  const req=requests.get(r.requestId),a=audits.get(r.requestId),record=recordIds.get(r[key]),target=(module==='journal'?'selected:':'attendance:')+r.employeeId;
  if(!req||!a||req.actorEmail!==target||req.journalId!==r[key]||a.journalId!==r[key]||a.actorEmail!==r.actor||req.revision!==r.revision||a.revision!==r.revision||![module+'.created',module+'.updated'].includes(a.action))flag('fixed-index-mismatch');
  if(!record||record.employeeId!==r.employeeId||record.date!==r.date||record.revision<r.revision)flag('fixed-index-record-mismatch');
 }
 for(const r of recordIds.values()){
  const req=requests.get(r.requestId);
  if(!req||req.journalId!==r[key]||req.revision!==r.revision)flag('latest-request-unconfirmed');
 }
 let legacyRequests=0;for(const k of requests.keys())if(!indexes.has(k))legacyRequests++;
 if(legacyRequests)issues.set('legacy-request-without-proof',legacyRequests);
 if(module==='journal'){
  const taskKeys=new Set(),current=new Map();
  for(const t of input.tasks){
   const r=t&&recordIds.get(t.journalId);
   if(!r||!id(t.taskId)||!revision(t.revision)||t.revision>r.revision||!Number.isSafeInteger(t.position)||t.position<0){flag('invalid-task-link');continue;}
   const k=t.journalId+':'+t.revision+':'+t.position;if(taskKeys.has(k))flag('duplicate-task-position');taskKeys.add(k);
   if(t.revision===r.revision)current.set(t.journalId,(current.get(t.journalId)||0)+1);
  }
  for(const r of recordIds.values())if(!current.get(r.journalId))flag('missing-current-tasks');
 }
 return {module,month,ready:issues.size===0,counts:Object.fromEntries(names.map(n=>[n,input[n].length])),issues:Array.from(issues,([code,count])=>({code,count})).sort((a,b)=>a.code.localeCompare(b.code))};
}
