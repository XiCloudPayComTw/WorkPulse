// 隔離 GAS 閘道與前端轉接器：使用虛構試算表、身分、SHA-256 和 RPC 替身。
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
import * as server from '../src/features/artwork/service.js';
import {createArtworkGasTransport} from '../src/features/artwork/gas-transport.js';
import {createArtworkSync} from '../src/features/artwork/sync.js';
const source=readFileSync(new URL('../apps-script/artwork/ArtworkIsolatedGateway.gs',import.meta.url),'utf8');
function harness(){
 const namespace='a'.repeat(32),owner='owner@example.test',rows=[['workpulse:jie:artwork:lab:v1:'+namespace]],props={WP_ARTWORK_LAB_ENABLED:'true',WP_ARTWORK_LAB_WRITES_ENABLED:'true',WP_ARTWORK_LAB_OWNER:owner,WP_ARTWORK_LAB_SHEET_ID:'lab',WP_ARTWORK_LAB_NAMESPACE:namespace};
 let active=owner,locked=false,lose=false,opened=0,formula=false;
 const sheet={getLastRow:()=>rows.length,getLastColumn:()=>1,getRange:(r,c,n,w)=>({getValues:()=>rows.slice(r-1,r-1+n),getFormulas:()=>Array.from({length:n},(_,i)=>[formula&&r+i===1?'=bad':''])}),appendRow:r=>{assert.equal(locked,true);rows.push(r);}};
 const scope=vm.createContext({WorkPulseArtworkServer:server,PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]})},Session:{getActiveUser:()=>({getEmail:()=>active}),getEffectiveUser:()=>({getEmail:()=>owner})},Utilities:{DigestAlgorithm:{SHA_256:'SHA_256'},Charset:{UTF_8:'UTF_8'},computeDigest:(a,s)=>Array.from(createHash('sha256').update(s).digest())},SpreadsheetApp:{openById:id=>{opened++;assert.equal(id,'lab');return {getSheets:()=>[sheet],getSheetByName:n=>n==='ArtworkLabEvents'?sheet:null};},flush:()=>{if(lose)throw Error('lost');}},LockService:{getScriptLock:()=>({waitLock:()=>{assert.equal(locked,false);locked=true;},releaseLock:()=>{locked=false;}})}});
 vm.runInContext(source,scope);
 const status=()=>scope.wpArtworkLabStatus(),read=s=>scope.wpArtworkLabRead(s),exec=(s,input)=>scope.wpArtworkLabExecute(s,input);
 return {props,rows,status,read,exec,active:v=>{active=v;},lose:v=>{lose=v;},formula:v=>{formula=v;},opened:()=>opened,locked:()=>locked};
}
const request=(id,rev=0,name='虛構店')=>({companyId:'jie',requestId:'lab-request-'+id,expectedRevision:rev,command:{type:'store.add',id,name}});
// 非持有者、原專案設定、錯誤範圍均在開啟工作簿前拒絕。
test('隔離閘道身份、原專案與範圍守衛',()=>{
 const h=harness();const scope=h.status().scope;assert.equal(h.opened(),0);
 h.active('staff@example.test');assert.throws(h.status,/未授權/);
 h.active('owner@example.test');h.props.WORKPULSE_SHEET_ID='main';assert.throws(h.status,/原網站/);delete h.props.WORKPULSE_SHEET_ID;
 assert.throws(()=>h.read('wrong'),/範圍/);assert.equal(h.opened(),0);
 h.rows[0][0]='workpulse:jie:artwork:events:v1';assert.throws(()=>h.read(scope),/專用/);
});
// 已提交重送先查歷史；只有確定不存在的請求才能回傳衝突或業務拒絕。
test('隔離閘道確認、明確拒絕及回應遺失',()=>{
 const h=harness(),scope=h.status().scope,r=request('one');assert.equal(h.read(scope).revision,0);
 h.lose(true);assert.throws(()=>h.exec(scope,r),/lost/);h.lose(false);
 const retry=h.exec(scope,r);assert.equal(retry.kind,'committed');assert.equal(retry.deduplicated,true);assert.equal(h.rows.length,2);
 const conflict=h.exec(scope,request('two'));assert.equal(conflict.kind,'rejected');assert.equal(conflict.code,'conflict');
 const invalid=h.exec(scope,request('two',1,''));assert.equal(invalid.code,'invalid');assert.equal(h.rows.length,2);
 h.props.WP_ARTWORK_LAB_WRITES_ENABLED='false';assert.throws(()=>h.exec(scope,request('three',1,'另一店')),/尚未啟用/);
 assert.equal(h.exec(scope,r).deduplicated,true);assert.equal(h.locked(),false);
 h.formula(true);assert.throws(()=>h.read(scope),/公式/);
});
// 轉接器只接受同一範圍，拒絕錯誤回應；連線失敗保留原請求。
test('GAS 轉接器範圍與同步安全重送',async()=>{
 const h=harness();let corrupt=false,lose=false,serial=0;
 const run={withSuccessHandler(ok){return {withFailureHandler(fail){const invoke=fn=>{try{const result=fn();if(lose){lose=false;fail();}else ok(corrupt?{...result,scope:'wrong'}:result);}catch(e){fail(e);}};return {wpArtworkLabStatus:()=>invoke(h.status),wpArtworkLabRead:s=>invoke(()=>h.read(s)),wpArtworkLabExecute:(s,i)=>invoke(()=>h.exec(s,i))};}};}};
 const transport=createArtworkGasTransport(run);await transport.connect();
 const c=createArtworkSync({transport,newRequestId:()=> 'sync-test-'+(++serial)+'000'});await c.refresh();
 lose=true;const pending=await c.submit(request('one').command);assert.equal(pending.status,'uncertain');assert.equal(h.rows.length,2);
 const result=await c.retry();assert.equal(result.status,'ready');assert.equal(h.rows.length,2);
 corrupt=true;assert.equal((await c.refresh()).status,'read-error');assert.equal(c.view().confirmed.revision,1);
});
// 請求超時只能視為未知；晚到回應不能改寫已結束的 Promise，且清理計時器。
test('GAS 逾時與晚到回應隔離',async()=>{
 let callback,timer,cleared=0;
 const run={withSuccessHandler(ok){callback=ok;return {withFailureHandler(){return {wpArtworkLabStatus(){}};}};}};
 const transport=createArtworkGasTransport(run,{schedule:fn=>{timer=fn;return 1;},cancel:()=>{cleared++;}});
 const p=transport.connect();timer();await assert.rejects(p,/未確認/);callback({companyId:'jie',mode:'isolated-lab',scope:'a'.repeat(64),writesEnabled:true});assert.equal(cleared,1);await assert.rejects(transport.read(),/尚未確認/);
});
