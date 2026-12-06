"""PixelLab style-image generation for the expedition prototype (no composition ref).
Usage: python tools/pl_exped.py <name> <w> <h> <seed> "<description>" <style.png> [transparent]
Key from PIXELLAB_KEY_FILE (outside repo). Output assets/source/pixellab/exped/<name>[_i].png; logs docs/pixellab_ledger.csv."""
import sys, os, io, json, time, base64, csv, urllib.request
from PIL import Image
name, w, h, seed, desc, style = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4]), sys.argv[5], sys.argv[6]
nobg = len(sys.argv) > 7
tok = open(os.environ['PIXELLAB_KEY_FILE']).read().strip()
def call(path, body=None, method='POST'):
    req = urllib.request.Request('https://api.pixellab.ai/v2' + path, data=json.dumps(body).encode() if body is not None else None, method=method,
        headers={'Authorization': 'Bearer ' + tok, 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0'})
    try: return json.load(urllib.request.urlopen(req, timeout=180))
    except urllib.error.HTTPError as e: print(e.code, e.read().decode()[:900]); raise
bal = lambda: call('/balance', method='GET')['subscription']['generations']
im0 = Image.open(style).convert('RGB'); b = io.BytesIO(); im0.save(b, 'PNG')
si = {'image': {'type': 'base64', 'base64': base64.b64encode(b.getvalue()).decode()}, 'size': {'width': im0.width, 'height': im0.height}}
body = {'description': desc, 'image_size': {'width': w, 'height': h}, 'seed': seed, 'style_image': si, 'no_background': nobg, 'style_options': {'color_palette': True, 'outline': True, 'detail': True, 'shading': True}}
before = bal(); job = call('/generate-image-v2', body)
jid = job.get('background_job_id') or job.get('data', {}).get('background_job_id')
for _ in range(120):
    time.sleep(4); r = call(f'/background-jobs/{jid}', method='GET'); st = r.get('status') or r.get('data', {}).get('status')
    if st in ('completed', 'failed'): break
lr = r.get('last_response') or r.get('data', {}).get('last_response') or {}
imgs = lr.get('images') or ([lr.get('image')] if lr.get('image') else [])
if st != 'completed' or not imgs: print(st, json.dumps(r)[:900]); sys.exit(1)
outs = []
for i, img in enumerate(imgs):
    if isinstance(img, dict): img = img.get('base64') or img.get('image', {}).get('base64')
    im = Image.open(io.BytesIO(base64.b64decode(img.split(',')[-1]))).convert('RGBA'); p = f'assets/source/pixellab/exped/{name}{"" if len(imgs) == 1 else "_" + str(i)}.png'; im.save(p); outs.append((p, im.size))
after = bal()
with open('docs/pixellab_ledger.csv', 'a', newline='') as f: csv.writer(f).writerow([f'exped/{name}', 'generate-image-v2', f'{w}x{h}', len(imgs), st, before, after, before - after, desc[:120]])
print(outs, 'spent', before - after, 'remaining', after)
