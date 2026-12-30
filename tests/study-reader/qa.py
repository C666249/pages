import contextlib, functools, http.server, pathlib, threading, tempfile
from playwright.sync_api import sync_playwright
from reportlab.pdfgen import canvas
from PIL import Image,ImageDraw,ImageFont
from playwright.sync_api import expect
ROOT=pathlib.Path.cwd()
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
with tempfile.TemporaryDirectory() as d:
 f=pathlib.Path(d)/'test-book.pdf'; c=canvas.Canvas(str(f));
 for i,word in enumerate(['Test opening of this synthetic three page book','unique BANANA keyword for source page two','final APPLE keyword for source page three'],1):
  c.bookmarkPage('p'+str(i));c.addOutlineEntry('Chapter '+str(i),'p'+str(i),0,False);c.drawString(40,700,word);c.showPage()
 c.save()
 with sync_playwright() as p:
  b=p.chromium.launch(headless=True,args=['--no-sandbox'])
  for size in [320,390,1280]:
   ctx=b.new_context(viewport={'width':size,'height':800},device_scale_factor=1,has_touch=size<500,is_mobile=size<500);pg=ctx.new_page();errors=[];pg.on('pageerror',lambda err:errors.append(str(err)))
   # seed legacy state but do not generate or publish any real source material
   pg.goto(base+'/study-reader/');pg.wait_for_selector('.book')
   # Real pointer feedback on the home page: native blue tap paint is disabled, keyboard focus remains.
   def no_tap_paint():
    assert pg.evaluate('''()=>[...document.querySelectorAll('button,a,input,select,svg,[role=option]')].every(e=>getComputedStyle(e).webkitTapHighlightColor==='rgba(0, 0, 0, 0)')''')
   no_tap_paint()
   pg.keyboard.press('Tab');assert pg.evaluate("document.documentElement.classList.contains('sr-keyboard-nav') && getComputedStyle(document.activeElement).outlineStyle==='solid'")
   if size<500:pg.locator('#add').tap()
   else:pg.locator('#add').click()
   expect(pg.locator('#dialog')).to_be_visible();no_tap_paint()
   assert pg.evaluate("!document.documentElement.classList.contains('sr-keyboard-nav') && getComputedStyle(document.activeElement).outlineStyle==='none'")
   pg.locator('#cancel').click();expect(pg.locator('#dialog')).to_be_hidden()
   # Stable DOM identity, real neighbor displacement, and quick reversal.
   pg.evaluate("window.navIdentity=Array.from(document.querySelectorAll('#subjects button'))")
   before=pg.evaluate("Array.from(document.querySelectorAll('#subjects button'),b=>({x:b.offsetLeft,w:b.getBoundingClientRect().width}))")
   pg.get_by_role('tab',name='刑事诉讼法',exact=True).click()
   pg.wait_for_timeout(90)
   mid=pg.evaluate("Array.from(document.querySelectorAll('#subjects button'),b=>({x:b.offsetLeft,w:b.getBoundingClientRect().width}))")
   pg.wait_for_timeout(350)
   after=pg.evaluate("Array.from(document.querySelectorAll('#subjects button'),b=>({x:b.offsetLeft,w:b.getBoundingClientRect().width}))")
   assert after[1]['w']>before[1]['w']+5,(before,mid,after)
   assert after[0]['w']<before[0]['w']-5,(before,after)
   assert after[2]['x']!=before[2]['x'] or after[1]['x']!=before[1]['x'],(before,after)
   assert pg.evaluate("window.navIdentity.every((b,i)=>b===document.querySelectorAll('#subjects button')[i])")
   for name in ['全部','刑事诉讼法','全部','刑事诉讼法','全部']:
    pg.get_by_role('tab',name=name,exact=True).click()
   expect(pg.get_by_role('tab',name='全部',exact=True)).to_have_attribute('aria-selected','true')
   assert pg.locator('#subjects [aria-selected=true]').count()==1
   assert pg.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
   # Glass form: no new-subject field on normal path; custom picker and file control.
   pg.locator('#add').click();expect(pg.locator('#customWrap')).to_be_hidden();expect(pg.locator('#file')).to_be_hidden()
   pg.locator('#confirm').click();expect(pg.locator('#status')).to_have_text('请先选择 PDF 文件')
   pg.locator('.sr-trigger').click();pg.get_by_role('option',name='新增科目',exact=True).click();expect(pg.locator('#customWrap')).to_be_visible()
   pg.locator('.sr-trigger').click();pg.get_by_role('option',name='公共关系',exact=True).click();expect(pg.locator('#customWrap')).to_be_hidden()
   pg.locator('#cancel').click();expect(pg.locator('#dialog')).to_be_hidden()
   print('PASS jelly and custom form',size, 'initial widths',before[0]['w'],before[1]['w'],'retarget widths',after[0]['w'],after[1]['w'])
   pg.evaluate('''async()=>{const db=await new Promise((ok,no)=>{let r=indexedDB.open('criminal-reader-v1',1);r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});await new Promise((ok,no)=>{const t=db.transaction('state','readwrite');t.objectStore('state').put(37,'page');t.objectStore('state').put([37],'marks');t.oncomplete=ok;t.onerror=no});db.close()}''')
   pg.locator('.book').filter(has_text='刑事诉讼法专题讲座').click();pg.wait_for_function('window.readerTools?.getCurrentPage()===37');expect(pg.locator('#bookmark')).to_have_attribute('aria-pressed','true');assert pg.evaluate("document.querySelector('#tocBtn').getBoundingClientRect().left>=0 && document.querySelector('#bookmark').getBoundingClientRect().right<=innerWidth+1");pg.locator('#homeBtn').click();pg.wait_for_selector('.book');
   pg.get_by_role('tab',name='公共关系',exact=True).click();assert pg.locator('.book').count()==1
   pg.locator('.book').click();pg.wait_for_function('window.readerTools?.getCurrentPage()===1');assert pg.locator('#bookPageTotal').inner_text()=='/ 19';pg.locator('#tocBtn').click();pg.get_by_role('button',name='危机公共关系',exact=True).click();pg.get_by_role('button',name='23. 涉警危机公关分类与应对',exact=False).click();pg.wait_for_function('window.readerTools?.getCurrentPage()===15');expect(pg.locator('#source')).to_have_text('PDF 15');expect(pg.locator('#chapter')).to_have_text('23. 涉警危机公关分类与应对');assert pg.evaluate("""()=>{const h=document.querySelector('header'),s=document.querySelector('#bookSubtitle'),c=document.querySelector('#chapter'),p=document.querySelector('#source');return !document.querySelector('.strip') && h.contains(c) && h.contains(p) && c.parentElement===s && p.parentElement===s && p.getBoundingClientRect().width>25 && h.getBoundingClientRect().height<=61}""");pg.locator('#homeBtn').click();pg.wait_for_selector('.book')
   pg.locator('#add').click();pg.locator('.sr-trigger').click();pg.get_by_role('option',name='新增科目',exact=True).click();pg.locator('#custom').fill('测试科目')
   with pg.expect_file_chooser() as fc:
    pg.locator('#pickFile').click()
   fc.value.set_files(str(f));expect(pg.locator('#fileTitle')).to_have_text(f.name)
   pg.locator('#confirm').click();pg.wait_for_url('**/read.html?book=local-*',timeout=90000);pg.wait_for_selector('canvas.paper',timeout=90000);pg.wait_for_function("document.querySelector('#indexStatus').textContent.includes('已识别 3 页')",timeout=90000)
   # Check the reader replacement panel without modifying the book.
   with pg.expect_file_chooser() as fc:
    pg.locator('#importBtn').click()
   fc.value.set_files(str(f));expect(pg.locator('#importDialog .sr-trigger')).to_be_visible();expect(pg.locator('#importDialog .sr-trigger')).to_be_disabled();pg.locator('#cancel').click();expect(pg.locator('#importDialog')).to_be_hidden()
   pg.locator('#mapBtn').click();pg.locator('#query').fill('BANANA');pg.locator('#searchBtn').click();assert pg.locator('#results .result').count()==1;pg.locator('#results .result').click();pg.wait_for_function('window.readerTools?.getCurrentPage()===2');pg.wait_for_selector('canvas.paper[data-page="2"]');pg.wait_for_selector('.sr-search-highlight i');no_tap_paint();assert pg.evaluate('''()=>{const i=document.querySelector('.sr-search-highlight i'),c=document.querySelector('canvas.paper'),b=i.getBoundingClientRect(),r=c.getBoundingClientRect();return b.width>3 && (b.left-r.left)/r.width>.09 && (b.left-r.left)/r.width<.2 && (b.top-r.top)/r.height>.13 && (b.top-r.top)/r.height<.19 && getComputedStyle(i.parentElement).pointerEvents==='none'}''');pg.locator('#plus').click();pg.wait_for_selector('.sr-search-highlight i');assert pg.evaluate("Math.abs(document.querySelector('.sr-search-highlight').offsetWidth-document.querySelector('canvas.paper').offsetWidth)<=1");pg.locator('#bookmark').click();expect(pg.locator('#bookmark')).to_have_attribute('aria-pressed','true');pg.wait_for_timeout(100);pg.reload();pg.wait_for_function('window.readerTools?.getCurrentPage()===2');expect(pg.locator('#bookmark')).to_have_attribute('aria-pressed','true');pg.wait_for_selector('canvas.paper[data-page="2"]')
   # Directory entry really moved to the first slot without clipping the last button.
   assert pg.evaluate("""()=>{const bar=document.querySelector('.controls'),toc=document.querySelector('#tocBtn'),prev=document.querySelector('#prev'),last=document.querySelector('#bookmark');return bar.firstElementChild===toc && !document.querySelector('header #tocBtn') && toc.getBoundingClientRect().right<=prev.getBoundingClientRect().left+1 && toc.getBoundingClientRect().left>=0 && last.getBoundingClientRect().right<=innerWidth+1}""")
   pg.locator('#tocBtn').click();expect(pg.locator('#left')).to_have_class('open');expect(pg.locator('#tocBtn')).to_have_attribute('aria-expanded','true');pg.locator('#closeLeft').click();expect(pg.locator('#tocBtn')).to_have_attribute('aria-expanded','false')
   # Icon-only mode entry occupies the original directory slot beside search.
   assert pg.evaluate("""()=>{const b=document.querySelector('#readMode'),s=document.querySelector('#mapBtn'),h=document.querySelector('header');return b.parentElement===h && b.nextElementSibling===s && !document.querySelector('.strip #readMode') && b.textContent.trim()==='' && b.getBoundingClientRect().right<=s.getBoundingClientRect().left+1 && b.getBoundingClientRect().left>=0 && document.querySelector('#importBtn').getBoundingClientRect().right<=innerWidth+1 && getComputedStyle(b.querySelector('.sr-mode-horizontal')).display!=='none' && getComputedStyle(b.querySelector('.sr-mode-vertical')).display==='none'}""")
   # Both modes on the same imported book: native vertical scroll, same page on switch, search and bookmarks.
   pg.locator('#readMode').click();pg.wait_for_function("window.readerTools.getReadingMode()==='vertical'");expect(pg.locator('#stage')).to_be_hidden();pg.wait_for_selector('.sr-cont-page[data-page="2"] canvas')
   assert pg.evaluate("""()=>{const b=document.querySelector('#readMode');return b.textContent.trim()==='' && b.getAttribute('aria-pressed')==='true' && b.getAttribute('aria-label')==='切换为横向翻页' && getComputedStyle(b.querySelector('.sr-mode-horizontal')).display==='none' && getComputedStyle(b.querySelector('.sr-mode-vertical')).display!=='none'}""")
   assert pg.evaluate("window.readerTools.getCurrentPage()===2 && getComputedStyle(document.querySelector('#continuousStage')).touchAction.includes('pan-y')")
   assert pg.evaluate("""()=>{const h=document.querySelector('header').getBoundingClientRect(),stage=document.querySelector('#continuousStage').getBoundingClientRect();return Math.abs(stage.top-h.bottom)<=2 && document.querySelector('#source').textContent==='PDF 2'}""")
   pg.locator('#fit').click()
   # Native touch through CDP on phones; mouse wheel on desktop.
   v=pg.locator('#continuousStage');box=v.bounding_box();start=v.evaluate('e=>e.scrollTop')
   if size<500:
    cd=ctx.new_cdp_session(pg);x=box['x']+box['width']/2;y=box['y']+box['height']*.82
    cd.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y}]})
    for i in range(1,9):
     cd.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x,'y':y-i*box['height']*.075}]});pg.wait_for_timeout(22)
    cd.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
   else:
    pg.mouse.move(box['x']+box['width']/2,box['y']+box['height']/2);pg.mouse.wheel(0,2200)
   pg.wait_for_function('(start)=>document.querySelector("#continuousStage").scrollTop>start+30',arg=start)
   pg.evaluate("""document.querySelector('#continuousStage').scrollTop=document.querySelector('.sr-cont-page[data-page="3"]').offsetTop""")
   pg.wait_for_function("window.readerTools.getCurrentPage()===3")
   expect(pg.locator('#source')).to_have_text('PDF 3')
   pg.wait_for_selector('.sr-cont-page[data-page="3"] canvas')
   pg.locator('#readMode').click();pg.wait_for_function("window.readerTools.getReadingMode()==='horizontal' && window.readerTools.getCurrentPage()===3");pg.wait_for_selector('canvas.paper[data-page="3"]')
   pg.locator('#readMode').click();pg.wait_for_function("window.readerTools.getReadingMode()==='vertical'");pg.wait_for_selector('.sr-cont-page[data-page="3"] canvas')
   pg.locator('#mapBtn').click();pg.locator('#query').fill('BANANA');pg.locator('#searchBtn').click();pg.locator('#results .result').click();pg.wait_for_function("window.readerTools.getCurrentPage()===2");pg.wait_for_selector('.sr-cont-page[data-page="2"] .sr-search-highlight i')
   pg.wait_for_timeout(350);pg.reload();pg.wait_for_function("window.readerTools.getReadingMode()==='vertical' && window.readerTools.getCurrentPage()===2");pg.wait_for_selector('.sr-cont-page[data-page="2"] canvas');expect(pg.locator('#bookmark')).to_have_attribute('aria-pressed','true')
   pg.locator('#readMode').click();pg.wait_for_selector('canvas.paper[data-page="2"]')
   pg.locator('#next').click();pg.wait_for_function("window.readerTools.getCurrentPage()===3");pg.wait_for_selector('canvas.paper[data-page="3"]')
   pg.locator('#prev').click();pg.wait_for_function("window.readerTools.getCurrentPage()===2");pg.wait_for_selector('canvas.paper[data-page="2"]')
   for _ in range(2):pg.locator('#readMode').click();pg.locator('#readMode').click()
   pg.wait_for_function("window.readerTools.getReadingMode()==='horizontal' && window.readerTools.getCurrentPage()===2");pg.wait_for_selector('canvas.paper[data-page="2"]')
   print('PASS both reading modes, actual scroll, same page, keyword and persistence',size)
   pg.locator('#homeBtn').click();pg.wait_for_selector('.book');pg.locator('.book').filter(has_text='刑事诉讼法专题讲座').click();pg.wait_for_function('window.readerTools?.getCurrentPage()===37');expect(pg.locator('#bookmark')).to_have_attribute('aria-pressed','true');assert not errors,errors
   print('PASS',size,'legacy resume; PR chapter 23; custom import, outline, keyword, page and bookmark persistence, subject isolation');ctx.close()
   if size==1280:
    img=Image.new('RGB',(1400,700),'white');draw=ImageDraw.Draw(img);font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',90);draw.text((60,200),'ORCHID SCAN TEST',font=font,fill='black');im=pathlib.Path(d)/'scan.png';img.save(im);scan=pathlib.Path(d)/'scan.pdf';c=canvas.Canvas(str(scan));c.drawImage(str(im),30,400,width=530,height=265);c.showPage();c.save()
    cx=b.new_context(viewport={'width':390,'height':800},reduced_motion='reduce');pp=cx.new_page();pp.goto(base+'/study-reader/');pp.wait_for_selector('.book');pp.locator('#add').click();pp.locator('#file').set_input_files(str(scan));pp.locator('#confirm').click();pp.wait_for_url('**/read.html?book=local-*',timeout=90000);pp.wait_for_selector('canvas.paper',timeout=90000);pp.locator('#mapBtn').click();pp.locator('#ocrBtn').wait_for(state='visible',timeout=90000);pp.locator('#ocrBtn').click();pp.wait_for_function("document.querySelector('#indexStatus').textContent.includes('已识别 1 页') || document.querySelector('#indexStatus').textContent.includes('OCR 停止')",timeout=180000);status=pp.locator('#indexStatus').inner_text();assert '已识别 1 页' in status,status;pp.locator('#query').fill('ORCHID');pp.locator('#searchBtn').click();assert pp.locator('#results .result').count()==1;pp.locator('#results .result').click();pp.wait_for_selector('.sr-search-highlight i',timeout=10000);assert pp.evaluate("document.querySelector('.sr-search-highlight i').getBoundingClientRect().width>2");print('PASS scanned image OCR, exact page result, and word-coordinate highlight');cx.close()
  # Real high-density browser context: both view modes settle at native density, not a 2x preview.
  cx=b.new_context(viewport={'width':390,'height':800},device_scale_factor=3.2,has_touch=True,is_mobile=True);pp=cx.new_page()
  pp.goto(base+'/study-reader/');pp.wait_for_selector('.book');pp.locator('#add').click();pp.locator('#file').set_input_files(str(f));pp.locator('#confirm').click();pp.wait_for_url('**/read.html?book=local-*',timeout=90000);pp.wait_for_selector('canvas.paper',timeout=90000)
  hd="""()=>{const c=document.querySelector('canvas.paper');return c&&c.width/c.getBoundingClientRect().width>=devicePixelRatio-.04}"""
  vd="""()=>{const p=window.readerTools.getCurrentPage(),c=document.querySelector('.sr-cont-page[data-page="'+p+'"] canvas');return c&&c.width/c.getBoundingClientRect().width>=devicePixelRatio-.04}"""
  pp.wait_for_function(hd);print('Native horizontal ratio',pp.locator('canvas.paper').evaluate('c=>c.width/c.getBoundingClientRect().width'))
  pp.locator('#next').click();pp.wait_for_function('window.readerTools.getCurrentPage()===2');pp.wait_for_function(hd)
  pp.locator('#readMode').click();pp.wait_for_function(vd);print('Native vertical ratio',pp.locator('.sr-cont-page[data-page="2"] canvas').evaluate('c=>c.width/c.getBoundingClientRect().width'))
  pp.locator('#plus').click();pp.wait_for_function(vd)
  pp.evaluate('window.readerTools.goToPage(3)');pp.wait_for_function('window.readerTools.getCurrentPage()===3');pp.wait_for_function(vd)
  pp.locator('#readMode').click();pp.wait_for_function(hd)
  assert not pp.locator('.sr-cont-canvas').count();print('PASS high density 3.2 DPR, preview-to-HD after turn, vertical promotion, zoom and mode switches');cx.close()
  # 60-page synthetic book: far jumps and rapid direction reversal must not rasterize the whole book.
  large=pathlib.Path(d)/'large.pdf';c=canvas.Canvas(str(large))
  for i in range(1,61):
   if i%3==0:c.setPageSize((612,792))
   else:c.setPageSize((595,842))
   c.drawString(40,700,f'LOCAL FIXTURE PAGE {i}');c.showPage()
  c.save()
  cx=b.new_context(viewport={'width':390,'height':800},has_touch=True,is_mobile=True);pp=cx.new_page()
  pp.goto(base+'/study-reader/');pp.wait_for_selector('.book');pp.locator('#add').click();pp.locator('#file').set_input_files(str(large));pp.locator('#confirm').click();pp.wait_for_url('**/read.html?book=local-*',timeout=90000);pp.wait_for_selector('canvas.paper',timeout=90000)
  pp.locator('#readMode').click();pp.wait_for_selector('.sr-cont-page[data-page="1"] canvas');assert pp.locator('.sr-cont-page').count()==60
  pp.evaluate('window.readerTools.goToPage(52)');pp.wait_for_selector('.sr-cont-page[data-page="52"] canvas',timeout=90000);pp.wait_for_function('window.readerTools.getCurrentPage()===52')
  pp.wait_for_timeout(750);assert 1<=pp.locator('.sr-cont-canvas').count()<=7
  pp.evaluate('window.readerTools.goToPage(4)');pp.evaluate('window.readerTools.goToPage(58)');pp.evaluate('window.readerTools.goToPage(60)')
  pp.wait_for_function('window.readerTools.getCurrentPage()===60');pp.wait_for_selector('.sr-cont-page[data-page="60"] canvas',timeout=90000)
  pp.locator('#readMode').click();pp.wait_for_selector('canvas.paper[data-page="60"]');assert pp.locator('.sr-cont-canvas').count()==0
  print('PASS sixty-page bounded raster window, mixed sizes, far jumps and clean exit');cx.close()
  b.close()
server.shutdown()
