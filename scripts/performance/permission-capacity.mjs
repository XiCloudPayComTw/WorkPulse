// 隔離合成資料容量驗證：使用既有序列化及儲存介面，不連線、不修改正式資料。
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {createInitialPermissionState,encodePermissionState,decodePermissionState,createPermissionStore} from '../../candidates/permissions/store.mjs';
import {createLockedPermissionStore} from '../../candidates/permissions/storage-adapter.mjs';
const OWNER='owner@example.test', SESSION={activeEmail:OWNER,effectiveEmail:OWNER}, NOW='2026-12-14T00:00:00.000Z';
export function syntheticDirectory(count,profile){
 if(!Number.isInteger(count)||count<1||count>500||!['compact','expanded'].includes(profile))throw Error('scenario-invalid');
 const companies=['jie','dian'].map(companyId=>({companyId,ownerEmail:OWNER,allowedDomain:'example.test'}));
 const accounts=[],roster=[],memberships=[];
 for(let i=0;i<count;i++){
  const n=String(i+1).padStart(4,'0'),companyId=i%2?'dian':'jie';
  const principalId=profile==='compact'?'p'+n:'synthetic-principal-'+n,employeeId=profile==='compact'?'e'+n:'synthetic-employee-'+n;
  accounts.push({principalId,email:(profile==='compact'?'u':'synthetic.employee.')+n+'@example.test',active:true});
  roster.push({companyId,employeeId,active:true});
  const roles=companyId==='jie'?(profile==='compact'?['staff']:['staff','accountant','artwork-editor','operations-manager']):(profile==='compact'?['dispatch-viewer']:['dispatch-editor','dispatch-viewer']);
  const grants=companyId==='jie'&&profile==='expanded'?['attendance.export.self','attendance.export.all']:[];
  memberships.push({companyId,principalId,employeeId,active:true,roles,grants});
 }
 return {companies,accounts,roster,memberships};
}
export function measureCapacity(count,profile,maxChars=40000){
 const initial=encodePermissionState(createInitialPermissionState(syntheticDirectory(count,profile)));
 let text=initial,held=false,writes=0,warningAt=initial.length>=maxChars*.8?0:null;
 const row={count,profile,maxChars,initialChars:initial.length,warningAt,accepted:0,finalChars:initial.length,stop:null,rejectedChars:null,rejectionReason:null,replayVerified:false};
 const store=createLockedPermissionStore({maxChars,readSession:()=>SESSION,now:()=>NOW,tryLock:()=>{assert.equal(held,false);held=true;return true;},releaseLock:()=>{assert.equal(held,true);held=false;},readText:()=>text,replaceText:next=>{assert.ok(held);assert.ok(next.length<=maxChars);text=next;writes++;return true;}});
 if(initial.length>maxChars){assert.equal(store.readCompany('jie').ok,false);row.stop='initial-over-capacity';row.rejectionReason='store-unavailable-or-invalid';return row;}
 let first;
 for(let i=0;i<1000;i++){
  const state=decodePermissionState(text),m=state.directory.memberships[i%count];
  const request={companyId:m.companyId,employeeId:m.employeeId,expectedRevision:state.revision,requestId:'capacity-'+String(i+1).padStart(8,'0'),active:!m.active,roles:m.roles,grants:m.grants};
  const before=text,result=store.saveMembership(request);
  if(!result.ok){
   assert.equal(text,before);assert.equal(writes,row.accepted);
   // 使用相同儲存模型計算未寫入的候選長度，確認確實是容量而非其他錯誤。
   let proposed;
   const projection=createPermissionStore({readSession:()=>SESSION,now:()=>NOW,readState:()=>decodePermissionState(before),compareAndSwap:(_,next)=>{proposed=encodePermissionState(next);return true;}});
   assert.ok(projection.saveMembership(request).ok);assert.ok(proposed.length>maxChars);assert.equal(result.reason,'snapshot-capacity');row.rejectionReason=result.reason;
   row.stop='snapshot-capacity';row.rejectedChars=proposed.length;break;
  }
  first??=request;row.accepted++;row.finalChars=text.length;
  if(row.warningAt===null&&text.length>=maxChars*.8)row.warningAt=row.accepted;
 }
 row.stop??='audit-limit';
 row.finalChars=text.length;assert.equal(decodePermissionState(text).audit.length,row.accepted);assert.equal(writes,row.accepted);assert.equal(held,false);
 if(first){const before=text;const replay=store.saveMembership(first);assert.deepEqual(replay,{ok:true,replayed:true,revision:1});assert.equal(text,before);assert.equal(writes,row.accepted);row.replayVerified=true;}
 return row;
}
export function capacityReport(){return {synthetic:true,unit:'UTF-16 code units',warningRatio:.8,scope:'local in-memory serialized snapshot, not Google Sheets measurement',scenarios:[5,20,50,100,200,500].flatMap(n=>['compact','expanded'].map(p=>measureCapacity(n,p)))};}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const report=capacityReport(),out='artifacts/permission-candidate';await mkdir(out,{recursive:true});await writeFile(out+'/permission-capacity.json',JSON.stringify(report,null,2)+'\n');console.log('PERMISSION CAPACITY '+JSON.stringify(report));
}
