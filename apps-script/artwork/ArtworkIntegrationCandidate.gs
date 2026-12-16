/**
 * E3-B 私有正式整合前置閘道：不註冊 RPC、不開放正式入口、不變更既有權限。
 * 員工須通過個人綁定、在職名冊及額外功能授權；共用碼不是個人身分。
 */
function wpArtworkIntegrationConfig_(companyId){
 var props=PropertiesService.getScriptProperties();
 if(companyId!=='jie'||props.getProperty('WORKPULSE_ARTWORK_INTEGRATION_ENABLED')!=='true')throw Error('美工整合尚未授權');
 var identity=wpArtworkCandidateIdentity_({companyId:companyId}),cfg=wpSharedExecution_();
 var access=wpArtworkIntegrationAccess_(identity,cfg,props);
 if(!access.allowed)throw Error('美工整合尚未授權');
 var id=String(props.getProperty('WORKPULSE_ARTWORK_SHEET_ID')||'').trim(),namespace=String(props.getProperty('WORKPULSE_ARTWORK_INTEGRATION_NAMESPACE')||'');
 if(!id||id===cfg.sheetId||!/^[a-f0-9]{32}$/.test(namespace))throw Error('美工整合範圍尚未設定');
 // 範圍綁定公司控制表、工作簿、資料世代及個人帳號；不是憑證。
 var scope=wpArtworkCandidateDigest_(JSON.stringify(['workpulse:jie:artwork:integration:v1',cfg.sheetId,id,namespace,identity.actor]));
 return {scope:scope,id:id,actor:identity.actor,writesEnabled:access.writesEnabled};
}
// 原有私有授權維持；隔離建置才轉接明確啟用的複數角色模式。
function wpArtworkIntegrationAccess_(identity,cfg,props){
 var grants=[];
 if(identity.actor!==cfg.adminEmail){
  try{grants=JSON.parse(String(props.getProperty('WORKPULSE_ARTWORK_INTEGRATION_GRANTS')||'[]'));}catch(error){throw Error('美工功能授權設定損毀');}
 }
 return WorkPulseArtworkServer.resolveArtworkIntegration({identity:identity,enabled:true,writeEnabled:props.getProperty('WORKPULSE_ARTWORK_INTEGRATION_WRITES_ENABLED')==='true',owner:cfg.adminEmail,grants:grants});
}
// 僅自身入口能力，不開啟美工工作簿，不回傳帳號、工作簿 ID 或憑證。
function wpArtworkIntegrationStatus_(companyId){
 try{
  var c=wpArtworkIntegrationConfig_(companyId);
  return {companyId:'jie',mode:'integration-candidate',allowed:true,writesEnabled:c.writesEnabled,scope:c.scope};
 }catch(error){return {companyId:'jie',mode:'integration-candidate',allowed:false,writesEnabled:false};}
}
// 鎖內、讀取前及追加前重新核對；不重新選擇目的工作簿。
function wpArtworkIntegrationService_(companyId,scope){
 var initial=wpArtworkIntegrationConfig_(companyId),resource=null;
 if(scope!==initial.scope)throw Error('美工整合範圍不符');
 function current(){
  var c=wpArtworkIntegrationConfig_(companyId);
  if(c.scope!==initial.scope)throw Error('美工整合範圍已變更');
  return c;
 }
 return WorkPulseArtworkServer.createArtworkService({
  authorize:function(){return current().actor;},
  withLock:function(fn){var lock=LockService.getScriptLock();lock.waitLock(20000);try{current();return fn();}finally{lock.releaseLock();}},
  readEvents:function(){
   current();resource=wpArtworkCandidateSheet_({companyId:companyId});
   if(resource.id!==initial.id)throw Error('美工工作簿已變更');
   current();return wpArtworkCandidateReadRows_(resource.sheet,resource.sheet.getLastRow()-1);
  },
  appendEvent:function(event){
   var c=current();
   if(!resource||c.actor!==event.actor||!c.writesEnabled)throw Error('美工整合寫入未授權');
   if(wpFieldPause_(resource.control))throw Error('維護中，暫停美工儲存');
   c=current();if(!c.writesEnabled||c.actor!==event.actor)throw Error('美工整合寫入未授權');
   resource.sheet.appendRow([JSON.stringify(event)]);SpreadsheetApp.flush();
  },
  now:function(){return new Date().toISOString();}
 });
}
// 已提交的原請求可由仍有讀權限的原操作者核對；停寫及未知錯誤不清除待確認命令。
function wpArtworkIntegrationRead_(companyId,scope){
 var result=wpArtworkIntegrationService_(companyId,scope).read({companyId:companyId});
 if(wpArtworkIntegrationConfig_(companyId).scope!==scope)throw Error('美工整合範圍已變更');
 return Object.assign({scope:scope},result);
}
function wpArtworkIntegrationExecute_(companyId,scope,input){
 var result=wpArtworkIntegrationService_(companyId,scope).execute({companyId:companyId},input,{structured:true});
 if(wpArtworkIntegrationConfig_(companyId).scope!==scope)throw Error('美工整合範圍已變更');
 return Object.assign({kind:'committed',scope:scope},result);
}
