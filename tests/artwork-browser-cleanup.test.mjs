import test from 'node:test';
import assert from 'node:assert/strict';
import {cleanupArtworkBrowser} from '../scripts/performance/artwork-browser-cleanup.mjs';
test('關閉順序及暫存刪除重試選項',async()=>{
 const order=[],child={exitCode:null,signalCode:null};
 const cdp={call:async(method,params,timeout)=>{order.push(method);assert.equal(timeout,2000);child.exitCode=0;},close:()=>order.push('disconnect')};
 const result=await cleanupArtworkBrowser({cdp,child,profile:'/synthetic/profile',remove:async(path,options)=>{order.push('remove');assert.equal(path,'/synthetic/profile');assert.deepEqual(options,{recursive:true,force:true,maxRetries:12,retryDelay:200});}});
 assert.deepEqual(order,['Browser.close','disconnect','remove']);assert.equal(result.status,'passed');
});
test('CDP 先斷線時仍清理已退出的瀏覽器',async()=>{
 const child={exitCode:0,signalCode:null};let removed=false;
 const result=await cleanupArtworkBrowser({cdp:{call:async()=>{throw Error('CDP closed');},close:()=>{}},child,profile:'/synthetic/profile',remove:async()=>{removed=true;}});
 assert.ok(removed);assert.match(result.notes[0],/CDP closed/);
});
test('無法刪除暫存時保留錯誤，不偽造通過',async()=>{
 await assert.rejects(cleanupArtworkBrowser({child:{exitCode:0,signalCode:null},profile:'/synthetic/profile',remove:async()=>{throw Error('ENOTEMPTY');}}),/ENOTEMPTY/);
});
