"""Generate an animation sheet with PixelLab from an approved idle frame (text-to-animation v3).
The API key is read from the environment variable PLK and is never written to the repo.
python tools/anim/pixellab_anim.py <creature> <anim> "<action text>" [frames=8] [seed=0]
Output: assets/source/pixellab/<creature>_<anim>_raw.png (horizontal sheet, same cell size as the game sheet) + .json (job metadata)."""
import sys, os, io, json, time, base64, urllib.request
from PIL import Image
API = 'https://api.pixellab.ai/v2'; KEY = os.environ['PLK']
def call(path, body=None):
    req = urllib.request.Request(API + path, data=json.dumps(body).encode() if body is not None else None, headers={'Authorization': 'Bearer ' + KEY, 'Content-Type': 'application/json', 'User-Agent': 'game-anim-tool'}, method='POST' if body is not None else 'GET')
    try: return json.load(urllib.request.urlopen(req, timeout=120))
    except urllib.error.HTTPError as e: print('HTTP', e.code, e.read()[:600]); raise
if __name__ == '__main__':
    creature, anim, action = sys.argv[1:4]; n = int(sys.argv[4]) if len(sys.argv) > 4 else 8; seed = int(sys.argv[5]) if len(sys.argv) > 5 else 0
    CELLS = {'spitter': (220, 152), 'leech': (168, 104), 'butcher': (256, 134)}
    src = f'assets/source/{creature}_idle_approved.png'; im = Image.open(src).convert('RGBA'); cw, ch = CELLS.get(creature, im.size); im = im.crop((0, 0, cw, ch))
    buf = io.BytesIO(); im.save(buf, 'PNG')
    job = call('/animate-with-text-v3', {'first_frame': {'type': 'base64', 'base64': base64.b64encode(buf.getvalue()).decode()}, 'action': action, 'frame_count': n, 'seed': seed, 'no_background': True})
    jid = job.get('background_job_id') or job.get('data', {}).get('background_job_id') or job; print('job', jid)
    for _ in range(90):
        time.sleep(4); r = call(f'/background-jobs/{jid}'); st = r.get('status') or r.get('data', {}).get('status'); print(st)
        if st in ('completed', 'failed'): break
    json.dump({k: v for k, v in r.items() if k != 'last_response'}, open(f'assets/source/pixellab/{creature}_{anim}_raw.json', 'w'))
    imgs = (r.get('last_response') or r.get('data', {}).get('last_response') or {}).get('images') or []
    sheet = Image.new('RGBA', (cw * len(imgs), ch), (0, 0, 0, 0))
    for i, d in enumerate(imgs):
        b = d.get('base64') if isinstance(d, dict) else d; fr = Image.open(io.BytesIO(base64.b64decode(b.split(',')[-1]))).convert('RGBA'); sheet.paste(fr, (i * cw, 0))
    sheet.save(f'assets/source/pixellab/{creature}_{anim}_raw.png'); print('frames', len(imgs), 'size', (cw, ch))

