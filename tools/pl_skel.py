"""PixelLab custom-skeleton helpers. Key from PIXELLAB_KEY_FILE (outside repo).
 python tools/pl_skel.py rig <form>          -> estimate-custom-skeleton on the tight-canvas base; saves scratchpad rig json + overlay
 python tools/pl_skel.py anim <form> <poses.json> <name> -> animate-with-skeleton-v3 with the poses; frames to assets/source/pixellab/form<n>s/<name>_i.png"""
import sys, os, io, json, time, base64, csv, urllib.request
from PIL import Image, ImageDraw
S = 'C:/Users/Themo/AppData/Local/Temp/claude/182bfd317919c161/6faa14f3-f5b6-4136-95fc-37a5c695303d/scratchpad/'
tok = open(os.environ['PIXELLAB_KEY_FILE']).read().strip()
def call(path, body=None, method='POST'):
    req = urllib.request.Request('https://api.pixellab.ai/v2' + path, data=json.dumps(body).encode() if body is not None else None, method=method, headers={'Authorization': 'Bearer ' + tok, 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0'})
    try: return json.load(urllib.request.urlopen(req, timeout=120))
    except urllib.error.HTTPError as e: print(e.code, e.read().decode()[:800]); raise
bal = lambda: call('/balance', method='GET')['subscription']['generations']
def poll(job):
    jid = job.get('background_job_id') or job.get('data', {}).get('background_job_id')
    for _ in range(120):
        time.sleep(5); r = call(f'/background-jobs/{jid}', method='GET'); st = r.get('status') or r.get('data', {}).get('status')
        if st in ('completed', 'failed'): return st, (r.get('last_response') or r.get('data', {}).get('last_response') or {}), r
    return 'timeout', {}, {}
def canvas(n):
    b = Image.open(f'assets/source/monster_stages/exact_stage{n}.png' if n < 6 else 'assets/sprites/specimen007/base.png').convert('RGBA'); CW, CH = (b.width + 32 + 3) // 4 * 4, (b.height + 28 + 3) // 4 * 4; FY = CH - 6
    cv = Image.new('RGBA', (CW, CH), (0, 0, 0, 0)); cv.alpha_composite(b, (CW // 2 - b.width // 2, FY - b.height + 1)); return cv
def b64(im): b = io.BytesIO(); im.save(b, 'PNG'); return {'type': 'base64', 'base64': base64.b64encode(b.getvalue()).decode()}
if __name__ == '__main__':
    mode, n = sys.argv[1], int(sys.argv[2]); cv = canvas(n)
    if mode == 'rig':
        before = bal(); job = call('/estimate-custom-skeleton', {'images': [b64(cv)], 'description': sys.argv[3] if len(sys.argv) > 3 else 'red eyeball spider creature with eight claw legs', 'action': 'attack', 'direction': 'west', 'view': 'side'})
        st, lr, raw = poll(job); print(st, 'spent', before - bal()); json.dump(lr, open(S + f'rig{n}.json', 'w'), indent=1)
        print(json.dumps({k: (v if k != 'frames' else '...') for k, v in lr.items()})[:1500])
        fr = lr.get('frames', [{}])[0]; kps = fr.get('keypoints') or fr if isinstance(fr, list) else fr.get('keypoints', [])
        im = cv.resize((cv.width * 6, cv.height * 6), Image.NEAREST).convert('RGB'); d = ImageDraw.Draw(im)
        for k in kps:
            x, y = k['x'] * im.width, k['y'] * im.height; d.ellipse((x - 4, y - 4, x + 4, y + 4), outline=(0, 255, 0)); d.text((x + 5, y - 5), k['label'][:10], fill=(255, 255, 0))
        im.save(S + f'rig{n}_overlay.png')

# ---------------------------------------------------------------- pose generation for custom rigs (form 2 spider rig, joint names from estimate-custom-skeleton)
def load_rig(n): lr = json.load(open(S + f'rig{n}.json')); return lr['rig'], {k['label']: dict(k) for k in lr['frames'][0]}
RIGID = ('spike_', 'eye_', 'small_tentacle')      # follow the body exactly: no antennae-like flailing
def pose(base, body=(0, 0), legs=None, squash=0.0):
    """base: neutral keypoints. body: (dx,dy) for body_center and everything rigid. legs: {'upper_left': (kneeDx,kneeDy,footDx,footDy), ...}"""
    out = {}; legs = legs or {}
    for n, k in base.items():
        x, y = k['x'] + body[0], k['y'] + body[1] + squash * (k['y'] - base['body_center']['y'])
        for leg, (kx, ky, fx, fy) in legs.items():
            if n.startswith('leg_' + leg + '_knee'): x += kx; y += ky
            elif n.startswith('leg_' + leg + '_foot'): x += fx; y += fy
        out[n] = dict(k, x=round(x, 4), y=round(y, 4))
    return out
def wide(n, W=None):
    cv = canvas(n); W = W or min(256, (cv.width + 96 + 3) // 4 * 4); H = (cv.height + 32 + 3) // 4 * 4; wc = Image.new('RGBA', (W, H)); ox, oy = (W - cv.width) // 2, 16; wc.alpha_composite(cv, (ox, oy)); return wc, (ox, oy), cv
def run_anim(n, name, frames_pose, action, desc='red eyeball spider creature with clawed legs and a small tentacle', seed=0):
    rig, base = load_rig(n); wc, off, cv0 = wide(n); cw, ch = cv0.size
    cl = lambda v: round(min(0.995, max(0.005, v)), 4)
    conv = lambda P: [dict(x=cl((v['x'] * cw + off[0]) / wc.width), y=cl((v['y'] * ch + off[1]) / wc.height), label=k, z_index=v.get('z_index', 1)) for k, v in P.items()]
    before = bal()
    body = {'description': desc, 'action': action, 'direction': 'west', 'view': 'side', 'first_frame': b64(wc), 'first_frame_keypoints': conv(base), 'keypoints': [conv(p) for p in frames_pose], 'rig': rig, 'template_id': 'mannequin', 'seed': seed, 'no_background': True}
    job = call('/animate-with-skeleton-v3', body); st, lr, raw = poll(job)
    imgs = lr.get('images', []); od = f'assets/source/pixellab/form{n}s'; os.makedirs(od, exist_ok=True)
    for i, x in enumerate(imgs):
        r_ = x.get('base64') if isinstance(x, dict) else x; Image.open(io.BytesIO(base64.b64decode(r_.split(',')[-1]))).convert('RGBA').save(f'{od}/{name}_{i}.png')
    after = bal(); json.dump(dict(W=wc.width, H=wc.height, ox=off[0], oy=off[1], cw=cw, ch=ch, fy=off[1] + ch - 6), open(f'{od}/{name}.json', 'w'))
    with open('docs/pixellab_ledger.csv', 'a', newline='') as f: csv.writer(f).writerow([f'form{n}s/{name}', 'animate-with-skeleton-v3', f'{wc.width}x{wc.height}', len(imgs), st, before, after, before - after, action])
    print(name, st, len(imgs), 'frames; spent', before - after, 'remaining', after); return wc, off
