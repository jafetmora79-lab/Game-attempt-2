"""PixelLab animate-with-text-v3 for any sprite.
Usage: python tools/pl_anim.py <name> <frames> "<action>" <first.png> [loop|once|<last.png>] [seed]
Key from PIXELLAB_KEY_FILE (outside repo). Frames go to assets/source/pixellab/exped/anim/<name>_<i>.png; logs docs/pixellab_ledger.csv."""
import sys, os, io, json, time, base64, csv, urllib.request
from PIL import Image
name, n, action, first = sys.argv[1], int(sys.argv[2]), sys.argv[3], sys.argv[4]
mode = sys.argv[5] if len(sys.argv) > 5 else 'loop'
tok = open(os.environ['PIXELLAB_KEY_FILE']).read().strip()
def call(path, body=None, method='POST'):
    req = urllib.request.Request('https://api.pixellab.ai/v2' + path, data=json.dumps(body).encode() if body is not None else None, method=method,
        headers={'Authorization': 'Bearer ' + tok, 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0'})
    try: return json.load(urllib.request.urlopen(req, timeout=180))
    except urllib.error.HTTPError as e: print(e.code, e.read().decode()[:900]); raise
def b64(p):
    b = io.BytesIO(); Image.open(p).convert('RGBA').save(b, 'PNG'); return {'type': 'base64', 'base64': base64.b64encode(b.getvalue()).decode()}
bal = lambda: call('/balance', method='GET')['subscription']['generations']
body = {'first_frame': b64(first), 'action': action, 'frame_count': n, 'no_background': True}
if mode == 'loop': body['last_frame'] = body['first_frame']
elif mode != 'once': body['last_frame'] = b64(mode)
if len(sys.argv) > 6: body['seed'] = int(sys.argv[6])
before = bal(); job = call('/animate-with-text-v3', body); jid = job.get('background_job_id') or job.get('data', {}).get('background_job_id')
for _ in range(150):
    time.sleep(4); r = call(f'/background-jobs/{jid}', method='GET'); st = r.get('status') or r.get('data', {}).get('status')
    if st in ('completed', 'failed'): break
imgs = (r.get('last_response') or r.get('data', {}).get('last_response') or {}).get('images', [])
if st != 'completed' or not imgs: print(st, json.dumps(r)[:900]); sys.exit(1)
os.makedirs('assets/source/pixellab/exped/anim', exist_ok=True)
for i, x in enumerate(imgs):
    raw = (x.get('base64') or x.get('image', {}).get('base64')) if isinstance(x, dict) else x
    Image.open(io.BytesIO(base64.b64decode(raw.split(',')[-1]))).convert('RGBA').save(f'assets/source/pixellab/exped/anim/{name}_{i}.png')
after = bal()
with open('docs/pixellab_ledger.csv', 'a', newline='') as f: csv.writer(f).writerow([f'exped/anim/{name}', 'animate-with-text-v3', mode if mode in ('loop', 'once') else 'to-frame', len(imgs), st, before, after, before - after, action[:120]])
print(name, len(imgs), 'frames; spent', before - after, 'remaining', after)
