from pathlib import Path
import json, shutil, hashlib, zipfile
root=Path.cwd()
legacy=root/'_legacy'
marker=root/'migration-source.json'
if marker.exists():
    print('Initial import already complete; never overwrite newer edits.')
    raise SystemExit(0)
projects=json.loads((root/'projects.json').read_text())
def digest(p):
    h=hashlib.sha256()
    with p.open('rb') as f:
        for b in iter(lambda:f.read(1024*1024), b''): h.update(b)
    return h.hexdigest()
counts={}
for project in projects:
    key=project['path']
    dst=root/key
    if dst.exists(): raise RuntimeError('Refusing to overwrite '+key)
    if key=='study-atelier':
        archive=legacy/'StudyAtelier-Mobile-v0.1.zip'
        if not archive.exists():
            archive=root/'_atelier.zip'
            with archive.open('wb') as out:
                for p in sorted((legacy/'.atelier-parts').glob('p*.bin')):
                    with p.open('rb') as inp: shutil.copyfileobj(inp,out)
        assert digest(archive)=='3f64016d6937c1ffa98b5a344118a950af14c4b93f83d67608a2a272c652f8b6', 'Archive checksum mismatch'
        dst.mkdir()
        with zipfile.ZipFile(archive) as z:
            for info in z.infolist():
                target=(dst/info.filename).resolve()
                if not target.is_relative_to(dst.resolve()): raise RuntimeError('Unsafe ZIP member')
            z.extractall(dst)
        shutil.copytree(legacy/'study-atelier-overrides',dst,dirs_exist_ok=True)
        assert (dst/'data.js').is_file() and (dst/'originals').is_dir()
    else:
        src=legacy/key
        if src.is_dir(): shutil.copytree(src,dst)
        elif src.is_file(): shutil.copy2(src,dst)
        else: raise RuntimeError('Missing source '+key)
        files=[src] if src.is_file() else [p for p in src.rglob('*') if p.is_file()]
        for p in files:
            q=dst if src.is_file() else dst/p.relative_to(src)
            if digest(p)!=digest(q): raise RuntimeError('Hash mismatch '+str(p))
    entry=root/project['entry']
    if entry.is_dir(): entry=entry/'index.html'
    if not entry.is_file(): raise RuntimeError('Missing entry '+str(entry))
    counts[key]=sum(1 for p in dst.rglob('*') if p.is_file()) if dst.is_dir() else 1
marker.write_text(json.dumps({'source':'C666249/study-hub','commit':'f26ba0e0b043fd11db433fd2b7455c8e5ce5ff74','files':counts},ensure_ascii=False,indent=2)+'\n')
print('Verified initial import:',counts)
