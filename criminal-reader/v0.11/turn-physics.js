import {foldState} from "./page-curl.js";
const limit=(v,a,b)=>Math.min(b,Math.max(a,v));

// Invert the same perspective projection used by the sheet renderer.
// While held, one pixel of finger travel is one pixel of free-edge travel.
export function dragProgress(w,h,inward,lift,origin,dir){
  const target=Math.min(Math.max(0,inward),w*1.65);
  if(!target || !(w>0 && h>0))return 0;
  let low=0,high=.99;
  for(let i=0;i<12;i++){
    const p=(low+high)/2;
    const {r,eye}=foldState(w,h,p,lift,origin,dir);
    const projected=w/2-(w/2-2*p*w)/(1-2*r/eye);
    if(projected<target)low=p;else high=p;
  }
  return (low+high)/2;
}
export function willTurn(inward,width,speed){
  const distance=inward/Math.max(1,width);
  return (distance>.53 && speed>-.42) || (distance>.095 && speed>.48);
}
export function settleDuration({remaining,velocity,automatic,rapid,backlog}){
  if(rapid || backlog)
    return limit(58+remaining*75-Math.max(0,velocity-.65)*15,58,backlog>1?90:135);
  if(automatic)return 305;
  return limit(130+remaining*278-Math.max(0,velocity)*65,110,395);
}
