"""python tools/skel_batch.py jobs.txt [parallel]   lines: '<form> <anim>' -> tools/skel_anims.py"""
import sys, subprocess
from concurrent.futures import ThreadPoolExecutor
jobs = [l.split() for l in open(sys.argv[1]) if l.strip()]
def run(j):
    r = subprocess.run([sys.executable, 'tools/skel_anims.py', j[0], j[1]], capture_output=True, text=True); print((r.stdout.strip() or r.stderr.strip()[-250:]), flush=True)
with ThreadPoolExecutor(int(sys.argv[2]) if len(sys.argv) > 2 else 4) as ex: list(ex.map(run, jobs))
print('done')
