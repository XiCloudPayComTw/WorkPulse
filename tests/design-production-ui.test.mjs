import test from 'node:test';
import assert from 'node:assert/strict';
import {createDesignPage,designRouteAllowed} from '../src/features/artwork/production-ui.js';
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
 const calls=[],p=createDesignPage({call:async(method,input)=>{calls.push([method,input]);return input.action==='status'?{...cap,writesEnabled:false}:input.action==='pending'?{companyId:'jie',scope,pending:null}:confirmed;}});
 assert.doesNotMatch(p.render(),/&lt;案件&gt;/);
 assert.equal(await p.refresh(),true);
 assert.deepEqual(calls,[['wpDesignAccess',{action:'status',companyId:'jie'}],['wpDesignAccess',{action:'pending',companyId:'jie',scope}],['wpDesignAccess',{action:'read',companyId:'jie',scope}]]);
 assert.match(p.render(),/&lt;案件&gt;/);assert.doesNotMatch(p.render(),/<案件>/);
 for(const [tab,expected] of [['projects','&lt;案件&gt;'],['templates','&lt;製作項目&gt;'],['printing','實印量'],['stock','<td>7</td>'],['statistics','累計淨出庫']]){
  p.select(tab);const html=p.render();assert.ok(html.includes(expected));assert.doesNotMatch(html,/data-action="design-(?:save|execute|submit)"|<form/);
 }
 p.reset();assert.doesNotMatch(p.render(),/&lt;案件&gt;|SKU/);
});
test('wrong scope or revoked access clears previously confirmed data; late response cannot restore after leave',async()=>{
 let mode='good',release,started;
 const pending=new Promise(resolve=>{started=resolve;});
 const p=createDesignPage({call:async(_m,input)=>{
  if(input.action==='status'){if(mode==='revoked')throw Error('已撤權');return cap;}
  if(input.action==='pending')return {companyId:'jie',scope,pending:null};
  if(mode==='wrong')return {...confirmed,scope:'b'.repeat(64)};
  if(mode==='slow'){started();return new Promise(resolve=>{release=resolve;});}
  return confirmed;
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
  if(input.action==='status')return {...cap,writesEnabled:writes};
  if(input.action==='read')return snapshot();
  if(input.action==='pending')return {...envelope,pending:record};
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
 const p=createDesignPage({call:async(_m,q)=>q.action==='status'?cap:q.action==='pending'?{companyId:'jie',scope,pending}:q.action==='read'?confirmed:Promise.reject(Error('must not execute'))});
 assert.equal(await p.refresh(),true);assert.equal(await p.commit(),false);assert.doesNotMatch(p.render(),/data-action="design-commit"/);assert.match(p.render(),/取消未提交交易/);assert.equal(p.canPrepare(),false);
});
