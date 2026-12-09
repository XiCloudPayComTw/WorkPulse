import test from 'node:test';
import assert from 'node:assert/strict';
import {createDesktopMotion} from '../src/app/desktop-motion.js';
function fixture(){
 const nodes=new Set(),animations=[];
 const makeAnimation=()=>{const a={onfinish:null,cancelled:false,cancel(){this.cancelled=true;}};animations.push(a);return a;};
 const win={matchMedia:()=>({matches:true})};
 const doc={visibilityState:'visible',querySelector:()=>null,body:{append(n){nodes.add(n);}},createElement:()=>({style:{},setAttribute(){},animate:makeAnimation,remove(){nodes.delete(this);}})};
 return {win,doc,nodes,animations,makeAnimation};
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
