// Only Pages preview uses this adapter. Native keys are never read or written unprefixed.
export function createPreviewStorage(initial,backing){
 const prefix='workpulse-preview:data:v1:',keys=['workpulse:v1','workpulse-attendance-v1','workpulse:selected-person:v1','workpulse-preview-roles:v1','workpulse-preview-dian-briefs:v1'];
 const values=new Map(Object.entries(initial));
 const allowed=k=>keys.includes(k);
 const valid=(k,v)=>{
  if(typeof v!=='string'||v.length>2000000)return false;
  if(k==='workpulse:selected-person:v1')return /^sim-[A-Za-z0-9_-]{1,100}$/.test(v);
  try{const parsed=JSON.parse(v);
   if(k==='workpulse:v1')return parsed?.version===1&&Array.isArray(parsed.employees)&&Array.isArray(parsed.journals);
   if(k==='workpulse-attendance-v1')return Array.isArray(parsed)&&parsed.every(r=>r&&typeof r==='object'&&!['overtimePay','monthlyWage','salary','payroll'].some(f=>Object.hasOwn(r,f)&&r[f]!==''&&r[f]!==null));
   if(k==='workpulse-preview-dian-briefs:v1')return parsed?.schema===1&&Array.isArray(parsed.records)&&parsed.records.length<=366&&parsed.records.every(r=>r?.companyId==='dian'&&r.version===1&&r.date===r.draft?.date&&typeof r.date==='string'&&Number.isSafeInteger(r.revision)&&r.revision>0);
   if(k==='workpulse-preview-roles:v1')return parsed?.schema===1&&Array.isArray(parsed.memberships)&&Array.isArray(parsed.audit);
  }catch{}return false;
 };
 for(const k of keys){try{const v=backing?.getItem(prefix+k);if(valid(k,v))values.set(k,v);}catch{}}
 function persist(k,v){if(!allowed(k))return;if(!valid(k,v))return;try{backing?.setItem(prefix+k,v);}catch{}}
 return {get length(){return values.size;},key:i=>[...values.keys()][i]??null,getItem:k=>values.get(String(k))??null,
  isPersisted(k){try{return allowed(k)&&values.has(k)&&backing?.getItem(prefix+k)===values.get(k);}catch{return false;}},
  setItem(k,v){k=String(k);v=String(v);values.set(k,v);persist(k,v);},
  removeItem(k){k=String(k);values.delete(k);if(allowed(k))try{backing?.removeItem(prefix+k);}catch{}},
  clear(){values.clear();for(const k of keys)try{backing?.removeItem(prefix+k);}catch{}}};
}
