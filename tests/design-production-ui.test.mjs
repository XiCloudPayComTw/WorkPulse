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
 const calls=[],p=createDesignPage({call:async(method,input)=>{calls.push([method,input]);return input.action==='status'?cap:confirmed;}});
 assert.doesNotMatch(p.render(),/&lt;案件&gt;/);
 assert.equal(await p.refresh(),true);
 assert.deepEqual(calls,[['wpDesignAccess',{action:'status',companyId:'jie'}],['wpDesignAccess',{action:'read',companyId:'jie',scope}]]);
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
  if(mode==='wrong')return {...confirmed,scope:'b'.repeat(64)};
  if(mode==='slow'){started();return new Promise(resolve=>{release=resolve;});}
  return confirmed;
 }});
 assert.equal(await p.refresh(),true);mode='wrong';assert.equal(await p.refresh(),false);assert.doesNotMatch(p.render(),/&lt;案件&gt;/);
 mode='good';assert.equal(await p.refresh(),true);mode='revoked';assert.equal(await p.refresh(),false);assert.match(p.render(),/已撤權/);assert.doesNotMatch(p.render(),/&lt;案件&gt;/);
 mode='slow';const r=p.refresh();await pending;p.reset();release(confirmed);assert.equal(await r,false);assert.doesNotMatch(p.render(),/&lt;案件&gt;/);
});
