/**
 * FMV-READER-PAGE-CURL-001 · gallery host, independent of PDF.js.
 * The sample pages are drawn locally; no reader files, storage or network.
 */
import {PageCurl} from './page-curl.js';

const atlas = [
  {name:'青屿',title:'Offshore',kind:'01    /    岛屿与潮线',ink:'#143f4b',sky:'#c7e6e7',sea:'#217e86',sun:'#f98468',lines:['风吹过海峡，远处的岛屿慢慢浮出晨雾。','潮线在礁石间留下一道浅浅的白。']},
  {name:'晚霞',title:'Afterglow',kind:'02    /    峡谷与日落',ink:'#672e47',sky:'#f7d2ca',sea:'#b75c64',sun:'#ec714f',lines:['夕阳滑向山口，留下层层叠叠的粉红。','背光处的山谷最先入夜。']},
  {name:'远岫',title:'Highland',kind:'03    /    雨后的山岭',ink:'#174636',sky:'#cee5d6',sea:'#42836d',sun:'#fff9eb',lines:['雨脚收住了，浅雾沿着山脊往上升。','水汽隔开群峰，也让远近有了层次。']},
  {name:'星河',title:'Moonrise',kind:'04    /    月色与海面',ink:'#242c5a',sky:'#737da9',sea:'#4c5785',sun:'#fff7dd',lines:['月光从云隙落下来，一直通向岸边。','细小的波浪打散了海面上的星光。']}
];
const limit = x => Math.max(0, Math.min(1, x));
const pageNo = i => (i + atlas.length) % atlas.length;
const pad = n => String(n).padStart(2, '0');
function drawAtlas(sheet, index) {
  const ctx = sheet.getContext('2d', {alpha:false}), a = atlas[index];
  ctx.setTransform(sheet.width / 900, 0, 0, sheet.height / 1200, 0, 0);
  ctx.fillStyle = '#fdfdfc'; ctx.fillRect(0, 0, 900, 1200);
  const font = 'system-ui, "Noto Sans CJK SC", sans-serif';
  const serif = 'Georgia, "Noto Serif CJK SC", serif';
  function write(text,x,y,size,face=font,weight=450,color=a.ink) {
    ctx.fillStyle=color; ctx.font=weight+' '+size+'px '+face;
    ctx.fillText(text,x,y);
  }
  function line(x,y,X,Y,width,color) {
    ctx.strokeStyle=color; ctx.lineWidth=width;
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(X,Y);ctx.stroke();
  }
  function disk(x,y,r,color) {
    ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.fillStyle=color;ctx.fill();
  }
  write('山 海 图 册',60,75,24,serif,640);
  write('FIELD  ATLAS     /     VOL. 01',552,74,21,font,540);
  line(60,98,840,98,2,a.ink);
  write(a.name,55,235,112,serif,620);
  write(a.title,316,231,68,serif,400);
  ctx.save();
  ctx.beginPath();ctx.rect(60,290,780,554);ctx.clip();
  const sky=ctx.createLinearGradient(0,290,0,825);
  sky.addColorStop(0,a.sky);sky.addColorStop(1,'#f7f9fb');
  ctx.fillStyle=sky;ctx.fillRect(60,290,780,554);
  const sunX=[659,290,515,323][index],sunY=[440,488,469,406][index];
  disk(sunX,sunY,86,a.sun);
  if(index===3) {
    disk(sunX-29,sunY-24,82,a.sky);
    for(let j=0;j<34;j++)disk(64+(j*373)%791,299+(j*j*43)%198,1.5+j%3*.48,'#fffc');
  }
  for(let j=0;j<8;j++) {
    const y=328+16*j, x=100+(index%2)*405+j*12;
    line(x,y,x+92+69*Math.sin(j*2.12),y,2,'#ffffff86');
  }
  // Each contour follows a different height field, not a translated texture.
  const mountains = index===1 || index===2;
  for(let level=0;level<7;level++) {
    const seed=index*1.19 + level*.76;
    const ridge=x=>{
      const hz=mountains?127:80;
      return 537+level*45+hz*(.57*Math.cos(x/129+seed*3.1)+.29*Math.sin(x/58+seed)+.13*Math.sin(x/32+seed*3)+.05*Math.cos(x/12-seed*2.1));
    };
    ctx.beginPath();ctx.moveTo(58,900);
    for(let x=58;x<=844;x+=2)ctx.lineTo(x,ridge(x));
    ctx.lineTo(844,900);ctx.closePath();
    ctx.fillStyle=level<3?a.sea:a.ink;
    ctx.globalAlpha=.34+level*.097;ctx.fill();ctx.globalAlpha=1;
    for(let j=0;j<15;j++){
      ctx.beginPath();
      for(let x=58;x<844;x+=4) {
        const y=ridge(x)+j*6.5+j*1.41*Math.sin(x/75+seed);
        if(x===58)ctx.moveTo(x,y);else ctx.lineTo(x,y);
      }
      ctx.strokeStyle=j===0?'#ffffffaa':'#ffffff32';ctx.lineWidth=j===0?2:1;ctx.stroke();
    }
  }
  if(!mountains) {
    const horizon=index===3?676:680;
    const sea=ctx.createLinearGradient(0,horizon,0,867);
    sea.addColorStop(0,a.sky);sea.addColorStop(.23,a.sea);sea.addColorStop(1,a.ink);
    ctx.fillStyle=sea;ctx.fillRect(58,horizon,786,200);
    for(let j=0;j<263;j++) {
      const x=58+((317*j)%793),y=horizon+((j*119)%168);
      line(x,y,x+12+(j*j%63),y,1.5+1.4*Math.cos(x),'#ffffff55');
    }
    for(let j=0;j<46;j++) {
      const r=7+j*.59,x=sunX+Math.sin(j*11)*r,y=horizon+2.5*j;
      line(x-r,y,x+r,y,2.5,a.sun);
    }
  }
  ctx.restore();
  write(a.kind,60,922,24,font,600);
  write(a.lines[0],60,991,34,serif,470);write(a.lines[1],60,1050,34,serif,470);
  line(60,1102,840,1102,1.6,a.ink);
  write('LANDSCAPE    /    PLATE   '+pad(index+1),60,1154,20,font,540);
  write(pad(index+1),790,1157,36,serif,600);
}

