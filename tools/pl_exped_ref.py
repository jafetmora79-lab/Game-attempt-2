"""PixelLab generate-image-v2 with a subject reference + style image (expedition art). Key from PIXELLAB_KEY_FILE.
Usage: python tools/pl_exped_ref.py <name> <w> <h> <seed> "<desc>" <subject_ref.png> <style.png> "<subject usage>" [transparent]"""
import sys, os, io, json, time, base64, csv, urllib.request
from PIL import Image
name, w, h, seed, desc, ref, style, ru = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4]), sys.argv[5], sys.argv[6], sys.argv[7], sys.argv[8]
nobg = len(sys.argv) > 9
tok = open(os.environ['PIXELLAB_KEY_FILE']).read().strip()
def call(path, body=None, method='POST'):
    req = urllib.request.Request('https://api.pixellab.ai/v2' + path, data=json.dumps(body).encode() if body is not None else None, method=method,
        headers={'Authorization': 'Bearer ' + tok, 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0'})
    try: return json.load(urllib.request.urlopen(req, timeout=180))
    except urllib.error.HTTPError as e: print(e.code, e.read().decode()[:900]); raise
bal = lambda: call('/balance', method='GET')['subscription']['generations']
def enc(p, usage):
    im = Image.open(p).convert('RGBA'); bg = Image.new('RGB', im.size, (40, 36, 40)); bg.paste(im, mask=im.split()[3]); b = io.BytesIO(); bg.save(b, 'PNG')
    return {'image': {'type': 'base64', 'base64': base64.b64encode(b.getvalue()).decode()}, 'size': {'width': im.width, 'height': im.height}, 'usage_description': usage}
body = {'description': desc, 'image_size': {'width': w, 'height': h}, 'seed': seed, 'reference_images': [enc(ref, ru)], 'style_image': enc(style, 'pixel density, rendering style, palette treatment'), 'no_background': nobg, 'style_options': {'color_palette': True, 'outline': True, 'detail': True, 'shading': True}}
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
    im = Image.open(io.BytesIO(base64.b64decode(img.split(',')[-1]))).convert('RGBA'); p = f'assets/source/pixellab/exped/{name}_{i}.png'; im.save(p); outs.append(p)
after = bal()
with open('docs/pixellab_ledger.csv', 'a', newline='') as f: csv.writer(f).writerow([f'exped/{name}', 'generate-image-v2', f'{w}x{h}', len(imgs), st, before, after, before - after, desc[:120]])
print(outs, 'spent', before - after, 'remaining', after)
