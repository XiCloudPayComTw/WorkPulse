import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
import {permissionLabFixtureSource} from '../scripts/permission-storage-lab-fixture.mjs';
const source=readFileSync(new URL('../candidates/permissions/PermissionStorageLab.gs',import.meta.url),'utf8');
function setup({name='WorkPulse 權限儲存驗收（隔離）',tab='PermissionLab',marker='WORKPULSE_SYNTHETIC_STORAGE_LAB_V1',initial='',locked=true,failRead=false,extra=false}={}){
 let value=initial,writes=[],released=0,cleared=0,flushed=0;
 const cell={isBlank:()=>value==='',getValue:()=>failRead&&value!==''?'unexpected':value,getFormula:()=>'',setValue:v=>{value=v;writes.push(v.length);},clearContent:()=>{value='';cleared++;}};
 const sheet={getName:()=>tab,getRange:id=>id==='A1'?{getValue:()=>marker,getFormula:()=>''}:cell,getLastRow:()=>initial||extra?2:1,getLastColumn:()=>1};
 const book={getName:()=>name,getSheets:()=>[sheet]};
 const context=vm.createContext({SpreadsheetApp:{getActiveSpreadsheet:()=>book,flush:()=>flushed++},LockService:{getDocumentLock:()=>({tryLock:()=>locked,releaseLock:()=>released++})},console:{log(){}}});
 vm.runInContext(source,context);
 return {run:()=>context.runPermissionStorageLab(),stats:()=>({value,writes,released,cleared,flushed})};
}
test('合成文字三種容量寫入、讀回並清除，釋放文件鎖',()=>{
 const h=setup(),report=h.run();assert.equal(report.passed,true);assert.deepEqual(Array.from(report.samples,x=>x.chars),[1000,10000,40000]);
 assert.deepEqual(h.stats(),{value:'',writes:[1000,10000,40000],released:1,cleared:3,flushed:6});
});
test('錯誤工作簿名、分頁、標記或額外資料不得寫入',()=>{
 for(const options of [{name:'正式資料'},{tab:'其他'},{marker:'wrong'},{initial:'existing'},{extra:true}]){
  const h=setup(options);assert.throws(h.run);assert.equal(h.stats().writes.length,0);assert.equal(h.stats().cleared,0);
 }
});
test('未取得文件鎖時不得寫入或釋放他人鎖',()=>{
 const h=setup({locked:false});assert.throws(h.run,/未取得文件鎖/);assert.equal(h.stats().writes.length,0);assert.equal(h.stats().released,0);
});
test('讀回異常停止並保留合成資料，仍釋放鎖',()=>{
 const h=setup({failRead:true});assert.throws(h.run,/讀回不符/);assert.deepEqual(h.stats().writes,[1000]);assert.equal(h.stats().cleared,0);assert.equal(h.stats().released,1);
});

