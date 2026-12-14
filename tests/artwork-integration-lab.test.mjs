// 真候選私有閘道與隔離公開入口：使用記憶體試算表替身，不接 Google。
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
import * as server from '../src/features/artwork/server-entry.js';
import * as permission from '../candidates/permissions/artwork-access.mjs';
let adapter=readFileSync(new URL('../apps-script/artwork/ArtworkCandidate.gs',import.meta.url),'utf8');
const anchor="var book=SpreadsheetApp.openById(id),sheet=book.getSheetByName('ArtworkEvents');";
assert.equal(adapter.split(anchor).length,2);adapter=adapter.replace(anchor,anchor+'\n wpArtworkIntegrationLabValidateBook_(book,id);');
const accessAnchor='var access=wpArtworkIntegrationAccess_(identity,cfg,props);';
const rawIntegration=readFileSync(new URL('../apps-script/artwork/ArtworkIntegrationCandidate.gs',import.meta.url),'utf8');
assert.equal(rawIntegration.split(accessAnchor).length,2);
const source=adapter+'\n'+rawIntegration.replace(accessAnchor,'var access=wpArtworkIntegrationLabAccess_(identity,cfg,props);')+'\n'+readFileSync(new URL('../apps-script/artwork/ArtworkIntegrationLab.gs',import.meta.url),'utf8');
function harness(roleMode=false){
 const owner='owner@example.test',staff='staff@example.test',ns='a'.repeat(32);
 let active=staff,locked=false,lose=false,formula=false,roleFormula=false,onLock=null,permissionWrites=0;
 const props={WP_ARTWORK_INTEGRATION_LAB_ENABLED:'true',WP_ARTWORK_LAB_OWNER:owner,WP_ARTWORK_LAB_DOMAIN:'example.test',WP_ARTWORK_LAB_CONTROL_ID:'control',WORKPULSE_ARTWORK_SHEET_ID:'art',WORKPULSE_ARTWORK_CANDIDATE_ENABLED:'true',WORKPULSE_ARTWORK_EMPLOYEES_ENABLED:'true',WORKPULSE_ARTWORK_INTEGRATION_ENABLED:'true',WORKPULSE_ARTWORK_INTEGRATION_WRITES_ENABLED:'true',WORKPULSE_ARTWORK_INTEGRATION_NAMESPACE:ns,WORKPULSE_ARTWORK_MEMBER_BINDINGS:JSON.stringify([{employeeId:'s',email:staff}]),WORKPULSE_ARTWORK_INTEGRATION_GRANTS:JSON.stringify([{email:staff,read:true,write:false}])};
 const employees=[['employeeId','email','role','active'],['s',staff,'staff',true]],events=[['workpulse:jie:artwork:events:v1']],guard=[['workpulse:jie:artwork:integration-events:v1:'+ns]];
 function sheet(name,rows){return {getName:()=>name,getLastRow:()=>rows.length,getLastColumn:()=>rows[0].length,getRange:(r,c,n,w)=>({getValues:()=>rows.slice(r-1,r-1+n).map(x=>x.slice(c-1,c-1+w)),getFormulas:()=>Array.from({length:n},()=>Array(w).fill((formula&&name==='ArtworkEvents'||roleFormula&&name==='PermissionDirectory')?'=bad':'')),setValue:v=>{assert.equal(locked,true);assert.equal(name,'PermissionDirectory');assert.equal(r,2);rows[1][0]=v;permissionWrites++;}}),appendRow:r=>{assert.equal(locked,true);assert.equal(name,'ArtworkEvents');rows.push(r);}};}
 function book(sheets){return {getSheets:()=>sheets,getSheetByName:n=>sheets.find(s=>s.getName()===n)};}
 const directory={companies:[{companyId:'jie',ownerEmail:owner,allowedDomain:'example.test'}],accounts:[{principalId:'p',email:staff,active:true}],roster:[{companyId:'jie',employeeId:'s',active:true}],memberships:[{companyId:'jie',principalId:'p',employeeId:'s',active:true,roles:['staff','artwork-editor'],grants:[]}]};
 const stateMode=roleMode==='state';
 const roleRows=[['workpulse:jie:permission-directory:'+(stateMode?'v2':'v1')+':'+ns],[JSON.stringify(stateMode?{schema:1,revision:0,directory,audit:[]}:directory)]];
 const controlSheets=[sheet('LabGuard',[['workpulse:jie:artwork:integration-control:v1:'+ns]]),sheet('Employees',employees),sheet('MonthIndex',[['spreadsheetId']])];
 if(roleMode){props.WP_ARTWORK_LAB_AUTH_MODE=stateMode?'roles-state':'roles';controlSheets.push(sheet('PermissionDirectory',roleRows));}
 const books={control:book(controlSheets),art:book([sheet('LabGuard',guard),sheet('ArtworkEvents',events)])};
 const ctx=vm.createContext({WorkPulseArtworkServer:server,WorkPulseArtworkPermission:permission,Session:{getActiveUser:()=>({getEmail:()=>active}),getEffectiveUser:()=>({getEmail:()=>owner})},PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]})},Utilities:{DigestAlgorithm:{SHA_256:'SHA_256'},Charset:{UTF_8:'UTF_8'},computeDigest:(_,s)=>Array.from(createHash('sha256').update(s).digest())},SpreadsheetApp:{openById:id=>{if(!books[id])throw Error('非核定工作簿');return books[id];},flush:()=>{if(lose)throw Error('lost');}},LockService:{getScriptLock:()=>({waitLock:()=>{assert.equal(locked,false);locked=true;if(onLock)onLock();},tryLock:()=>{if(locked)return false;locked=true;if(onLock)onLock();return true;},releaseLock:()=>{locked=false;}})}});
 vm.runInContext(source,ctx);
 return {props,employees,events,guard,roleRows,permissionWrites:()=>permissionWrites,permissionRead:()=>ctx.wpArtworkLabPermissionRead(),permissionSave:(input,scope)=>ctx.wpArtworkLabPermissionSave(input,scope??ctx.wpArtworkLabPermissionRead().scope),roleFormula:v=>{roleFormula=v;},onLock:fn=>{onLock=fn;},directory:fn=>{fn(directory);roleRows[1][0]=JSON.stringify(directory);},actor:v=>{active=v;},formula:v=>{formula=v;},lose:v=>{lose=v;},grant:(read,write)=>{props.WORKPULSE_ARTWORK_INTEGRATION_GRANTS=JSON.stringify([{email:staff,read,write}]);},status:()=>ctx.wpArtworkLabStatus(),read:s=>ctx.wpArtworkLabRead(s),execute:(s,i)=>ctx.wpArtworkLabExecute(s,i),locked:()=>locked};
}
const request=(id,rev=0)=>({companyId:'jie',requestId:'integration-lab-'+id,expectedRevision:rev,command:{type:'store.add',id,name:'虛構店'+id}});
// 同一六頁 RPC 契約可供員工讀寫；降權時仍可核對已提交原請求。
test('隔離員工讀寫及降權後重送',()=>{
 const h=harness(),s=h.status();assert.equal(s.mode,'isolated-lab');assert.equal(s.writesEnabled,false);assert.equal(h.read(s.scope).revision,0);
 assert.throws(()=>h.execute(s.scope,request('a')),/寫入未授權/);h.grant(true,true);h.lose(true);
 assert.throws(()=>h.execute(s.scope,request('a')),/lost/);h.lose(false);h.grant(true,false);
 assert.equal(h.execute(s.scope,request('a')).deduplicated,true);assert.equal(h.events.length,2);
 assert.throws(()=>h.execute(s.scope,request('b',1)),/寫入未授權/);assert.equal(h.locked(),false);
 h.employees[1][3]=false;assert.throws(h.status,/未授權/);
});
// 禁止原專案、非專用標記及公式；不准跨帳號使用日誌範圍。
test('隔離資源與帳號範圍守衛',()=>{
 const h=harness(),s=h.status();h.actor('owner@example.test');assert.notEqual(h.status().scope,s.scope);assert.throws(()=>h.read(s.scope),/範圍/);
 h.actor('staff@example.test');h.props.WORKPULSE_SHEET_ID='production';assert.throws(h.status,/原網站/);delete h.props.WORKPULSE_SHEET_ID;
 h.guard[0][0]='wrong';assert.throws(()=>h.read(s.scope),/標記/);h.guard[0][0]='workpulse:jie:artwork:integration-events:v1:'+'a'.repeat(32);
 h.formula(true);assert.throws(()=>h.read(s.scope),/公式/);assert.equal(h.events.length,1);assert.equal(h.locked(),false);
});

