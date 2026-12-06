"""PixelLab animate-with-text-v3 for the expedition robot (first frame = approved direction sprite, last frame = same sprite so the loop closes).
Usage: python tools/pl_exped_anim.py <direction> <frames> "<action>" [outname]. Key from PIXELLAB_KEY_FILE. Logs docs/pixellab_ledger.csv."""
import sys, os, io, json, time, base64, csv, urllib.request
from PIL import Image
dr, n, action = sys.argv[1], int(sys.argv[2]), sys.argv[3]; out = sys.argv[4] if len(sys.argv) > 4 else 'drive'
tok = open(os.environ['PIXELLAB_KEY_FILE']).read().strip()
def call(path, body=None, method='POST'):
    req = urllib.request.Request('https://api.pixellab.ai/v2' + path, data=json.dumps(body).encode() if body is not None else None, method=method, headers={'Authorization': 'Bearer ' + tok, 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0'})
    try: return json.load(urllib.request.urlopen(req, timeout=180))
    except urllib.error.HTTPError as e: print(e.code, e.read().decode()[:900]); raise
bal = lambda: call('/balance', method='GET')['subscription']['generations']
im = Image.open(f'assets/source/pixellab/exped/robot_dir/{dr}.png').convert('RGBA'); b = io.BytesIO(); im.save(b, 'PNG'); fr = {'type': 'base64', 'base64': base64.b64encode(b.getvalue()).decode()}
body = {'first_frame': fr, 'last_frame': fr, 'action': action, 'frame_count': n, 'no_background': True}
before = bal(); job = call('/animate-with-text-v3', body); jid = job.get('background_job_id') or job.get('data', {}).get('background_job_id')
for _ in range(150):
    time.sleep(4); r = call(f'/background-jobs/{jid}', method='GET'); st = r.get('status') or r.get('data', {}).get('status')
    if st in ('completed', 'failed'): break
imgs = (r.get('last_response') or r.get('data', {}).get('last_response') or {}).get('images', [])
if st != 'completed' or not imgs: print(st, json.dumps(r)[:900]); sys.exit(1)
os.makedirs(f'assets/source/pixellab/exped/{out}', exist_ok=True)
for i, x in enumerate(imgs):
    raw = x.get('base64') or x.get('image', {}).get('base64') if isinstance(x, dict) else x
    Image.open(io.BytesIO(base64.b64decode(raw.split(',')[-1]))).convert('RGBA').save(f'assets/source/pixellab/exped/{out}/{dr}_{i}.png')
after = bal()
with open('docs/pixellab_ledger.csv', 'a', newline='') as f: csv.writer(f).writerow([f'exped/{out}/{dr}', 'animate-with-text-v3', 'loop', len(imgs), st, before, after, before - after, action[:110]])
print(len(imgs), 'frames; spent', before - after, 'remaining', after)
