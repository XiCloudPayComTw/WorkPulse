// WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1
// 只保存單筆待確認命令，不保存完整名冊、Email、稽核或憑證。
export const JOURNAL_KEY='workpulse:isolated-permission:pending:v1';
const shape=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const id=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,120}$/.test(v);
const list=(v,max)=>Array.isArray(v)&&v.length<=max&&v.every(x=>typeof x==='string'&&/^[a-z][a-z0-9.-]{0,79}$/.test(x))&&new Set(v).size===v.length;
export function validPending(p){
 const i=p?.input;
 return !!(shape(p,['scope','input'])&&typeof p.scope==='string'&&/^[a-f0-9]{64}$/.test(p.scope)&&shape(i,['companyId','employeeId','expectedRevision','requestId','active','roles','grants'])&&i.companyId==='jie'&&id(i.employeeId)&&id(i.requestId)&&i.requestId.length>=12&&Number.isSafeInteger(i.expectedRevision)&&i.expectedRevision>=0&&i.expectedRevision<=1000&&typeof i.active==='boolean'&&list(i.roles,32)&&list(i.grants,64));
}
export function createPermissionJournal({storage,locks,key=JOURNAL_KEY}={}){
 if(![JOURNAL_KEY,'workpulse:fixed-role-lab:pending:v1'].includes(key))throw Error('journal-key-invalid');
 function read(){
  const raw=storage.getItem(key);if(raw===null)return null;
  if(typeof raw!=='string'||raw.length>10000)throw Error('journal-invalid');
  const p=JSON.parse(raw);if(!validPending(p))throw Error('journal-invalid');return p;
 }
 const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 return Object.freeze({
  async exclusive(fn){if(!storage||typeof locks?.request!=='function')throw Error('journal-unavailable');
   return locks.request(key,{mode:'exclusive'},fn);
  },
  read,
  write(p){if(!validPending(p)||read()!==null)throw Error('journal-occupied');const raw=JSON.stringify(p);storage.setItem(key,raw);if(storage.getItem(key)!==raw)throw Error('journal-write-failed');},
  clear(p){if(!equal(read(),p))throw Error('journal-changed');storage.removeItem(key);if(storage.getItem(key)!==null)throw Error('journal-clear-failed');}
 });
}
