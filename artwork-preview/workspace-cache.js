// 單一工作區的衍生資料快取：只保留最新確認快照及每類分析的一組篩選結果。
// 不存入瀏覽器儲存、不跨工作區、不影響伺服器授權或流水驗證。
const kinds=['dashboard','stock','demand'];
export function createWorkspaceCache(){
 let signature=null;const slots=new Map(),counts={dashboard:0,stock:0,demand:0};
 function reset(){signature=null;slots.clear();}
 // 不只比較版本：同版本但快照內容不同也必須失效；不假設外部資料永遠不變。
 function accept(snapshot){
  const next=JSON.stringify(snapshot);
  if(next===signature)return false;
  slots.clear();signature=next;return true;
 }
 function read(kind,key,compute){
  if(!kinds.includes(kind))throw Error('未知分析快取類別');
  const token=JSON.stringify(key),old=slots.get(kind);
  if(old?.token===token)return old.value;
  // 計算失敗不可保存結果；每類最多一組，避免月份/店家切換造成無限累積。
  const value=compute();slots.set(kind,{token,value});counts[kind]++;return value;
 }
 return {reset,accept,read,metrics:()=>({...counts,slots:slots.size})};
}
