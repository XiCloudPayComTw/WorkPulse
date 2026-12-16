/** DT-b 正式美工交易入口：只進 unified 三檔，預設停用。
 * 身分由既有公司持有者雙驗證或固定員工角色取得；不接受前端 actor。
 * 須由持有者在 TEST 先建立私人獨立工作簿及範圍標記；不自動建表。
 */
function wpDesignDigest_(value){
 return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,value,Utilities.Charset.UTF_8).map(function(b){return ('0'+((b+256)%256).toString(16)).slice(-2);}).join('');
}
function wpDesignContext_(input,token,write){
 if(!wpUnified_()||!input||input.companyId!=='jie')throw Error('公司範圍未授權');
 var cfg=wpSharedExecution_(),props=PropertiesService.getScriptProperties();
 if(props.getProperty('WORKPULSE_COMPANY_ID')!=='jie'||props.getProperty('WORKPULSE_DESIGN_ENABLED')!=='true')throw Error('美工正式服務尚未啟用');
 var actor;
 if(token===undefined||token===null||token===''){
  wpPrimaryOwnerAssert_();actor='owner';
 }else{
  wpFieldAccess_(token);
  var access=wpCodeConfig_();
  if(!access.personal||access.roleMode!=='core-v1'||access.company!=='jie')throw Error('美工員工授權未啟用');
  var ctx=wpCoreRoleContext_(token,wsBook_());
  if(!ctx||ctx.company!=='jie'||ctx.keys.indexOf('design.read')<0||write&&ctx.keys.indexOf('design.write')<0)throw Error('沒有美工功能權限');
  actor='employee:'+ctx.personId;
 }
 if(write&&props.getProperty('WORKPULSE_DESIGN_WRITES_ENABLED')!=='true')throw Error('美工正式寫入尚未啟用');
 var id=String(props.getProperty('WORKPULSE_DESIGN_SHEET_ID')||'').trim(),generation=String(props.getProperty('WORKPULSE_DESIGN_GENERATION')||'');
 if(!id||id===cfg.sheetId||!/^[-A-Za-z0-9_]{16,80}$/.test(generation))throw Error('美工正式資料庫尚未設定');
 var binding=wpDesignDigest_(JSON.stringify(['workpulse:jie:design:v1',cfg.sheetId,id,generation]));
 return {id:id,binding:binding,actor:actor,owner:cfg.adminEmail,scope:wpDesignDigest_(JSON.stringify([binding,actor]))};
}
function wpDesignResource_(ctx){
 var control=wsBook_();
 if(Object.values(wpMonthIndex_(control)).indexOf(ctx.id)>=0)throw Error('不可使用工作日誌月檔');
 // Private workbook ownership/sharing is checked before business data access.
 wpBackupAssertPrivate_(DriveApp.getFileById(ctx.id),ctx.owner);
 var book=SpreadsheetApp.openById(ctx.id),sheet=book.getSheetByName('DesignEvents');
 if(book.getId()!==ctx.id||book.getSheets().length!==1||!sheet||sheet.getLastRow()<1||sheet.getLastColumn()!==1||
 sheet.getRange(1,1,1,1).getValues()[0][0]!=='workpulse:jie:design:events:v1:'+ctx.binding)throw Error('美工正式流水表範圍或格式不符');
 return {control:control,sheet:sheet};
}
function wpDesignRows_(sheet){
 var n=sheet.getLastRow()-1,events=[],chars=0;
 if(!Number.isSafeInteger(n)||n<0||n>WorkPulseOperations.ARTWORK_EVENT_LIMIT)throw Error('流水容量超限');
 for(var offset=0;offset<n;offset+=100){
  sheet.getRange(offset+2,1,Math.min(100,n-offset),1).getValues().forEach(function(row){
   var raw=row[0];
   if(typeof raw!=='string'||raw.length>WorkPulseOperations.ARTWORK_EVENT_BYTES||raw.charAt(0)!=='{')throw Error('流水格式損毀');
   chars+=raw.length;if(chars>WorkPulseOperations.ARTWORK_TOTAL_CHARS)throw Error('流水總字元容量超限');
   events.push(JSON.parse(raw));
  });
 }
 return events;
}
function wpDesignService_(input,token,write){
 var initial=wpDesignContext_(input,token,write),resource=null,readRows=-1;
 if(input.scope!==initial.scope)throw Error('美工資料範圍不符，請重新讀取狀態');
 function current(){
  var c=wpDesignContext_(input,token,write);
  if(c.scope!==initial.scope||c.id!==initial.id)throw Error('美工資料範圍已變更');
  return c;
 }
 return WorkPulseOperations.createArtworkService({
  authorize:function(){return current().actor;},
  withLock:function(fn){var lock=LockService.getScriptLock();lock.waitLock(20000);try{current();return fn();}finally{lock.releaseLock();}},
  readEvents:function(){resource=wpDesignResource_(current());readRows=resource.sheet.getLastRow();return wpDesignRows_(resource.sheet);},
  appendEvent:function(event){
   var c=current();
   if(!write||!resource||c.actor!==event.actor)throw Error('美工寫入未授權');
   if(wpFieldPause_(resource.control))throw Error('維護中，暫停美工儲存');
   // Recheck resource and authorization before committing the single-cell event.
   var target=wpDesignResource_(current());
   if(target.sheet.getLastRow()!==readRows)throw Error('美工流水已變更');
   target.sheet.appendRow([JSON.stringify(event)]);SpreadsheetApp.flush();
  },
  now:function(){return new Date().toISOString();}
 });
}
// Private editor helper, no write, no exposed resource identifier. Prepare in TEST only.
function wpDesignHeader_(){
 wpPrimaryOwnerAssert_();var ctx=wpDesignContext_({companyId:'jie'},null,false);
 return 'workpulse:jie:design:events:v1:'+ctx.binding;
}
/** The only new public entry; strict action schemas, no caller-supplied actor, workbook or function. */
function wpDesignAccess(input,token){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('美工請求無效');
 var keys=Object.keys(input).sort().join(','),action=input.action;
 if(action==='status'&&keys==='action,companyId'){
  var ctx=wpDesignContext_(input,token,false),write=false;
  try{wpDesignContext_(input,token,true);write=true;}catch(e){}
  // Status validates the configured workbook but returns no resource IDs or private data.
  wpDesignResource_(ctx);
  return {companyId:'jie',scope:ctx.scope,writesEnabled:write};
 }
 if(action==='read'&&keys==='action,companyId,scope'){
  wpDesignContext_(input,token,false);
  return Object.assign({scope:input.scope},wpDesignService_(input,token,false).read({companyId:'jie'}));
 }
 if(action==='execute'&&keys==='action,companyId,input,scope'){
  wpDesignContext_(input,token,true);
  var result=wpDesignService_(input,token,true).execute({companyId:'jie'},input.input,{structured:true});
  return Object.assign({kind:'committed',scope:input.scope},result);
 }
 throw Error('美工請求無效');
}
