/** WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1
 * Optional isolated Dian sheet-backed document adapter. No automatic property migration.
 */
var WP_DIAN_BRIEF_HEADERS_=['date','part','text'];
function wpFixedDianSheetConfig_(){
 var p=PropertiesService.getScriptProperties(),mode=p.getProperty('WP_FIXED_DIAN_LAB_DISPATCH_STORAGE')||'property';
 if(mode==='property')return null;
 if(mode!=='sheet')throw Error('工作單儲存模式不符');
 var id=String(p.getProperty('WP_FIXED_DIAN_LAB_DISPATCH_BOOK')||''),ns=String(p.getProperty('WP_FIXED_DIAN_LAB_DISPATCH_NAMESPACE')||'');
 if(!/^[A-Za-z0-9_-]{8,200}$/.test(id)||!/^[a-f0-9]{32}$/.test(ns))throw Error('工作單隔離工作簿未配置');
 return {id:id,namespace:ns};
}
function wpFixedDianSheetRows_(r){
 if(!r.storage)throw Error('工作單儲存未配置');
 var book=SpreadsheetApp.openById(r.storage.id);
 if(book.getId()!==r.storage.id||book.getSheets().map(function(s){return s.getName();}).sort().join(',')!=='BriefDocuments,LabGuard')throw Error('工作單隔離表不符');
 var guard=book.getSheetByName('LabGuard'),mark='workpulse:dian:dispatch:fixed-role:v1:'+r.storage.namespace+':'+r.month;
 if(guard.getLastRow()!==1||guard.getLastColumn()!==1||guard.getRange(1,1,1,1).getValues()[0][0]!==mark||guard.getRange(1,1,1,1).getFormulas()[0][0])throw Error('隔離標記不符');
 var sheet=book.getSheetByName('BriefDocuments'),count=sheet.getLastRow();
 if(count<1||count>1500||sheet.getLastColumn()!==3)throw Error('工作單容量不符');
 var range=sheet.getRange(1,1,count,3),values=range.getValues();
 if(range.getFormulas().some(function(row){return row.some(Boolean);})||JSON.stringify(values[0])!==JSON.stringify(WP_DIAN_BRIEF_HEADERS_))throw Error('工作單表結構不符');
 var records=new Map();
 values.slice(1).forEach(function(row,i){
  var date=row[0],part=row[1],text=row[2];
  if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date)||date.slice(0,7)!==r.month||new Date(date+'T00:00:00Z').toISOString().slice(0,10)!==date||!Number.isSafeInteger(part)||part<0||part>=30||typeof text!=='string'||!text.length||text.length>16000)throw Error('工作單片段不符');
  var parts=records.get(date)||[];if(parts[part]!==undefined)throw Error('工作單片段重複');
  parts[part]={text:text,row:i+1};records.set(date,parts);
 });
 records.forEach(function(parts){
  for(var n=0;n<parts.length;n++)if(!parts[n])throw Error('工作單片段缺漏');
  if(parts.map(function(p){return p.text;}).join('').length>450000)throw Error('工作單超過容量');
 });
 return {sheet:sheet,records:records,count:count};
}
function wpFixedDianSheetRead_(date,r){
 var parts=wpFixedDianSheetRows_(r).records.get(date);
 return parts?parts.map(function(p){return p.text;}).join(''):null;
}
function wpFixedDianSheetReplace_(date,expected,text,r){
 var s=wpFixedDianSheetRows_(r),old=s.records.get(date)||[],current=old.length?old.map(function(p){return p.text;}).join(''):null;
 if(current!==expected||typeof text!=='string'||!text.length||text.length>450000)return false;
 var chunks=[];for(var offset=0;offset<text.length;){
  var end=Math.min(offset+16000,text.length);
  if(end<text.length&&/[\uD800-\uDBFF]/.test(text.charAt(end-1)))end--;
  chunks.push(text.slice(offset,end));offset=end;
 }
 if(chunks.length<old.length||chunks.length>30||s.count+chunks.length-old.length>1500)throw Error('工作單片段容量不符');
 function cells(part,value){return {values:[{userEnteredValue:{stringValue:date}},{userEnteredValue:{numberValue:part}},{userEnteredValue:{stringValue:value}}]};}
 var requests=[],id=s.sheet.getSheetId();
 old.forEach(function(p,i){requests.push({updateCells:{start:{sheetId:id,rowIndex:p.row,columnIndex:0},rows:[cells(i,chunks[i])],fields:'userEnteredValue'}});});
 if(chunks.length>old.length)requests.push({appendCells:{sheetId:id,rows:chunks.slice(old.length).map(function(v,i){return cells(old.length+i,v);}),fields:'userEnteredValue'}});
 var fresh=wpFixedDianResource_();
 if(fresh.scope!==r.scope||fresh.props.getProperty('WP_FIXED_DIAN_LAB_DISPATCH_WRITES')!=='true')throw Error('工作單停寫或範圍改變');
 Sheets.Spreadsheets.batchUpdate({requests:requests},r.storage.id);
 return wpFixedDianSheetRead_(date,r)===text;
}
