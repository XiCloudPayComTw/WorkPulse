// 候選容量：事件數與序列化字元雙重上限；字元不是 UTF-8 位元組。
export const ARTWORK_EVENT_LIMIT=1000;
export const ARTWORK_EVENT_BYTES=24000; // 舊名稱保留相容；實際檢查 JavaScript 字串長度。
export const ARTWORK_TOTAL_CHARS=2000000;
// 完整流水讀取前後皆可檢查；達上限仍能讀取、備份，不可追加超額資料。
export function artworkCapacity(events){
 if(!Array.isArray(events)||events.length>ARTWORK_EVENT_LIMIT)throw Error('流水容量超限');
 let chars=0;
 for(const e of events){
  const raw=JSON.stringify(e);
  if(typeof raw!=='string'||raw.length>ARTWORK_EVENT_BYTES)throw Error('單次事件過大');
  chars+=raw.length;
  if(chars>ARTWORK_TOTAL_CHARS)throw Error('流水總字元容量超限');
 }
 const ratio=Math.max(events.length/ARTWORK_EVENT_LIMIT,chars/ARTWORK_TOTAL_CHARS);
 return {events:events.length,chars,eventLimit:ARTWORK_EVENT_LIMIT,charLimit:ARTWORK_TOTAL_CHARS,warning:ratio>=.8,full:ratio>=1};
}
