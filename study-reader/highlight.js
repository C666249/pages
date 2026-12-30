// Text source coordinates are normalized to the original PDF viewport, not screen pixels.
export const normalized=s=>String(s||'').normalize('NFKC').replace(/\s+/g,'').toLowerCase();
const clamp=n=>Math.max(0,Math.min(1,n));
export function matchingRanges(runs,q){
 q=normalized(q);if(!q)return [];
 let flat='',refs=[];
 for(let i=0;i<runs.length;i++){
  let offset=0;
  for(const ch of String(runs[i].text||'')){
   const n=normalized(ch);
   flat+=n;
   for(let j=0;j<n.length;j++)refs.push({i,start:offset,end:offset+ch.length});
   offset+=ch.length;
  }
 }
 const hits=[];
 for(let a=flat.indexOf(q);a>=0;a=flat.indexOf(q,a+q.length)){
  let group=[];
  for(const ref of refs.slice(a,a+q.length)){
   const prev=group.at(-1);
   if(prev?.i===ref.i)prev.end=ref.end;else group.push({...ref});
  }
  hits.push(group);
  if(hits.length>=80)break;
 }
 return hits;
}
const multiply=(a,b)=>[a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]];
function bounds(points,w,h){
 const xs=points.map(p=>p[0]/w),ys=points.map(p=>p[1]/h),l=clamp(Math.min(...xs)),t=clamp(Math.min(...ys)),r=clamp(Math.max(...xs)),b=clamp(Math.max(...ys));
 return r>l&&b>t?{x:l,y:t,w:r-l,h:b-t}:null;
}
export function pdfMatches(content,vp,q){
 const runs=content.items.filter(x=>typeof x.str==='string'&&x.str.length).map(item=>({text:item.str,item}));
 const ctx=document.createElement('canvas').getContext('2d');
 return matchingRanges(runs,q).flatMap(group=>group.map(({i,start,end})=>{
  const {item,text}=runs[i],style=content.styles[item.fontName]||{},m=multiply(vp.transform,item.transform);
  let angle=Math.atan2(m[1],m[0]);if(style.vertical)angle+=Math.PI/2;
  const h=Math.hypot(m[2],m[3])||Math.hypot(m[0],m[1]),width=(style.vertical?item.height:item.width)*vp.scale;
  if(!h||!width)return null;
  ctx.font=h+'px '+(style.fontFamily||'sans-serif');
  const total=ctx.measureText(text).width||text.length;
  let f1=ctx.measureText(text.slice(0,start)).width/total,f2=ctx.measureText(text.slice(0,end)).width/total;
  if(item.dir==='rtl'){const x=f1;f1=1-f2;f2=1-x}
  const a=Math.cos(angle),b=Math.sin(angle),nx=-b,ny=a,ascent=Number.isFinite(style.ascent)?style.ascent:Number.isFinite(style.descent)?1+style.descent:.8;
  const point=(x,y)=>[m[4]+a*x+nx*y,m[5]+b*x+ny*y];
  return bounds([point(f1*width,-ascent*h),point(f2*width,-ascent*h),point(f1*width,(1-ascent)*h),point(f2*width,(1-ascent)*h)],vp.width,vp.height);
 })).filter(Boolean);
}
export function ocrWords(data,w,h){
 return (data.words||[]).filter(x=>x.text?.trim()&&x.bbox).map(x=>({text:x.text,...bounds([[x.bbox.x0,x.bbox.y0],[x.bbox.x1,x.bbox.y1]],w,h)})).filter(x=>x.w>0&&x.h>0);
}
export function ocrMatches(runs,q){
 // OCR provides word boxes; never invent exact character positions inside a recognized word.
 return matchingRanges(runs,q).flatMap(g=>g.map(({i})=>runs[i])).map(({x,y,w,h})=>({x,y,w,h}));
}
