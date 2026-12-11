// GAS 候選轉接器測試：使用記憶體工作簿、帳號及互斥鎖替身，不接觸 Google Sheets。
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import * as server from '../src/features/artwork/service.js';
const source=readFileSync(new URL('../apps-script/artwork/ArtworkCandidate.gs',import.meta.url),'utf8');
// 模擬現有 GAS 身分驗證、停寫設定、獨立工作簿、鎖及回應遺失。
function harness(){
 let revokeOnLock=false,owner=true,paused=false,locked=false,failFlush=false,opened=0,unified=true,activeEmail='owner@example.test',effectiveEmail='owner@example.test';
 const employees=[{employeeId:'staff-a',email:'',role:'staff',active:true},{employeeId:'staff-b',email:'',role:'staff',active:false}];
 const rows=[['workpulse:jie:artwork:events:v1']];
 const props={WORKPULSE_ARTWORK_CANDIDATE_ENABLED:'true',WORKPULSE_ARTWORK_SHEET_ID:'isolated-artwork'};
 const sheet={getLastRow:()=>rows.length,getLastColumn:()=>1,
  getRange:(r,c,n,w)=>({getValues:()=>rows.slice(r-1,r-1+n).map(x=>x.slice(c-1,c-1+w))}),
  appendRow:row=>{assert.equal(locked,true);rows.push([...row]);}};
 const control={};const scope=vm.createContext({
  WorkPulseArtworkServer:server,wpUnified_:()=>unified,
  wpFieldMode_:()=> 'shared-code',wpSharedExecution_:()=>{if(!owner||effectiveEmail!=='owner@example.test')throw Error('身分驗證失敗');return {adminEmail:'owner@example.test',sheetId:'main-control',domain:'example.test'};},
  Session:{getActiveUser:()=>({getEmail:()=>activeEmail}),getEffectiveUser:()=>({getEmail:()=>effectiveEmail})},
  PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]})},
  wsBook_:()=>control,wpSheet_:(b,n)=>{assert.equal(b,control);assert.ok(['MonthIndex','Employees'].includes(n));return {name:n};},
  wpRows_:s=>s.name==='Employees'?employees:[{spreadsheetId:'month-file'}],wpFieldPause_:()=>paused?'2026-12-11T00:00:00Z':'',
  SpreadsheetApp:{openById:id=>{opened++;assert.equal(id,'isolated-artwork');return {getSheetByName:n=>n==='ArtworkEvents'?sheet:null};},
   flush:()=>{if(failFlush)throw Error('回應遺失');}},
  LockService:{getScriptLock:()=>({waitLock:()=>{assert.equal(locked,false);locked=true;if(revokeOnLock)employees[0].active=false;},releaseLock:()=>{assert.equal(locked,true);locked=false;}})}
 });
 vm.runInContext(source,scope);
 const context={companyId:'jie',actor:'forged'};
 const input={companyId:'jie',requestId:'test-request-0001',expectedRevision:0,command:{type:'store.add',id:'s',name:'=虛構測試店'}};
 return {scope,context,input,props,rows,employees,revokeOnLock:()=>{revokeOnLock=true;},identity:(a,e='owner@example.test')=>{activeEmail=a;effectiveEmail=e;},opened:()=>opened,locked:()=>locked,deny:()=>{owner=false;},pause:()=>{paused=true;},unify:v=>{unified=v;},fail:v=>{failFlush=v;}};
}
// 設定關閉、身分錯誤、控制表及月檔均不得開啟美工工作簿。
test('GAS 候選關閉與公司/工作簿隔離',()=>{
 const h=harness(),read=()=>h.scope.wpArtworkCandidateRead_(h.context);
 h.props.WORKPULSE_ARTWORK_CANDIDATE_ENABLED='false';assert.throws(read,/未啟用/);
 h.props.WORKPULSE_ARTWORK_CANDIDATE_ENABLED='true';
 h.props.WORKPULSE_ARTWORK_SHEET_ID='main-control';assert.throws(read,/獨立/);
 h.props.WORKPULSE_ARTWORK_SHEET_ID='month-file';assert.throws(read,/月檔/);
 h.props.WORKPULSE_ARTWORK_SHEET_ID='isolated-artwork';
 assert.throws(()=>h.scope.wpArtworkCandidateRead_({companyId:'dian'}),/未授權/);
 h.unify(false);assert.throws(read,/未授權/);h.unify(true);
 h.deny();assert.throws(read,/身分驗證/);
 assert.equal(h.opened(),0);assert.equal(h.rows.length,1);assert.equal(h.locked(),false);
});
// 伺服器提供稽核身分；公式樣式的店名仍封裝為 JSON，並保留原字串。
test('GAS 單格追加、伺服器稽核與停寫',()=>{
 const h=harness();const r=h.scope.wpArtworkCandidateExecute_(h.context,h.input);
 assert.equal(r.revision,1);assert.equal(r.state.stores[0].name,'=虛構測試店');
 assert.equal(h.rows.length,2);assert.equal(h.rows[1][0][0],'{');
 assert.equal(JSON.parse(h.rows[1][0]).actor,'owner@example.test');
 h.pause();assert.throws(()=>h.scope.wpArtworkCandidateExecute_(h.context,{...h.input,requestId:'test-request-0002',expectedRevision:1,command:{type:'store.add',id:'s2',name:'新店'}}),/維護中/);
 assert.equal(h.rows.length,2);assert.equal(h.locked(),false);
});
// 模擬 flush 後回應遺失，保留原請求才能確認原提交，避免重複交易。
test('GAS 回應遺失重送、損毀流水及鎖釋放',()=>{
 const h=harness();h.fail(true);
 assert.throws(()=>h.scope.wpArtworkCandidateExecute_(h.context,h.input),/回應遺失/);
 h.fail(false);assert.equal(h.scope.wpArtworkCandidateExecute_(h.context,h.input).deduplicated,true);
 assert.equal(h.rows.length,2);h.rows.push(['損毀資料']);
 assert.throws(()=>h.scope.wpArtworkCandidateRead_(h.context),/損毀/);
 assert.equal(h.locked(),false);
});
// 候選轉接器及服務不出現在正式建置入口，且函式名稱保留私有尾碼。
test('候選不進入正式發布及 RPC 白名單',()=>{
 for(const p of ['scripts/build-gas.mjs','scripts/build.mjs','src/app/main.js','src/app.js']){
  const text=readFileSync(new URL('../'+p,import.meta.url),'utf8');
  assert.doesNotMatch(text,/ArtworkCandidate|features\/artwork\/service|artwork-server-candidate/);
 }
 assert.ok([...source.matchAll(/^function\s+(\w+)\s*\(/gm)].every(m=>m[1].endsWith('_')));
});

// 員工通道必須額外開啟，且 Google 個人身分、明確綁定及在職狀態都正確。
test('潔而樂員工候選入口與稽核身分',()=>{
 const h=harness(),status=()=>h.scope.wpArtworkCandidateStatus_(h.context),read=()=>h.scope.wpArtworkCandidateRead_(h.context);
 h.identity('a@example.test');
 h.props.WORKPULSE_ARTWORK_MEMBER_BINDINGS=JSON.stringify([{employeeId:'staff-a',email:'a@example.test'},{employeeId:'staff-b',email:'b@example.test'}]);
 assert.equal(status().allowed,false);assert.throws(read,/未授權/);assert.equal(h.opened(),0);
 h.props.WORKPULSE_ARTWORK_EMPLOYEES_ENABLED='true';
 assert.equal(status().allowed,true);assert.equal(h.opened(),0);
 assert.deepEqual(Object.keys(status()).sort(),['activation','allowed','companyId']);
 const result=h.scope.wpArtworkCandidateCommit_(h.context,h.input);
 assert.equal(result.kind,'committed');assert.equal(JSON.parse(h.rows[1][0]).actor,'a@example.test');
 h.employees[0].active=false;assert.equal(status().allowed,false);assert.throws(read,/未授權/);
 assert.equal(h.rows.length,2);
});
// 共用存取碼與客戶端指定姓名不能提升權限；錯誤公司、停用、重複綁定均拒絕。
test('員工身分不可由選取姓名或共用碼偽造',()=>{
 const h=harness();h.props.WORKPULSE_ARTWORK_EMPLOYEES_ENABLED='true';
 const list=[{employeeId:'staff-a',email:'a@example.test'},{employeeId:'staff-b',email:'b@example.test'}];
 h.props.WORKPULSE_ARTWORK_MEMBER_BINDINGS=JSON.stringify(list);
 const check=(context=h.context)=>h.scope.wpArtworkCandidateStatus_(context).allowed;
 h.identity('');assert.equal(check({...h.context,token:'fake',employeeId:'staff-a',actor:'a@example.test'}),false);
 h.identity('b@example.test');assert.equal(check(),false);
 h.identity('other@external.test');assert.equal(check(),false);
 h.identity('a@example.test');assert.equal(check({companyId:'dian'}),false);
 h.props.WORKPULSE_ARTWORK_MEMBER_BINDINGS=JSON.stringify([...list,{employeeId:'staff-a',email:'duplicate@example.test'}]);assert.equal(check(),false);
 h.props.WORKPULSE_ARTWORK_MEMBER_BINDINGS='broken';assert.equal(check(),false);
 h.props.WORKPULSE_ARTWORK_MEMBER_BINDINGS=JSON.stringify(list);h.employees[0].email='different@example.test';assert.equal(check(),false);
 h.employees[0].email='';h.identity('a@example.test','other@example.test');assert.equal(check(),false);
 assert.equal(h.opened(),0);assert.equal(h.rows.length,1);
});

// 授權可能在等待交易鎖時被撤銷；鎖內重驗，不能開啟資料工作簿或提交交易。
test('等待鎖時撤銷員工權限，交易拒絕並釋放鎖',()=>{
 const h=harness();h.identity('a@example.test');
 h.props.WORKPULSE_ARTWORK_EMPLOYEES_ENABLED='true';
 h.props.WORKPULSE_ARTWORK_MEMBER_BINDINGS=JSON.stringify([{employeeId:'staff-a',email:'a@example.test'}]);
 assert.equal(h.scope.wpArtworkCandidateStatus_(h.context).allowed,true);
 h.revokeOnLock();
 assert.throws(()=>h.scope.wpArtworkCandidateCommit_(h.context,h.input),/未授權/);
 assert.equal(h.opened(),0);assert.equal(h.rows.length,1);assert.equal(h.locked(),false);
});
