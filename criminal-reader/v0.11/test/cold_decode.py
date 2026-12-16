"""Cold/decode-failure regression for the production V0.11 reader.

Dependencies: Python Playwright (installed Chromium) and reportlab. Usage:
    python test/cold_decode.py /path/to/pdfjs-dist-4.10.38/build [chromium-executable]
Only synthetic data is created. PDF.js is the real pinned engine. A test-only
wrapper around document.getPage delays/fails page 10. No hooks in the app.
"""
import json
import sys
from io import BytesIO
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright
from reportlab.pdfgen import canvas

ROOT = Path(__file__).resolve().parents[1]
ENGINE = Path(sys.argv[1])
ORIGIN = "http://127.0.0.1:8305/"
CDN = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/"
WRAPPER = """
import * as pdf from './pdf.min.mjs?actual';
export * from './pdf.min.mjs?actual';
export function getDocument(params) {
  const job = pdf.getDocument(params);
  job.promise.then(doc => {
    if (doc.numPages !== 30) throw Error("fixture mismatch");
    const read = doc.getPage.bind(doc);
    doc.getPage = async n => {
      if (n !== 10) return read(n);
      window.attempts++;
      if (!window.unlocked) await new Promise(ok => window.gates.push(ok));
      if (window.failDecode) throw Error("Test-only decoder failure");
      return read(n);
    };
  });
  return job;
}
"""


def book():
    stream = BytesIO()
    pdf = canvas.Canvas(stream, pagesize=(420, 600))
    for number in range(1, 31):
        pdf.setFillColorRGB(.1, .56 if number == 10 else .2, .36)
        pdf.rect(0, 0, 420, 600, stroke=0, fill=1)
        pdf.setFillColorRGB(1, 1, 1)
        pdf.setFont("Helvetica-Bold", 80)
        pdf.drawString(50, 350, "LEAF %d" % number)
        pdf.showPage()
    pdf.save()
    return stream.getvalue()


def route(request):
    url = request.request.url
    if url.startswith(CDN):
        args = dict(content_type="text/javascript",
                    headers={"Access-Control-Allow-Origin": "*"})
        name = Path(urlsplit(url).path).name
        assert name in {"pdf.min.mjs", "pdf.worker.min.mjs"}
        if url == CDN + "pdf.min.mjs":
            return request.fulfill(body=WRAPPER, **args)
        return request.fulfill(path=ENGINE / name, **args)
    if url == ORIGIN:
        return request.fulfill(path=ROOT / "index.html")
    if url in (ORIGIN + "page-curl.js", ORIGIN + "turn-physics.js"):
        return request.fulfill(path=ROOT / Path(urlsplit(url).path).name, content_type="text/javascript")
    if "/study-hub/mindmap/catalog.js" in url:
        return request.fulfill(body="window.KnowledgeCatalog={subjects:[]}", content_type="text/javascript")
    request.abort()


def check_page(p, n):
    p.wait_for_function("""n => readerTools.getCurrentPage()===n &&
      !document.querySelector('.curl-film,.curl-under') &&
      document.querySelector('canvas.paper')?.dataset.page===String(n)""", arg=n)
    out = p.evaluate("""async () => {
      const c=document.querySelector('canvas.paper');
      const db=await new Promise(ok=>{const r=indexedDB.open('criminal-reader-v1');
        r.onsuccess=()=>ok(r.result)});
      const state=await new Promise(ok=>{const r=db.transaction('state').objectStore('state').get('page');
        r.onsuccess=()=>ok(r.result)});
      db.close();
      return {state,visible:getComputedStyle(c).visibility,attempts,
        pixel:[...c.getContext('2d').getImageData(4,4,1,1).data]};
    }""")
    assert out["state"] == n and out["visible"] == "visible", out
    assert out["pixel"][3] == 255 and abs(out["pixel"][1] - (143 if n == 10 else 51)) <= 1, out
    return out


def exercise(browser, mode):
    p = browser.new_page(viewport={"width": 390, "height": 844}, is_mobile=True)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.set_default_timeout(12000)
    p.route("**/*", route)
    p.add_init_script("window.gates=[];window.attempts=0;window.unlocked=false;")
    p.goto(ORIGIN)
    p.wait_for_function("!!window.readerTools")
    p.set_input_files("#files", {"name": "example.pdf", "mimeType": "application/pdf", "buffer": book()})
    p.locator("#confirm").click()
    p.wait_for_selector("canvas.paper[data-page='9']")
    p.mouse.move(376, 684)
    p.mouse.down()
    p.mouse.move(74, 536, steps=6)
    if mode == "cancel":
        p.mouse.move(371, 680, steps=3)
    p.mouse.up()
    p.wait_for_timeout(180)
    p.wait_for_function("window.gates.length>0")
    before = check_page(p, 9)
    if mode == "redirect":
        p.evaluate("readerTools.goToPage(13)")
        check_page(p, 13)
    p.evaluate("""fail=>{window.unlocked=true;window.failDecode=fail;
                  gates.splice(0).forEach(release=>release())}""", mode == "failure")
    if mode == "failure":
        p.wait_for_function("document.getElementById('notice').textContent.includes('已保留当前页')")
    p.wait_for_timeout(1000)
    after = check_page(p, {"commit": 10, "cancel": 9, "failure": 9, "redirect": 13}[mode])
    assert not errors, errors
    p.close()
    print(json.dumps({"scenario": mode, "before": before, "after": after}, ensure_ascii=False))


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=sys.argv[2] if len(sys.argv)>2 else None,
            args=["--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader",
                  "--enable-unsafe-swiftshader"])
        for mode in ("commit", "cancel", "failure", "redirect"):
            exercise(browser, mode)
        browser.close()

