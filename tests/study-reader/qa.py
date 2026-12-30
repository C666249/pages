import contextlib, functools, http.server, pathlib, threading, tempfile
from playwright.sync_api import sync_playwright
from reportlab.pdfgen import canvas
ROOT=pathlib.Path.cwd()
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
with tempfile.TemporaryDirectory() as d:
 f=pathlib.Path(d)/'test-book.pdf'; c=canvas.Canvas(str(f));
 for i,word in enumerate(['Test opening','unique BANANA keyword','final APPLE keyword'],1):
  c.bookmarkPage('p'+str(i));c.addOutlineEntry('Chapter '+str(i),'p'+str(i),0,False);c.drawString(40,700,word);c.showPage()
 c.save()
 with sync_playwright() as p:
  b=p.chromium.launch(headless=True,args=['--no-sandbox'])
  for size in [320,390,1280]:
   ctx=b.new_context(viewport={'width':size,'height':800},device_scale_factor=1,has_touch=size<500,is_mobile=size<500);pg=ctx.new_page();errors=[];pg.on('pageerror',lambda err:errors.append(str(err)))
   # seed legacy state but do not generate or publish any real source material
   pg.goto(base+'/study-reader/');pg.wait_for_selector('.book')
   pg.evaluate('''async()=>{const db=await new Promise((ok,no)=>{let r=indexedDB.open('criminal-reader-v1',1);r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});await new Promise((ok,no)=>{const t=db.transaction('state','readwrite');t.objectStore('state').put(37,'page');t.objectStore('state').put([37],'marks');t.oncomplete=ok;t.onerror=no});db.close()}''')
   pg.locator('.book').filter(has_text='刑事诉讼法专题讲座').click();pg.wait_for_function('window.readerTools?.getCurrentPage()===37');assert pg.locator('#bookmark').get_attribute('aria-pressed')=='true';pg.locator('#homeBtn').click();pg.wait_for_selector('.book');
   pg.get_by_role('button',name='公共关系',exact=True).click();assert pg.locator('.book').count()==1
   pg.locator('.book').click();pg.wait_for_function('window.readerTools?.getCurrentPage()===1');assert pg.locator('#bookPageTotal').inner_text()=='/ 19';pg.locator('#tocBtn').click();pg.get_by_role('button',name='危机公共关系',exact=True).click();pg.get_by_role('button',name='23. 涉警危机公关分类与应对',exact=False).click();pg.wait_for_function('window.readerTools?.getCurrentPage()===15');pg.locator('#homeBtn').click();pg.wait_for_selector('.book')
   pg.locator('#add').click();pg.locator('#subject').select_option('新增科目');pg.locator('#custom').fill('测试科目');pg.locator('#file').set_input_files(str(f));pg.locator('#confirm').click();pg.wait_for_url('**/read.html?book=local-*',timeout=90000);pg.wait_for_selector('canvas.paper',timeout=90000);pg.wait_for_function("document.querySelector('#indexStatus').textContent.includes('已识别 3 页')",timeout=90000)
   pg.locator('#mapBtn').click();pg.locator('#query').fill('BANANA');pg.locator('#searchBtn').click();assert pg.locator('#results .result').count()==1;pg.locator('#results .result').click();pg.wait_for_function('window.readerTools?.getCurrentPage()===2');pg.wait_for_selector('canvas.paper[data-page="2"]');pg.locator('#bookmark').click();pg.reload();pg.wait_for_function('window.readerTools?.getCurrentPage()===2');assert pg.locator('#bookmark').get_attribute('aria-pressed')=='true';pg.wait_for_selector('canvas.paper[data-page="2"]')
   pg.locator('#homeBtn').click();pg.wait_for_selector('.book');pg.locator('.book').filter(has_text='刑事诉讼法专题讲座').click();pg.wait_for_function('window.readerTools?.getCurrentPage()===37');assert pg.locator('#bookmark').get_attribute('aria-pressed')=='true';assert not errors,errors
   print('PASS',size,'legacy resume; PR chapter 23; custom import, outline, keyword, page and bookmark persistence, subject isolation');ctx.close()
  b.close()
server.shutdown()
