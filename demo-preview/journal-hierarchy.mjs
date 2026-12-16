// Preview-only decoration; do not relocate React-owned nodes or change draft state.
export function installJournalHierarchy(doc=document){
 const root=doc.getElementById('app');if(!root)return;
 function refresh(){
  const list=root.querySelector('.wp-entry-main .entry-task-list');if(!list)return;
  for(const [i,card] of [...list.querySelectorAll('.task-card')].entries()){
   const spot=card.querySelector('.task-number-spot');if(!spot)continue;
   const label='工作 '+(i+1);if(spot.textContent!==label)spot.textContent=label;
  }
 }
 const obs=new MutationObserver(refresh);obs.observe(root,{childList:true,subtree:true,characterData:true});refresh();
 window.addEventListener('pagehide',()=>obs.disconnect(),{once:true});
}
if(document.documentElement.dataset.demoIsolated==='true')installJournalHierarchy();