test('角色模式由同一政策取得讀寫，降權後僅原請求可確認',()=>{
 const h=harness(true),s=h.status();assert.equal(s.writesEnabled,true);
 // 舊授權唯讀不限制角色模式，亦不作失敗後的退回授權。
 h.lose(true);assert.throws(()=>h.execute(s.scope,request('r')),/lost/);h.lose(false);
 h.directory(d=>d.memberships[0].roles=['staff','artwork-viewer']);
 assert.equal(h.status().writesEnabled,false);assert.equal(h.execute(s.scope,request('r')).deduplicated,true);
 assert.throws(()=>h.execute(s.scope,request('n',1)),/寫入未授權/);
 h.grant(true,true);h.directory(d=>d.memberships[0].roles=['staff']);
 assert.throws(h.status,/未授權/);assert.equal(h.events.length,2);
});
test('角色目錄須匹配舊員工綁定，拒絕公式、停用與不明模式',()=>{
 const h=harness(true);h.roleFormula(true);assert.throws(h.status,/未授權/);h.roleFormula(false);
 h.directory(d=>{d.roster[0].employeeId='other';d.memberships[0].employeeId='other';});assert.throws(h.status,/未授權/);
 h.directory(d=>{d.roster[0].employeeId='s';d.memberships[0].employeeId='s';d.accounts[0].active=false;});assert.throws(h.status,/未授權/);
 h.directory(d=>d.accounts[0].active=true);h.employees[1][3]=false;assert.throws(h.status,/未授權/);
 h.employees[1][3]=true;h.props.WP_ARTWORK_LAB_AUTH_MODE='unknown';assert.throws(h.status,/模式/);
 assert.equal(h.events.length,1);
});
test('角色模式鎖內撤權不得寫入，持有者仍受全域停寫',()=>{
 const h=harness(true),s=h.status();h.onLock(()=>h.directory(d=>d.memberships[0].active=false));
 assert.throws(()=>h.execute(s.scope,request('x')),/尚未授權/);assert.equal(h.events.length,1);assert.equal(h.locked(),false);
 h.onLock(null);h.actor('owner@example.test');h.props.WORKPULSE_ARTWORK_INTEGRATION_WRITES_ENABLED='false';
 assert.equal(h.status().writesEnabled,false);
});

