"""PixelLab inpaint-v3 helper. Usage: python tools/pl_inpaint.py <name> <image.png> <mask.png> "<description>"  (mask white = repaint). Logs to docs/pixellab_ledger.csv."""
import sys, os, io, json, time, base64, csv, urllib.request
from PIL import Image
name, imgp, maskp, desc = sys.argv[1:5]; tok = open(os.environ['PIXELLAB_KEY_FILE']).read().strip()
def call(path, body=None, method='POST'):
    req = urllib.request.Request('https://api.pixellab.ai/v2' + path, data=json.dumps(body).encode() if body is not None else None, method=method, headers={'Authorization': 'Bearer ' + tok, 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0'})
    try: return json.load(urllib.request.urlopen(req, timeout=120))
    except urllib.error.HTTPError as e: print(e.code, e.read().decode()[:600]); raise
bal = lambda: call('/balance', method='GET')['subscription']['generations']
def enc(p, mode):
    im = Image.open(p).convert(mode); b = io.BytesIO(); im.save(b, 'PNG'); return {'image': {'type': 'base64', 'base64': base64.b64encode(b.getvalue()).decode()}, 'size': {'width': im.width, 'height': im.height}}
im = Image.open(imgp)
body = {'description': desc, 'inpainting_image': enc(imgp, 'RGB'), 'mask_image': enc(maskp, 'L'), 'crop_to_mask': False, 'no_background': False}
before = bal(); job = call('/inpaint-v3', body); jid = job.get('background_job_id') or job.get('data', {}).get('background_job_id')
for _ in range(100):
    time.sleep(3); r = call(f'/background-jobs/{jid}', method='GET'); st = r.get('status') or r.get('data', {}).get('status')
    if st in ('completed', 'failed'): break
lr = r.get('last_response') or r.get('data', {}).get('last_response') or {}
img = lr.get('image') or (lr.get('images') or [None])[0]
if isinstance(img, dict): img = img.get('base64')
if st != 'completed' or not img: print(st, json.dumps(r)[:800]); sys.exit(1)
out = Image.open(io.BytesIO(base64.b64decode(img.split(',')[-1]))).convert('RGBA'); out.save(f'assets/source/pixellab/env/{name}.png'); after = bal()
with open('docs/pixellab_ledger.csv', 'a', newline='') as f: csv.writer(f).writerow([f'env/{name}', 'inpaint-v3', f'{im.width}x{im.height}', 1, st, before, after, before - after, desc[:120]])
print(name, st, out.size, 'spent', before - after, 'remaining', after)
