// 需求統計 UI：排行、個別品項趨勢、店家明細與補印參考，不執行採購。
import {demandAnalysis} from './demand.js';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=n=>n.toLocaleString('zh-TW');
const pct=n=>n===null?'—':(n*100).toFixed(1)+'%';
const panel=(title,body)=>'<article class="panel demand-panel"><header><h2>'+title+'</h2></header>'+body+'</article>';
const table=(heads,rows)=>rows.length?'<div class="table-wrap"><table><thead><tr>'+heads.map(h=>'<th scope="col">'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>':'<p class="muted">尚無符合條件的資料。</p>';
// 零軸支援負淨出庫，沒有品項歷史的月份顯示破折號而非假零值。
function trend(row){
 const vals=row.history.filter(h=>h.known).map(h=>h.net),min=Math.min(0,...vals),max=Math.max(1,...vals);
 const y=n=>20+(max-n)/(max-min)*128,zero=y(0),step=510/Math.max(1,row.history.length);
 const bars=row.history.map((h,i)=>{const x=58+i*step,w=Math.min(45,step*.58);
  return (h.known?'<rect x="'+x+'" y="'+Math.min(zero,y(h.net))+'" width="'+w+'" height="'+Math.max(1,Math.abs(zero-y(h.net)))+'" rx="3" fill="'+(h.net<0?'#ad2855':'#7140c6')+'"/><text x="'+(x+w/2)+'" y="'+(h.net<0?Math.min(165,y(h.net)+13):Math.max(12,y(h.net)-5))+'" text-anchor="middle">'+num(h.net)+'</text>':'<text x="'+(x+w/2)+'" y="'+(zero-5)+'" text-anchor="middle">—</text>')+'<text x="'+(x+w/2)+'" y="184" text-anchor="middle">'+esc(h.month.slice(5))+'月</text>';
 }).join('');
 return '<svg class="demand-chart" viewBox="0 0 600 194" role="img" aria-label="品項每月淨出庫量"><line x1="45" x2="585" y1="'+zero+'" y2="'+zero+'" stroke="#94a3b8"/>'+bars+'</svg>';
}
// 選取品項只影響細節；排行及補印表保留同單位的全部品項。
// 切換 SKU 僅重新繪製明細，不必再次聚合所有品項。
export function demandEditor(data,month,unit,selected,rows=demandAnalysis(data,{month,unit})){
 const row=rows.find(r=>r.product.id===selected)??rows[0];
 const ranking=table(['品項／SKU','採用店家','採用率','出庫','退回','淨出庫','前月比較','重複領取店家'],rows.map(r=>[esc(r.product.name)+'<br><small>'+esc(r.product.sku)+'</small>',r.current.adopted+' / '+data.stores.length,pct(r.current.rate),num(r.current.gross),num(r.current.returned),num(r.current.net),'<span class="'+(r.delta>0?'stock-in':r.delta<0?'stock-out':'')+'">'+esc(r.status)+(r.growth===null?'':' '+pct(r.growth))+'</span>',num(r.current.repeat)+' 家']));
 const restock=table(['品項','三月平均目標','月底庫存','已印待點收','建議補印'],rows.map(r=>[esc(r.product.name),r.suggestion?num(r.suggestion.target):'資料不足',num(r.stock),num(r.pending),r.suggestion?'<strong data-restock="'+esc(r.product.id)+'">'+num(r.suggestion.quantity)+' '+esc(unit)+'</strong>':'—']));
 const select='<label class="demand-select">分析品項<select name="demandProduct">'+rows.map(r=>'<option value="'+esc(r.product.id)+'" '+(r===row?'selected':'')+'>'+esc(r.product.name+' · '+r.product.sku)+'</option>').join('')+'</select></label>';
 const details=row?select+trend(row)+'<h3 class="demand-subhead">每月異動</h3>'+table(['月份','印刷','出庫','退回','淨出庫','採用店家'],row.history.map(h=>[esc(h.month),...['printed','gross','returned','net','adopted'].map(k=>h.known?num(h[k]):'—')]))+ '<h3 class="demand-subhead">店家明細</h3>'+table(['店家','本月淨交付','出庫日期數'],data.stores.map(s=>{const v=row.current.byStore.get(s.id);return [esc(s.name),num(v?.net??0),num(v?.issueDates.size??0)];})):'<div class="empty"><strong>尚無可分析品項</strong><span>建立品項後查看。</span></div>';
 return '<div data-demand-report="true" data-demand-unit="'+esc(unit)+'" class="demand-dashboard"><div class="demand-main">'+panel('產品採用與需求排行','<p class="muted">淨交付大於零才計為採用；母數為目前資料中的店家。重複領取為同月不同出庫日期至少兩天，不等於獨立補貨訂單。</p>'+ranking)+panel('補印參考（非自動採購）','<p class="muted">最近三個選定月份平均淨出庫，向上取整為一個月目標，再扣除所選月底庫存與已印待點收。缺歷史或任一月淨出庫為負時不建議；不計未印計畫、交期與安全庫存。</p>'+restock)+'</div><div class="demand-side">'+panel('單一品項趨勢與店家明細',details)+'</div></div>';
}
