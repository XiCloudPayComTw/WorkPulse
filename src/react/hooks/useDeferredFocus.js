import {useCallback,useLayoutEffect,useRef} from 'react';
export function useDeferredFocus(ref){
 const frame=useRef(null);
 useLayoutEffect(()=>()=>{if(frame.current!==null)cancelAnimationFrame(frame.current);frame.current=null;},[]);
 return useCallback(()=>{
  if(frame.current!==null)cancelAnimationFrame(frame.current);
  frame.current=requestAnimationFrame(()=>{frame.current=null;if(ref.current?.isConnected)ref.current.focus();});
 },[ref]);
}
