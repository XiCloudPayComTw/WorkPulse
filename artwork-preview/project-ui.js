// 案件工作區畫面：左側任務路線、右側分類任務庫；僅產生 HTML。
import {taskProgress} from '../src/features/artwork/model.js';
// 統一轉義文字及建立按鈕、輸入欄位，防止文字被解讀成 HTML。
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const btn=(action,text,attrs='')=>'<button type="button" data-action="'+action+'" '+attrs+'>'+text+'</button>';
const field=(label,name,attrs='')=>'<label>'+label+'<input name="'+name+'" '+attrs+'></label>';
// 新增標準製作項目表單。
export function templateForm(){return '<form data-form="template" class="editor-form">'+field('製作項目','title','required maxlength="120"')+field('分類','category','required maxlength="60" placeholder="例如：店內資訊"')+'<button type="submit">新增至任務庫</button></form>';}
// 依分類顯示模板，已加入的項目停用再次加入。
export function templateCards(data,p=null,category=null){
 const taken=new Set(p?.tasks.map(t=>t.templateId)??[]);
 const cats=[...new Set(data.templates.map(t=>t.category))];
 const selected=cats.includes(category)?category:cats[0];
 const tabs=globalThis.WP_PREVIEW_CATALOG&&cats.length?'<div class="catalog-tabs" role="group" aria-label="製作項目分類">'+cats.map(c=>'<button type="button" data-catalog-category="'+esc(c)+'" aria-pressed="'+String(c===selected)+'">'+esc(c)+' <small>'+data.templates.filter(t=>t.category===c).length+'</small></button>').join('')+'</div>':'';
 return tabs+(cats.length?cats.map(c=>'<section class="library-group" data-catalog-group="'+esc(c)+'" '+(tabs&&c!==selected?'hidden':'')+'><h3>'+esc(c)+'</h3><div class="library-items">'+data.templates.filter(t=>t.category===c).map(t=>{
  const used=taken.has(t.id),spare=globalThis.WP_PREVIEW_CATALOG?.some(x=>x.id===t.id&&x.spare);
  return '<div class="library-item '+(used?'used':'')+'" data-library-id="'+esc(t.id)+'" '+(p&&!used?'draggable="true" data-drag-kind="template" data-drag-id="'+esc(t.id)+'"':'')+' title="'+esc(t.title)+'"><span>'+esc(t.title)+(spare?' <small class="catalog-spare">有備品</small>':'')+'</span>'+(p?btn('add-template',used?'已加入':'＋','data-id="'+esc(t.id)+'" '+(used?'disabled':'')+' aria-label="'+esc('加入 '+t.title)+'"'):'')+'</div>';
 }).join('')+'</div></section>').join(''):'<p class="muted">尚無項目，請先新增任務庫。</p>');
}
// 案件建立、選擇、進度條、拖曳插槽、勾選與鍵盤替代操作。
export function projectEditor(data,selected,today='2026-12-10',category=null){
// 找出選定案件及店家選項；沒有案件時顯示建立入口。
 const p=data.projects.find(p=>p.id===selected);
 const options=data.stores.map(s=>'<option value="'+esc(s.id)+'">'+esc(s.name)+'</option>').join('');
 const create='<details class="case-create" '+(!data.projects.length?'open':'')+'><summary>＋ 建立案件</summary><form data-form="case" class="editor-form"><label>店家<select name="storeId" required>'+options+'<option value="__new">新增店家</option></select></label>'+field('新店家名稱（選新增店家時填）','newStoreName','maxlength="120"')+field('案件名稱','title','required maxlength="120"')+field('成立日期','date','type="date" required value="'+esc(today)+'"')+field('截止日期','dueDate','type="date"')+'<button type="submit">建立案件</button></form></details>';
 if(!p)return create+'<div class="empty"><strong>尚未選擇案件</strong><span>先建立案件，再加入製作項目。</span></div>';
// 即時計算進度並建立每個任務前後的拖曳插槽。
 const pr=taskProgress(p),slot=i=>'<div class="drop-slot" data-slot="'+i+'"><span>拖放至此</span></div>';
// 任務列包含穩定 ID、完成狀態、拖曳把手及排序按鈕。
 const rows=p.tasks.map((t,i)=>{
 const id='data-id="'+esc(t.id)+'" ',label=esc(t.title);
 return slot(i)+'<div class="task-row '+(t.done?'done':'')+'" data-task-id="'+esc(t.id)+'"><span class="drag-handle" draggable="true" data-drag-kind="task" data-drag-id="'+esc(t.id)+'" title="拖曳排序" aria-hidden="true">⠿</span><label class="task-check"><input type="checkbox" data-action="complete" '+id+(t.done?'checked':'')+' aria-label="'+esc('完成 '+t.title)+'"><span><strong>'+label+'</strong><small>'+esc(t.category)+'</small></span></label><span class="task-status">'+(t.done?'已完成':'待製作')+'</span><div class="task-actions">'+btn('up','↑',id+(i===0?'disabled ':'')+'aria-label="'+esc('上移 '+t.title)+'"')+btn('down','↓',id+(i===p.tasks.length-1?'disabled ':'')+'aria-label="'+esc('下移 '+t.title)+'"')+btn('remove','移除',id+'aria-label="'+esc('移除 '+t.title)+'"')+'</div></div>';
 }).join('');
 return create+'<div class="case-summary panel"><label>目前案件<select id="project-select">'+data.projects.map(x=>'<option value="'+esc(x.id)+'" '+(x.id===p.id?'selected':'')+'>'+esc(x.title)+'</option>').join('')+'</select></label><div class="case-progress"><div><strong>'+pr.completed+' / '+pr.total+' 項</strong><b data-project-percent="'+(pr.percent??'none')+'">'+(pr.percent===null?'尚未配置':pr.percent+'%')+'</b></div><progress max="100" value="'+(pr.percent??0)+'" aria-label="案件完成進度"></progress><small>截止 '+esc(p.dueDate||'未設定')+' · 伺服器確認後更新</small></div></div><div class="project-grid"><article class="panel task-panel"><header><h2>本案製作路線</h2><p>拖曳把手排序，或使用上下箭頭；拖入任務庫項目後才新增。</p></header><div class="task-list" id="task-list">'+rows+slot(p.tasks.length)+'</div><form data-form="custom" class="editor-form compact">'+field('自訂製作項目','title','required maxlength="120"')+field('分類','category','maxlength="60" placeholder="其他"')+'<button type="submit">加入本案</button></form></article><article class="panel library-panel"><header><h2>標準製作項目庫</h2><p>將色塊拖至左側路線，或按＋加入。已加入項目不可重複加入。</p></header>'+templateCards(data,p,category)+'</article></div>';
}
