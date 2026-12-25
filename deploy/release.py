"""Install a verified static tarball or switch back to a retained release.

Run as the unprivileged deploy user in a dedicated directory on one Unix volume.
There is deliberately no command to prune the server.
"""
import fcntl
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import sys
import tarfile
import tempfile


def fail(message):
    raise SystemExit(message)


def validate(public):
    manifest = json.loads((public / 'manifest.webmanifest').read_text(encoding='utf-8'))
    if manifest.get('scope') != str(base):
        fail('部署路径与 manifest 不一致')
    for required in ('index.html', 'offline.html', 'me.html', 'sw.js', '404.html'):
        if not (public / required).is_file():
            fail('缺少 ' + required)


def install(archive, digest):
    if target.exists() or target.is_symlink():
        fail('版本已存在')
    # A slow older workflow must not replace a more recent deploy, even after rollback.
    seq = tuple(map(int, name.split('-')[:2]))
    for folder in releases.iterdir():
        if re.fullmatch(pattern, folder.name) and tuple(map(int, folder.name.split('-')[:2])) >= seq:
            fail('已发布相同或更新批次')
    with archive.open('rb') as src, tempfile.TemporaryDirectory(dir=releases) as work:
        sha = hashlib.sha256()
        for block in iter(lambda: src.read(1048576), b''):
            sha.update(block)
        if sha.hexdigest() != digest:
            fail('上传校验失败')
        src.seek(0)
        public = Path(work) / base.lstrip('/')
        public.mkdir(parents=True, exist_ok=True)
        with tarfile.open(fileobj=src, mode='r:gz') as package:
            for item in package:
                rel = Path(item.name)
                if rel.is_absolute() or '..' in rel.parts or not (item.isdir() or item.isreg()):
                    fail('不安全归档成员')
                if item.isdir():
                    continue
                dest = public / rel
                dest.parent.mkdir(parents=True, exist_ok=True)
                with package.extractfile(item) as infile, dest.open('xb') as outfile:
                    shutil.copyfileobj(infile, outfile)
        validate(public)
        # Keep immutable chunks independently of the current pointer for tabs opened
        # before the switch. Never serve old HTML or unversioned assets from here.
        for asset in (public / 'assets').rglob('*'):
            if not asset.is_file() or not re.search(r'\.[\w-]{8,}(?:\.lean)?\.(?:js|css|woff2|json)$', asset.name):
                continue
            link = Path('immutable') / asset.relative_to(work)
            link.parent.mkdir(parents=True, exist_ok=True)
            if not link.exists():
                os.link(asset, link)
        os.chmod(work, 0o755)
        os.rename(work, target)


if len(sys.argv) not in (4, 6):
    fail('release.py install ID BASE ARCHIVE SHA256 或 release.py rollback ID BASE')
mode, name, base = sys.argv[1:4]
pattern = r'[0-9]+-[0-9]+-[0-9a-f]{7,40}'
if not re.fullmatch(pattern, name) or not re.fullmatch(r'/(?:[A-Za-z0-9_-]+/)*', base):
    fail('无效版本或路径')
os.umask(0o022)
releases = Path('releases')
target = releases / name
current = Path('current')
with open('.publish.lock', 'a') as lock:
    fcntl.flock(lock, fcntl.LOCK_EX)
    if not Path('.llm101-site').is_file() or releases.is_symlink() or Path('immutable').is_symlink():
        fail('需在已初始化的专用站点目录运行')
    if current.exists() and not current.is_symlink():
        fail('current 必须为符号链接')
    releases.mkdir(exist_ok=True)
    if mode == 'install' and len(sys.argv) == 6:
        install(Path(sys.argv[4]), sys.argv[5])
    elif mode == 'rollback' and len(sys.argv) == 4 and not target.is_symlink():
        validate(target / base.lstrip('/'))
    else:
        fail('无效指令')
    with tempfile.TemporaryDirectory(dir='.') as tmp:
        pending = Path(tmp) / 'link'
        pending.symlink_to(target)
        pending.replace(current)
    print('已切换至', os.readlink(current), base)
