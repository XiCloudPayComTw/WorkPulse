// 庫存管理畫面：獨立出入庫頁、目前庫存、月底庫存、交易流水與店家累計淨交付。
import {stockView,movementLabels} from './stock.js';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const qty=(n,u)=>n.toLocaleString('zh-TW')+' '+esc(u);
const select=(label,name,options,selected='')=>'<label>'+label+'<select name="'+name+'" required>'+options.map(([id,t])=>'<option value="'+esc(id)+'" '+(id===selected?'selected':'')+'>'+esc(t)+'</option>').join('')+'</select></label>';
const input=(label,name,attrs)=>'<label>'+label+'<input name="'+name+'" '+attrs+'></label>';
const panel=(title,body)=>'<article class="panel stock-panel"><header><h2>'+title+'</h2></header>'+body+'</article>';
const table=(heads,rows)=>rows.length?'<div class="table-wrap"><table><thead><tr>'+heads.map(x=>'<th scope="col">'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>':'<p class="muted">目前沒有符合條件的紀錄。</p>';
// 表單共用日期、登記人及數量欄位；負數只允許盤點調整。
// 已由工作區取得的衍生資料可以重用；獨立呼叫仍維持原本完整計算。
export function stockEditor(data,month,unit,storeId,v=stockView(data,{month,unit,storeId})){
 const products=v.balances.map(r=>[r.product.id,r.product.sku+' · '+r.product.name+'（現有 '+r.current+'）']);
 const stores=data.stores.map(s=>[s.id,s.name]),people=data.people.map(p=>[p,p]);
 const date=input('異動日期','date','type="date" required value="'+esc(month)+'-10" min="'+esc(month)+'-01"');
 const count=(signed=false)=>input('異動數量（'+esc(unit)+'）','quantity','type="number" step="1" '+(signed?'':'min="1" ')+'required');
 // 同步展示只允許目前模擬登入者；正式稽核由伺服器身分產生。
 const operator=select(data.cloud?'目前驗證身分':'目前模擬登記人','operator',people);
 const action=(label,body,disabled)=>'<form data-form="stock-movement" class="editor-form">'+body+'<button type="submit" '+(disabled||!people.length?'disabled':'')+'>'+label+'</button></form>';
 const hidden=kind=>'<input type="hidden" name="kind" value="'+kind+'">';
 const receipt=action('確認點收',hidden('receipt')+select('待點收批次','batchId',v.batches.map(b=>[b.id,b.id+' · '+b.product.name+'（待 '+b.pending+'）']))+date+count()+operator,!v.batches.length);
 const delivery=action('登記店家異動',select('異動類型','kind',[['issue','出庫'],['return','退回']])+select('印刷品項','productId',products)+select('指定店家','storeId',stores)+date+count()+operator,!products.length||!stores.length);
 const correction=action('登記庫存異動',select('異動類型','kind',[['adjustment','盤點調整（正負差額）'],['scrap','報廢（正數）'],['opening','期初庫存（僅首次）']])+select('印刷品項','productId',products)+date+count(true)+operator+input('原因（盤點／報廢必填）','reason','maxlength="120"'),!products.length);
 const forms='<div class="stock-forms"><details class="case-create"><summary>＋ 印刷點收入庫</summary>'+receipt+'</details><details class="case-create"><summary>＋ 指定店家出庫／退回</summary>'+delivery+'</details><details class="case-create"><summary>＋ 盤點／報廢／期初</summary>'+correction+'</details></div>';
 const balance=table(['SKU／品項','目前庫存','所選月底庫存','期初登記'],v.balances.map(r=>[esc(r.product.sku+' · '+r.product.name),'<strong>'+qty(r.current,unit)+'</strong>',qty(r.period,unit),r.canOpen?'可登記':'已有流水']));
 const filter='<div class="stock-filter">'+select('店家明細篩選','stockStore',[['all','全部店家'],...stores],storeId)+'</div>';
 const ledger=table(['日期／流水','異動','品項','店家／批次','數量','交易後餘額',data.cloud?'登記人／原因':'模擬登記人／原因'],v.ledger.map(e=>[esc(e.date)+'<br><small>'+esc(e.id)+'</small>',esc(movementLabels[e.kind]),esc(e.product.name),esc(e.store?.name||e.batchId||'—'),'<strong class="'+(e.delta>0?'stock-in':'stock-out')+'">'+(e.delta>0?'+':'')+qty(e.delta,unit)+'</strong>',qty(e.balance,unit),esc(e.operator||'未登記')+'<br><small>'+esc(e.reason||'')+'</small>']));
 const delivered=table(['店家','品項','截至目前淨交付'],v.deliveries.map(r=>[esc(r.store.name),esc(r.product.name),qty(r.net,unit)]));
 return panel('庫存操作',forms+'<p class="muted">同品項交易日期不可早於最後一筆；修正須追加流水。空資料模式需先建立對應品項、批次或店家。</p>')+panel('品項庫存',balance)+panel('庫存交易紀錄',filter+ledger)+panel('店家累計領取',delivered);
}
