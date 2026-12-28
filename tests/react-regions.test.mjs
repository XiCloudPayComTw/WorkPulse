import test from 'node:test';
import assert from 'node:assert/strict';
import {createRegionRegistry} from '../src/react/region-registry.js';
function fixture(){
 const log=[],registry=createRegionRegistry({createRoot(host){log.push(['create',host.id]);return {render(el){log.push(['render',host.id,el]);},unmount(){log.push(['unmount',host.id]);}};},flushSync(fn){fn();}});
 const host=id=>({id,isConnected:true,dataset:{}});
 return {registry,log,host};
}
test('same host updates without creating another React root; replaced host cleans up exactly once',()=>{
 const {registry:r,log,host}=fixture(),a=host('a'),b=host('b'),opts={marker:'reactHistory'};
 assert.equal(r.mount('history',a,'first',opts),true);r.mount('history',a,'next',opts);
 assert.deepEqual(log,[['create','a'],['render','a','first'],['render','a','next']]);
 r.mount('history',b,'new',opts);
 assert.equal(a.dataset.reactHistory,undefined);assert.equal(b.dataset.reactHistory,'true');
 assert.deepEqual(log.slice(3),[['unmount','a'],['create','b'],['render','b','new']]);
 r.unmount('history');assert.equal(r.unmount('history'),false);assert.deepEqual(r.activeKeys(),[]);
});
test('100 route cycles retain shell, release page roots and clear all on session teardown',()=>{
 const {registry:r,log,host}=fixture(),shell=host('header');
 r.mount('header',shell,'header',{scope:'shell',marker:'reactMounted'});
 for(let i=0;i<100;i++){
  const h=host('route'+i);r.mount('page',h,i,{marker:'reactPage'});
  assert.deepEqual(r.activeKeys(),['header','page']);r.unmountScope('page');
  assert.deepEqual(r.activeKeys(),['header']);assert.equal(h.dataset.reactPage,undefined);
 }
 assert.equal(log.filter(x=>x[0]==='unmount').length,100);
 assert.equal(shell.dataset.reactMounted,'true');r.unmountAll();r.unmountAll();
 assert.equal(log.filter(x=>x[0]==='unmount').length,101);assert.deepEqual(r.activeKeys(),[]);assert.equal(shell.dataset.reactMounted,undefined);
});
test('disconnected hosts and dual ownership cannot create duplicate roots',()=>{
 const {registry:r,log,host}=fixture(),h=host('a'),dead=host('dead');dead.isConnected=false;
 assert.equal(r.mount('dead',dead,'bad',{marker:'reactDead'}),false);
 r.mount('a',h,'good',{marker:'reactA'});
 assert.throws(()=>r.mount('b',h,'bad',{marker:'reactB'}),/already owned/);
 assert.deepEqual(r.activeKeys(),['a']);assert.equal(log.filter(x=>x[0]==='create').length,1);
 r.unmountAll();
});

import {confirmLeave,cancelConfirmation} from '../src/app/dialog.js';
test('session teardown cancels pending confirmation without focusing stale origin',async()=>{
 let dialog,focused=0;
 const previous=globalThis.document;
 globalThis.document={
  activeElement:{isConnected:true,focus(){focused++;}},
  querySelector(){return dialog?.attached?dialog:null;},
  createElement(){dialog={dataset:{},attached:false,open:false,returnValue:'',setAttribute(){},addEventListener(){},showModal(){this.open=true;},querySelector(){return {focus(){}};},close(value){this.open=false;this.returnValue=value;},remove(){this.attached=false;}};return dialog;},
  body:{append(node){node.attached=true;}}
 };
 try{
  const pending=confirmLeave('確認','測試');
  assert.equal(dialog.open,true);assert.equal(dialog.dataset.intent,'primary');
  assert.equal(await confirmLeave('重複','測試'),false);
  cancelConfirmation();cancelConfirmation();
  assert.equal(await pending,false);assert.equal(dialog.attached,false);assert.equal(focused,0);
  const next=confirmLeave('撤銷紀錄','測試','確認撤銷');assert.equal(dialog.open,true);assert.equal(dialog.dataset.intent,'danger');
  cancelConfirmation();assert.equal(await next,false);
 }finally{cancelConfirmation();if(previous===undefined)delete globalThis.document;else globalThis.document=previous;}
});
