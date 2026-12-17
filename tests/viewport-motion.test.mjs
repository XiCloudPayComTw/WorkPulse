import test from 'node:test';
import assert from 'node:assert/strict';
import {installViewportMotion} from '../src/app/viewport-motion.js';
import {installViewportMotion as previewMotion} from '../demo-preview/viewport-motion.mjs';
import {createSlidingSelection} from '../src/app/sliding-selection.js';
import {createSlidingSelection as previewSelection} from '../demo-preview/sliding-selection.mjs';

// 模擬觀察器與時間資源，確保正式與預覽共用同一份控制器，而且背景不留下排程。
function environment(t,{count=22,intersection=true}={}){
 const events=new Map(),windowEvents=new Map(),timers=new Map(),observers=[],mutations=[];
 let timer=0;
 const elements=Array.from({length:count},(_,i)=>({
  dataset:{},isConnected:true,parentElement:null,top:1200,animations:[],
  matches(s){return i===0&&s.startsWith('h1,h2,h3');},closest(){return null;},
  getClientRects(){return [{}];},getBoundingClientRect(){return {left:10,right:200,top:this.top,bottom:this.top+80,height:80};},
  contains(target){return target===this;},
  animate(frames,options){const a={frames,options,cancelled:false,cancel(){this.cancelled=true;this.oncancel?.();}};this.animations.push(a);return a;}
 }));
 const root={dataset:{}};
 const doc={documentElement:root,body:{},visibilityState:'visible',activeElement:null,querySelector:()=>null,getElementById:()=>root,querySelectorAll:()=>elements,
  addEventListener(name,fn){if(!events.has(name))events.set(name,new Set());events.get(name).add(fn);},removeEventListener(name,fn){events.get(name)?.delete(fn);}};
 class IO{constructor(cb){this.cb=cb;this.targets=new Set();observers.push(this);} observe(el){this.targets.add(el);} unobserve(el){this.targets.delete(el);} disconnect(){this.targets.clear();} show(els){this.cb(els.map(target=>({target,isIntersecting:true,intersectionRatio:1})));}}
 class MO{constructor(cb){this.cb=cb;this.connected=false;mutations.push(this);}observe(){this.connected=true;}disconnect(){this.connected=false;}}
 const mq={matches:false,addEventListener(name,fn){this.change=fn;}};
 const win={innerWidth:1000,innerHeight:800,MutationObserver:MO,matchMedia:()=>mq,getComputedStyle:()=>({overflowX:'visible',overflowY:'visible'}),setTimeout(fn){timers.set(++timer,fn);return timer;},clearTimeout(id){timers.delete(id);},addEventListener(name,fn){if(!windowEvents.has(name))windowEvents.set(name,new Set());windowEvents.get(name).add(fn);},removeEventListener(name,fn){windowEvents.get(name)?.delete(fn);}};
 if(intersection)win.IntersectionObserver=IO;
 const before=[globalThis.document,globalThis.window];globalThis.document=doc;globalThis.window=win;
 t.after(()=>{globalThis.document=before[0];globalThis.window=before[1];});
 function flush(){let guard=0;while(timers.size){assert.ok(++guard<10,'不可持續排程');const [id,fn]=timers.entries().next().value;timers.delete(id);fn();}}
 function emit(name,target){for(const fn of events.get(name)||[])fn({target});}
 return {doc,win,root,elements,timers,observers,mutations,mq,flush,emit,windowEvents};
}
test('正式版及 Pages 使用同一動畫與選中背景來源',()=>{
 assert.equal(previewMotion,installViewportMotion);
 assert.equal(previewSelection,createSlidingSelection);
});
test('正式版可見時才進場、文字僅淡入、背景釋放所有觀察及動畫',t=>{
 const e=environment(t);let paused=0,scanned=0;
 installViewportMotion({onScan:()=>scanned++,onPause:()=>paused++});e.flush();
 assert.equal(e.observers.length,1);assert.equal(e.mutations.length,1);
 assert.ok(e.elements.every(el=>el.dataset.wpMotionState==='pending'&&el.animations.length===0));
 e.observers[0].show(e.elements.slice(0,21));
 assert.equal(e.root.dataset.wpMotionPeak,'18');assert.equal(e.root.dataset.wpMotionActive,'18');
 assert.deepEqual(e.elements[0].animations[0].frames,[{opacity:0},{opacity:1}]);
 assert.ok(e.elements[1].animations[0].frames[0].translate);
 assert.equal(e.elements[21].dataset.wpMotionState,'pending');
 e.doc.visibilityState='hidden';e.emit('visibilitychange');
 assert.equal(e.root.dataset.wpMotionActive,'0');assert.equal(e.observers[0].targets.size,0);assert.equal(e.mutations[0].connected,false);assert.equal(e.timers.size,0);assert.equal(paused,1);
 assert.ok(e.elements.slice(0,18).every(el=>el.animations[0].cancelled));
 e.doc.visibilityState='visible';e.emit('visibilitychange');e.flush();
 assert.equal(e.observers.length,2);assert.equal(e.observers[1].targets.size,1);assert.ok(scanned>=2);
 e.emit('focusin',e.elements[21]);assert.equal(e.elements[21].dataset.wpMotionState,'revealed');assert.equal(e.elements[21].animations.length,0);
 e.mq.matches=true;e.mq.change();e.flush();assert.equal(e.timers.size,0);
});
test('沒有 IntersectionObserver 時使用事件驅動降級，捲動後才揭露',t=>{
 const e=environment(t,{count:1,intersection:false});installViewportMotion();e.flush();
 const el=e.elements[0];assert.equal(el.dataset.wpMotionState,'pending');
 el.top=50;e.emit('scroll',{scrollTop:100});e.flush();assert.equal(el.dataset.wpMotionState,'revealed');assert.equal(el.animations.length,1);assert.equal(e.timers.size,0);
});
test('減少動態偏好時保留所有內容，不產生動畫',t=>{
 const e=environment(t,{count:2});e.mq.matches=true;installViewportMotion();e.flush();
 assert.ok(e.elements.every(el=>el.dataset.wpMotionState==='revealed'&&el.animations.length===0));
 assert.equal(e.observers[0].targets.size,0);
});