// Normalized position and velocity are relative to two page widths. Net
// release projection is bounded: a flick cannot finish a stationary tap.
export function shouldTurn(progress, velocity) {
  return progress >= .035 && progress + Math.max(-.15,Math.min(.15,velocity*125)) >= .235;
}
export function restCurve(t) {
  const u=limit(t);
  return u*u*u*(10+u*(-15+u*6));
}
export function mountCurlLab(host, {mini=false, initial=0}={}) {
  const el = selector=>host.querySelector(selector);
  const area=el('[data-paper]'), current=el('[data-current]'), next=document.createElement('canvas');
  let surface=el('[data-fold]');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const listeners=new AbortController();
  const listen=(node,event,fn)=>node.addEventListener(event,fn,{signal:listeners.signal});
  const width=mini?300:900;
  for(const c of [current,next,surface]) { c.width=width; c.height=width*4/3; }
  const origins=[...host.querySelectorAll('[data-origin]')];
  let index=0, direction=1, origin=.95, p=0, lift=0, duration=mini?640:840;
  let curl=null, prepared='', targetIndex=-1, animation=0, elapsedToken=0, pointer=null, queued=0;
  let ignoreClick=false, destroyed=false;
  const touches=new Set();
  const arc=(progress,startY)=>.17*(1-2*startY)*Math.sin(Math.PI*progress);
  const range=(input,amount,caption)=>{
    input.value=String(amount);
    input.setAttribute('aria-valuetext',caption);
    input.style.setProperty('--pos',100*(amount-Number(input.min))/(Number(input.max)-Number(input.min))+'%');
  };
  const caption=()=>{
    area.dataset.page=String(index+1);
    if(!mini)el('[data-caption]').textContent=pad(index+1)+' / 04    '+atlas[index].name;
  };
  const readouts=()=>{
    const percent=Math.round(p*100)+'%';
    area.dataset.progress=p.toFixed(4);area.dataset.direction=String(direction);area.dataset.origin=origin.toFixed(3);
    if(mini)return;
    range(el('#amount'),Math.round(p*1000),percent);
    el('[data-amount]').textContent=percent;
    const chosen=origin<.33?0:origin>.67?2:1;
    origins.forEach((b,i)=>{if(b.getAttribute('aria-pressed')!==String(i===chosen))b.setAttribute('aria-pressed',String(i===chosen));});
    const status=el('[data-status]');
    const text=(reduced.matches?'已减少动态效果':curl?.mode==='webgl'?'WebGL 曲面':curl?'Canvas 曲面':'拖动页角开始')
      +'  ·  '+(direction===1?'向后翻':'向前翻')+'  ·  '+atlas[index].name+' 至 '+atlas[pageNo(index+direction)].name;
    if(status.textContent!==text)status.textContent=text;
  };
  function detectLoss(node) {
    listen(node,'webglcontextlost',event=>{
      event.preventDefault();
      if(!destroyed && surface===node) { replaceSurface(); paint(p,lift); }
    });
  }
  function replaceSurface(){
    curl?.destroy();curl=null;prepared='';
    const copy=surface.cloneNode(false);
    surface.replaceWith(copy);surface=copy;
    curl=new PageCurl(surface,{software:true});
  }
  function paint(progress,vertical) {
    p=limit(progress);lift=vertical;
    if(p>0 && !reduced.matches) {
      const key=[index,direction,origin].join(':');
      if(targetIndex!==pageNo(index+direction)) {targetIndex=pageNo(index+direction);drawAtlas(next,targetIndex);}
      const draw=()=>{
        curl??=new PageCurl(surface);
        if(prepared!==key) { curl.prepare(current,next,{direction,originY:origin}); prepared=key; }
        curl.draw(p,lift);
      };
      try { draw(); }
      catch(error) {
        // A canvas that has hosted GL cannot then become a 2D canvas.
        if(curl?.mode==='canvas2d')throw error;
        replaceSurface();draw();
      }
      surface.hidden=false;
    } else {
      surface.hidden=true;
      if(prepared)curl.release();
      prepared='';
    }
    readouts();
  }
  function stop() {
    cancelAnimationFrame(animation);animation=0;elapsedToken++;
  }
  function land(commit) {
    if(commit) {
      index=pageNo(index+direction);
      if(prepared){
        const ctx=current.getContext('2d');
        ctx.setTransform(1,0,0,1,0,0);
        ctx.drawImage(next,0,0);
      }
      else drawAtlas(current,index);
      caption();
    }
    paint(0,0);
    if(queued) {
      const step=Math.sign(queued);queued-=step;direction=step;
      settle(true);
    }
  }
  function settle(commit) {
    stop();
    const target=Number(commit),from=p,token=elapsedToken;
    const offset=lift-arc(from,origin);
    if(reduced.matches || Math.abs(target-from)<.0001) {land(commit);return;}
    const ms=Math.max(135,duration*Math.abs(target-from));
    let start;
    function frame(now) {
      if(token!==elapsedToken || destroyed || !host.isConnected)return;
      start??=now;
      const t=limit((now-start)/ms),s=restCurve(t);
      const pos=from+(target-from)*s;
      paint(pos,arc(pos,origin)+(1-s)*offset);
      if(t<1)animation=requestAnimationFrame(frame);
      else {animation=0;land(commit);}
    }
    animation=requestAnimationFrame(frame);
  }
  function turn(step) {
    if(destroyed||pointer)return;
    if(animation&&step===direction){queued=Math.min(3,Math.max(-3,queued+step));return;}
    if((p>0 || animation)&&direction!==step) {queued=step;settle(false);return;}
    direction=step;settle(true);
  }
  function cancel() {queued=0;pointer=null;settle(false);}
  function down(event) {
    if(event.button!==0)return;
    touches.add(event.pointerId);
    try{area.setPointerCapture(event.pointerId);}catch{}
    if(touches.size!==1) {ignoreClick=true;cancel();return;}
    stop();queued=0;ignoreClick=false;
    const rect=area.getBoundingClientRect();
    if(!p) {
      direction=event.clientX<rect.left+rect.width/2?-1:1;
      origin=limit((event.clientY-rect.top)/rect.height);
    }
    pointer={id:event.pointerId,x:event.clientX,y:event.clientY,w:rect.width,h:rect.height,
      t:event.timeStamp,from:p,vertical:lift,velocity:0,moved:false};
  }
  function move(event) {
    const a=pointer;
    if(!a||a.id!==event.pointerId)return;
    const x=event.clientX-a.x,y=event.clientY-a.y;
    if(!a.moved&&Math.abs(x)<4)return;
    a.moved=true;ignoreClick=true;
    const amount=limit(a.from-x*direction/(2*a.w));
    if(event.timeStamp>a.t) {
      const speed=(amount-p)/(event.timeStamp-a.t);
      a.velocity=(event.timeStamp-a.t>85?speed:.42*a.velocity+.58*speed);
      a.t=event.timeStamp;
    }
    paint(amount,Math.max(-.7,Math.min(.7,a.vertical+y/a.h)));
  }
  function up(event) {
    touches.delete(event.pointerId);
    const a=pointer;
    if(!a||a.id!==event.pointerId)return;
    pointer=null;
    if(event.type!=='pointerup') {cancel();return;}
    if(!a.moved) {if(!mini)turn(direction);return;}
    settle(shouldTurn(p,event.timeStamp-a.t>90?0:a.velocity));
  }
  drawAtlas(current,index);caption();detectLoss(surface);
  listen(area,'pointerdown',down);
  listen(area,'pointermove',move);
  for(const name of ['pointerup','pointercancel','lostpointercapture'])listen(area,name,up);
  listen(area,'keydown',event=>{
    if(event.key==='ArrowRight'||event.key==='ArrowLeft'){event.preventDefault();turn(event.key==='ArrowRight'?1:-1);}
    if(event.key==='Escape')cancel();
    if(!mini&&(event.key==='Enter'||event.key===' ')){event.preventDefault();turn(direction);}
  });
  if(!mini) {
    for(const button of origins)listen(button,'click',()=>{
      stop();queued=0;origin=Number(button.dataset.origin);paint(p,arc(p,origin));
    });
    listen(el('#amount'),'input',event=>{
      stop();queued=0;
      const amount=Number(event.target.value)/1000;
      if(reduced.matches){if(amount===1)land(true);else readouts();return;}
      paint(amount,arc(amount,origin));
    });
    const showDuration=()=>{
      range(el('#duration'),duration,duration+' 毫秒');
      el('[data-duration]').textContent=duration+' ms';
    };
    listen(el('#duration'),'input',event=>{duration=Number(event.target.value);showDuration();});
    showDuration();
    listen(el('[data-turn]'),'click',()=>turn(direction));
    listen(el('[data-return]'),'click',cancel);
    listen(el('[data-prev]'),'click',()=>turn(-1));
    listen(el('[data-next]'),'click',()=>turn(1));
    listen(document,'visibilitychange',()=>{
      if(document.hidden) {stop();pointer=null;touches.clear();queued=0;paint(0,0);}
      else paint(p,lift);
    });
    listen(reduced,'change',()=>{stop();queued=0;paint(0,0);});
  }
  paint(reduced.matches?0:initial,reduced.matches?0:arc(initial,origin));
  return {
    trigger(event) {
      if(event?.type==='click'&&ignoreClick){ignoreClick=false;return;}
      turn(event?.target?.closest?.('[data-paper]')?direction:1);
    },
    destroy(){
      if(destroyed)return;
      destroyed=true;stop();listeners.abort();curl?.destroy();curl=null;
      next.width=0;surface.hidden=true;
    }
  };
}

