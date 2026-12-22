// 正式美工顯示層：僅使用伺服器確認快照，不持久化或產生展示資料。
import {esc,localISODate} from '../../shared/utils.js';

export function designProjectView(s,projectId,writable,capture=false){
 const h=esc,p=s.projects.find(x=>x.id===projectId)||s.projects[0];
 if(!p)return '<p class="small muted">目前沒有案件，請先新增店家及案件。</p>';
 const store=s.stores.find(x=>x.id===p.storeId)?.name||'—',total=p.tasks.length,done=p.tasks.filter(t=>t.done).length;
 const progress=total?Math.round(done/total*100):0;
 const action=(task,mode,label,disabled=false)=>'<button type="button" class="soft-button wp-design-task-action" data-action="design-task" data-project="'+h(p.id)+'" data-task="'+h(task.id)+'" data-mode="'+mode+'" aria-label="'+h(label+' '+task.title)+'"'+(disabled?' disabled':'')+'>'+h(label)+'</button>';
 const tasks=p.tasks.map((t,i)=>'<div class="wp-design-task'+(t.done?' is-done':'')+'" data-design-task-id="'+h(t.id)+'" data-design-project-id="'+h(p.id)+'"'+(writable&&!capture?' draggable="true"':'')+'><span class="wp-design-task-mark" aria-hidden="true">'+(t.done?'✓':'○')+'</span><div><strong>'+h(t.title)+'</strong><small>'+h(t.category)+(t.required?' · 必要':'')+'</small></div>'+(writable&&!capture?'<div class="wp-design-task-actions">'+action(t,'complete',t.done?'取消完成':'完成')+action(t,'up','↑',i===0)+action(t,'down','↓',i===total-1)+action(t,'remove','移除')+'</div>':'')+'</div>').join('');
 const available=s.templates.filter(t=>!p.tasks.some(x=>x.templateId===t.id));
 const library=writable&&!capture?'<aside class="wp-design-library"><h3>製作項目庫</h3><div class="wp-design-library-list">'+available.map(t=>'<button type="button" class="soft-button wp-design-template-button" data-action="design-template-add" data-project="'+h(p.id)+'" data-template="'+h(t.id)+'"><span>'+h(t.title)+'</span><small>'+h(t.category)+'</small><b aria-hidden="true">＋</b></button>').join('')+(available.length?'':'<p class="small muted">尚無可加入的項目。</p>')+'</div></aside>':'';
 return '<div class="wp-design-project'+(capture?' wp-design-capture':'')+'"><div class="wp-design-project-head">'+(!capture?'<label class="form-group"><span class="field-label">選擇案件</span><select class="input" data-design-project>'+s.projects.map(x=>'<option value="'+h(x.id)+'"'+(x.id===p.id?' selected':'')+'>'+h(x.title)+'</option>').join('')+'</select></label>':'')+'<div><h3>'+h(p.title)+'</h3><p class="small muted">'+h(store)+' · '+h(p.date)+' · 截止 '+h(p.dueDate||'未設定')+'</p></div><button type="button" class="soft-button" data-action="design-capture">'+(capture?'結束截圖模式':'截圖模式')+'</button></div><div class="wp-design-progress"><div><strong>'+done+' / '+total+' 項完成</strong><b>'+progress+'%</b></div><progress max="100" value="'+progress+'" aria-label="案件完成進度"></progress></div><div class="wp-design-project-grid"><div class="wp-design-task-list">'+(tasks||'<p class="small muted">尚未配置製作項目。</p>')+'</div>'+library+'</div></div>';
}

export function designTemplateView(templates){
 const groups=new Map();
 for(const t of templates){if(!groups.has(t.category))groups.set(t.category,[]);groups.get(t.category).push(t);}
 return templates.length?'<div class="wp-design-template-groups">'+[...groups].map(([category,rows])=>'<section><h3>'+esc(category)+' <small>'+rows.length+'</small></h3><div class="wp-design-template-grid">'+rows.map(t=>'<div class="wp-design-template-chip">'+esc(t.title)+'</div>').join('')+'</div></section>').join('')+'</div>':'<p class="small muted">尚未建立製作項目，請新增或匯入公司項目庫。</p>';
}

export function designStockView(s,stock,writable){
 const h=esc;
 return s.products.length?'<div class="wp-design-stock-grid">'+s.products.map(p=>{
  const qty=stock.get(p.id)??0;
  return '<article class="wp-design-stock-card"><small>'+h(p.sku)+'</small><h3>'+h(p.name)+'</h3><p class="small muted">'+h(p.specification)+' · '+h(p.version)+'</p><div class="wp-design-stock-value"><strong>'+qty+'</strong><span>'+h(p.unit)+'</span></div>'+(writable?'<details><summary>盤點加減</summary><form data-design-form="stock.adjustment"><input type="hidden" name="productId" value="'+h(p.id)+'"><label class="form-group"><span class="field-label">日期</span><input class="input" type="date" name="date" required value="'+localISODate()+'"></label><label class="form-group"><span class="field-label">異動數量</span><input class="input" type="number" name="quantity" required min="1" step="1" value="1"></label><label class="form-group"><span class="field-label">盤點原因（必填）</span><input class="input" name="reason" required maxlength="120"></label><div class="wp-design-adjust-buttons"><button class="soft-button" type="submit" name="direction" value="minus"'+(qty===0?' disabled':'')+'>− 減少</button><button class="soft-button primary" type="submit" name="direction" value="plus">＋ 增加</button></div></form></details>':'')+'</article>';
 }).join('')+'</div>':'<p class="small muted">尚無庫存品項。請先到印刷管理新增品項。</p>';
}
