"""Chromium/CDP touchscreen regression, real PDF.js, synthetic 30-page PDF.
Run: python rapid_turn.py /path/to/pdfjs-4.10.38/build [/usr/bin/chromium]
"""
from io import BytesIO
from pathlib import Path
import sys
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
from reportlab.pdfgen import canvas

PROJECT=Path(__file__).resolve().parents[2]
ENGINE=Path(sys.argv[1])
ORIGIN="http://127.0.0.1:8321"
PATH="/pages/criminal-reader/"
CDN="https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/"
WRAPPER="""import {PageCurl as Real} from './page-curl.js?actual';
export {foldState} from './page-curl.js?actual';
export class PageCurl extends Real {
  draw(p,l){
    super.draw(p,l);
    queueMicrotask(()=>window.drawn.push([Number(document.querySelector('.curl-under')?.dataset.page || 0),p,l,performance.now()]));
  }
}"""

def book():
    stream=BytesIO()
    pdf=canvas.Canvas(stream,pagesize=(420,600))
    for n in range(1,31):
        pdf.setFillColorRGB(n/31,.29,.55)
        pdf.rect(0,0,420,600,stroke=0,fill=1)
        pdf.setFillColorRGB(1,1,1)
        pdf.setFont("Helvetica-Bold",76)
        pdf.drawString(45,320,f"LEAF {n}")
        pdf.showPage()
    pdf.save()
    return stream.getvalue()

def route(r):
    url=r.request.url
    path=urlsplit(url).path
    if url.startswith(CDN):
        return r.fulfill(path=ENGINE/Path(path).name,content_type="text/javascript",headers={"Access-Control-Allow-Origin":"*"})
    if url.startswith(ORIGIN+PATH):
        rel=path[len(PATH):]
        if rel=="v0.11/page-curl.js" and not url.endswith("?actual"):
            return r.fulfill(body=WRAPPER,content_type="text/javascript")
        f=PROJECT/rel
        if f.is_dir():f=f/"index.html"
        if f.is_file():return r.fulfill(path=f,content_type="text/javascript" if f.suffix==".js" else "text/html; charset=utf-8")
    if path.endswith("/catalog.js"):
        return r.fulfill(body="window.KnowledgeCatalog={subjects:[]}",content_type="text/javascript")
    return r.abort()

def page_ready(p,n):
    p.wait_for_function("""n=>readerTools.getCurrentPage()===n &&
      document.querySelector('canvas.paper')?.dataset.page===String(n) &&
      !document.querySelector('.curl-film')""",arg=n)
    pixel=p.evaluate("Array.from(document.querySelector('canvas.paper').getContext('2d').getImageData(4,4,1,1).data)")
    assert abs(pixel[0]-round(n/31*255))<=1 and pixel[3]==255,(n,pixel)

