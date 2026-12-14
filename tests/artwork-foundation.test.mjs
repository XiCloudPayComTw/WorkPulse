// 美工回歸測試：驗證資料規則、操作流程及展示與正式發布隔離。
import test from 'node:test';
import assert from 'node:assert/strict';
import {createProject,changeProject,taskProgress,requireDate} from '../src/features/artwork/model.js';
import {createProduct,createPrintBatch,replayInventory,appendInventoryEntry} from '../src/features/artwork/inventory.js';
import {summarizeArtwork,compareDemand} from '../src/features/artwork/statistics.js';
const date='2026-12-10';
const product=createProduct({id:'p',sku:'P-1',familyId:'family',name:'操作圖貼',unit:'張',specification:'A4',version:'1'});
const other=createProduct({id:'q',sku:'Q-1',familyId:'family',name:'圖貼卷',unit:'卷',specification:'30cm',version:'1'});
const batch=createPrintBatch({id:'b',productId:'p',date,planned:500,printed:500});
const makeState=()=>({products:[product,other],batches:[batch],entries:[]});
const entry=(id,kind,n,extra={})=>({id,requestId:'req-'+id,date,productId:'p',unit:'張',kind,quantity:n,...extra});
// 案件快照、排序及必要項目進度
test('project tasks are snapshots, reorder by stable ids, and progress excludes optional tasks',()=>{
 let p=createProject({id:'case',storeId:'store',title:'示範店',date});
 assert.deepEqual(taskProgress(p),{completed:0,total:0,percent:null});
 const template={id:'t',title:'價格表',category:'店內'};
 p=changeProject(p,0,{type:'add',id:'a',template});
 template.title='新名稱';
 p=changeProject(p,1,{type:'add',id:'b',title:'可選海報',required:false});
 const prior=p;
 p=changeProject(p,2,{type:'reorder',ids:['b','a']});
 assert.equal(p.tasks[1].title,'價格表');assert.equal(prior.tasks[0].id,'a');
 p=changeProject(p,3,{type:'complete',id:'a',done:true});
 assert.deepEqual(taskProgress(p),{completed:1,total:1,percent:100});
 p=changeProject(p,4,{type:'remove',id:'a'});
 assert.equal(taskProgress(p).percent,null);
});
// 過期版本、錯誤排序與不合法日期
test('project revision, invalid reorder, dates and duplicate ids are rejected',()=>{
 let p=createProject({id:'case',storeId:'store',title:'店',date});
 p=changeProject(p,0,{type:'add',id:'a',title:'海報'});
 assert.throws(()=>changeProject(p,0,{type:'complete',id:'a',done:true}),/revision/);
 assert.throws(()=>changeProject(p,1,{type:'reorder',ids:['bad']}),/order/);
 assert.throws(()=>changeProject(p,1,{type:'add',id:'a',title:'海報'}),/duplicate/);
 assert.throws(()=>requireDate('2026-02-30'),/date/);
});
// 印刷與點收分離、庫存守恆
test('printing does not increase inventory until receipt; movements conserve stock',()=>{
 let s=makeState();assert.equal(replayInventory(s).stock.get('p'),0);
 for(const e of [entry('o','opening',100),entry('r','receipt',400,{batchId:'b'}),entry('i','issue',120,{storeId:'A'}),entry('back','return',20,{storeId:'A'}),entry('scrap','scrap',10,{reason:'破損'}),entry('adj','adjustment',-5,{reason:'盤點'})])s=appendInventoryEntry(s,e);
 assert.equal(replayInventory(s).stock.get('p'),385);
 assert.equal(replayInventory(s).stock.get('q'),0);
 assert.equal(replayInventory(s).received.get('b'),400);
});
// 庫存拒絕超額、重送與混單位
test('inventory rejects negative stock, over-receipt, excess returns and unit mixing',()=>{
 let s=makeState();const receipt=entry('r','receipt',100,{batchId:'b'});s=appendInventoryEntry(s,receipt);
 assert.equal(appendInventoryEntry(s,receipt),s);
 assert.throws(()=>appendInventoryEntry(s,{...receipt,quantity:99}),/conflict/);
 assert.throws(()=>appendInventoryEntry(s,entry('r2','receipt',401,{batchId:'b'})),/exceeds/);
 assert.throws(()=>appendInventoryEntry(s,entry('i','issue',101,{storeId:'A'})),/negative/);
 assert.throws(()=>appendInventoryEntry(s,entry('back','return',1,{storeId:'A'})),/return exceeds/);
 assert.throws(()=>appendInventoryEntry(s,entry('bad','issue',1,{unit:'卷',storeId:'A'})),/unit/);
 assert.throws(()=>appendInventoryEntry(s,entry('old','scrap',1,{date:'2026-12-09',reason:'盤點'})),/backdated/);
 assert.equal(replayInventory(s).stock.get('p'),100);
});
// 店家去重、退回與期末存量
test('adoption deduplicates stores, subtracts returns and separates units and stock as of period end',()=>{
 let s=makeState();
 for(const e of [entry('r','receipt',500,{batchId:'b'}),entry('a','issue',20,{storeId:'A'}),entry('a2','issue',10,{storeId:'A'}),entry('b1','issue',40,{storeId:'B'}),entry('b2','return',40,{storeId:'B'}),entry('c','issue',100,{storeId:'C',date:'2026-12-11'})])s=appendInventoryEntry(s,e);
 const [p,q]=summarizeArtwork(s,{start:date,end:date,eligibleStoreIds:['A','B','C','A']});
 assert.deepEqual(p,{productId:'p',unit:'張',printed:500,netIssued:30,stock:470,adoptedStores:1,eligibleStores:3,adoptionRate:1/3,repeatIssueStores:1});
 assert.equal(q.unit,'卷');assert.equal(q.stock,0);
 const [unknown]=summarizeArtwork(s,{start:date,end:date});
 assert.equal(unknown.adoptionRate,null);
 const [zero]=summarizeArtwork(s,{start:date,end:date,eligibleStoreIds:[]});
 assert.equal(zero.adoptionRate,null);assert.equal(zero.netIssued,0);
 assert.deepEqual(compareDemand(p,{...p,netIssued:0}),{delta:30,rate:null,newDemand:true});
 assert.throws(()=>compareDemand(p,q),/incomparable/);
});
