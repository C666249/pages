from pathlib import Path
import json, html, re, shutil
from urllib.parse import quote
root=Path.cwd()
base='https://c666249.github.io/pages/'
old='https://c666249.github.io/study-hub/'
meta={p['path']:p for p in json.loads((root/'projects.json').read_text())}
skip={'_site','_legacy','tools','docs','node_modules','tests'}
def url(p): return quote(p,safe='/.-_')
def href(p):
    return p[:-10] if p.endswith('index.html') else p
def title(p):
    try:
        match=re.search(r'<title[^>]*>(.*?)</title>',p.read_text(encoding='utf-8',errors='replace'),re.I|re.S)
        return html.unescape(' '.join(match.group(1).split())) if match else p.stem
    except OSError: return p.stem
projects=[]
for p in sorted(root.iterdir(),key=lambda p:p.name):
    if p.name.startswith('.') or p.name in skip or p.name=='index.html' or p.is_symlink(): continue
    if p.is_dir(): pages=sorted(f for f in p.rglob('*.html') if f.is_file() and not any(x.startswith('.') or x in ('tests','node_modules') for x in f.relative_to(p).parts))
    elif p.suffix.lower()=='.html': pages=[p]
    else: continue
    if not pages: continue
    m=meta.get(p.name,{})
    default=p/'index.html' if p.is_dir() and (p/'index.html').is_file() else pages[0]
    entry=m.get('entry',href(default.relative_to(root).as_posix()))
    target=root/entry
    if target.is_dir(): target=target/'index.html'
    if not target.is_file(): raise RuntimeError('Invalid entry '+entry)
    projects.append({'path':p.name,'name':m.get('name',title(target)),'category':m.get('category','其他网页'),'entry':entry,'legacy':m.get('legacy',False),'pages':[{'path':href(f.relative_to(root).as_posix()),'title':title(f),'source':f.relative_to(root).as_posix()} for f in pages]})
# Missing registered entries should never silently disappear.
if (root/'migration-source.json').exists() and not set(meta).issubset({p['path'] for p in projects}):
    raise RuntimeError('Missing registered project')
lines=['# Pages 网页目录','','此目录由每次 main 发布自动生成。','',f'共 {len(projects)} 个项目、{sum(len(p["pages"]) for p in projects)} 个 HTML 页面（含历史版本及子页）。','','| 项目 | 分类 | 推荐入口 | 旧地址 | 源文件 |','|---|---|---|---|---|']
def md(s): return s.replace('|','\\|').replace('\n',' ')
for p in projects:
    legacy=f'[旧链接]({old+url(p["entry"])})' if p['legacy'] else '—'
    lines.append(f'| {md(p["name"])} | {md(p["category"])} | [打开]({base+url(p["entry"])}) | {legacy} | [源码](https://github.com/C666249/pages/tree/main/{url(p["path"])}) |')
lines+=['','## 全部子页面与历史版本','']
for p in projects:
    lines+=['### '+md(p['name'])]
    for f in p['pages']:
        lines.append(f'- [{md(f["title"])} · {md(f["path"])}]({base+url(f["path"])})'+(f' · [旧址]({old+url(f["path"])})' if p['legacy'] else ''))
    lines.append('')
