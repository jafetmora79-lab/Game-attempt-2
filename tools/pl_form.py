"""PixelLab walk/idle job for an evolutionary form built from the reference base (assets/source/monster_stages/exact_stageN.png) on the shared 148x112 canvas
(feet y=106, centred x=73). python tools/pl_form.py <n> <name> <frames> "<action>"   (LOOP=1 makes the last frame equal the first). Key from PIXELLAB_KEY_FILE, never printed."""
import sys, os, io, json, time, base64, csv, urllib.request
from PIL import Image
n, name, nf, action = int(sys.argv[1]), sys.argv[2], int(sys.argv[3]), sys.argv[4]
tok = open(os.environ['PIXELLAB_KEY_FILE']).read().strip()
def call(path, body=None, method='POST'):
    req = urllib.request.Request('https://api.pixellab.ai/v2' + path, data=json.dumps(body).encode() if body is not None else None, method=method, headers={'Authorization': 'Bearer ' + tok, 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0'})
    try: return json.load(urllib.request.urlopen(req, timeout=120))
    except urllib.error.HTTPError as e: print(e.code, e.read().decode()[:400]); raise
b = Image.open(f'assets/source/monster_stages/exact_stage{n}.png').convert('RGBA')
TIGHT = bool(os.environ.get('TIGHT'))          # TIGHT=1: canvas hugs the sprite (better animation quality for small monsters); frames saved to formNt/ with canvas size in the ledger
CW, CH = ((b.width + 32 + 3) // 4 * 4, (b.height + 28 + 3) // 4 * 4) if TIGHT else (148, 112); FY = CH - 6 if TIGHT else 106
cv = Image.new('RGBA', (CW, CH), (0, 0, 0, 0)); cv.alpha_composite(b, (CW // 2 - b.width // 2, FY - b.height + 1))
bio = io.BytesIO(); cv.save(bio, 'PNG'); fr = {'type': 'base64', 'base64': base64.b64encode(bio.getvalue()).decode()}
before = call('/balance', method='GET')['subscription']['generations']
body = {'first_frame': fr, 'action': action, 'frame_count': nf, 'no_background': True}
if os.environ.get('LOOP'): body['last_frame'] = fr
job = call('/animate-with-text-v3', body); jid = job.get('background_job_id') or job.get('data', {}).get('background_job_id')
for _ in range(150):
    time.sleep(4); r = call(f'/background-jobs/{jid}', method='GET'); st = r.get('status') or r.get('data', {}).get('status')
    if st in ('completed', 'failed'): break
imgs = (r.get('last_response') or r.get('data', {}).get('last_response') or {}).get('images', [])
out = f'assets/source/pixellab/form{n}' + ('t' if TIGHT else ''); os.makedirs(out, exist_ok=True)
for i, x in enumerate(imgs):
    raw = x.get('base64') or x.get('image', {}).get('base64') if isinstance(x, dict) else x
    Image.open(io.BytesIO(base64.b64decode(raw.split(',')[-1]))).convert('RGBA').save(f'{out}/{name}_{i}.png')
after = call('/balance', method='GET')['subscription']['generations']
new = not os.path.exists('docs/pixellab_ledger.csv')
with open('docs/pixellab_ledger.csv', 'a', newline='') as f:
    w = csv.writer(f); w.writerow([f'form{n}/{name}', 'animate-with-text-v3', f'{CW}x{CH}', len(imgs), st, before, after, before - after, action])
print(n, name, st, len(imgs), 'frames; spent', before - after, 'remaining', after)
