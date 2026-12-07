"""PixelLab sender portraits for the terminal mail.
Usage: python tools/pl_portrait.py <name> <size> <seed> "<description>"
Key from PIXELLAB_KEY_FILE (outside repo). Output assets/source/pixellab/mail/<name>[_i].png; logs docs/pixellab_ledger.csv."""
import sys, os, io, json, time, base64, csv, urllib.request
from PIL import Image

name, size, seed, desc = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
tok = open(os.environ['PIXELLAB_KEY_FILE']).read().strip()
OUT = 'assets/source/pixellab/mail/'


def call(path, body=None, method='POST'):
    req = urllib.request.Request('https://api.pixellab.ai/v2' + path, data=json.dumps(body).encode() if body is not None else None, method=method,
                                 headers={'Authorization': 'Bearer ' + tok, 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0'})
    try:
        return json.load(urllib.request.urlopen(req, timeout=180))
    except urllib.error.HTTPError as e:
        print(e.code, e.read().decode()[:900])
        raise


bal = lambda: call('/balance', method='GET')['subscription']['generations']
os.makedirs(OUT, exist_ok=True)
before = bal()
job = call('/generate-image-v2', {'description': desc, 'image_size': {'width': size, 'height': size}, 'seed': seed, 'no_background': False})
jid = job.get('background_job_id') or job.get('data', {}).get('background_job_id')
for _ in range(120):
    time.sleep(4)
    r = call(f'/background-jobs/{jid}', method='GET')
    st = r.get('status') or r.get('data', {}).get('status')
    if st in ('completed', 'failed'):
        break
lr = r.get('last_response') or r.get('data', {}).get('last_response') or {}
imgs = lr.get('images') or ([lr.get('image')] if lr.get('image') else [])
if st != 'completed' or not imgs:
    print(st, json.dumps(r)[:900])
    sys.exit(1)
for i, img in enumerate(imgs):
    if isinstance(img, dict):
        img = img.get('base64') or img.get('image', {}).get('base64')
    Image.open(io.BytesIO(base64.b64decode(img.split(',')[-1]))).convert('RGBA').save(f'{OUT}{name}{"" if len(imgs) == 1 else "_" + str(i)}.png')
after = bal()
with open('docs/pixellab_ledger.csv', 'a', newline='') as f:
    csv.writer(f).writerow([f'mail/{name}', 'generate-image-v2', f'{size}x{size}', len(imgs), st, before, after, before - after, desc[:120]])
print(name, len(imgs), 'images, spent', before - after, 'remaining', after)
