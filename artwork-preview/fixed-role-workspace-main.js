// WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1
import {mountArtworkWorkspace} from './workspace-ui.js';
import {createFixedArtworkTransport} from '../src/features/artwork/fixed-role-transport.js';
import {createArtworkRecoverySync} from '../src/features/artwork/recovery-sync.js';
const date=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
const part=type=>date.find(p=>p.type===type).value;
const today=part('year')+'-'+part('month')+'-'+part('day');
const scope=document.body.dataset.scope,owner=document.body.dataset.owner==='true';
mountArtworkWorkspace({cloud:true,today,actorLabel:owner?'最高管理員':'伺服器驗證固定員工',newEntityId:prefix=>prefix+'-'+crypto.randomUUID(),
 async openSession({onChange}){
  if(!globalThis.google?.script?.run||!globalThis.crypto?.randomUUID||!/^[A-Za-z0-9_-]{43}$/.test(scope))throw Error('需使用隔離 GAS 安全環境');
  const transport=createFixedArtworkTransport(globalThis.google.script.run,{owner,readCredential:()=>localStorage.getItem('workpulse:fixed-role-lab:device:v1:'+scope)});
  const capability=await transport.connect();
  const client=await createArtworkRecoverySync({storage:localStorage,locks:navigator.locks,scope:capability.scope,transport,newRequestId:()=>crypto.randomUUID(),onChange});
  return {client,writesEnabled:capability.writesEnabled};
 }
});
