// 人員選擇共用工具：維護合法人員與瀏覽器選取偏好，不等同登入授權。
const SELECTED_PERSON_KEY='workpulse:selected-person:v1';
// 若記憶的人員不存在於可用清單，回退至第一位人員。
export function resolvePerson(people,storedId){
 const list=Array.isArray(people)?people:[];
 return list.some(e=>e.id===storedId)?storedId:(list[0]?.id||'');
}
// 讀取本機偏好，仍須依當前人員清單確認是否合法。
export function readPreferredPerson(storage){
 try{return storage?.getItem(SELECTED_PERSON_KEY)||'';}catch{return '';}
}
export function readSelectedPerson(storage,people,{fallback=true}={}){
 const id=readPreferredPerson(storage);
 return fallback?resolvePerson(people,id):(Array.isArray(people)&&people.some(e=>e.id===id)?id:'');
}
// 儲存偏好並讀回確認；儲存被禁用時回傳失敗。
export function writeSelectedPerson(storage,id){
 try{if(!storage)return false;storage.setItem(SELECTED_PERSON_KEY,id);return storage.getItem(SELECTED_PERSON_KEY)===id;}catch{return false;}
}
// 以 Unicode 字元取得短顯示名稱，避免直接切斷代理字元。
export function shortPersonName(name){
 const points=Array.from(String(name||''));
 return points.slice(-2).join('')||'人員';
}
// 依現有 900px 分界判斷手機視窗；不調整原響應式政策。
export function isMobileViewport(){
 return typeof window!=='undefined'&&typeof window.matchMedia==='function'&&
  window.matchMedia('(max-width:900px)').matches;
}
