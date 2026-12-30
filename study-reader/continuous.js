import {pdfMatches,ocrMatches} from './highlight.js?v=014';
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const GAP=10,MAX_PAGES=7,SHARP_PIXELS=8000000,SHARP_TOTAL=18000000,PREVIEW_PIXELS=1700000,RESIDENT_LIMIT=27000000,MAX_EDGE=8192;
export class ContinuousReader {
 constructor(stage,{total,record,openPdf,onPage,onAnchor,onNotice,onTap,ocrGeometry}){
  Object.assign(this,{stage,total,record,openPdf,onPage,onAnchor,onNotice,onTap,ocrGeometry});
  this.rows=[];this.generation=0;this.running=false;this.enabled=false;this.zoom=1;this.want=[];this.sharp=new Set();this.doc=null;this.docVolume=null;this.frame=0;
  stage.addEventListener('scroll',()=>this.schedule(),{passive:true});
  // Let Chromium perform true inertial scrolling. A short stationary tap alone toggles chrome.
  let tap=null;
  stage.addEventListener('pointerdown',e=>{tap=e.isPrimary&&e.button===0&&!e.target.closest('button')?{x:e.clientX,y:e.clientY,t:performance.now()}:null},{passive:true});
  stage.addEventListener('pointermove',e=>{if(tap&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>8)tap=null},{passive:true});
  stage.addEventListener('pointercancel',()=>tap=null,{passive:true});
  stage.addEventListener('pointerup',e=>{if(tap&&performance.now()-tap.t<380&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<8)this.onTap();tap=null},{passive:true});
 }
 currentAnchor(){
  if(!this.rows.length)return {page:1,fraction:0};
  const probe=this.stage.scrollTop+Math.min(96,this.stage.clientHeight*.18),row=this.at(probe);
  return {page:+row.node.dataset.page,fraction:clamp((probe-row.node.offsetTop)/Math.max(1,row.node.offsetHeight),0,1)};
 }
 at(y){
  let low=0,high=this.rows.length-1;
  while(low<high){const m=(low+high)>>1,r=this.rows[m].node;if(r.offsetTop+r.offsetHeight+GAP/2<y)low=m+1;else high=m}
  return this.rows[low];
 }
 mount(p,fraction,zoom,vols,seed=null){
  this.close();this.enabled=true;this.volumeSnapshot=vols.slice();this.zoom=zoom;this.stage.hidden=false;this.width=this.stage.clientWidth;this.stage.replaceChildren();
  // Only dimensioned placeholders for the whole book; rasterize the current viewport and its immediate neighbors.
  const frag=document.createDocumentFragment();
  for(let i=1;i<=this.total;i++){
   const node=document.createElement('section');node.className='sr-cont-page';node.dataset.page=i;
   const msg=document.createElement('div');msg.className='sr-cont-placeholder';msg.textContent=this.record(i)?'第 '+i+' 页':'第 '+i+' 页 · 尚未导入';
   node.append(msg);frag.append(node);this.rows.push({node,msg,ratio:Math.SQRT2,volume:this.record(i),canvas:null,stamp:0,failed:false});
  }
  this.stage.append(frag);
  if(seed&&this.rows[p-1]?.volume){const r=this.rows[p-1];r.ratio=seed.height/seed.width;seed.className='sr-cont-canvas';seed.removeAttribute('style');seed.dataset.page=p;r.canvas=seed;r.stamp=0;r.node.append(seed);r.msg.hidden=true}
  this.layout();
  this.jump(p,fraction);this.schedule();
 }
 ensure(p,zoom,vols){if(!this.enabled||this.volumeSnapshot.length!==vols.length||this.volumeSnapshot.some((v,i)=>v!==vols[i]))this.mount(p,0,zoom,vols);else this.schedule()}
 layout(){
  const w=Math.max(100,this.stage.clientWidth-12)*this.zoom;
  this.width=this.stage.clientWidth;
  for(const r of this.rows){r.node.style.width=w+'px';r.node.style.height=Math.max(50,w*r.ratio)+'px'}
  const last=this.rows.at(-1);if(last)this.stage.style.paddingBottom=Math.max(GAP,this.stage.clientHeight-last.node.offsetHeight+GAP)+'px';
 }
 resize(){
  if(!this.enabled||!this.rows.length)return;
  if(this.width===this.stage.clientWidth){const last=this.rows.at(-1);this.stage.style.paddingBottom=Math.max(GAP,this.stage.clientHeight-last.node.offsetHeight+GAP)+'px';this.schedule();return}
  const a=this.currentAnchor();this.layout();this.jump(a.page,a.fraction,undefined,false);this.schedule();
 }
 setZoom(z){
  if(!this.enabled)return;
  const a=this.currentAnchor();this.zoom=clamp(z,.5,4);this.layout();this.jump(a.page,a.fraction,undefined,false);this.schedule();
 }
 scrollToAnchor(p,fraction){
  const r=this.rows[clamp(p,1,this.total)-1];if(!r)return;
  this.stage.scrollTop=Math.max(0,r.node.offsetTop+(fraction>0?fraction*r.node.offsetHeight-Math.min(96,this.stage.clientHeight*.18):0));
 }
 jump(p,fraction=0,q,reset=true){
  if(!this.enabled)return;
  p=clamp(p,1,this.total);
  if(reset)this.clearHighlight();
  if(q)this.highlight={p,q};
  this.scrollToAnchor(p,fraction);
  this.focusPage=p;
  if(this.rows[p-1])this.rows[p-1].failed=false;
  this.schedule();
 }
 clearHighlight(){
  clearTimeout(this.highlightTimer);this.highlight=null;
  this.stage.querySelector('.sr-search-highlight')?.remove();
 }
 schedule(){
  if(!this.enabled||this.frame||document.hidden)return;
  this.frame=requestAnimationFrame(()=>{this.frame=0;this.update()});
 }
 update(){
  if(!this.enabled||!this.rows.length||document.hidden)return;
  const anchor=this.currentAnchor(),p=this.focusPage??anchor.page;this.focusPage=null;
  this.onPage(p);this.onAnchor(anchor);
  const top=this.stage.scrollTop,bottom=top+this.stage.clientHeight,lo=+this.at(top).node.dataset.page,hi=+this.at(bottom).node.dataset.page;
  const wanted=[p,...Array.from({length:hi-lo+1},(_,i)=>lo+i),lo-1,hi+1,lo-2,hi+2].filter(n=>n>=1&&n<=this.total);
  this.want=[...new Set(wanted)].slice(0,MAX_PAGES);
  this.sharp=new Set(this.want.filter(n=>n===p||(n>=lo&&n<=hi)));
  for(const r of this.rows)if(r.canvas&&!this.want.includes(+r.node.dataset.page)){r.canvas.remove();r.canvas.width=r.canvas.height=1;r.canvas=null;r.stamp=0;r.msg.hidden=false}
  if(this.highlight&&!this.highlight.done&&!this.want.includes(this.highlight.p))this.clearHighlight();
  if(this.painting&&!this.want.includes(this.painting.p))this.painting.task?.cancel();
  // Keep decoded, already crisp pages as long as the bounded window has room.
  this.trimRasterBudget();
  this.pump();
 }
 targetWidth(p,r){
  const width=r.node.offsetWidth,sharp=this.sharp.has(p);
  const limit=sharp?Math.min(SHARP_PIXELS,SHARP_TOTAL/Math.max(1,this.sharp.size)):PREVIEW_PIXELS;
  const dpr=sharp?Math.max(1,devicePixelRatio||1):Math.min(2.0,Math.max(1,devicePixelRatio||1));
  return Math.min(width*dpr,Math.sqrt(limit/Math.max(.01,r.ratio)),MAX_EDGE/Math.max(1,r.ratio));
 }
 needsRaster(p){
  const r=this.rows[p-1];if(!r?.volume||r.failed)return false;
  return !r.canvas||Math.abs(r.stamp-r.node.offsetWidth)>2||r.canvas.width+3<this.targetWidth(p,r);
 }
 trimRasterBudget(){
  let resident=this.rows.reduce((sum,r)=>sum+(r.canvas?r.canvas.width*r.canvas.height:0),0);
  if(resident<=RESIDENT_LIMIT)return;
  // Only evict offscreen high-resolution rasters; their dimensions and scroll anchor stay.
  const far=this.want.filter(p=>!this.sharp.has(p)).reverse();
  for(const p of far){
   const r=this.rows[p-1],c=r?.canvas;
   if(c&&c.width*c.height>PREVIEW_PIXELS+10000){resident-=c.width*c.height;c.remove();c.width=c.height=1;r.canvas=null;r.stamp=0;r.msg.hidden=false}
   if(resident<=RESIDENT_LIMIT)break;
  }
 }
 async getDoc(volume,gen){
  if(this.doc&&this.docVolume===volume)return this.doc;
  if(this.doc){await this.doc.destroy().catch(()=>{});this.doc=null;this.docVolume=null}
  if(gen!==this.generation||!this.enabled)return null;
  const doc=await this.openPdf(volume.blob);
  if(gen!==this.generation||!this.enabled){await doc.destroy().catch(()=>{});return null}
  this.doc=doc;this.docVolume=volume;return doc;
 }
 async pump(){
  if(!this.enabled||this.running||document.hidden)return;
  this.running=true;const gen=this.generation;
  try{
   while(this.enabled&&gen===this.generation&&!document.hidden){
    const target=this.want.find(p=>this.needsRaster(p));
    const h=this.highlight;
    const highlightPage=h&&!h.done&&this.rows[h.p-1]?.volume?h.p:null;
    const p=highlightPage??target;if(!p)break;
    const r=this.rows[p-1];let pdfPage,c;
    try{
     const doc=await this.getDoc(r.volume,gen);if(!doc||gen!==this.generation||!this.enabled)break;
     pdfPage=await doc.getPage(p-r.volume.start+1);if(gen!==this.generation||!this.enabled)break;
     const base=pdfPage.getViewport({scale:1}),ratio=base.height/base.width;
     if(Math.abs(r.ratio-ratio)>.001){
      const a=this.currentAnchor(),oldTop=this.rows[a.page-1].node.offsetTop,oldH=this.rows[a.page-1].node.offsetHeight;
      r.ratio=ratio;r.node.style.height=Math.max(50,r.node.offsetWidth*ratio)+'px';
      const anchor=this.rows[a.page-1].node,delta=anchor.offsetTop-oldTop+(anchor.offsetHeight-oldH)*a.fraction;
      if(delta&&Math.abs(delta)>1)this.stage.scrollTop+=delta;
      if(p===this.total)this.stage.style.paddingBottom=Math.max(GAP,this.stage.clientHeight-r.node.offsetHeight+GAP)+'px';
     }
     if(this.needsRaster(p)){
      const width=r.node.offsetWidth,scale=this.targetWidth(p,r)/base.width,vp=pdfPage.getViewport({scale});
      c=document.createElement('canvas');c.className='sr-cont-canvas';c.dataset.page=p;c.width=Math.ceil(vp.width);c.height=Math.ceil(vp.height);c.setAttribute('aria-label','PDF 第 '+p+' 页');
      const task=pdfPage.render({canvasContext:c.getContext('2d'),viewport:vp});this.painting={p,task};await task.promise;this.painting=null;
      if(gen!==this.generation||!this.enabled||!this.want.includes(p)){c.width=c.height=1;c=null;continue}
      if(r.canvas){r.canvas.remove();r.canvas.width=r.canvas.height=1}
      r.canvas=c;c=null;r.stamp=width;r.node.append(r.canvas);r.msg.hidden=true;this.trimRasterBudget();
     }
     if(h&&h===this.highlight&&h.p===p&&!h.done){
      const content=await pdfPage.getTextContent();let boxes=pdfMatches(content,base,h.q);
      if(!boxes.length){const words=this.ocrGeometry(p);if(words)boxes=ocrMatches(words,h.q)}
      if(h===this.highlight&&gen===this.generation&&this.enabled){h.done=true;this.paintHighlight(r,boxes,h)}
     }
    }catch(err){
     if(gen===this.generation&&this.enabled&&err.name!=='RenderingCancelledException'){r.failed=true;r.msg.hidden=false;r.msg.textContent='第 '+p+' 页 · 暂时无法读取';if(h===this.highlight&&h?.p===p)h.done=true;}
    }finally{this.painting=null;pdfPage?.cleanup();if(c)c.width=c.height=1;}
   }
  }finally{
   this.running=false;
   if(gen!==this.generation||!this.enabled){
    const doc=this.doc;this.doc=null;this.docVolume=null;if(doc)await doc.destroy().catch(()=>{});
   }
   if(this.enabled&&gen!==this.generation)this.schedule();
  }
 }
 paintHighlight(r,boxes,h){
  if(!boxes.length){this.onNotice('已跳转；该页关键词位置暂不可用，可重新识别图片页。');return}
  const layer=document.createElement('div');layer.className='sr-search-highlight';layer.setAttribute('aria-hidden','true');
  for(const b of boxes){const n=document.createElement('i');Object.assign(n.style,{left:b.x*100+'%',top:b.y*100+'%',width:b.w*100+'%',height:b.h*100+'%'});layer.append(n)}
  r.node.append(layer);
  const first=boxes[0],x=r.node.offsetLeft+(first.x+first.w/2)*r.node.offsetWidth,y=r.node.offsetTop+(first.y+first.h/2)*r.node.offsetHeight;
  if(y<this.stage.scrollTop+20||y>this.stage.scrollTop+this.stage.clientHeight-30)this.stage.scrollTop=Math.max(0,y-this.stage.clientHeight*.4);
  if(x<this.stage.scrollLeft||x>this.stage.scrollLeft+this.stage.clientWidth)this.stage.scrollLeft=Math.max(0,x-this.stage.clientWidth*.5);
  this.highlightTimer=setTimeout(()=>{if(h!==this.highlight)return;layer.classList.add('fading');setTimeout(()=>{if(h===this.highlight)this.clearHighlight()},260)},3500);
 }
 takeCanvas(p){const r=this.rows[p-1];if(!r?.canvas)return null;const c=r.canvas;r.canvas=null;c.remove();return c}
 close(){
  this.enabled=false;this.generation++;this.want=[];this.sharp.clear();this.focusPage=null;this.clearHighlight();cancelAnimationFrame(this.frame);this.frame=0;this.painting?.task.cancel();
  for(const r of this.rows)if(r.canvas)r.canvas.width=r.canvas.height=1;
  this.rows=[];this.stage.replaceChildren();this.stage.hidden=true;
  if(!this.running&&this.doc){const doc=this.doc;this.doc=null;this.docVolume=null;doc.destroy().catch(()=>{})}
 }
}
