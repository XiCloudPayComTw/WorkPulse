import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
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