const permissionRequest=(roles=['staff','artwork-viewer'],revision=0,id='permission-lab-0001')=>({companyId:'jie',employeeId:'s',expectedRevision:revision,requestId:id,active:true,roles,grants:[]});
test('版本目錄持有者保存、稽核及衝突，員工直接 RPC 不可提權',()=>{
 const h=harness('state'),s=h.status();assert.equal(s.writesEnabled,true);
 assert.equal(h.permissionRead().ok,false);assert.equal(h.permissionSave(permissionRequest()).ok,false);
 assert.equal(h.permissionWrites(),0);h.actor('owner@example.test');
 assert.equal(h.permissionRead().revision,0);
 assert.equal(h.permissionSave(permissionRequest()).ok,true);
 const state=h.permissionRead();assert.equal(state.revision,1);assert.equal(state.audit.length,1);
 assert.equal(h.permissionSave(permissionRequest(['staff','artwork-editor'],0,'permission-lab-0002')).reason,'revision-conflict');
 assert.equal(h.permissionWrites(),1);h.actor('staff@example.test');
 assert.equal(h.status().writesEnabled,false);assert.throws(()=>h.execute(s.scope,request('state')),/寫入未授權/);
});
test('版本目錄保存回應遺失可唯讀重送，跨公司及錯誤標記拒絕',()=>{
 const h=harness('state');h.actor('owner@example.test');
 h.lose(true);assert.equal(h.permissionSave(permissionRequest()).reason,'commit-unknown');h.lose(false);
 assert.equal(h.permissionSave(permissionRequest()).replayed,true);assert.equal(h.permissionWrites(),1);
 assert.equal(h.permissionSave({...permissionRequest(),companyId:'dian'}).reason,'request-invalid');
 h.roleRows[0][0]='wrong';assert.equal(h.permissionRead().ok,false);
 assert.equal(h.permissionSave(permissionRequest(['staff'],1,'permission-lab-0003')).ok,false);
 assert.equal(h.permissionWrites(),1);assert.equal(h.locked(),false);
});

test('權限頁面保存必須綁定讀取範圍，舊範圍不得寫入',()=>{
 const h=harness('state');h.actor('owner@example.test');
 const r=h.permissionRead();assert.match(r.scope,/^[a-f0-9]{64}$/);
 assert.equal(h.permissionSave(permissionRequest(),'wrong').ok,false);
 h.props.WORKPULSE_ARTWORK_INTEGRATION_NAMESPACE='b'.repeat(32);
 assert.equal(h.permissionSave(permissionRequest(),r.scope).ok,false);
 assert.equal(h.permissionWrites(),0);
});
