import test from 'node:test';
import assert from 'node:assert/strict';
import {createDesignPage,designRouteAllowed} from '../src/features/artwork/production-ui.js';
import {createDesignSetupPage} from '../src/features/artwork/setup-ui.js';
import {DESIGN_CATALOG} from '../src/features/artwork/catalog.js';
import {parseArtworkCatalog} from '../demo-preview/artwork-catalog.mjs';
import {readFileSync} from 'node:fs';
import {viewFromHash} from '../src/app/navigation.js';

const scope='a'.repeat(64),cap={companyId:'jie',scope,writesEnabled:true};
const confirmed={companyId:'jie',scope,revision:6,state:{
 stores:[{id:'s',name:'<店家>'}],templates:[{id:'t',title:'<製作項目>',category:'門面'}],
 projects:[{id:'p',storeId:'s',title:'<案件>',date:'2026-12-16',dueDate:null,revision:0,tasks:[{id:'task',title:'工作',category:'門面',required:true,done:false}]}],
 products:[{id:'product',sku:'SKU',familyId:'t',name:'圖貼',unit:'張',specification:'A4',version:'1'}],
 batches:[{id:'b',productId:'product',date:'2026-12-16',planned:10,printed:10}],
 entries:[{id:'in',requestId:'design-test-receipt',date:'2026-12-16',productId:'product',unit:'張',kind:'receipt',batchId:'b',quantity:10},{id:'out',requestId:'design-test-issue',date:'2026-12-16',productId:'product',unit:'張',kind:'issue',storeId:'s',quantity:3,operator:'employee:fixture'}]}};
test('formal design route requires verified owner or scoped employee capability, never local preview',()=>{
 const guest={unified:true,ready:true,owner:false,role:'guest',fixed:true,company:'jie',capabilities:['design.read']};
 assert.equal(designRouteAllowed(guest),true);
 for(const patch of [{unified:false},{ready:false},{fixed:false},{company:'dian'},{capabilities:['journal.read.self']},{capabilities:['design.write']}])assert.equal(designRouteAllowed({...guest,...patch}),false);
 assert.equal(designRouteAllowed({...guest,owner:true,role:'admin',fixed:false}),true);
 assert.equal(designRouteAllowed({...guest,owner:false,role:'admin'}),false);
 assert.equal(viewFromHash('#/design'),'design');
});
test('six formal tabs render confirmed data only, replay inventory and expose no write controls',async()=>{
 const calls=[],p=createDesignPage({call:async(method,input)=>{calls.push([method,input]);assert.equal(input.action,'workspace');return JSON.stringify({...confirmed,...cap,writesEnabled:false,pending:null});}});
 assert.doesNotMatch(p.render(),/&lt;案件&gt;/);
 assert.equal(await p.refresh(),true);
 assert.deepEqual(calls,[['wpDesignAccess',{action:'workspace',companyId:'jie',format:'json-v1'}]]);
 assert.match(p.render(),/&lt;案件&gt;/);assert.doesNotMatch(p.render(),/<案件>/);
 for(const [tab,expected] of [['projects','&lt;案件&gt;'],['templates','&lt;製作項目&gt;'],['printing','實印量'],['stock','<strong>7</strong>'],['statistics','累計淨出庫']]){
  p.select(tab);const html=p.render();assert.ok(html.includes(expected));assert.doesNotMatch(html,/data-action="design-(?:save|execute|submit)"|<form/);
 }
 p.reset();assert.doesNotMatch(p.render(),/&lt;案件&gt;|SKU/);
});
test('wrong scope or revoked access clears previously confirmed data; late response cannot restore after leave',async()=>{
 let mode='good',release,started;
 const pending=new Promise(resolve=>{started=resolve;});
 const p=createDesignPage({call:async(_m,input)=>{
  assert.equal(input.action,'workspace');
  if(mode==='revoked')throw Error('已撤權');
  if(mode==='wrong')return {...confirmed,...cap,scope:'b'.repeat(64),pending:null};
  if(mode==='slow'){started();return new Promise(resolve=>{release=resolve;});}
  return {...confirmed,...cap,pending:null};
 }});
 assert.equal(await p.refresh(),true);mode='wrong';assert.equal(await p.refresh(),false);assert.doesNotMatch(p.render(),/&lt;案件&gt;/);
 mode='good';assert.equal(await p.refresh(),true);mode='revoked';assert.equal(await p.refresh(),false);assert.match(p.render(),/已撤權/);assert.doesNotMatch(p.render(),/&lt;案件&gt;/);
 mode='slow';const r=p.refresh();await pending;p.reset();release(confirmed);assert.equal(await r,false);assert.doesNotMatch(p.render(),/&lt;案件&gt;/);
});

