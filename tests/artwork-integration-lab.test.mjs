// 真候選私有閘道與隔離公開入口：使用記憶體試算表替身，不接 Google。
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
import * as server from '../src/features/artwork/server-entry.js';
let adapter=readFileSync(new URL('../apps-script/artwork/ArtworkCandidate.gs',import.meta.url),'utf8');
const anchor="var book=SpreadsheetApp.openById(id),sheet=book.getSheetByName('ArtworkEvents');";
assert.equal(adapter.split(anchor).length,2);adapter=adapter.replace(anchor,anchor+'\n wpArtworkIntegrationLabValidateBook_(book,id);');
const source=adapter+'\n'+['ArtworkIntegrationCandidate.gs','ArtworkIntegrationLab.gs'].map(p=>readFileSync(new URL('../apps-script/artwork/'+p,import.meta.url),'utf8')).join('\n');
function harness(){
 const owner='owner@example.test',staff='staff@example.test',ns='a'.repeat(32);
 let active=staff,locked=false,lose=false,formula=false;
 const props={WP_ARTWORK_INTEGRATION_LAB_ENABLED:'true',WP_ARTWORK_LAB_OWNER:owner,WP_ARTWORK_LAB_DOMAIN:'example.test',WP_ARTWORK_LAB_CONTROL_ID:'control',WORKPULSE_ARTWORK_SHEET_ID:'art',WORKPULSE_ARTWORK_CANDIDATE_ENABLED:'true',WORKPULSE_ARTWORK_EMPLOYEES_ENABLED:'true',WORKPULSE_ARTWORK_INTEGRATION_ENABLED:'true',WORKPULSE_ARTWORK_INTEGRATION_WRITES_ENABLED:'true',WORKPULSE_ARTWORK_INTEGRATION_NAMESPACE:ns,WORKPULSE_ARTWORK_MEMBER_BINDINGS:JSON.stringify([{employeeId:'s',email:staff}]),WORKPULSE_ARTWORK_INTEGRATION_GRANTS:JSON.stringify([{email:staff,read:true,write:false}])};
 const employees=[['employeeId','email','role','active'],['s',staff,'staff',true]],events=[['workpulse:jie:artwork:events:v1']],guard=[['workpulse:jie:artwork:integration-events:v1:'+ns]];
 function sheet(name,rows){return {getName:()=>name,getLastRow:()=>rows.length,getLastColumn:()=>rows[0].length,getRange:(r,c,n,w)=>({getValues:()=>rows.slice(r-1,r-1+n).map(x=>x.slice(c-1,c-1+w)),getFormulas:()=>Array.from({length:n},()=>Array(w).fill(formula&&name==='ArtworkEvents'?'=bad':''))}),appendRow:r=>{assert.equal(locked,true);assert.equal(name,'ArtworkEvents');rows.push(r);}};}
 function book(sheets){return {getSheets:()=>sheets,getSheetByName:n=>sheets.find(s=>s.getName()===n)};}
 const books={control:book([sheet('LabGuard',[['workpulse:jie:artwork:integration-control:v1:'+ns]]),sheet('Employees',employees),sheet('MonthIndex',[['spreadsheetId']])]),art:book([sheet('LabGuard',guard),sheet('ArtworkEvents',events)])};
 const ctx=vm.createContext({WorkPulseArtworkServer:server,Session:{getActiveUser:()=>({getEmail:()=>active}),getEffectiveUser:()=>({getEmail:()=>owner})},PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]})},Utilities:{DigestAlgorithm:{SHA_256:'SHA_256'},Charset:{UTF_8:'UTF_8'},computeDigest:(_,s)=>Array.from(createHash('sha256').update(s).digest())},SpreadsheetApp:{openById:id=>{if(!books[id])throw Error('非核定工作簿');return books[id];},flush:()=>{if(lose)throw Error('lost');}},LockService:{getScriptLock:()=>({waitLock:()=>{assert.equal(locked,false);locked=true;},releaseLock:()=>{locked=false;}})}});
 vm.runInContext(source,ctx);
 return {props,employees,events,guard,actor:v=>{active=v;},formula:v=>{formula=v;},lose:v=>{lose=v;},grant:(read,write)=>{props.WORKPULSE_ARTWORK_INTEGRATION_GRANTS=JSON.stringify([{email:staff,read,write}]);},status:()=>ctx.wpArtworkLabStatus(),read:s=>ctx.wpArtworkLabRead(s),execute:(s,i)=>ctx.wpArtworkLabExecute(s,i),locked:()=>locked};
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
