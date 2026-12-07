import test from 'node:test';
import assert from 'node:assert/strict';
import {keyboardObscures,mobileDockMarkup,mobileSkeleton,sheetMatches,fieldBottomSpace,initMobileWorkflow,disposeMobileWorkflow,releaseMobileView} from '../src/app/mobile-workflow.js';
test('keyboard inference requires editable focus and significant occlusion',()=>{
 assert.equal(keyboardObscures(850,500,true),true);assert.equal(keyboardObscures(850,500,false),false);assert.equal(keyboardObscures(850,780,true),false);
});
test('dock proxies existing controls and skeleton exposes status',()=>{
 const dock=mobileDockMarkup();assert.match(dock,/data-dock="save"/);assert.match(dock,/data-dock="add"/);assert.doesNotMatch(dock,/data-action="save-journal"/);
 assert.match(mobileSkeleton('載入'),/role="status"/);
});

test('sheet search normalizes width and case without interpreting regex',()=>{assert.equal(sheetMatches('ＡＢＣ 工務','abc'),true);assert.equal(sheetMatches('現場巡檢','巡檢'),true);assert.equal(sheetMatches('現場巡檢','.*'),false);assert.equal(sheetMatches('現場巡檢','  '),true);});

test('bottom clearance includes measured navigation and dock without double safe area',()=>{assert.equal(fieldBottomSpace(80,96),192);assert.equal(fieldBottomSpace(72,0),88);assert.equal(fieldBottomSpace(72.2,95.3,8),176);assert.equal(fieldBottomSpace(-1,0),16);});

test('mobile workflow initialization is idempotent; disposal removes each subscription and permits restart',()=>{
 const live=new Set(),calls=[];
 const target=name=>({addEventListener(type,handler){live.add(name+':'+type);calls.push(['add',name,type,handler]);},removeEventListener(type,handler){const item=calls.find(x=>x[0]==='add'&&x[1]===name&&x[2]===type&&x[3]===handler);assert.ok(item);live.delete(name+':'+type);calls.push(['remove',name,type,handler]);}});
 globalThis.window={...target('window'),visualViewport:target('viewport'),matchMedia:()=>({matches:true})};
 globalThis.document={...target('document'),visibilityState:'hidden',documentElement:{classList:{remove(){}}}};
 try{
  const first=initMobileWorkflow();assert.equal(live.size,7);assert.strictEqual(initMobileWorkflow(),first);assert.equal(calls.length,7);
  releaseMobileView();assert.equal(live.size,7);
  disposeMobileWorkflow();assert.equal(live.size,0);assert.equal(calls.length,14);
  disposeMobileWorkflow();assert.equal(calls.length,14);
  const second=initMobileWorkflow();assert.notStrictEqual(second,first);assert.equal(live.size,7);
  first();assert.equal(live.size,7);
  second();assert.equal(live.size,0);assert.equal(calls.length,28);
 }finally{disposeMobileWorkflow();delete globalThis.window;delete globalThis.document;}
});
