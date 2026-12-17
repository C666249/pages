// Study Hub question context is ephemeral and only accepted from the same-origin quiz iframe.
const pageList=(s)=>{
  const out=[];
  for(const part of String(s??"").split(/[、，,]/)){
    const m=part.trim().match(/^(\d{1,3})(?:\s*[-–—至]\s*(\d{1,3}))?$/);
    if(!m)return [];
    const a=Number(m[1]),b=m[2]?Number(m[2]):a;
    if(a<1||b<a||b>254)return [];
    for(let p=a;p<=b;p++)out.push(p);
  }
  return out;
};
const clean=s=>String(s??"").trim().slice(0,100);
export function lessonContext(){
  try{
    const f=window.frameElement;
    if(!f?.closest("#quiz-textbook-overlay")||parent.location.pathname!=="/study-hub/")return null;
    const c=JSON.parse(f.dataset.studyhubTextbook||"null");
    if(!c||c.version!==1||!/^book-p\d{3}$/.test(c.chapter)||!/^root(?:-\d+)*$/.test(c.node)||!Array.isArray(c.pages))return null;
    const pages=[...new Set(c.pages)].filter(p=>Number.isInteger(p)&&p>=1&&p<=254).sort((a,b)=>a-b);
    return pages.length&&pages.length<=12&&clean(c.title)?{...c,title:clean(c.title),pages}:null;
  }catch{return null;}
}
export function titlesByPage(tree,node,title,pages){
  let branch=tree;
  for(const slot of node.split("-").slice(1)){branch=branch?.c?.[Number(slot)];}
  const descendants=[];
  function visit(n,depth=0){if(!n)return;descendants.push({label:clean(n.t),brief:clean(n.d).split(/[。；\n]/)[0].slice(0,45),pages:pageList(n.p),depth});(n.c||[]).forEach(child=>visit(child,depth+1));}
  visit(branch);
  return new Map(pages.map(p=>{
    const matches=descendants.filter(x=>x.label&&x.pages.includes(p)).sort((a,b)=>a.pages.length-b.pages.length||b.depth-a.depth);
    const names=[...new Set(matches.map(x=>x.label))];
    return [p,{label:names[0]||title,brief:matches[0]?.brief||"",terms:[...new Set([...names,title])].slice(0,8)}];
  }));
}
const normalize=s=>String(s||"").normalize("NFKC").replace(/[\s\p{P}]/gu,"").toLowerCase();
export function findTextRect(items,terms,vp){
  // Prefer a match in source-page text, never draw a guessed rectangle.
  for(const term of terms.map(normalize).filter(x=>x.length>=2)){
    for(const item of items){
      const [a,b,,,x,y]=item.transform||[];
      if(!Number.isFinite(x)||!Number.isFinite(y)||Math.abs(b)>Math.abs(a)*.1||!(item.width>0))continue;
      const t=normalize(item.str),i=t.indexOf(term);
      if(i<0)continue;
      const left=x+(item.width*i/t.length),right=left+(item.width*term.length/t.length);
      const height=Math.abs(item.height)||Math.abs(item.transform[3])||9;
      const [vx,vy]=vp.convertToViewportPoint(left,y+height*.90),[wx,wy]=vp.convertToViewportPoint(right,y-height*.18);
      const rect={x:Math.min(vx,wx)/vp.width,y:Math.min(vy,wy)/vp.height,w:Math.abs(vx-wx)/vp.width,h:Math.abs(vy-wy)/vp.height};
      if(rect.x>=0&&rect.y>=0&&rect.w>0&&rect.h>0&&rect.x+rect.w<=1.01&&rect.y+rect.h<=1.01)return rect;
    }
  }
  return null;
}
const style=`
#quiz-reader-context{position:fixed;z-index:8;right:max(12px,env(safe-area-inset-right));bottom:calc(64px + env(safe-area-inset-bottom));display:flex;align-items:center;gap:7px;flex-direction:row-reverse;max-width:calc(100% - 24px);pointer-events:none}
body.panel-left #quiz-reader-context,body.panel-right #quiz-reader-context,body.agent-reading #quiz-reader-context{display:none}
#quiz-reader-context button{pointer-events:auto}
#quiz-reader-context .context-ball{display:grid;place-items:center;flex:none;width:43px;height:43px;padding:0;border-radius:50%;background:#247d71;color:#fff;box-shadow:0 4px 15px #1e514a55}
#quiz-reader-context .context-ball svg{width:21px;height:21px;fill:none;stroke:currentColor;stroke-width:1.65;stroke-linecap:round;stroke-linejoin:round}
#quiz-reader-context .context-pages{display:flex;align-items:center;flex-direction:row-reverse;min-width:0;overflow-x:auto;overscroll-behavior-inline:contain;gap:6px;scrollbar-width:none;pointer-events:auto;padding:5px 2px}
#quiz-reader-context .context-pages[hidden]{display:none}
#quiz-reader-context .context-page{display:grid;justify-items:start;align-content:center;min-width:83px;max-width:132px;height:55px;flex:0 0 auto;line-height:1.15;gap:2px;padding:5px 9px;border-radius:22px;background:#f4fcf9f5;color:#23564e;box-shadow:0 1px 5px #1f574a26;overflow:hidden;text-align:left;white-space:nowrap;transform-origin:right center}
#quiz-reader-context .context-page[aria-current="page"]{background:#d5efe6;color:#154f43}
.context-page small{display:block;width:100%;overflow:hidden;text-overflow:ellipsis;color:#4d7167;font-size:9px}.context-page small:empty{display:none}
.context-page strong{font-size:11px}.context-page span{display:block;max-width:100%;overflow:hidden;text-overflow:ellipsis;font-size:10px}
#quiz-reader-context .context-status{pointer-events:none;position:absolute;right:0;bottom:62px;width:max-content;max-width:min(74vw,280px);border-radius:10px;background:#f7faf5f7;color:#3d5c55;font-size:12px;line-height:1.35;padding:6px 9px;box-shadow:0 2px 10px #264e4727}
#quiz-reader-context .context-status:empty{display:none}
.quiz-reader-highlight{position:absolute;pointer-events:none;z-index:3;border-radius:3px;background:#ffe05469;box-shadow:0 0 0 1px #c9900c80;mix-blend-mode:multiply}
`;
function node(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e;}
export function mountQuizReader({context,stage,current,open,textPage,motion}){
  const styleNode=node("style");styleNode.textContent=style;document.head.append(styleNode);
  const host=node("section"),trigger=node("button","context-ball"),tray=node("div","context-pages"),status=node("div","context-status");
  host.id="quiz-reader-context";tray.id="quiz-reader-context-pages";trigger.type="button";tray.hidden=true;
  trigger.setAttribute("aria-label","本题相关页");trigger.setAttribute("aria-expanded","false");trigger.setAttribute("aria-controls",tray.id);
  trigger.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 6c-3-2-6-2-9-1v12c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1Zm0 0v12"/></svg>';
  status.setAttribute("role","status");host.append(trigger,tray,status);document.body.append(host);
  let labels=titlesByPage(null,context.node,context.title,context.pages),wanted=current(),doneCanvas=null,openState=false,animationEpoch=0,statusTimer,highlight=null;
  const buttons=context.pages.map(p=>{
    const b=node("button","context-page"),label=node("span",null,labels.get(p).label),brief=node("small");
    b.type="button";b.append(node("strong",null,"第 "+p+" 页"),label,brief);describe(p,b,label,brief);
    b.addEventListener("click",()=>{wanted=p+6;doneCanvas=null;clearHit();open(wanted);setOpen(false);sync();});
    tray.append(b);return {p,b,label,brief,anim:null};
  });
  function describe(p,b,label,brief){
    const data=labels.get(p);
    label.textContent=data.label;brief.textContent=data.brief;
    b.title=[data.label,data.brief].filter(Boolean).join(" · ");
    b.setAttribute("aria-label","第 "+p+" 页 "+data.label);
    if(data.brief)b.setAttribute("aria-description",data.brief);
  }
  function setOpen(on){
    if(on===openState)return;
    const epoch=++animationEpoch;openState=on;
    trigger.setAttribute("aria-expanded",String(on));
    const starting=tray.hidden&&on;
    if(on)tray.hidden=false;
    tray.inert=!on;
    const jobs=buttons.map(({b,anim},index)=>{
      const opacity=starting?"0":getComputedStyle(b).opacity;
      const transform=starting?"translateX(29px) scale(.76)":getComputedStyle(b).transform;
      anim?.cancel();
      if(motion.matches||!b.animate)return Promise.resolve();
      const a=b.animate([{transform,opacity},{transform:on?"none":"translateX(28px) scale(.76)",opacity:on?1:0}],{duration:on?235:165,delay:(on?index:buttons.length-index-1)*31,easing:"cubic-bezier(.2,.72,.24,1)",fill:"both"});
      buttons[index].anim=a;
      return a.finished.catch(()=>{});
    });
    Promise.all(jobs).then(()=>{if(epoch!==animationEpoch)return;if(!on)tray.hidden=true;buttons.forEach(e=>{e.anim?.cancel();e.anim=null;});});
  }
  trigger.addEventListener("click",()=>setOpen(!openState));
  document.addEventListener("pointerdown",e=>{if(openState&&!host.contains(e.target))setOpen(false);},true);
  document.addEventListener("keydown",e=>{if(e.key==="Escape"&&openState){e.stopPropagation();setOpen(false);trigger.focus();}});
  function note(text){clearTimeout(statusTimer);status.textContent=text;if(text)statusTimer=setTimeout(()=>{status.textContent="";},3000);}
  function clearHit(){highlight?.remove();highlight=null;note("");}
  async function sync(){
    const p=current(),paper=stage.querySelector("canvas.paper");
    buttons.forEach(({p:n,b})=>{if(p===n+6)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current");});
    if(wanted!==p){clearHit();return;}
    if(!paper||Number(paper.dataset.page)!==p||stage.classList.contains("turning")||doneCanvas===paper)return;
    doneCanvas=paper;clearHit();
    const entry=labels.get(p-6);
    if(!entry)return;
    try{
      const page=await textPage(p);
      if(!page||current()!==p||wanted!==p||!paper.isConnected)return;
      const {items}=await page.getTextContent();
      if(current()!==p||wanted!==p||!paper.isConnected)return;
      const rect=findTextRect(items,entry.terms,page.getViewport({scale:1}));
      if(!rect){note(items.some(x=>x.str?.trim())?"本页未找到可定位的关键词":"扫描页无文字层，已定位到相关页");return;}
      const box=paper.getBoundingClientRect(),bounds=stage.getBoundingClientRect();
      const top=box.top-bounds.top+stage.scrollTop+box.height*rect.y;
      const left=box.left-bounds.left+stage.scrollLeft+box.width*rect.x;
      highlight=node("span","quiz-reader-highlight");
      Object.assign(highlight.style,{top:top+"px",left:left+"px",width:(box.width*rect.w)+"px",height:(box.height*rect.h)+"px"});
      highlight.setAttribute("aria-label",entry.label+"关键词位置");
      stage.append(highlight);
      if(top<stage.scrollTop+72||top>stage.scrollTop+stage.clientHeight-100)stage.scrollTop=Math.max(0,top-stage.clientHeight*.36);
      const shown=highlight;
      if(!motion.matches&&shown.animate)shown.animate([{opacity:0},{opacity:1,offset:.16},{opacity:1,offset:.76},{opacity:0}],{duration:2900,fill:"forwards"});
      setTimeout(()=>{shown.remove();if(highlight===shown)highlight=null;},3000);
      if(typeof ResizeObserver==="function"){
        const ro=new ResizeObserver(()=>{const actual=paper.getBoundingClientRect();if(Math.abs(actual.width-box.width)>1||Math.abs(actual.height-box.height)>1){shown.remove();ro.disconnect();}});
        ro.observe(paper);setTimeout(()=>ro.disconnect(),3100);
      }
    }catch{/* Never block reading when the text layer cannot be used. */}
  }
  new MutationObserver(()=>{sync();}).observe(stage,{childList:true,attributes:true,attributeFilter:["class"]});
  const url="/study-hub/mindmap/chapters/criminal-procedure/"+context.chapter+"/chapter.js";
  fetch(url,{cache:"no-cache"}).then(r=>r.ok?r.text():Promise.reject()).then(raw=>{
    const m=raw.match(/^\s*window\.KnowledgeChapter\s*=\s*([\s\S]+?)\s*;?\s*$/);
    const chapter=m&&JSON.parse(m[1]);
    if(chapter?.id!=="criminal-procedure/"+context.chapter)return;
    labels=titlesByPage(chapter.data,context.node,context.title,context.pages);
    buttons.forEach(({p,b,label,brief})=>describe(p,b,label,brief));
    if(wanted===current()&&!highlight){doneCanvas=null;sync();}
  }).catch(()=>{});
  sync();
}
