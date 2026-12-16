/**
 * FMV-READER-PAGE-CURL-001 — analytic cylindrical paper surface.
 * Geometry in output pixels, texture coordinates in the original flat sheet.
 * No DOM gestures, PDF decoder, network or business state in this module.
 * References (ideas only): harism/android-pagecurl 7a2c8f1 (Apache-2.0),
 * Nodlik/StPageFlip ab30ecc (MIT). This implementation is independent.
 */
const PI = Math.PI;
const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(x, hi));
const ease = x => (x = clamp(x), x*x*(3 - 2*x));

/**
 * progress = inward travel / (2 * width); lift = (y - startY) / height.
 * In a single-page viewport a full drag brings the free edge to the binding;
 * travel continues past it on release, just as in an open two-page book.
 * Axis perpendicular to the pull; a small corner-dependent bias keeps a
 * horizontal pull from a corner diagonal. Tilt resolves as the page lands.
 */
export function foldState(w, h, progress, lift, originY = .9, direction = 1) {
  const p = clamp(progress), side = 2 * clamp(originY) - 1;
  const delta = -lift * h / Math.max(.19 * w, 2 * p * w);
  const slope = clamp(.80 * delta + .32 * side, -.91, .91)
    * (1 - ease((p - .26) / .61)) * Math.min(1, 1.6 * w/h);
  const nx = (direction < 0 ? -1 : 1) / Math.hypot(1, slope);
  const ny = Math.abs(nx) * slope;
  // Unwrapped arc plus reflected leaf: L = 2 * distance - pi*r.
  const L = 2 * p * w / Math.abs(nx);
  const r = Math.max(.001, Math.min(.102 * w, .21 * L, .34*(1-p)*w, .22*h));
  const corner = Math.max(0, w * nx) + Math.max(0, h * ny);
  const f = corner - (L + PI * r) / 2;
  return {w, h, p, nx, ny, f, r, eye: Math.max(2.95*w, 1.87*h)};
}

/**
 * Clip the actual page polygon in a fold-local basis. Adaptive triangle
 * vertices lie precisely on both tangency lines and on the moving silhouette.
 * The flat regions need only a few triangles, independent of screen density.
 * Each vertex stores [x, y, z, u, v, angle] (x,y before perspective).
 */
export function paperMesh(s, segments = 42) {
  const {w,h,nx,ny,r,f,p} = s;
  if (p >= 1) return [];
  const rect = [[0,0],[w,0],[w,h],[0,h]].map(([x,y])=>({x,y,d:nx*x+ny*y-f}));
  const cuts = [Math.min(...rect.map(v=>v.d)), Math.max(...rect.map(v=>v.d))];
  if (p > 0) for (let i=0;i<=segments;i++) {
    const d=PI*r*i/segments;
    if (d>cuts[0] && d<cuts[1]) cuts.push(d);
  }
  cuts.sort((a,b)=>a-b);
  function clip(poly, d, sign) {
    const out=[];
    let a = poly[poly.length-1];
    for (const b of poly) {
      const aIn = sign*(a.d-d) >= 0, bIn = sign*(b.d-d) >= 0;
      if (aIn !== bIn) {
        const t=(d-a.d)/(b.d-a.d);
        out.push({x:a.x+t*(b.x-a.x), y:a.y+t*(b.y-a.y), d});
      }
      if (bIn) out.push(b);
      a=b;
    }
    return out;
  }
  function map({x,y,d}) {
    const a=p>0 ? clamp(d/r, 0, PI) : 0;
    const shift=a===0 ? 0 : r*Math.sin(a)-d-Math.max(0,d-PI*r);
    return [x+nx*shift,y+ny*shift,r*(1-Math.cos(a)),x/w,y/h,a];
  }
  const triangles=[];
  for(let i=1;i<cuts.length;i++) {
    const polygon=clip(clip(rect,cuts[i-1],1),cuts[i],-1).map(map);
    for(let j=2;j<polygon.length;j++) triangles.push([polygon[0],polygon[j-1],polygon[j]]);
  }
  return triangles;
}

const VERTEX = `
attribute vec3 position;
attribute vec3 paper;
uniform vec2 size;
uniform float eye;
varying vec2 uv;
varying float angle;
void main() {
  vec2 xy=position.xy/size*2.0-1.0;
  float q=1.0-position.z/eye;
  gl_Position=vec4(xy.x,-xy.y,0.0,q);
  uv=paper.xy;
  angle=paper.z;
}`;

