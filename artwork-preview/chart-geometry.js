// Original cubic interpolation: horizontal tangents at samples, no overshoot between endpoints.
export function smoothPath(points){
 if(!points.length)return '';
 let d='M'+points[0].join(' ');
 for(let i=1;i<points.length;i++){
  const [a,b]=points[i-1],[x,y]=points[i],mid=(a+x)/2;
  d+=' C'+mid+' '+b+' '+mid+' '+y+' '+x+' '+y;
 }
 return d;
}
export function trendDomain(values){
 const min=Math.min(0,...values),max=Math.max(0,...values);
 return {min,max:max===min?min+1:max};
}
export function ringSegments(values,radius=49){
 if(!Number.isFinite(radius)||radius<=0||values.some(v=>!Number.isFinite(v)||v<0))return [];
 const total=values.reduce((a,b)=>a+b,0);if(!total)return [];
 const full=2*Math.PI*radius,nonzero=values.filter(v=>v>0).length;let start=0;
 return values.map((v,index)=>{
  const length=v/total*full,gap=nonzero>1?Math.min(3,length*.18):0;
  const result={index,length:Math.max(0,length-gap),offset:-(start+gap/2),full,percent:v/total*100};
  start+=length;return result;
 }).filter(v=>v.length>0);
}
