"""PixelLab environment image (pixflux background). Usage: python tools/pl_env.py <name> <w> <h> <seed> "<description>" [init.png] [strength]
Key read from PIXELLAB_KEY_FILE (outside repo). Logs to docs/pixellab_ledger.csv."""
import sys, os, io, json, time, base64, csv, urllib.request
from PIL import Image
name, w, h, seed, desc = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4]), sys.argv[5]
tok = open(os.environ['PIXELLAB_KEY_FILE']).read().strip()
def call(path, body=None, method='POST'):
    req = urllib.request.Request('https://api.pixellab.ai/v2' + path, data=json.dumps(body).encode() if body is not None else None, method=method,
        headers={'Authorization': 'Bearer ' + tok, 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0'})
    try: return json.load(urllib.request.urlopen(req, timeout=120))
    except urllib.error.HTTPError as e: print(e.code, e.read().decode()[:600]); raise
bal = lambda: call('/balance', method='GET')['subscription']['generations']
body = {'description': desc, 'image_size': {'width': w, 'height': h}, 'seed': seed, 'text_guidance_scale': 8, 'detail': 'highly detailed', 'shading': 'detailed shading', 'outline': 'lineless'}
if os.environ.get('VIEW'): body['view'] = os.environ['VIEW']
if os.environ.get('NOBG'): body['no_background'] = True
if len(sys.argv) > 6:
    b = io.BytesIO(); Image.open(sys.argv[6]).convert('RGBA').save(b, 'PNG'); body['init_image'] = {'type': 'base64', 'base64': base64.b64encode(b.getvalue()).decode()}
    body['init_image_strength'] = int(sys.argv[7]) if len(sys.argv) > 7 else 300
before = bal(); job = call('/create-image-pixflux-background', body)
jid = job.get('background_job_id') or job.get('data', {}).get('background_job_id')
for _ in range(100):
    time.sleep(3); r = call(f'/background-jobs/{jid}', method='GET'); st = r.get('status') or r.get('data', {}).get('status')
    if st in ('completed', 'failed'): break
lr = r.get('last_response') or r.get('data', {}).get('last_response') or {}
img = lr.get('image') or (lr.get('images') or [None])[0]
if isinstance(img, dict): img = img.get('base64')
if st != 'completed' or not img: print(st, json.dumps(r)[:600]); sys.exit(1)
im = Image.open(io.BytesIO(base64.b64decode(img.split(',')[-1]))).convert('RGBA'); im.save(f'assets/source/pixellab/env/{name}.png')
after = bal()
with open('docs/pixellab_ledger.csv', 'a', newline='') as f:
    csv.writer(f).writerow([f'env/{name}', 'create-image-pixflux-background', f'{w}x{h}', 1, st, before, after, before - after, desc[:120]])
print(name, st, im.size, 'spent', before - after, 'remaining', after)
