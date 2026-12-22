// 模擬伺服器測試：每次交易皆持鎖、授權、版本及完整流水驗證。
import test from 'node:test';
import assert from 'node:assert/strict';
import {createArtworkService,replayArtworkEvents} from '../src/features/artwork/service.js';
import {replayInventory} from '../src/features/artwork/inventory.js';
function harness(){
 let locked=false,events=[],seq=0,allowed=true,failAfter=false;
 const context={companyId:'jie',actor:'owner'};
 const service=createArtworkService({
  authorize:c=>{if(!allowed||c.companyId!=='jie'||c.actor!=='owner')throw Error('未授權');return c.actor;},
  withLock:fn=>{assert.equal(locked,false);locked=true;try{return fn();}finally{locked=false;}},
  readEvents:()=>{assert.equal(locked,true);return JSON.parse(JSON.stringify(events));},
  appendEvent:e=>{assert.equal(locked,true);events.push(JSON.parse(JSON.stringify(e)));if(failAfter)throw Error('回應遺失');},
  now:()=> '2026-12-11T00:00:00.000Z'
 });
 const request=(command,expectedRevision=events.length)=>({companyId:'jie',requestId:'request-test-'+(++seq),expectedRevision,command});
 const exec=command=>service.execute(context,request(command));
 return {service,context,events,request,exec,deny:()=>{allowed=false;},lose:()=>{failAfter=true;},restore:()=>{failAfter=false;}};
}
function seed(h){
 h.exec({type:'store.add',id:'s',name:'示範店'});
 h.exec({type:'template.add',id:'t',title:'圖貼',category:'門面'});
 h.exec({type:'product.add',id:'p',sku:'SKU',familyId:'t',name:'圖貼',unit:'張',specification:'A4',version:'1'});
 h.exec({type:'batch.add',id:'b',productId:'p',date:'2026-12-01',planned:20,printed:20});
 h.exec({type:'stock.move',id:'in',kind:'receipt',batchId:'b',productId:'p',date:'2026-12-02',quantity:10});
}
// 兩個用戶端使用同版本時，第二個請求拒絕，不會超發。
test('並行版本防護與庫存守恆',()=>{
 const h=harness();seed(h);const a=h.request({type:'stock.move',id:'a',productId:'p',storeId:'s',date:'2026-12-03',kind:'issue',quantity:8});
 const b=h.request({...a.command,id:'b-out'});
 h.service.execute(h.context,a);assert.throws(()=>h.service.execute(h.context,b),/CONFLICT/);
 assert.throws(()=>h.exec(b.command),/negative stock/);
 assert.equal(replayInventory(h.service.read(h.context).state).stock.get('p'),2);
 assert.equal(h.events.length,6);
});
// 同一請求回應遺失後，重送能讀回原提交版本及目前最新狀態。
test('回應遺失、跨後續交易的冪等重送及變造拒絕',()=>{
 const h=harness(),req=h.request({type:'store.add',id:'s',name:'示範店'});
 h.lose();assert.throws(()=>h.service.execute(h.context,req),/回應遺失/);h.restore();
 h.exec({type:'template.add',id:'t',title:'圖貼',category:'門面'});
 const retry=h.service.execute(h.context,req);assert.equal(retry.deduplicated,true);assert.equal(retry.committedRevision,1);assert.equal(retry.revision,2);assert.equal(h.events.length,2);
 assert.throws(()=>h.service.execute(h.context,{...req,command:{...req.command,name:'不同'}}),/重複使用/);
});
// 授權失敗、跨公司、非法欄位與外鍵錯誤不產生任何流水。
test('公司授權與客戶端稽核欄位不可偽造',()=>{
 const h=harness();assert.throws(()=>h.service.read({...h.context,companyId:'dian'}),/未授權/);
 assert.throws(()=>h.exec({type:'store.add',id:'s',name:'店',actor:'fake'}),/未允許/);
 assert.throws(()=>h.exec({type:'project.add',id:'p',storeId:'missing',title:'案',date:'2026-12-01'}),/找不到/);
 h.deny();assert.throws(()=>h.service.read(h.context),/未授權/);assert.equal(h.events.length,0);
});
// 任務快照與印刷庫存分離；批次不能修訂到低於已點收。
test('案件命令與印刷修訂均由同一流水重播',()=>{
 const h=harness();seed(h);
 h.exec({type:'project.add',id:'case',storeId:'s',title:'新案',date:'2026-12-01'});
 h.exec({type:'task.add',projectId:'case',revision:0,id:'task',templateId:'t'});
 const r=h.exec({type:'task.complete',projectId:'case',revision:1,id:'task',done:true});
 assert.equal(r.state.projects[0].tasks[0].done,true);
 assert.equal(replayInventory(r.state).stock.get('p'),10);
 assert.throws(()=>h.exec({type:'batch.printed',id:'b',printed:9}),/exceeds/);
 assert.throws(()=>h.exec({type:'task.remove',projectId:'case',revision:0,id:'task'}),/revision conflict/);
 assert.equal(replayArtworkEvents(h.events).revision,8);
 assert.throws(()=>replayArtworkEvents(h.events.slice(1)),/損毀/);
});

test('receipt inspection is read-only and binds exact canonical command, actor and revision',()=>{
 const h=harness(),req=h.request({type:'store.add',id:'receipt-store',name:'測試'});
 assert.deepEqual(h.service.inspect(h.context,req),{requestId:req.requestId,state:'uncommitted',revision:0,committedRevision:null});
 assert.equal(h.events.length,0);
 h.service.execute(h.context,req);
 assert.deepEqual(h.service.inspect(h.context,req),{requestId:req.requestId,state:'committed',revision:1,committedRevision:1});
 assert.throws(()=>h.service.inspect(h.context,{...req,command:{...req.command,name:'變造'}}),/重複使用/);
 assert.throws(()=>h.service.inspect(h.context,h.request({type:'store.add',id:'future',name:'未來'},9)),/版本倒退/);
 h.deny();assert.throws(()=>h.service.inspect(h.context,req),/未授權/);
 assert.equal(h.events.length,1);
});

test('公司目錄分批匯入為單一正式事件，拒絕重複、未允許欄位與超額，失敗不留半成品',()=>{
 const h=harness(),items=[{id:'cat-a',title:'項目 A',category:'圖貼'},{id:'cat-b',title:'項目 B',category:'圖貼'}];
 h.exec({type:'template.import',items});
 assert.equal(h.events.length,1);assert.equal(h.service.read(h.context).state.templates.length,2);
 assert.throws(()=>h.exec({type:'template.import',items:[{id:'cat-c',title:'項目 C',category:'圖貼'},items[0]]}),/重複/);
 assert.equal(h.service.read(h.context).state.templates.length,2);
 assert.throws(()=>h.exec({type:'template.import',items:[{...items[0],id:'cat-d',stock:10}]}),/未允許/);
 assert.throws(()=>h.exec({type:'template.import',items:Array(25).fill(items[0])}),/24/);
 assert.equal(h.events.length,1);
});
