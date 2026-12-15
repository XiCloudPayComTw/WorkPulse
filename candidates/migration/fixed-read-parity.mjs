// WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1
// Compare decoded read responses from legacy and candidate against the same copy.
// No raw data in report; no equivalence inferred from aggregate totals alone.
import {createHash} from 'node:crypto';
import {DAY_TYPES,LEAVE_TYPES,validateAttendanceDraft} from '../../src/features/attendance/attendance.js';
const id=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,120}$/.test(v);
const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
const text=v=>typeof v==='string';
const integer=v=>Number.isSafeInteger(v)&&v>=0;
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join(',')===k;
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
function canonical(module,month,rows){
 if(!Array.isArray(rows)||rows.length>1500)throw Error('parity-row-limit');
 const seen=new Set(),ids=new Set(),out=new Map();
 for(const r of rows){
  if(!r||!id(r.id)||!id(r.employeeId)||!date(r.date)||!r.date.startsWith(month+'-')||!integer(r.revision)||r.revision<1||!text(r.updatedAt))throw Error('parity-row-invalid');
  const key=r.employeeId+':'+r.date;if(seen.has(key)||ids.has(r.id))throw Error('parity-row-duplicate');seen.add(key);ids.add(r.id);
  const base=[r.id,r.employeeId,r.date,r.revision,r.updatedAt];
  if(module==='attendance'){
   if(!exact(r,'breakMinutes,date,dayType,employeeId,endTime,id,leaveMinutes,leaveType,notes,overtimeMinutes,revision,startTime,updatedAt,workedMinutes')||!Object.hasOwn(DAY_TYPES,r.dayType)||!Object.hasOwn(LEAVE_TYPES,r.leaveType)||![r.startTime,r.endTime,r.notes].every(text)||![r.breakMinutes,r.leaveMinutes,r.workedMinutes,r.overtimeMinutes].every(integer))throw Error('parity-attendance-invalid');
   const c=validateAttendanceDraft(r);if(c.workedMinutes!==r.workedMinutes||c.overtimeMinutes!==r.overtimeMinutes)throw Error('parity-attendance-derived-mismatch');
   out.set(key,[...base,r.dayType,r.startTime,r.endTime,r.breakMinutes,r.workedMinutes,r.overtimeMinutes,r.leaveType,r.leaveMinutes,r.notes]);
  }else{
   if(!exact(r,'date,employeeId,id,note,revision,tasks,tomorrow,updatedAt')||!text(r.note)||!text(r.tomorrow)||!Array.isArray(r.tasks)||r.tasks.length<1||r.tasks.length>100)throw Error('parity-journal-invalid');
   const taskIds=new Set(),tasks=r.tasks.map(t=>{
    if(!exact(t,'category,description,hours,id,project,result,status,title')||!id(t.id)||taskIds.has(t.id)||![t.project,t.category,t.title,t.description,t.result].every(text)||!['done','doing','blocked'].includes(t.status)||!Number.isFinite(t.hours)||t.hours<0||t.hours>24)throw Error('parity-task-invalid');
    taskIds.add(t.id);return [t.id,t.project,t.category,t.title,t.description,t.result,t.status,t.hours];
   });
   out.set(key,[...base,r.note,r.tomorrow,tasks]);
  }
 }
 return out;
}
export function compareFixedReadParity(input){
 if(!exact(input,'candidate,legacy,module,month')||!['journal','attendance'].includes(input.module)||typeof input.month!=='string'||!/^\d{4}-(0[1-9]|1[0-2])$/.test(input.month))throw Error('parity-envelope-invalid');
 const a=canonical(input.module,input.month,input.legacy),b=canonical(input.module,input.month,input.candidate);
 let missing=0,extra=0,changed=0;
 for(const [k,v] of a){if(!b.has(k))missing++;else if(JSON.stringify(v)!==JSON.stringify(b.get(k)))changed++;}
 for(const k of b.keys())if(!a.has(k))extra++;
 const ordered=m=>Array.from(m.entries()).sort((x,y)=>x[0].localeCompare(y[0]));
 return {module:input.module,month:input.month,passed:missing+extra+changed===0,legacyCount:a.size,candidateCount:b.size,missing,extra,changed,legacyDigest:hash(ordered(a)),candidateDigest:hash(ordered(b))};
}