test('formal edit uses server pending intent across lost responses and page reset, never automatically submits',async()=>{
 let record=null,revision=6,lost=true,writes=true,executions=0,serial=0;
 const calls=[],intentId='c'.repeat(32),snapshot=()=>({...confirmed,revision});
 const server=async(_method,input)=>{
  calls.push(input.action);
  const envelope={companyId:'jie',scope};
  if(input.action==='workspace')return {...snapshot(),...cap,writesEnabled:writes,pending:record};
  if(input.action==='prepare'){
   assert.equal(record,null);record={createdAt:Date.now(),intentId,input:input.input,receipt:{requestId:input.input.requestId,state:'uncommitted',revision,committedRevision:null}};
   return {...envelope,pending:record};
  }
  if(input.action==='execute'){
   assert.equal(input.intentId,intentId);assert.equal(Object.hasOwn(input,'input'),false);executions++;revision++;
   record={...record,receipt:{...record.receipt,state:'committed',revision,committedRevision:revision}};
   if(lost){lost=false;throw Error('回應遺失');}
   return {...snapshot(),kind:'committed',requestId:record.input.requestId,committedRevision:revision,deduplicated:false};
  }
  if(input.action==='resolve'){assert.equal(input.intentId,intentId);assert.equal(input.decision,'ack-committed');const resolved=record.receipt;record=null;return {...envelope,resolved};}
  throw Error('unexpected action');
 };
 const page=()=>createDesignPage({call:server,newId:()=>('request-test-'+(++serial))});
 let p=page();assert.equal(await p.refresh(),true);p.select('stock');
 assert.match(p.render(),/data-design-form="stock.issue"/);
 const cmd=p.formCommand('stock.issue',{productId:'product',storeId:'s',date:'2026-12-16',quantity:'2'});
 assert.equal(cmd.kind,'issue');assert.equal(cmd.quantity,2);
 assert.equal(await p.prepare(cmd),true);assert.equal(executions,0);assert.match(p.render(),/正式提交原交易/);assert.doesNotMatch(p.render(),/data-design-form/);
 assert.equal(await p.commit(),false);assert.equal(executions,1);assert.equal(p.canPrepare(),false);assert.match(p.render(),/重新讀取/);
 p.reset();p=page();writes=false;assert.equal(await p.refresh(),true);assert.equal(p.pending().receipt.state,'committed');assert.doesNotMatch(p.render(),/data-action="design-commit"/);assert.match(p.render(),/確認已入帳/);
 assert.equal(await p.resolve(),true);assert.equal(record,null);assert.equal(executions,1);assert.equal(p.canPrepare(),false);
});
test('pending stale ledger revision blocks commit and permits explicit discard',async()=>{
 const input={companyId:'jie',requestId:'request-stale-01',expectedRevision:5,command:{type:'store.add',id:'x',name:'測試'}};
 const pending={createdAt:Date.now(),intentId:'d'.repeat(32),input,receipt:{requestId:input.requestId,state:'uncommitted',revision:6,committedRevision:null}};
 const p=createDesignPage({call:async(_m,q)=>q.action==='workspace'?{...confirmed,...cap,pending}:Promise.reject(Error('must not execute'))});
 assert.equal(await p.refresh(),true);assert.equal(await p.commit(),false);assert.doesNotMatch(p.render(),/data-action="design-commit"/);assert.match(p.render(),/取消未提交交易/);assert.equal(p.canPrepare(),false);
});

