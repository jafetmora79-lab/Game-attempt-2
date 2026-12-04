"""Runs PixelLab form animation jobs in parallel (4 at a time) through tools/pl_form.py.
Usage: python tools/pl_batch2.py jobs.txt     each line:  <form 1-5> <name> <frames even 4-16> <loop 0/1> | <action text>"""
import sys, os, subprocess
from concurrent.futures import ThreadPoolExecutor
jobs = [l.strip() for l in open(sys.argv[1], encoding='utf-8') if l.strip() and not l.startswith('#')]
def run(l):
    head, action = l.split('|', 1); n, name, nf, loop = head.split(); env = dict(os.environ); 
    if loop == '1': env['LOOP'] = '1'
    r = subprocess.run([sys.executable, 'tools/pl_form.py', n, name, nf, action.strip()], capture_output=True, text=True, env=env)
    print((r.stdout.strip() or r.stderr.strip()[-300:]), flush=True)
with ThreadPoolExecutor(4) as ex: list(ex.map(run, jobs))
print('batch done')
