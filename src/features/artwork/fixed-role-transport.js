// WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1
// The existing recovery client only sees a verified, scope-bound transport.
import {createArtworkGasTransport} from './gas-transport.js';
export function createFixedArtworkTransport(run,{readCredential,owner=false,...timing}={}){
 if(typeof readCredential!=='function'||typeof owner!=='boolean')throw Error('credential-adapter-required');
 const token=owner?null:readCredential();
 if(!owner&&(typeof token!=='string'||!/^v3\.[a-f0-9]{32}\.[A-Za-z0-9_-]{43}$/.test(token)))throw Error('請先完成裝置核定');
 function invoke(name,ok,fail,args){
  if(!owner&&readCredential()!==token)throw Error('裝置已變更，請重新開啟');
  run.withSuccessHandler(ok).withFailureHandler(fail)[name](token,...args);
 }
 const adapter={withSuccessHandler(ok){return {withFailureHandler(fail){return {
  wpArtworkLabStatus:(...args)=>invoke('wpFixedLabArtworkStatus',ok,fail,args),
  wpArtworkLabRead:(...args)=>invoke('wpFixedLabArtworkRead',ok,fail,args),
  wpArtworkLabExecute:(...args)=>invoke('wpFixedLabArtworkExecute',ok,fail,args)
 };}};}};
 return createArtworkGasTransport(adapter,timing);
}