(root/'PAGES.md').write_text('\n'.join(lines)+'\n',encoding='utf-8')
(root/'catalog.json').write_text(json.dumps(projects,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
esc=html.escape
cards=[]
for p in projects:
    subs=''.join(f'<li><a href="{esc(url(f["path"]),quote=True)}">{esc(f["title"])} <small>{esc(f["path"])}</small></a></li>' for f in p['pages'])
    oldlink=f'<a class="muted" href="{old+url(p["entry"])}">旧址</a>' if p['legacy'] else ''
    cards.append(f'<article data-search="{esc((p["name"]+" "+p["category"]+" "+p["path"]+" "+" ".join(f["title"] for f in p["pages"])).lower(),quote=True)}" data-category="{esc(p["category"],quote=True)}"><div class="meta">{esc(p["category"])} · {len(p["pages"])} 页面</div><h2>{esc(p["name"])}</h2><p class="path">{esc(p["path"])}</p><div class="links"><a class="open" href="{esc(url(p["entry"]),quote=True)}">打开网页 ↗</a><a class="muted" href="https://github.com/C666249/pages/tree/main/{url(p["path"])}">源码</a>{oldlink}</div><details><summary>全部子页及历史版本</summary><ul>{subs}</ul></details></article>')
opts=''.join(f'<option>{esc(c)}</option>' for c in sorted({p['category'] for p in projects}))
page='''<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Pages · 网页管理中心</title><style>
:root{color-scheme:light;--ink:#20313f;--muted:#73848e;--accent:#277e91}*{box-sizing:border-box}body{margin:0;font:15px/1.6 system-ui,sans-serif;color:var(--ink);min-height:100vh;background:radial-gradient(ellipse at 88% 4%,#d8eee6 0,transparent 43%),radial-gradient(ellipse at 0 25%,#e0ebfa 0,transparent 45%),#f6f8fa}main{max-width:1120px;margin:auto;padding:40px 20px 60px}header{margin:10px 0 28px}h1{font-size:clamp(32px,7vw,58px);line-height:1.1;letter-spacing:-.05em;margin:8px 0 12px}header p,.meta,.path,small{color:var(--muted)}.toolbar{display:flex;gap:10px;flex-wrap:wrap;margin-bottom:22px}input,select{font:inherit;border:1px solid #dbe4e8;border-radius:14px;background:#ffffffdb;color:var(--ink);padding:12px 15px}input{flex:1;min-width:180px}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,275px),1fr));gap:14px;align-items:start}article{background:#ffffffd9;border:1px solid #fff;border-radius:20px;padding:20px;box-shadow:0 5px 22px #243f5010}article[hidden]{display:none}h2{font-size:19px;margin:7px 0 2px}.path{font-size:12px;margin:0 0 15px;overflow-wrap:anywhere}.links{display:flex;gap:12px;align-items:center;flex-wrap:wrap}a{color:var(--accent);text-decoration:none}a:hover{text-decoration:underline}.open{background:#e0f0ef;border-radius:11px;padding:8px 12px;font-weight:650}.muted{color:#627883;font-size:13px}details{margin-top:16px;border-top:1px solid #e5ebee;padding-top:10px}summary{cursor:pointer;font-size:12px;color:#5e7380}ul{padding-left:18px}li{margin:6px 0;font-size:12px}small{display:block;overflow-wrap:anywhere}footer{color:var(--muted);font-size:12px;margin-top:25px}@media(prefers-color-scheme:dark){:root{color-scheme:dark;--ink:#e1e9ee;--muted:#98aab6;--accent:#8dd4dc}body{background:radial-gradient(ellipse at 100% 0,#24413d,transparent 45%),#141d28}article,input,select{background:#202e3b;border-color:#334552}.open{background:#25474c}.muted,summary{color:#a4b6c2}details{border-color:#334552}}
</style></head><body><main><header><div class="meta">C666249 / PAGES</div><h1>网页管理中心</h1><p>独立网页、学习工具、交互作品与历史版本。<span id="count"></span></p><p><a href="https://github.com/C666249/pages">GitHub 源码仓库</a> · <a href="https://c666249.github.io/study-hub/">Study Hub</a></p></header><div class="toolbar"><input type="search" id="q" placeholder="搜索名称、项目、版本…" aria-label="搜索网页"><select id="category" aria-label="分类"><option value="">全部分类</option>'''+opts+'''</select></div><div class="grid">'''+''.join(cards)+'''</div><footer>目录随 GitHub Pages 发布自动更新；旧链接迁移期间原样保留。</footer></main><script>const q=document.querySelector('#q'),c=document.querySelector('#category'),cards=[...document.querySelectorAll('article')];function update(){let n=0;for(const a of cards){a.hidden=!(a.dataset.search.includes(q.value.trim().toLowerCase())&&(!c.value||a.dataset.category===c.value));if(!a.hidden)n++;}document.querySelector('#count').textContent=' '+n+' / '+cards.length+' 个项目';}q.addEventListener('input',update);c.addEventListener('change',update);update();</script></body></html>'''
(root/'index.html').write_text(page,encoding='utf-8')
site=root/'_site'
if site.exists(): shutil.rmtree(site)
site.mkdir()
for p in projects:
    src=root/p['path'];dst=site/p['path']
    if src.is_dir(): shutil.copytree(src,dst,ignore=shutil.ignore_patterns('.git','node_modules'))
    else: shutil.copy2(src,dst)
for p in ('index.html','catalog.json','PAGES.md'): shutil.copy2(root/p,site/p)
(site/'.nojekyll').touch()
print(f'Catalog: {len(projects)} projects, {sum(len(p["pages"]) for p in projects)} HTML pages')
