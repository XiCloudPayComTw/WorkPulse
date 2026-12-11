// 隔離 GAS 轉接器：限定三個 RPC、同一資料範圍，不解析任意錯誤文字。
export function createArtworkGasTransport(run,{timeoutMs=30000,schedule=setTimeout,cancel=clearTimeout}={}){
 let scope=null;
 function call(name,...args){
  return new Promise((resolve,reject)=>{
   let settled=false,timer;
   const finish=(ok,value)=>{if(settled)return;settled=true;cancel(timer);ok?resolve(value):reject(Error('GAS 回應未確認'));};
   timer=schedule(()=>finish(false),timeoutMs);
   try{run.withSuccessHandler(v=>finish(true,v)).withFailureHandler(()=>finish(false))[name](...args);}
   catch(error){finish(false);}
  });
 }
 // 初次確認後固定範圍，任何跨工作簿切換均拒絕，不能默默重設待確認請求。
 async function connect(){
  const status=await call('wpArtworkLabStatus');
  if(status?.companyId!=='jie'||status.mode!=='isolated-lab'||!/^[a-f0-9]{64}$/.test(status.scope)||typeof status.writesEnabled!=='boolean'||(scope&&scope!==status.scope))throw Error('隔離驗收範圍或能力不符');
  scope=status.scope;return status;
 }
 async function scoped(name,...args){
  if(!scope)throw Error('尚未確認隔離範圍');
  const result=await call(name,scope,...args);
  if(result?.scope!==scope)throw Error('隔離回應範圍不符');
  return result;
 }
 return {connect,read:()=>scoped('wpArtworkLabRead'),execute:input=>scoped('wpArtworkLabExecute',input)};
}
