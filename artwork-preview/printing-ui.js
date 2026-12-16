// 印刷介面：所有文字先轉義，表單只送入本機模型，沒有網路呼叫。
import {printRows} from './printing.js';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const input=(label,name,attrs='')=>'<label>'+label+'<input name="'+name+'" '+attrs+'></label>';
const select=(label,name,options)=>'<label>'+label+'<select name="'+name+'" required>'+options.map(([id,text])=>'<option value="'+esc(id)+'">'+esc(text)+'</option>').join('')+'</select></label>';
const panel=(title,body)=>'<article class="panel print-panel"><header><h2>'+title+'</h2></header>'+body+'</article>';
const table=(heads,rows)=>'<div class="table-wrap"><table><thead><tr>'+heads.map(x=>'<th scope="col">'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
const qty=(v,u)=>v.toLocaleString('zh-TW')+' '+esc(u);
export function productCreateForm(data){
 return '<details class="case-create"><summary>＋ 新增印刷品項</summary><form data-form="print-product" class="editor-form">'+select('對應製作項目','familyId',data.templates.map(t=>[t.id,t.category+' · '+t.title]))+input('SKU 編號','sku','required maxlength="80"')+input('品項名稱','name','required maxlength="120"')+input('尺寸／規格','specification','required maxlength="120"')+input('材質','material','required maxlength="80"')+input('版本','version','required value="1" maxlength="40"')+select('計量單位','unit',[['張','張'],['卷','卷']])+'<button type="submit" '+(!data.templates.length?'disabled':'')+'>建立品項</button></form></details>';
}
export function printingEditor(data,v,month,unit){
 // 品項庫顯示所有規格；印刷清單才套用目前選擇的月份與單位。
 const productForm=productCreateForm(data);
 const batchForm='<details class="case-create"><summary>＋ 登記印刷批次</summary><form data-form="print-batch" class="editor-form">'+select('印刷品項','productId',data.products.filter(p=>p.unit===unit).map(p=>[p.id,p.sku+' · '+p.name]))+input('印刷日期','date','type="date" required value="'+esc(month)+'-10"')+input('預計印刷','planned','type="number" min="0" step="1" required')+input('實際印刷','printed','type="number" min="0" step="1" required value="0"')+input('印刷廠（選填）','vendor','maxlength="120"')+'<button type="submit" '+(!data.products.some(p=>p.unit===unit)?'disabled':'')+'>新增批次</button></form></details>';
 const products=data.products.length?table(['SKU','品項','尺寸／規格','材質','版本','單位'],data.products.map(p=>[esc(p.sku),esc(p.name),esc(p.specification),esc(p.material||'未登記'),esc(p.version),esc(p.unit)])):'<p class="muted">尚無印刷品項。可先建立製作項目與品項。</p>';
 // 用已收貨／待點收區分印刷與入庫，實印為零時呈現待印刷。
 const rows=printRows(data,v.batches).slice().sort((a,b)=>b.date.localeCompare(a.date));
 const batches=rows.length?table(['批次／日期','品項','預計印刷','實際印刷','已點收','待點收','印刷廠／狀態'],rows.map(b=>[esc(b.id)+'<br><small>'+esc(b.date)+'</small>',esc(b.product.name),qty(b.planned,unit),'<form data-form="print-actual" data-id="'+esc(b.id)+'" class="inline-print"><input aria-label="實際印刷 '+esc(b.id)+'" name="printed" type="number" min="'+b.received+'" step="1" required value="'+b.printed+'"><button type="submit">更新</button></form>',qty(b.received,unit),qty(b.pending,unit),esc(b.vendor||'未登記')+'<br><span class="print-status '+(!b.printed?'waiting':b.pending?'partial':'received')+'">'+(!b.printed?'待印刷':b.pending?'待點收':'已點收')+'</span>'])):'<p class="muted">此月份與單位尚無批次。</p>';
 return panel('印刷批次管理',batchForm+'<p class="muted">登記實印量不會增加庫存；實際收貨將在下一批庫存管理登記。</p>'+batches)+panel('印刷品項庫',productForm+products);
}
