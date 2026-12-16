/** WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1
 * Private resource map, no discovery or creation of workbooks.
 */
function wpFixedRangeResource_(primaryMonth,primaryId,raw){
 var extra=raw?JSON.parse(raw):[];
 if(!Array.isArray(extra)||extra.length>11)throw Error('測試月份設定不符');
 var books=[{month:primaryMonth,id:primaryId}].concat(extra),ids=new Set(),months=new Set();
 books.forEach(function(x){
  if(!x||Object.keys(x).sort().join(',')!=='id,month'||typeof x.month!=='string'||wpMonth_(x.month)!==x.month||typeof x.id!=='string'||!/^[A-Za-z0-9_-]{8,200}$/.test(x.id)||ids.has(x.id)||months.has(x.month))throw Error('測試月份或工作簿重複');
  ids.add(x.id);months.add(x.month);
 });
 return books.sort(function(a,b){return a.month.localeCompare(b.month);});
}
function wpFixedRangeMonths_(books,start,end){
 var a=wpDate_(start),b=wpDate_(end);
 if(a!==start||b!==end||a>b||(Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/86400000>365)throw Error('查詢日期不符');
 var cursor=a.slice(0,7),last=b.slice(0,7),result=[];
 while(cursor<=last){
  var item=books.find(function(x){return x.month===cursor;});
  if(!item||result.length>=12)throw Error('缺少指定月份，不得以空資料取代');
  result.push(item);
  var y=Number(cursor.slice(0,4)),m=Number(cursor.slice(5));
  cursor=m===12?String(y+1).padStart(4,'0')+'-01':cursor.slice(0,5)+String(m+1).padStart(2,'0');
 }
 return result;
}
