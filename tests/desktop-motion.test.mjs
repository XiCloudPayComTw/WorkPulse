import test from 'node:test';
import assert from 'node:assert/strict';
import {createDesktopMotion} from '../src/app/desktop-motion.js';
function fixture(){
 const nodes=new Set(),animations=[],classes=new Set();
 const makeAnimation=()=>{const a={onfinish:null,oncancel:null,cancelled:false,cancel(){this.cancelled=true;}};animations.push(a);return a;};
 const win={matchMedia:()=>({matches:true})};
 const doc={visibilityState:'visible',documentElement:{classList:{add:c=>classes.add(c),remove:c=>classes.delete(c)}},querySelector:()=>null,body:{append(n){nodes.add(n);}},createElement:()=>({style:{},setAttribute(){},animate:makeAnimation,remove(){nodes.delete(this);}})};
 return {win,doc,nodes,animations,makeAnimation,classes};
}
const event={detail:1,button:0,clientX:20,clientY:30};
test('desktop click ripple stays bounded and clears when finished or hidden',()=>{
 const f=fixture(),m=createDesktopMotion(f.win,f.doc);
 for(let i=0;i<10;i++)m.ripple(event);
 assert.equal(f.nodes.size,1);assert.ok(f.animations.slice(0,-1).every(a=>a.cancelled));
 f.animations.at(-1).onfinish();assert.equal(f.nodes.size,0);
 m.ripple(event);m.enter({animate:f.makeAnimation});m.clear();
 assert.equal(f.nodes.size,0);assert.ok(f.animations.every(a=>a.cancelled));
});
test('reduced motion, keyboard clicks, hidden and capture mode do not animate',()=>{
 const f=fixture(),m=createDesktopMotion(f.win,f.doc);
 m.ripple({...event,detail:0});f.win.matchMedia=()=>({matches:false});m.ripple(event);m.enter({animate:f.makeAnimation});
 f.win.matchMedia=()=>({matches:true});f.doc.visibilityState='hidden';m.ripple(event);
 f.doc.visibilityState='visible';f.doc.querySelector=()=>({});m.ripple(event);m.enter({animate:f.makeAnimation});
 assert.equal(f.animations.length,0);assert.equal(f.nodes.size,0);
});

test('interaction feedback has one slot and clears on content replacement or external cancel',()=>{
 const f=fixture(),m=createDesktopMotion(f.win,f.doc),node={animate:f.makeAnimation};
 m.ripple(event);m.enter(node);
 for(let i=0;i<20;i++)m.feedback(node);
 const effects=f.animations.filter(a=>a.id==='wp-motion-feedback');
 assert.equal(effects.length,20);assert.ok(effects.slice(0,-1).every(a=>a.cancelled));
 const last=effects.at(-1);last.oncancel();assert.equal(last.onfinish,null);assert.equal(last.oncancel,null);
 m.feedback(node);m.clearContent();
 assert.ok(f.animations.filter(a=>a.id!=='wp-motion-ring').every(a=>a.cancelled));
 assert.equal(f.nodes.size,1);
 m.clear();assert.equal(f.nodes.size,0);
});
test('suspend releases all slots and blocks work until resume; detached or failed effects are harmless',()=>{
 const f=fixture(),m=createDesktopMotion(f.win,f.doc),node={animate:f.makeAnimation};
 m.ripple(event);m.enter(node);m.feedback(node);m.suspend();
 assert.ok(f.animations.every(a=>a.cancelled));assert.equal(f.nodes.size,0);assert.ok(f.classes.has('wp-motion-suspended'));
 const count=f.animations.length;m.ripple(event);m.feedback(node);assert.equal(f.animations.length,count);
 m.resume();assert.ok(!f.classes.has('wp-motion-suspended'));
 m.feedback({...node,isConnected:false});assert.equal(f.animations.length,count);
 assert.doesNotThrow(()=>m.feedback({animate(){throw Error('unavailable');}}));
 m.feedback(node);assert.equal(f.animations.length,count+1);
 m.clear();
});
