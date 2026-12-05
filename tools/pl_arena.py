"""PixelLab reference-guided arena generation (generate-image-v2: composition reference + The Pit as style image).
Usage: python tools/pl_arena.py <name> <w> <h> <seed> "<description>" <composition.png> <style.png> ["<composition usage>"] ["<style usage>"]
Both images are really transmitted (base64). Key from PIXELLAB_KEY_FILE (outside the repo). Result(s) -> assets/source/pixellab/arena/<name>[_i].png. Logs docs/pixellab_ledger.csv."""
import sys, os, io, json, time, base64, csv, urllib.request
from PIL import Image
name, w, h, seed, desc, comp, style = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4]), sys.argv[5], sys.argv[6], sys.argv[7]
cu = sys.argv[8] if len(sys.argv) > 8 else 'composition and subject: keep this room layout, props and lighting'
su = sys.argv[9] if len(sys.argv) > 9 else 'pixel density, rendering style, palette treatment, floor perspective'
tok = open(os.environ['PIXELLAB_KEY_FILE']).read().strip()
def call(path, body=None, method='POST'):
    req = urllib.request.Request('https://api.pixellab.ai/v2' + path, data=json.dumps(body).encode() if body is not None else None, method=method,
        headers={'Authorization': 'Bearer ' + tok, 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0'})
    try: return json.load(urllib.request.urlopen(req, timeout=180))
    except urllib.error.HTTPError as e: print(e.code, e.read().decode()[:900]); raise
bal = lambda: call('/balance', method='GET')['subscription']['generations']
def enc(p):
    im = Image.open(p).convert('RGB'); b = io.BytesIO(); im.save(b, 'PNG'); return {'image': {'type': 'base64', 'base64': base64.b64encode(b.getvalue()).decode()}, 'size': {'width': im.width, 'height': im.height}}
ci, si = enc(comp), enc(style); ci['usage_description'] = cu; si['usage_description'] = su
body = {'description': desc, 'image_size': {'width': w, 'height': h}, 'seed': seed, 'reference_images': [ci], 'style_image': si, 'no_background': False, 'style_options': {'color_palette': True, 'outline': True, 'detail': True, 'shading': True}}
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
    im = Image.open(io.BytesIO(base64.b64decode(img.split(',')[-1]))).convert('RGBA'); p = f'assets/source/pixellab/arena/{name}{"" if len(imgs) == 1 else "_" + str(i)}.png'; im.save(p); outs.append((p, im.size))
after = bal()
with open('docs/pixellab_ledger.csv', 'a', newline='') as f: csv.writer(f).writerow([f'arena/{name}', 'generate-image-v2', f'{w}x{h}', len(imgs), st, before, after, before - after, desc[:120]])
print(outs, 'spent', before - after, 'remaining', after)
