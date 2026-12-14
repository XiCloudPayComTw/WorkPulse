// 私有整合前置閘道：真交易核心、虛構名冊與工作簿替身，不連 Google。
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
import * as server from '../src/features/artwork/server-entry.js';
const source=['ArtworkCandidate.gs','ArtworkIntegrationCandidate.gs'].map(p=>readFileSync(new URL('../apps-script/artwork/'+p,import.meta.url),'utf8')).join('\n');
function harness(){
 const owner='owner@example.test',staff='staff@example.test',employees=[{employeeId:'s',email:staff,role:'staff',active:true}];
 const props={WORKPULSE_ARTWORK_CANDIDATE_ENABLED:'true',WORKPULSE_ARTWORK_EMPLOYEES_ENABLED:'true',WORKPULSE_ARTWORK_MEMBER_BINDINGS:JSON.stringify([{employeeId:'s',email:staff}]),WORKPULSE_ARTWORK_SHEET_ID:'lab',WORKPULSE_ARTWORK_INTEGRATION_ENABLED:'true',WORKPULSE_ARTWORK_INTEGRATION_WRITES_ENABLED:'true',WORKPULSE_ARTWORK_INTEGRATION_NAMESPACE:'a'.repeat(32),WORKPULSE_ARTWORK_INTEGRATION_GRANTS:JSON.stringify([{email:staff,read:true,write:false}])};
 let active=staff,locked=false,opened=0,lose=false,onLock=null,paused=false,onPause=null;
 const rows=[['workpulse:jie:artwork:events:v1']],control={},cfg={sheetId:'control',adminEmail:owner,domain:'example.test'};
 const sheet={getLastRow:()=>rows.length,getLastColumn:()=>1,getRange:(r,c,n,w)=>({getValues:()=>rows.slice(r-1,r-1+n).map(x=>x.slice(c-1,c-1+w))}),appendRow:r=>{assert.equal(locked,true);rows.push(r);}};
 const ctx=vm.createContext({WorkPulseArtworkServer:server,wpUnified_:()=>true,wpFieldMode_:()=> 'shared-code',wpSharedExecution_:()=>cfg,Session:{getActiveUser:()=>({getEmail:()=>active}),getEffectiveUser:()=>({getEmail:()=>owner})},PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]})},wsBook_:()=>control,wpSheet_:(_,name)=>name,wpRows_:n=>n==='Employees'?employees:[{spreadsheetId:'month'}],
 wpFieldPause_:()=>{if(onPause)onPause();return paused?'paused':'';},Utilities:{DigestAlgorithm:{SHA_256:'SHA_256'},Charset:{UTF_8:'UTF_8'},computeDigest:(_,s)=>Array.from(createHash('sha256').update(s).digest())},SpreadsheetApp:{openById:id=>{opened++;assert.equal(id,'lab');return {getSheetByName:n=>n==='ArtworkEvents'?sheet:null};},flush:()=>{if(lose)throw Error('回應遺失');}},LockService:{getScriptLock:()=>({waitLock:()=>{assert.equal(locked,false);locked=true;if(onLock)onLock();},releaseLock:()=>{locked=false;}})}});
 vm.runInContext(source,ctx);
 const grant=(read,write)=>{props.WORKPULSE_ARTWORK_INTEGRATION_GRANTS=JSON.stringify([{email:staff,read,write}]);};
 return {props,rows,employees,grant,status:(company='jie')=>ctx.wpArtworkIntegrationStatus_(company),read:s=>ctx.wpArtworkIntegrationRead_('jie',s),execute:(s,input)=>ctx.wpArtworkIntegrationExecute_('jie',s,input),actor:v=>{active=v;},lose:v=>{lose=v;},onLock:fn=>{onLock=fn;},onPause:fn=>{onPause=fn;},pause:v=>{paused=v;},opened:()=>opened,locked:()=>locked};
}
// 每筆新店名稱不同，避免先被業務規則拒絕而未真正測到寫入授權。
const request=(id,rev=0)=>({companyId:'jie',requestId:'integration-'+id,expectedRevision:rev,command:{type:'store.add',id,name:'虛構店'+id}});
test('美工整合預設拒絕與讀寫分離',()=>{
 const h=harness(),s=h.status();assert.equal(s.allowed,true);assert.equal(s.writesEnabled,false);assert.equal(h.opened(),0);
 assert.equal(h.status('dian').allowed,false);assert.equal(h.read(s.scope).revision,0);
 assert.throws(()=>h.execute(s.scope,request('one')),/寫入未授權/);assert.equal(h.rows.length,1);
 h.grant(false,true);assert.equal(h.status().allowed,false);
 h.grant(true,true);assert.equal(h.status().writesEnabled,true);
 h.props.WORKPULSE_ARTWORK_INTEGRATION_ENABLED='false';assert.equal(h.status().allowed,false);
 assert.throws(()=>h.read(s.scope),/尚未授權/);assert.equal(h.locked(),false);
});
// 既有提交可以核對；降權後的新操作不能追加。
test('降權後原請求確認與明確拒絕',()=>{
 const h=harness();h.grant(true,true);const s=h.status().scope,r=request('one');
 h.lose(true);assert.throws(()=>h.execute(s,r),/回應遺失/);h.lose(false);h.grant(true,false);
 const result=h.execute(s,r);assert.equal(result.deduplicated,true);assert.equal(result.kind,'committed');assert.equal(h.rows.length,2);
 assert.throws(()=>h.execute(s,request('two',1)),/寫入未授權/);
 const conflict=h.execute(s,request('three'));assert.equal(conflict.kind,'rejected');assert.equal(conflict.code,'conflict');
 assert.equal(JSON.parse(h.rows[1][0]).actor,'staff@example.test');assert.equal(h.locked(),false);
});
// 不同帳號、世代與撤權不可沿用舊範圍；最後一刻換工作簿也必須拒絕。
test('整合範圍與鎖內撤權',()=>{
 const h=harness();h.grant(true,true);const s=h.status().scope;
 h.actor('owner@example.test');assert.notEqual(h.status().scope,s);assert.throws(()=>h.read(s),/範圍/);assert.equal(h.opened(),0);
 h.actor('staff@example.test');h.props.WORKPULSE_ARTWORK_INTEGRATION_NAMESPACE='b'.repeat(32);assert.throws(()=>h.read(s),/範圍/);
 h.props.WORKPULSE_ARTWORK_INTEGRATION_NAMESPACE='a'.repeat(32);
 h.onLock(()=>{h.employees[0].active=false;});assert.throws(()=>h.execute(s,request('one')),/尚未授權/);assert.equal(h.opened(),0);
 h.onLock(null);h.employees[0].active=true;h.onPause(()=>{h.props.WORKPULSE_ARTWORK_SHEET_ID='other';});
 assert.throws(()=>h.execute(s,request('one')),/範圍/);assert.equal(h.rows.length,1);assert.equal(h.locked(),false);
});
// 共用碼、重複設定及無綁定不能取得能力；持有者也受全域停寫開關限制。
test('整合授權拒絕無身分與重複設定',()=>{
 const h=harness();h.actor('');assert.equal(h.status().allowed,false);h.actor('staff@example.test');
 h.props.WORKPULSE_ARTWORK_INTEGRATION_GRANTS=JSON.stringify([{email:'staff@example.test',read:true,write:true},{email:'staff@example.test',read:true,write:false}]);assert.equal(h.status().allowed,false);
 h.grant(true,true);h.props.WORKPULSE_ARTWORK_MEMBER_BINDINGS='[]';assert.equal(h.status().allowed,false);
 assert.equal(h.opened(),0);
 h.actor('owner@example.test');h.props.WORKPULSE_ARTWORK_INTEGRATION_WRITES_ENABLED='false';const s=h.status();
 assert.equal(s.allowed,true);assert.equal(s.writesEnabled,false);assert.throws(()=>h.execute(s.scope,request('owner')),/寫入未授權/);
 assert.equal(h.rows.length,1);assert.equal(h.locked(),false);
});