test('正式案件與庫存卡片操作只建立合法待確認命令，截圖模式不顯示編輯控制',async()=>{
 const snapshot=structuredClone(confirmed);
 snapshot.state.projects[0].tasks.push({id:'task-b',title:'第二項',category:'門面',required:true,done:true});
 const page=createDesignPage({call:async(_m,q)=>q.action==='workspace'?{...snapshot,...cap,pending:null}:Promise.reject(Error('unexpected action')),newId:()=> 'test-request-0410'});
 assert.equal(await page.refresh(),true);page.select('projects');
 assert.match(page.render(),/draggable="true"/);assert.match(page.render(),/50%/);
 assert.deepEqual(page.formCommand('task.reorder',{projectId:'p',id:'task-b',direction:'up'}),{type:'task.reorder',projectId:'p',revision:0,ids:['task-b','task']});
 assert.equal(page.formCommand('task.add-template',{projectId:'p',templateId:'t'}).templateId,'t');
 assert.throws(()=>page.formCommand('task.reorder',{projectId:'p',id:'task',direction:'up'}),/無法移動/);
 page.toggleCapture();assert.doesNotMatch(page.render(),/draggable="true"|data-action="design-task"|data-design-form/);
 page.select('stock');assert.match(page.render(),/wp-design-stock-grid/);
 const f={productId:'product',date:'2026-12-22',quantity:'2',direction:'minus',reason:'實際盤點'};
 const cmd=page.formCommand('stock.adjustment',f);assert.equal(cmd.quantity,-2);assert.equal(cmd.reason,'實際盤點');
 assert.throws(()=>page.formCommand('stock.adjustment',{...f,quantity:'8'}),/負數/);
 assert.throws(()=>page.formCommand('stock.adjustment',{...f,reason:''}),/原因/);
 page.select('templates');assert.match(page.render(),/匯入下一批 24 項/);
 const batch=page.formCommand('template.import',{});assert.equal(batch.items.length,24);assert.ok(batch.items.every(t=>Object.keys(t).length===3));
});

test('正式公司目錄與使用者來源完全一致，不附帶任何庫存或店家資料',()=>{const source=readFileSync(new URL('../docs/ARTWORK_CATALOG_USER_SOURCE.txt',import.meta.url),'utf8');assert.deepEqual(DESIGN_CATALOG,parseArtworkCatalog(source));assert.equal(DESIGN_CATALOG.length,96);});

test('combined workspace rejects inconsistent pending revision and never renders stale data',async()=>{
 const input={companyId:'jie',requestId:'request-invalid-01',expectedRevision:5,command:{type:'store.add',id:'x',name:'測試'}};
 const pending={createdAt:Date.now(),intentId:'d'.repeat(32),input,receipt:{requestId:input.requestId,state:'uncommitted',revision:5,committedRevision:null}};
 const p=createDesignPage({call:async()=>({...confirmed,...cap,pending})});
 assert.equal(await p.refresh(),false);assert.doesNotMatch(p.render(),/&lt;案件&gt;/);assert.match(p.render(),/版本不一致/);
});

test('美工啟用面板只允許新資料庫明確建置，不將部分設定視為新庫',async()=>{
 const calls=[];let state='blocked';
 const page=createDesignSetupPage(async(method,input)=>{calls.push(input);if(input.action==='initialize'){assert.equal(input.confirm,'create-private-workbook');state='ready';}return {companyId:'jie',state,writesEnabled:false};});
 assert.equal(await page.load(true),false);await page.load();assert.equal(page.canCreate(),false);assert.doesNotMatch(page.render(),/data-action="design-setup-create"/);
 state='new';await page.load();assert.equal(page.canCreate(),true);assert.match(page.render(),/建立私人美工資料庫/);
 assert.equal(await page.load(true),true);assert.match(page.render(),/目前僅可讀取/);assert.equal(await page.load(true),false);
 assert.deepEqual(calls.map(x=>x.action),['setup','setup','initialize']);
 page.reset();assert.doesNotMatch(page.render(),/目前僅可讀取/);
});
