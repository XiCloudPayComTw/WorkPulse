// 只重試瀏覽器啟動與 CDP 握手，不重試任何業務操作或效能斷言。
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
export async function discoverArtworkTarget({profile,child,read=readFile,request=fetch,now=Date.now,pause=delay,timeoutMs=45000}){
 const deadline=now()+timeoutMs;let last='尚無 DevToolsActivePort';
 while(now()<deadline){
  if(child.artworkSpawnError||child.exitCode!==null||child.signalCode!==null)throw Error('Chromium 提前退出: '+(child.artworkSpawnError||'exit='+child.exitCode+' signal='+child.signalCode));
  try{
   const port=(await read(join(profile,'DevToolsActivePort'),'utf8')).trim().split('\n')[0];
   if(!/^\d{1,5}$/.test(port)||Number(port)<1||Number(port)>65535)throw Error('DevTools port 無效');
   const response=await request('http://127.0.0.1:'+port+'/json/list',{signal:AbortSignal.timeout(Math.max(1,Math.min(1500,deadline-now())))});
   if(!response.ok)throw Error('DevTools HTTP '+response.status);
   const list=await response.json();
   const target=list.find(x=>x.type==='page'&&typeof x.webSocketDebuggerUrl==='string');
   if(target){const ws=new URL(target.webSocketDebuggerUrl);if(ws.protocol==='ws:'&&ws.hostname==='127.0.0.1'&&ws.port===port)return ws.href;}
   last='尚無有效 page target';
  }catch(e){last=String(e);}
  if(now()<deadline)await pause(Math.min(250,deadline-now()));
 }
 throw Error('CDP target missing: '+last);
}
export async function retryArtworkStartup({open,closeFailed,record,maxAttempts=2,pause=delay}){
 for(let attempt=1;attempt<=maxAttempts;attempt++){
  let resource;
  try{
   resource=await open(attempt);
   await resource.handshake();
  }catch(e){
   const diagnostic={attempt,status:'failed',error:String(e),stderr:resource?.stderr?.()??''};
   await record(diagnostic);
   // 清理失敗不可繼續，以免遺留程序；失敗仍須在報告留下證據。
   if(resource)await closeFailed(resource);
   if(attempt===maxAttempts)throw e;
   await pause(500);
   continue;
  }
  await record({attempt,status:'ready',stderr:resource.stderr?.()??''});
  return resource;
 }
 throw Error('無有效啟動次數');
}
