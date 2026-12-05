"""PixelLab idle job for a lineage form, conditioned on the real extracted reference sprite (never text alone).
 python tools/pl_lineage.py <juggernaut|nightmare> <III> <name> <frames> "<action>" [seed]
The first_frame sent is assets/source/lineages/<lineage>_<stage>_exact.png on a transparent canvas; the last frame equals the first so the clip loops.
Key: PIXELLAB_KEY_FILE (outside the repo). Appends to docs/pixellab_ledger.csv (balance read before and after, run jobs one at a time)."""
import sys, os, io, json, time, base64, csv, urllib.request
from PIL import Image
lin, stage, name, n, action = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4]), sys.argv[5]
seed = int(sys.argv[6]) if len(sys.argv) > 6 else 0
tok = open(os.environ['PIXELLAB_KEY_FILE']).read().strip()
def call(path, body=None, method='POST'):
    req = urllib.request.Request('https://api.pixellab.ai/v2' + path, data=json.dumps(body).encode() if body is not None else None, method=method,
        headers={'Authorization': 'Bearer ' + tok, 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0'})
    try: return json.load(urllib.request.urlopen(req, timeout=120))
    except urllib.error.HTTPError as e: print(e.code, e.read().decode()[:600]); raise
bal = lambda: call('/balance', method='GET')['subscription']['generations']
base = Image.open(f'assets/source/lineages/{lin}_{stage}_exact.png').convert('RGBA')
cw, ch = (base.width + 32 + 3) // 4 * 4, (base.height + 28 + 3) // 4 * 4
cv = Image.new('RGBA', (cw, ch), (0, 0, 0, 0)); cv.alpha_composite(base, ((cw - base.width) // 2, ch - base.height - 6))
b = io.BytesIO(); cv.save(b, 'PNG'); fr = {'type': 'base64', 'base64': base64.b64encode(b.getvalue()).decode()}
out = f'assets/source/pixellab/{lin}_{stage}'; os.makedirs(out, exist_ok=True); cv.save(f'{out}/_input.png')
before = bal()
body = {'first_frame': fr, 'last_frame': fr, 'action': action, 'frame_count': n, 'no_background': True, 'seed': seed}
job = call('/animate-with-text-v3', body); jid = job.get('background_job_id') or job.get('data', {}).get('background_job_id')
for _ in range(150):
    time.sleep(4); r = call(f'/background-jobs/{jid}', method='GET'); st = r.get('status') or r.get('data', {}).get('status')
    if st in ('completed', 'failed'): break
imgs = (r.get('last_response') or r.get('data', {}).get('last_response') or {}).get('images', [])
for i, x in enumerate(imgs):
    raw = x.get('base64') or x.get('image', {}).get('base64') if isinstance(x, dict) else x
    Image.open(io.BytesIO(base64.b64decode(raw.split(',')[-1]))).convert('RGBA').save(f'{out}/{name}_{i}.png')
after = bal()
with open('docs/pixellab_ledger.csv', 'a', newline='') as f:
    csv.writer(f).writerow([f'lineage/{lin}_{stage}/{name}', 'animate-with-text-v3', f'{cw}x{ch}', len(imgs), st, before, after, before - after, action])
print(lin, name, st, len(imgs), 'frames, canvas', cw, 'x', ch, '; spent', before - after, 'remaining', after)
