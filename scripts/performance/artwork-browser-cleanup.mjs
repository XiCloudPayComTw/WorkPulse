// 測試專用 Chromium 關閉及暫存清理；不接觸其他瀏覽器或正式資料。
import {rm} from 'node:fs/promises';
import {setTimeout as delay} from 'node:timers/promises';
const exited=child=>Boolean(child.artworkSpawnError&&!child.pid)||child.exitCode!==null||child.signalCode!==null;
async function waitExit(child,ms){
 const deadline=Date.now()+ms;
 while(!exited(child)&&Date.now()<deadline)await delay(50);
 return exited(child);
}
export async function cleanupArtworkBrowser({cdp,child,profile,remove=rm}){
 const notes=[];
 // Browser.close 可能先切斷 CDP；仍須等待實際程序退出。
 if(cdp){
  try{await cdp.call('Browser.close',{},2000);}catch(e){notes.push('Browser.close: '+String(e));}
  finally{cdp.close();}
 }
 if(!await waitExit(child,2000)){
  child.kill('SIGTERM');
  if(!await waitExit(child,2000)){
   child.kill('SIGKILL');
   if(!await waitExit(child,2000))throw Error('Chromium 未退出，拒絕刪除使用中的 profile');
  }
 }
 // Chromium 子程序可能在主程序退出後短暫寫入；Node 對 ENOTEMPTY/EBUSY/EPERM 等進行有限重試。
 await remove(profile,{recursive:true,force:true,maxRetries:12,retryDelay:200});
 return {status:'passed',notes};
}
