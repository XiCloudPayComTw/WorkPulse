// 共用選中背景：固定一個元素，不使用持續動畫迴圈。
export function createSlidingSelection(doc,className='wp-preview-slider'){
 const node=doc.createElement('span');node.className=className;node.setAttribute('aria-hidden','true');
 let host=null,old=null;
 return function update(next,target,color){
  if(!next||!target||!next.isConnected||!target.getClientRects().length){node.remove();host=null;old=null;return;}
  const r=target.getBoundingClientRect(),p=next.getBoundingClientRect();
  const box={x:r.left-p.left-next.clientLeft+next.scrollLeft,y:r.top-p.top-next.clientTop+next.scrollTop,w:r.width,h:r.height};
  if(host!==next){node.remove();host=next;old=null;}
  if(node.parentNode!==next){next.prepend(node);if(old)node.getBoundingClientRect();}
  const same=old&&Object.keys(box).every(k=>Math.abs(box[k]-old[k])<.5);
  node.style.setProperty('--slide-color',color);
  if(same)return;
  if(!old)node.classList.add('wp-slide-initial');
  Object.assign(node.style,{width:box.w+'px',height:box.h+'px',transform:'translate('+box.x+'px,'+box.y+'px)'});
  if(!old){node.getBoundingClientRect();node.classList.remove('wp-slide-initial');}
  old=box;
 };
}