function setupV2({locked=true,failAt='',unexpectedAt=''}={}){
 const cells=new Map([['A1','WORKPULSE_SYNTHETIC_STORAGE_LAB_V2']]),writes=[],clears=[];
 let released=0,flushed=0;
 const range=id=>({getValue:()=>id===failAt&&writes.some(w=>w.id===id)?'unexpected':cells.get(id)??'',
  getFormula:()=>'',isBlank:()=>!cells.has(id),setValue:v=>{writes.push({id,v});cells.set(id,v);if(unexpectedAt&&id==='A3')cells.set(unexpectedAt,'unknown');},
  clearContent:()=>{clears.push(id);cells.delete(id);}});
 const sheet={getName:()=> 'PermissionLab',getRange:range,getLastRow:()=>Math.max(...[...cells.keys()].map(x=>Number(x.slice(1)))),getLastColumn:()=>[...cells.keys()].some(x=>x[0]==='B')?2:1};
 const context=vm.createContext({SpreadsheetApp:{getActiveSpreadsheet:()=>({getName:()=> 'WorkPulse 權限儲存驗收（隔離）',getSheets:()=>[sheet]}),flush:()=>flushed++},
  LockService:{getDocumentLock:()=>({tryLock:()=>locked,releaseLock:()=>released++})},console:{log(){}}});
 vm.runInContext(source,context);
 return {run:()=>context.runPermissionStorageLab(),cells,writes,clears,stats:()=>({released,flushed})};
}
test('V2 分區發布、前置暫存重試與回應遺失重送，區段不覆寫',()=>{
 const h=setupV2(),r=h.run();assert.equal(r.format,2);assert.equal(r.throughRevision,2);
 assert.equal(r.beforePublishRetry,true);assert.equal(r.afterPublishReplay,true);
 assert.deepEqual(Array.from(r.samples,x=>x.chars),[1000,40000]);
 assert.deepEqual(h.writes.map(w=>w.id),['A2','A3','B3','A2','A4','B4','A2']);
 assert.equal(h.cells.get('A2'),'WP_LAB_V2_BOUNDARY:2');
 assert.equal(h.cells.get('A4').length,40000);assert.equal(h.clears.length,0);
 assert.deepEqual(h.stats(),{released:1,flushed:7});
 assert.throws(h.run,/必須只有標記/);assert.equal(h.writes.length,7);
});
test('V2 暫存讀回失敗不發布、不清除且釋放鎖',()=>{
 const h=setupV2({failAt:'A4'});assert.throws(h.run,/寫入讀回不符/);
 assert.equal(h.cells.get('A2'),'WP_LAB_V2_BOUNDARY:1');assert.equal(h.clears.length,0);assert.equal(h.stats().released,1);
});
test('V2 未知暫存內容不得覆寫，鎖競爭不寫入',()=>{
 const h=setupV2({unexpectedAt:'B3'});assert.throws(h.run,/已有未知內容/);
 assert.equal(h.cells.get('B3'),'unknown');assert.equal(h.cells.get('A2'),'WP_LAB_V2_BOUNDARY:0');assert.equal(h.clears.length,0);
 const locked=setupV2({locked:false});assert.throws(locked.run,/未取得文件鎖/);assert.equal(locked.writes.length,0);
});

function setupV3({failAt='',badDigest=false}={}){
 const cells=new Map([['A1','WORKPULSE_SYNTHETIC_STORAGE_LAB_V3']]),writes=[];
 let released=0;
 const range=id=>({getValue:()=>id===failAt&&writes.includes(id)?'unexpected':cells.get(id)??'',
  getFormula:()=>'',isBlank:()=>!cells.has(id),setValue:v=>{writes.push(id);cells.set(id,v);}});
 const sheet={getName:()=> 'PermissionLab',getRange:range,getLastRow:()=>1,getLastColumn:()=>1};
 const context=vm.createContext({SpreadsheetApp:{getActiveSpreadsheet:()=>({getName:()=> 'WorkPulse 權限儲存驗收（隔離）',getSheets:()=>[sheet]}),flush(){}},
  LockService:{getDocumentLock:()=>({tryLock:()=>true,releaseLock:()=>released++})},
  Utilities:{DigestAlgorithm:{SHA_256:'SHA_256'},Charset:{UTF_8:'UTF_8'},
   computeDigest:(alg,text,charset)=>{assert.equal(alg,'SHA_256');assert.equal(charset,'UTF_8');return Array.from(createHash('sha256').update(badDigest?text+'x':text,'utf8').digest(),n=>n>127?n-256:n);}},
  console:{log(){}}});
 vm.runInContext(permissionLabFixtureSource()+source,context);
 return {run:()=>context.runPermissionStorageLab(),cells,writes,released:()=>released};
}
test('V3 使用真實候選分區格式及SHA256核對兩版，保留前一代且重送不再寫入',()=>{
 const h=setupV3(),r=h.run();
 assert.equal(r.labVersion,3);assert.equal(r.throughRevision,150);assert.equal(r.sha256Verified,true);
 assert.equal(h.cells.get('A2'),'WP_LAB_V3_REVISION:150');
 assert.equal(JSON.parse(h.cells.get('A3')).revision,0);assert.equal(JSON.parse(h.cells.get('B3')).revision,150);
 assert.ok(r.samples[1].parts>r.samples[0].parts);
 assert.equal(h.writes.filter(x=>x==='A2').length,3);
 assert.equal(h.writes.length,3+2+r.samples[0].parts+r.samples[1].parts);
 assert.equal(h.released(),1);
});
test('V3 暫存讀回不符保留前版；雜湊不符在任何寫入前拒絕',()=>{
 const h=setupV3({failAt:'B4'});assert.throws(h.run,/寫入讀回不符/);
 assert.equal(h.cells.get('A2'),'WP_LAB_V3_REVISION:0');assert.equal(h.released(),1);
 const bad=setupV3({badDigest:true});assert.throws(bad.run,/分區雜湊不符/);
 assert.equal(bad.writes.length,0);assert.equal(bad.released(),1);
});
