"""PixelLab generate-8-rotations-v3 for the expedition robot (reference-conditioned). Key from PIXELLAB_KEY_FILE. Logs docs/pixellab_ledger.csv.
Usage: python tools/pl_exped_rot.py <name> <ref.png> <ref_direction> <view> <seed> "<description>" """
import sys, os, io, json, time, base64, csv, urllib.request
from PIL import Image
name, ref, rdir, view, seed, desc = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4], int(sys.argv[5]), sys.argv[6]
tok = open(os.environ['PIXELLAB_KEY_FILE']).read().strip()
def call(path, body=None, method='POST'):
    req = urllib.request.Request('https://api.pixellab.ai/v2' + path, data=json.dumps(body).encode() if body is not None else None, method=method, headers={'Authorization': 'Bearer ' + tok, 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0'})
    try: return json.load(urllib.request.urlopen(req, timeout=180))
    except urllib.error.HTTPError as e: print(e.code, e.read().decode()[:1200]); raise
bal = lambda: call('/balance', method='GET')['subscription']['generations']
im = Image.open(ref).convert('RGBA'); b = io.BytesIO(); im.save(b, 'PNG')
body = {'first_frame': {'type': 'base64', 'base64': base64.b64encode(b.getvalue()).decode()}, 'first_frame_direction': rdir, 'description': desc, 'no_background': True, 'seed': seed}
if view != '-': body['view'] = view
before = bal(); job = call('/generate-8-rotations-v3', body); jid = job.get('background_job_id') or job.get('data', {}).get('background_job_id')
for _ in range(120):
    time.sleep(4); r = call(f'/background-jobs/{jid}', method='GET'); st = r.get('status') or r.get('data', {}).get('status')
    if st in ('completed', 'failed'): break
lr = r.get('last_response') or r.get('data', {}).get('last_response') or {}
imgs = lr.get('images') or []
if st != 'completed' or not imgs: print(st, json.dumps(r)[:900]); sys.exit(1)
os.makedirs(f'assets/source/pixellab/exped/{name}', exist_ok=True); dirs = ['south', 'south-east', 'east', 'north-east', 'north', 'north-west', 'west', 'south-west']
for i, img in enumerate(imgs):
    if isinstance(img, dict): img = img.get('base64') or img.get('image', {}).get('base64')
    Image.open(io.BytesIO(base64.b64decode(img.split(',')[-1]))).convert('RGBA').save(f'assets/source/pixellab/exped/{name}/{dirs[i]}.png')
after = bal()
with open('docs/pixellab_ledger.csv', 'a', newline='') as f: csv.writer(f).writerow([f'exped/{name}', 'generate-8-rotations-v3', 'ref ' + rdir, len(imgs), st, before, after, before - after, desc[:120]])
print(len(imgs), 'images; spent', before - after, 'remaining', after)
