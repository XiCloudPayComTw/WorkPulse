import test from 'node:test';
import assert from 'node:assert/strict';
import {discoverArtworkTarget,retryArtworkStartup} from '../scripts/performance/artwork-browser-startup.mjs';
const alive=()=>({exitCode:null,signalCode:null});
test('允許 CDP 延遲出現並拒絕非本機 target',async()=>{
 let t=0,calls=0;
 const ws=await discoverArtworkTarget({profile:'/synthetic',child:alive(),now:()=>t,pause:async ms=>{t+=ms;},read:async()=>{if(t===0)throw Error('missing');return '9222\n';},request:async()=>({ok:true,json:async()=>[{type:'page',webSocketDebuggerUrl:++calls===1?'ws://example.test:9222/devtools/page/x':'ws://127.0.0.1:9222/devtools/page/x'}]}),timeoutMs:1000});
 assert.equal(ws,'ws://127.0.0.1:9222/devtools/page/x');assert.equal(calls,2);
});
test('提前退出及逾時須明確失敗',async()=>{
 await assert.rejects(discoverArtworkTarget({profile:'/synthetic',child:{exitCode:1,signalCode:null}}),/提前退出/);
 let t=0;
 await assert.rejects(discoverArtworkTarget({profile:'/synthetic',child:alive(),now:()=>t,pause:async ms=>{t+=ms;},read:async()=>{throw Error('missing');},timeoutMs:500}),/CDP target missing/);
});
test('僅啟動失敗才重試，先清理失敗資源',async()=>{
 const events=[];
 const result=await retryArtworkStartup({open:async attempt=>({attempt,handshake:async()=>{if(attempt===1)throw Error('missing');}}),closeFailed:async r=>events.push('clean '+r.attempt),record:async r=>events.push(r.status+' '+r.attempt),pause:async()=>{}});
 assert.equal(result.attempt,2);assert.deepEqual(events,['failed 1','clean 1','ready 2']);
});
test('清理失敗停止重試，兩次握手失敗不得通過',async()=>{
 let attempts=0;const open=async()=>{attempts++;return {handshake:async()=>{throw Error('missing');}};};
 await assert.rejects(retryArtworkStartup({open,closeFailed:async()=>{throw Error('cleanup');},record:async()=>{},pause:async()=>{}}),/cleanup/);
 assert.equal(attempts,1);attempts=0;
 await assert.rejects(retryArtworkStartup({open,closeFailed:async()=>{},record:async()=>{},pause:async()=>{}}),/missing/);assert.equal(attempts,2);
});