// No pre-painted shading. Occlusion follows the projected folded leaf, the
// contact stripe follows the current cylinder and specular light its normal.
const FRAGMENT = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 uv;
varying float angle;
uniform vec2 size;
uniform vec2 normal;
uniform vec2 axis;
uniform float opacity;
uniform int layer;
uniform sampler2D sheet;
const float PI=3.14159265;
void main() {
  vec2 xy = vec2(gl_FragCoord.x, size.y-gl_FragCoord.y);
  float r=max(axis.y, .01);
  float d = dot(xy,normal)-axis.x;
  float z = d / r;
  if(layer!=1) {
    float dist=max(0.0,z-.87);
    float occlusion=opacity*(.30*exp(-1.75*dist)+.11*exp(-.76*dist));
    if(layer==0) {
      vec4 next=texture2D(sheet,uv);
      gl_FragColor=vec4(next.rgb*(1.0-occlusion),next.a+(1.0-next.a)*occlusion);
    } else {
      gl_FragColor=vec4(0.,0.,0.,occlusion);
    }
    return;
  }
  vec3 paper=texture2D(sheet,uv).rgb;
  float roll=sin(angle);
  float sheen=max(0.,1.-abs(angle-2.16)*1.05);
  float edge=min(min(uv.x,1.-uv.x)*size.x,min(uv.y,1.-uv.y)*size.y);
  if(angle>1.5707963) {
    // The departing ink is seen mirrored through the real reverse winding.
    // No pre-flip of the texture: perspective-correct UVs already reflect it.
    vec3 back=mix(vec3(.978,.984,.991),paper,.17);
    float rim=1.-smoothstep(0.,1.9,edge);
    float shade=.226*pow(max(0.,roll),2.5)+.046*max(0.,1.-abs(z)*.57);
    gl_FragColor=vec4(back*(1.-shade-rim*.13)+.084*sheen*sheen,1.);
  } else {
    vec2 mirrored=xy+normal*(PI*r-2.*d);
    vec2 gap=min(mirrored,size-mirrored);
    float edgeDistance=min(gap.x,gap.y);
    float covered=smoothstep(-.62*r,.18*r,edgeDistance);
    float toe=.24*exp(-abs(edgeDistance+.12*r)/(.43*r));
    float shade=opacity*(covered*.118+toe)*(1.-smoothstep(0.,.8,angle));
    gl_FragColor=vec4(paper*(1.-shade-.29*roll*roll),1.);
  }
}`;

function gpu(gl) {
  const program=gl.createProgram();
  for(const [type,code] of [[gl.VERTEX_SHADER,VERTEX],[gl.FRAGMENT_SHADER,FRAGMENT]]) {
    const shader=gl.createShader(type);
    gl.shaderSource(shader,code);
    gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const uniform=name=>gl.getUniformLocation(program,name);
  const u={};
  for(const name of ['size','eye','normal','axis','opacity','layer']) u[name]=uniform(name);
  const buffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  for(const [name,offset] of [['position',0],['paper',12]]) {
    const idx=gl.getAttribLocation(program,name);
    gl.enableVertexAttribArray(idx);
    gl.vertexAttribPointer(idx,3,gl.FLOAT,false,24,offset);
  }
  const texture=source=>{
    if(!source)return null;
    const t=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,t);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
    return t;
  };
  let from=null,to=null;
  const vertices=new Float32Array(6*6*108);
  function batch(layer, texture, triangles) {
    gl.uniform1i(u.layer,layer);
    gl.bindTexture(gl.TEXTURE_2D,texture);
    let k=0;
    for(const triangle of triangles) for(const vertex of triangle) {
      vertices.set(vertex,k); k+=6;
    }
    gl.bufferData(gl.ARRAY_BUFFER,vertices.subarray(0,k),gl.STREAM_DRAW);
    gl.drawArrays(gl.TRIANGLES,0,k/6);
  }
  return {
    prepare(front,target) {
      from=texture(front);
      to=texture(target);
      if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR)throw Error('Texture unavailable');
    },
    draw(s) {
      const {w,h,r,f,nx,ny,eye,p}=s;
      if(gl.isContextLost())throw Error('Context lost');
      gl.viewport(0,0,w,h);
      gl.uniform2f(u.size,w,h);
      gl.uniform1f(u.eye,eye);
      gl.uniform2f(u.axis,f,r);
      gl.uniform2f(u.normal,nx,ny);
      gl.uniform1f(u.opacity,ease(p*20)*ease((1-p)*12));
      const a=[0,0,0,0,0,0],b=[w,0,0,1,0,0],c=[w,h,0,1,1,0],d=[0,h,0,0,1,0];
      batch(to?0:2,to||from,[[a,b,c],[c,d,a]]);
      if(p<1) batch(1,from,paperMesh(s));
    },
    release() {
      gl.deleteTexture(from); gl.deleteTexture(to); from=to=null;
    },
    destroy() {gl.deleteBuffer(buffer);gl.deleteProgram(program);}
  };
}

// Same oblique surface when WebGL is unavailable. Draw from the flat portion
// toward the lifted back. Extend internal edges ~one device pixel to avoid
// Canvas2D antialiasing cracks. The GPU path uses continuous per-pixel light.
function canvas2D(ctx) {
  let front,target;
  return {
    prepare(a,b){ front=a;target=b; },
    draw(s) {
      const {w,h,nx,ny,f,r,p,eye}=s;
      ctx.setTransform(1,0,0,1,0,0);
      ctx.clearRect(0,0,w,h);
      if(target)ctx.drawImage(target,0,0,w,h);
      if(p>=1)return;
      if(p<=0){ctx.drawImage(front,0,0,w,h);return;}
      const shade=ctx.createLinearGradient(nx*(f+r),ny*(f+r),nx*(f+3.4*r),ny*(f+3.4*r));
      shade.addColorStop(0,'rgba(16,24,31,.32)');
      shade.addColorStop(.31,'rgba(16,24,31,.10)');
      shade.addColorStop(1,'rgba(16,24,31,0)');
      ctx.fillStyle=shade;ctx.fillRect(0,0,w,h);
      const project=([x,y,z,u,v,a])=>{
        const q=eye/(eye-z);
        return {x:(x-w/2)*q+w/2,y:(y-h/2)*q+h/2,u:u*front.width,v:v*front.height,a};
      };
      for(const tri of paperMesh(s,32)) {
        const [a,b,c]=tri.map(project);
        const u=b.u-a.u, v=b.v-a.v, m=c.u-a.u, n=c.v-a.v, det=u*n-v*m;
        if(Math.abs(det)<.00001)continue;
        const A=((b.x-a.x)*n-(c.x-a.x)*v)/det, B=((b.y-a.y)*n-(c.y-a.y)*v)/det;
        const C=(u*(c.x-a.x)-m*(b.x-a.x))/det, D=(u*(c.y-a.y)-m*(b.y-a.y))/det;
        const angle=(a.a+b.a+c.a)/3, back=angle>PI/2;
        ctx.save();
        // Offsetting each edge (not scaling from centroid) closes fine
        // AA cracks, even for long, thin triangles near the silhouette.
        const sign=(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x)>0?1:-1;
        ctx.beginPath();
        for(const [l,k] of [[a,b],[b,c],[c,a]]) {
          const dx=k.x-l.x,dy=k.y-l.y,scale=.90*sign/Math.max(.001,Math.hypot(dx,dy));
          ctx.lineTo(l.x+dy*scale,l.y-dx*scale);
          ctx.lineTo(k.x+dy*scale,k.y-dx*scale);
        }
        ctx.closePath();
        ctx.fillStyle=back?'#f9fbfd':'#fff';
        if(back)ctx.fill();
        ctx.save();
        ctx.clip();
        ctx.transform(A,B,C,D,a.x-A*a.u-C*a.v,a.y-B*a.u-D*a.v);
        if(back)ctx.globalAlpha=.16;
        ctx.drawImage(front,0,0);
        ctx.restore();
        if(angle>0) {
          ctx.globalAlpha=.27*Math.sin(angle)**2;
          ctx.fillStyle='#1a2434';ctx.fill();
        }
        ctx.restore();
      }
    },
    release(){front=target=null;},
    destroy(){}
  };
}

/**
 * Use a dedicated HTMLCanvasElement, size it before prepare(). front and
 * optional target are CanvasImageSources of matching aspect ratio. Pass null
 * for target to expose a live high-definition page beneath a transparent film.
 * prepare once, draw on animation frames, release per turn, destroy on unmount.
 */
export class PageCurl {
  constructor(canvas,{software=false}={}) {
    this.canvas=canvas;
    const gl=!software && canvas.getContext('webgl',{
      antialias:true,alpha:true,depth:false,stencil:false,premultipliedAlpha:true,
      powerPreference:'low-power',preserveDrawingBuffer:false
    });
    this.mode=gl?'webgl':'canvas2d';
    this.backend=gl?gpu(gl):canvas2D(canvas.getContext('2d'));
  }
  prepare(front,target,{direction=1,originY=.9}={}) {
    if(this.prepared)this.release();
    this.direction=direction;
    this.originY=originY;
    this.backend.prepare(front,target);
    this.prepared=true;
  }
  draw(progress,lift=0) {
    if(!this.prepared)return;
    this.backend.draw(foldState(this.canvas.width,this.canvas.height,progress,lift,this.originY,this.direction));
  }
  release(){this.backend.release();this.prepared=false;}
  destroy(){this.release();this.backend.destroy();}
}