def exercise(browser,viewport,entered,software):
    cx=browser.new_context(viewport=viewport,is_mobile=True,has_touch=True)
    p=cx.new_page(); p.set_default_timeout(8000); errors=[]
    p.on("pageerror",lambda e:errors.append(str(e)))
    p.on("console",lambda m: print(m.text,flush=True) if m.type=="error" else None)
    p.on("pageerror",lambda e: print(str(e),flush=True))
    p.add_init_script("""window.drawn=[];
      if(%s){const get=HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext=function(t,...a){return t.startsWith('webgl')?null:get.call(this,t,...a);}}
    """ % str(software).lower())
    p.route("**/*",route)
    p.goto(ORIGIN+PATH+entered)
    p.wait_for_function("!!window.readerTools")
    p.set_input_files("#files",{"name":"synthetic.pdf","mimeType":"application/pdf","buffer":book()})
    p.locator("#confirm").click()
    page_ready(p,9)
    p.wait_for_timeout(260)
    p.locator("#bookmark").click()
    cdp=cx.new_cdp_session(p)
    box=p.locator(".stage").bounding_box(); assert box
    w=box["width"]; center=box["x"]+w/2
    y=int(box["y"]+min(box["height"]*.56,w*1.05))
    x=int(center+w*.39)
    def event(k,pts):
        cdp.send("Input.dispatchTouchEvent",{"type":k,"touchPoints":[{"x":int(a),"y":int(b),"id":i} for i,(a,b) in enumerate(pts)]})
    def move(v):event("touchMove",[(x-v,y-10)])
    event("touchStart",[(x,y)])
    pulled=[]
    for ix,dist in enumerate([48,135,228,95]):
        move(dist)
        p.wait_for_function("drawn.at(-1)?.[0]===10",timeout=3000)
        p.wait_for_timeout(90)
        n,progress,lift,t=p.evaluate("drawn.at(-1)")
        assert n==10 and p.evaluate("readerTools.getCurrentPage()")==9,(n,progress,lift,t)
        pulled.append(progress)
    assert pulled[0]<pulled[1]<pulled[2] and pulled[0]<pulled[3]<pulled[1],pulled
    p.wait_for_timeout(210)
    assert p.evaluate("drawn.at(-1)[1]")==pulled[-1]
    if viewport["width"]==390:
        p.screenshot(path="/tmp/reader11-held.png")
    event("touchCancel",[])
    page_ready(p,9)

    def swipe(d):
        sx=center+w*.38*d
        event("touchStart",[(sx,y)])
        for frac in [.095,.17,.25]:
            event("touchMove",[(sx-w*frac*d,y-9)])
        event("touchEnd",[])
    p.evaluate("""window.drawn=[];window.landed=[];
      new MutationObserver(()=>{const v=Number(document.querySelector('canvas.paper')?.dataset.page);
        if(v && v!==landed.at(-1))landed.push(v);
      }).observe(document.getElementById('stage'),{childList:true});""")
    for i in range(10):swipe(1)
    page_ready(p,19)
    landed=p.evaluate("landed.filter(n=>n>9)")
    assert landed==list(range(10,20)),landed
    frames=p.evaluate("""Object.fromEntries(Array.from({length:10},(_,i)=>[i+10,
      drawn.filter(([n,p])=>n===i+10&&p>0&&p<1).length]))""")
    assert min(frames.values())>=1,frames
    for direction in [-1,-1,1,-1]:swipe(direction)
    page_ready(p,17)
    assert p.evaluate("landed.slice(-4)")==[18,17,18,17],p.evaluate("landed")
    # Pinch takes ownership before the single-finger horizontal displacement.
    event("touchStart",[(center-30,y),(center+30,y)])
    event("touchMove",[(center-95,y),(center+95,y)])
    event("touchEnd",[])
    page_ready(p,17)
    p.wait_for_timeout(250)
    ell=p.locator(".stage canvas.paper").bounding_box()
    assert ell["width"]>w*1.25,(w,ell)
    swipe(1)
    page_ready(p,17)
    p.reload()
    page_ready(p,17)
    assert p.evaluate("""async () => {
      const db=await new Promise(ok=>{const r=indexedDB.open('criminal-reader-v1');r.onsuccess=()=>ok(r.result)});
      const marks=await new Promise(ok=>{const r=db.transaction('state').objectStore('state').get('marks');r.onsuccess=()=>ok(r.result)});
      db.close();return marks.includes(9)
    }""")
    # The immutable version still opens and reads the exact same PDF + position.
    p.goto(ORIGIN+PATH+"v0.10/")
    page_ready(p,17)
    p.goto(ORIGIN+PATH+"?v=0.11")
    p.wait_for_url(ORIGIN+PATH+"v0.11/")
    page_ready(p,17)
    assert not errors,errors
    print({"viewport":viewport,"entry":entered,"software":software,"held_progress":pulled,"landed":landed,"animated_frames":frames})
    cx.close()

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=sys.argv[2] if len(sys.argv)>2 else None,args=[
        "--disable-dev-shm-usage","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
    exercise(browser,{"width":390,"height":844},"",False)
    exercise(browser,{"width":430,"height":932},"v0.11/",True)
