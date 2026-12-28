import {esc} from '../shared/utils.js';
import {icon} from '../shared/icons.js';

let activeConfirmation=null;
// Security/session teardown must settle any pending confirmation as cancel, never navigate.
export function cancelConfirmation(){activeConfirmation?.(false,false);}

export function confirmLeave(title,message,okLabel='確定離開'){
 return new Promise(resolve=>{
  if(activeConfirmation||document.querySelector('.wp-confirm-dialog')){resolve(false);return;}
  const origin=document.activeElement,dialog=document.createElement('dialog');
  dialog.className='wp-confirm-dialog';
  const destructive=/撤銷|撤權|刪除|移除|捨棄|停用|清除|放棄/.test(title+' '+okLabel);
  dialog.dataset.intent=destructive?'danger':'primary';
  dialog.setAttribute('aria-labelledby','wp-confirm-title');dialog.setAttribute('aria-describedby','wp-confirm-description');
  dialog.innerHTML='<div class="wp-dialog-symbol" aria-hidden="true">'+icon(destructive?'shield':'check',22)+'</div><h2 id="wp-confirm-title">'+esc(title)+'</h2><p id="wp-confirm-description">'+esc(message)+'</p><div class="wp-confirm-actions"><button type="button" class="soft-button" value="cancel">取消</button><button type="button" class="soft-button primary" value="ok">'+esc(okLabel)+'</button></div>';
  document.body.append(dialog);
  let settled=false;
  const finish=(ok,restoreFocus=true)=>{
   if(settled)return;
   settled=true;activeConfirmation=null;
   if(dialog.open)dialog.close(ok?'ok':'cancel');
   dialog.remove();
   if(restoreFocus&&origin?.isConnected)origin.focus?.({preventScroll:true});
   resolve(ok);
  };
  activeConfirmation=finish;
  if(typeof dialog.showModal!=='function'){finish(false);return;}
  dialog.addEventListener('click',e=>{
   const b=e.target.closest('button');
   if(b)finish(b.value==='ok');
  });
  dialog.addEventListener('cancel',e=>{e.preventDefault();finish(false);});
  // Native close is a fallback, not the sole completion path: browsers may queue
  // the close event on an animation frame, including hidden/sandboxed documents.
  dialog.addEventListener('close',()=>finish(dialog.returnValue==='ok'),{once:true});
  try{dialog.showModal();dialog.querySelector('button')?.focus();}
  catch{finish(false);}
 });
}
