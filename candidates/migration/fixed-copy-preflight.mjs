// WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1
// Local offline preflight. Input must be an explicitly exported copy, never a URL.
import {createHash} from 'node:crypto';
import {inspectFixedMigrationMonth} from './fixed-month-preflight.mjs';
const sha=v=>typeof v==='string'&&/^[a-f0-9]{40}$/.test(v);
const exact=(v,k)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).sort().join(',')===k;
export function inspectMigrationCopy(input){
 if(!exact(input,'commit,kind,months,version')||input.kind!=='workpulse-offline-copy'||input.version!==1||!sha(input.commit)||!Array.isArray(input.months)||input.months.length<1||input.months.length>24)throw Error('copy-envelope-invalid');
 const seen=new Set(),reports=[];
 for(const item of input.months){
  const report=inspectFixedMigrationMonth(item),key=report.module+':'+report.month;
  if(seen.has(key))throw Error('duplicate-month');seen.add(key);reports.push(report);
 }
 return {version:1,kind:'workpulse-copy-preflight',commit:input.commit,ready:reports.every(r=>r.ready),months:reports.sort((a,b)=>(a.module+':'+a.month).localeCompare(b.module+':'+b.month))};
}
export function inspectMigrationBytes(bytes){
 if(!Buffer.isBuffer(bytes)||bytes.length<2||bytes.length>32*1024*1024)throw Error('copy-size-invalid');
 let input;try{input=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}catch{throw Error('copy-json-invalid');}
 const result=inspectMigrationCopy(input);
 return {...result,copyDigest:createHash('sha256').update(bytes).digest('hex')};
}
