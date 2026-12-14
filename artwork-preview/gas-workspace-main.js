// 隔離雲端六頁入口：唯一傳輸來源為已核對的 GAS 範圍，不匯入模擬服務。
import {mountArtworkWorkspace} from './workspace-ui.js';
import {createArtworkGasTransport} from '../src/features/artwork/gas-transport.js';
import {createArtworkRecoverySync} from '../src/features/artwork/recovery-sync.js';
const date=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
const part=type=>date.find(p=>p.type===type).value;
const today=part('year')+'-'+part('month')+'-'+part('day');
mountArtworkWorkspace({cloud:true,today,actorLabel:'伺服器驗證帳號',newEntityId:prefix=>prefix+'-'+crypto.randomUUID(),
 async openSession({onChange}){
  if(!globalThis.google?.script?.run||!globalThis.crypto?.randomUUID)throw Error('需使用隔離 GAS 安全環境');
  const transport=createArtworkGasTransport(globalThis.google.script.run),capability=await transport.connect();
  const client=await createArtworkRecoverySync({storage:globalThis.localStorage,locks:navigator.locks,scope:capability.scope,transport,newRequestId:()=>crypto.randomUUID(),onChange});
  return {client,writesEnabled:capability.writesEnabled};
 }
});
