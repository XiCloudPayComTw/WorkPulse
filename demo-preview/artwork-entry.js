// 僅合併模擬包使用：不修改正式主程式、路由或 React 導覽根節點。
export function canShowDemoArtwork({isolated,company,desktop,cloud}){
 return isolated===true&&company==='jie'&&desktop===true&&cloud===false;
}
// 根據原網站實際選中的公司同步入口；直接開啟展示頁不是正式授權。
export function installDemoArtworkEntry(doc=document,win=window){
 const root=doc.getElementById('app');
 if(!root||doc.documentElement.dataset.demoIsolated!=='true'||typeof win.google!=='undefined')return;
 const viewport=win.matchMedia('(min-width:901px)');
 let link=null;
 function sync(){
  const rail=root.querySelector('.sidebar [data-wp-company-list]'),active=rail?.querySelectorAll('[data-company][aria-pressed="true"]');
  const company=active?.length===1?active[0].dataset.company:null;
  const host=root.querySelector('.main .wp-top-features');
  if(!host||!canShowDemoArtwork({isolated:doc.documentElement.dataset.demoIsolated==='true',company,desktop:viewport.matches,cloud:typeof win.google!=='undefined'})){
   if(link?.isConnected)link.remove();return;
  }
  // 入口為 React nav-list 的兄弟節點；重繪不覆蓋，且僅建立一個連結。
  if(!link){
   link=doc.createElement('a');link.className='wp-demo-artwork-entry';link.dataset.demoArtworkEntry='true';
   link.href='./artwork-preview.html';link.target='_blank';link.rel='noopener noreferrer';
   link.textContent='✦ 美工管理';link.setAttribute('aria-label','美工管理（另開模擬分頁）');
  }
  if(link.parentNode!==host)host.append(link);
 }
 // 展示包才監看殼層變更，不用輪詢；pagehide 釋放，bfcache 返回時恢復。
 const observer=new win.MutationObserver(sync);
 function start(){observer.observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:['aria-pressed']});viewport.addEventListener('change',sync);sync();}
 function stop(){observer.disconnect();viewport.removeEventListener('change',sync);}
 win.addEventListener('pagehide',stop);win.addEventListener('pageshow',e=>{if(e.persisted)start();});
 start();
}
