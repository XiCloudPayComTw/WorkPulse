// 持有者專用啟用面板：讀取不異動；建立必須二次確認且由原後端鎖保護。
import {cloudCall} from '../../services/cloud.js';
import {mobileSkeleton} from '../../app/mobile-workflow.js';
import {esc} from '../../shared/utils.js';
const messages={
 new:'尚未建立美工資料庫。只有確認從未建立過時，才可建立一份私人工作簿。',
 blocked:'已有部分、舊有或中斷設定。請先由持有者核對私人 Drive 及既有指令碼屬性，不得重建。',
 'wrong-company':'目前公司範圍不符，不可建立或開通美工。',
 disabled:'已有資料庫設定，但正式讀取尚未啟用。請持有者核對原私人工作簿、綁定及服務開關，不得重建。',
 invalid:'現有資料庫未通過私人歸屬或格式驗證。保留原資料並核對設定，不得重建。',
 ready:'美工私人工作簿已通過範圍及歸屬檢查。請至美工頁讀取實際資料以完成驗收。'
};
export function createDesignSetupPage(call=cloudCall){
 let data=null,busy=false,error='',generation=0;
 const reset=()=>{generation++;data=null;busy=false;error='';};
 async function load(initialize=false){
  if(busy||initialize&&data?.state!=='new')return false;
  const seq=++generation;busy=true;data=null;error='';
  try{
   const result=await call('wpDesignAccess',initialize?{action:'initialize',companyId:'jie',confirm:'create-private-workbook'}:{action:'setup',companyId:'jie'});
   if(seq!==generation)return false;
   if(result?.companyId!=='jie'||!Object.hasOwn(messages,result.state)||typeof result.writesEnabled!=='boolean'||result.state!=='ready'&&result.writesEnabled)throw Error('美工設定回應異常');
   data=result;return true;
  }catch(e){if(seq===generation)error=(e.message||'美工設定未確認')+'。請重新讀取，不要重複建立。';return false;}
  finally{if(seq===generation)busy=false;}
 }
 function render(){
  return '<section class="soft-card card-pad-lg section-space" data-wp-design-setup><div class="card-head"><div><h2 class="card-title">美工服務</h2><p class="card-sub">持有者專用，獨立私人資料庫。</p></div><button class="soft-button" data-action="design-setup-load" '+(busy?'disabled':'')+'>重新讀取</button></div>'+
    (busy?mobileSkeleton('正在核對美工設定…'):error?'<p role="alert">'+esc(error)+'</p>':data?'<p role="status">'+esc(messages[data.state])+'</p>'+
     (data.state==='new'?'<button class="soft-button primary" data-action="design-setup-create">建立私人美工資料庫</button><p class="small muted">只建立空庫；不會啟用寫入、匯入目錄或改動出勤／日誌資料。</p>':
      data.state==='ready'?'<p class="notice">'+(data.writesEnabled?'正式寫入已啟用，請確認備份及員工權限。':'目前僅可讀取。完成私人備份、讀取與角色核對後，由持有者在 GAS 指令碼屬性設定 WORKPULSE_DESIGN_WRITES_ENABLED=true；不自動開寫。')+'</p>':''):'<p class="small muted">讀取設定後即可核對。</p>')+'</section>';
 }
 return {reset,load,render,busy:()=>busy,canCreate:()=>!busy&&data?.state==='new'};
}
