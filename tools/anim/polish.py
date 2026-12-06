"""Hand-polish pass done by LibreSprite itself: repaints hairline cracks and removes stray specks on rig-exported sheets (tools/anim/libre_repair.js).
python tools/anim/polish.py assets/sprites/spitter/attack.png [more.png ...]     (writes in place; the unpolished rig output is rebuilt by re-running the creature script)"""
import subprocess, sys, os, tempfile, shutil
EXE = r'C:\Program Files\LibreSprite\libresprite.exe'
body = open(os.path.join(os.path.dirname(__file__), 'libre_repair.js')).read()
for f in sys.argv[1:]:
    # LibreSprite treats a file name that ends in a digit (special1.png) as an image sequence and writes its neighbours, so polish a copy with a digit-free name
    tmpd = tempfile.mkdtemp(); work = os.path.join(tmpd, 'sheet.png'); shutil.copy(f, work); p = work.replace(chr(92), '/')
    with tempfile.NamedTemporaryFile('w', suffix='.js', delete=False) as t: t.write('const SRC = "%s", DST = "%s"\n' % (p, p) + body); name = t.name
    r = subprocess.run([EXE, '-b', '--script', name], capture_output=True, text=True); os.unlink(name); ok = r.returncode == 0 and 'Error' not in r.stdout + r.stderr
    if ok: shutil.copy(work, f)
    shutil.rmtree(tmpd, ignore_errors=True)
    print(f, 'ok' if r.returncode == 0 and 'Error' not in r.stdout + r.stderr else (r.stdout + r.stderr)[-300:])
