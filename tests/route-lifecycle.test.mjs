import test from 'node:test';
import assert from 'node:assert/strict';
import {cloudCall} from '../src/services/cloud.js';
test('aborting report read releases wait, ignores late replies and never sends a cancelled write',async()=>{
 const requests=[];
 globalThis.google={script:{run:{
  withSuccessHandler(fn){return {...this,ok:fn};},
  withFailureHandler(fn){return {...this,bad:fn};},
  wpSharedQueryReport(args){requests.push({ok:this.ok,bad:this.bad,args});},
  wpSharedSaveJournal(){throw Error('write should not have been sent');}
 }}};
 try{
  const controller=new AbortController(),pending=cloudCall('wpSharedQueryReport',{},{signal:controller.signal,timeoutMs:10000});
  assert.equal(requests.length,1);controller.abort();await assert.rejects(pending,{name:'AbortError'});
  requests[0].ok({stale:true});requests[0].bad({message:'late failure'});
  await assert.rejects(cloudCall('wpSharedQueryReport',{},{signal:controller.signal}),{name:'AbortError'});
  assert.equal(requests.length,1);
  await assert.rejects(cloudCall('wpSharedSaveJournal',{},{signal:new AbortController().signal}),/寫入請求不得/);
  const next=cloudCall('wpSharedQueryReport',{},{signal:new AbortController().signal});requests[1].ok({fresh:true});assert.deepEqual(await next,{fresh:true});
 }finally{delete globalThis.google;}
});
