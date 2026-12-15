import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {createHmac,createHash,randomUUID} from 'node:crypto';
const code=await readFile('artifacts/fixed-person-dian-role-lab/Code.gs','utf8'),owner='owner@example.test',secret='D'.repeat(32);
const props={WP_FIXED_DIAN_LAB_ENABLED:'true',WP_FIXED_DIAN_LAB_OWNER:owner,WP_FIXED_DIAN_LAB_NAMESPACE:'b'.repeat(32),WP_FIXED_DIAN_LAB_ACCESS_MODE:'shared-code',WP_FIXED_DIAN_LAB_ACCESS_CODE:secret,WP_FIXED_DIAN_LAB_SIGNING_KEY:'K'.repeat(48),WORKPULSE_DIAN_FIXED_DEVICE_CANDIDATE_ENABLED:'true',WP_FIXED_DIAN_LAB_ROSTER:JSON.stringify([{id:'test-a',name:'測試點石成金',active:true}])};
let active='',locked=false,writes=0,lose=false;
const bookId='test-dian-brief-book',namespace='c'.repeat(32),data={LabGuard:[['workpulse:dian:dispatch:fixed-role:v1:'+namespace+':2026-12']],BriefDocuments:[['date','part','text']]},names=Object.keys(data);
const sheets=names.map((name,i)=>({getName:()=>name,getSheetId:()=>i,getLastRow:()=>data[name].length,getLastColumn:()=>data[name][0].length,getRange:(r,c,n,w)=>({getValues:()=>data[name].slice(r-1,r-1+n).map(x=>x.slice(c-1,c-1+w)),getFormulas:()=>Array.from({length:n},()=>Array(w).fill(''))})}));
const ctx=vm.createContext({SpreadsheetApp:{openById:id=>{assert.equal(id,bookId);return {getId:()=>id,getSheets:()=>sheets,getSheetByName:name=>sheets.find(x=>x.getName()===name)};}},Sheets:{Spreadsheets:{batchUpdate:(batch,id)=>{
 assert.equal(id,bookId);assert.ok(locked);const next=JSON.parse(JSON.stringify(data));
 for(const op of batch.requests){const a=op.appendCells||op.updateCells,n=names[op.appendCells?a.sheetId:a.start.sheetId],rows=a.rows.map(r=>r.values.map(c=>{assert.ok(!('formulaValue' in c.userEnteredValue));return c.userEnteredValue.stringValue??c.userEnteredValue.numberValue;}));assert.equal(n,'BriefDocuments');if(op.appendCells)next[n].push(...rows);else next[n][a.start.rowIndex]=rows[0];}
 Object.assign(data,next);writes++;if(lose)throw Error('lost response');
}}},PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]??null,getProperties:()=>({...props}),setProperty:(k,v)=>{assert.ok(locked);props[k]=v;}})},Session:{getActiveUser:()=>({getEmail:()=>active}),getEffectiveUser:()=>({getEmail:()=>owner})},Utilities:{getUuid:randomUUID,base64EncodeWebSafe:b=>Buffer.from(b).toString('base64url'),computeHmacSha256Signature:(v,k)=>createHmac('sha256',k).update(v).digest(),DigestAlgorithm:{SHA_256:'sha256'},Charset:{UTF_8:'utf8'},computeDigest:(_,v)=>Array.from(createHash('sha256').update(v).digest())},LockService:{getScriptLock:()=>({waitLock:()=>{assert.equal(locked,false);locked=true;},tryLock:()=>{if(locked)return false;locked=true;return true;},releaseLock:()=>{assert.ok(locked);locked=false;}})}});
vm.runInContext(code,ctx);
const grant=ctx.wpFixedLabUnlock(secret),p=ctx.wpFixedLabPair('test-a',grant.token);
assert.equal(ctx.wpFixedLabCheck(p.token).ok,false);
active=owner;let s=ctx.wpFixedLabRead();assert.ok(s.ok);assert.equal(s.memberships[0].companyId,'dian');
assert.ok(ctx.wpFixedLabApprove(p.deviceId,'test-a',s.scope).ok);
assert.equal(ctx.wpFixedLabSave({companyId:'jie',employeeId:'test-a',active:true,roles:['staff'],grants:[],expectedRevision:s.revision,requestId:'dian-role-invalid'},s.scope).ok,false);
assert.ok(ctx.wpFixedLabSave({companyId:'dian',employeeId:'test-a',active:true,roles:['dispatch-editor'],grants:[],expectedRevision:s.revision,requestId:'dian-role-valid'},s.scope).ok);
active='';assert.equal(ctx.wpFixedDeviceIdentity_(p.token).companyId,'dian');const r=ctx.wpFixedLabCheck(p.token);assert.equal(r.dispatchRead,true);assert.equal(r.dispatchWrite,true);
assert.equal(ctx.wpFixedRoleAuthorize_(p.token,{companyId:'jie',capability:'journal.read.self',targetEmployeeId:'test-a'}).allowed,false);
props.WP_FIXED_DIAN_LAB_DISPATCH_ENABLED='true';props.WP_FIXED_DIAN_LAB_DISPATCH_MONTH='2026-12';props.WP_FIXED_DIAN_LAB_DISPATCH_WRITES='true';
const ds=ctx.wpFixedDianDispatchStatus(p.token);assert.ok(ds.allowed&&ds.canWrite);
const input={draft:{date:'2026-12-15',duration:'full',location:'測試',tasks:[{work:'施工',people:'測試員工'}],note:''},expectedRevision:0,requestId:'dian-brief-request-01'};
assert.equal(ctx.wpFixedDianDispatchSave(p.token,ds.scope,input).revision,1);assert.equal(ctx.wpFixedDianDispatchSave(p.token,ds.scope,input).deduplicated,true);
assert.equal(ctx.wpFixedDianDispatchRead(p.token,ds.scope,input.draft.date).draft.location,'測試');
assert.throws(()=>ctx.wpFixedDianDispatchRead(p.token,ds.scope,'2026-11-15'));
// Verify storage mode migration is blocked if prior property documents exist.
Object.assign(props,{WP_FIXED_DIAN_LAB_DISPATCH_STORAGE:'sheet',WP_FIXED_DIAN_LAB_DISPATCH_BOOK:bookId,WP_FIXED_DIAN_LAB_DISPATCH_NAMESPACE:namespace});
assert.equal(ctx.wpFixedDianDispatchStatus(p.token).allowed,false);assert.equal(writes,0);
// Discard ONLY the synthetic fixture to start an independently empty sheet lab.
delete props['WP_FIXED_DIAN_LAB_BRIEF_V1:2026-12-15'];
const ss=ctx.wpFixedDianDispatchStatus(p.token);assert.ok(ss.allowed&&ss.canWrite);assert.notEqual(ss.scope,ds.scope);
assert.throws(()=>ctx.wpFixedDianDispatchRead(p.token,ds.scope,input.draft.date));
lose=true;assert.throws(()=>ctx.wpFixedDianDispatchSave(p.token,ss.scope,input));lose=false;
assert.equal(ctx.wpFixedDianDispatchSave(p.token,ss.scope,input).deduplicated,true);assert.equal(writes,1);
const second={...input,draft:{...input.draft,note:'第二版'},expectedRevision:1,requestId:'dian-sheet-request-02'};
assert.equal(ctx.wpFixedDianDispatchSave(p.token,ss.scope,second).revision,2);
assert.equal(ctx.wpFixedDianDispatchRead(p.token,ss.scope,input.draft.date).draft.note,'第二版');assert.equal(writes,2);
assert.throws(()=>ctx.wpFixedDianDispatchSave(p.token,ss.scope,{...second,draft:{...second.draft,note:'異動'}}));assert.equal(writes,2);
props.WP_FIXED_DIAN_LAB_DISPATCH_WRITES='false';assert.throws(()=>ctx.wpFixedDianDispatchSave(p.token,ss.scope,{...second,requestId:'dian-sheet-request-03',expectedRevision:2}));assert.equal(writes,2);
const mark=data.LabGuard[0][0];data.LabGuard[0][0]='wrong';assert.throws(()=>ctx.wpFixedDianDispatchRead(p.token,ss.scope,input.draft.date));data.LabGuard[0][0]=mark;
data.BriefDocuments.push([...data.BriefDocuments[1]]);assert.throws(()=>ctx.wpFixedDianDispatchRead(p.token,ss.scope,input.draft.date));data.BriefDocuments.pop();
active=owner;s=ctx.wpFixedLabRead();assert.ok(ctx.wpFixedLabRevoke(p.deviceId,'test-a',s.scope).ok);active='';assert.equal(ctx.wpFixedLabCheck(p.token).ok,false);assert.equal(locked,false);
console.log('Dian fixed-device and role isolated bundle passed');
