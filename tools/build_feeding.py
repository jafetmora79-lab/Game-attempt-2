"""Feeding Grounds art import: the supplied AI sheets are 'pixel art' drawn on a ~4px source grid. This finds the grid phase, samples it back down to a true 1:1 native
pixel grid (hard alpha, no filtering, no colour deletion), splits each sheet into its separate assets by transparency, and writes
assets/feeding/{terrain,props,fg}/NN.png + atlas.json, plus the two seamless parallax strips. python tools/build_feeding.py   (no credits)"""
import os, json
import numpy as np, scipy.ndimage as ndi
from PIL import Image
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); R = os.path.join(ROOT, 'assets', 'source', 'feeding_refs') + os.sep; O = os.path.join(ROOT, 'assets', 'feeding') + os.sep
def phase(a, p, axis):
    d = np.abs(np.diff(a.astype(int), axis=axis)).sum(axis=2); e = d.sum(axis=1 - axis if False else (0 if axis == 1 else 1))
    best = max(range(p), key=lambda k: sum(e[i] for i in range(k - 1, len(e), p) if i >= 0)); return best
def snap(img, p=4, step=None, hard=True):
    """sample the centre of every p-sized source block (phase-aligned); `step` = source px per output px (default p -> 1:1 native pixels)"""
    a = np.array(img.convert('RGBA')); step = step or p
    px, py = phase(a[..., :3], p, 1), phase(a[..., :3], p, 0)
    xs = np.arange(px + p // 2, a.shape[1], step); ys = np.arange(py + p // 2, a.shape[0], step)
    out = a[np.ix_(ys, xs)].copy()
    if hard: out[..., 3] = np.where(out[..., 3] >= 128, 255, 0); out[out[..., 3] == 0] = 0
    return out
def split(arr, name, dil=2, minpx=40):
    m = arr[..., 3] > 0; lab, k = ndi.label(ndi.binary_dilation(m, iterations=dil)); lab = lab * m
    items = []
    for i, s in enumerate(ndi.find_objects(lab), 1):
        if s is None: continue
        sub = arr[s].copy(); mk = lab[s] == i
        if mk.sum() < minpx: continue
        sub[~mk] = 0; items.append((s[0].start, s[1].start, sub))
    items.sort(key=lambda t: (round(t[0] / 18), t[1]))
    os.makedirs(O + name, exist_ok=True); atlas = []
    for j, (y, x, sub) in enumerate(items):
        Image.fromarray(sub).save(O + f'{name}/{j:02d}.png'); atlas.append({'id': j, 'w': sub.shape[1], 'h': sub.shape[0], 'src': [x, y]})
    json.dump(atlas, open(O + f'{name}/atlas.json', 'w')); return atlas
def tileable(arr, ov=96):
    H, W = arr.shape[:2]; res = arr[:, :W - ov].copy(); B4 = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16.0
    for h in range(ov):
        t = (h + 0.5) / ov
        for y in range(H):
            res[y, h] = arr[y, h] if t > B4[y % 4][h % 4] else arr[y, W - ov + h]
    return res
if __name__ == '__main__':
    os.makedirs(O, exist_ok=True)
    for sheet, name in (('terrain_sheet', 'terrain'), ('props_sheet', 'props'), ('foreground_sheet', 'fg')):
        a = snap(Image.open(R + sheet + '.png'), 4); at = split(a, name, dil=1); print(name, len(at), 'assets', [(t['w'], t['h']) for t in at[:6]])
    # parallax strips: 2px-chunk (art pixel 4 src -> 2 native), top-cropped so the machinery base lands on the floor line
    far = snap(Image.open(R + 'parallax_far.png'), 4, step=2, hard=False)[64:334]; far = tileable(far, 96); Image.fromarray(far).save(O + 'layer1_far.png')
    mid = snap(Image.open(R + 'parallax_mid.png'), 4, step=2)[39:309]; mid = tileable(mid, 96); Image.fromarray(mid).save(O + 'layer2_mid.png')
    print('far', far.shape, 'mid', mid.shape)
    # ---- layer 3 (rear decoration, scroll 0.70) and layer 5 (foreground silhouettes, scroll 1.25): baked wrap-safe strips from the supplied pieces
    def L(name, i): return Image.open(O + f'{name}/{i:02d}.png').convert('RGBA')
    def tint(im, mul, add=(0, 0, 0)):
        a = np.array(im).astype(float); a[..., :3] = np.clip(a[..., :3] * np.array(mul) + np.array(add), 0, 255); return Image.fromarray(a.astype(np.uint8))
    def put(strip, im, x, y, flip=False):
        if flip: im = im.transpose(Image.FLIP_LEFT_RIGHT)
        strip.alpha_composite(im, (x, y))
    W3 = 1100; s3 = Image.new('RGBA', (W3, 270), (0, 0, 0, 0)); G = (0.42, 0.55, 0.42)
    for (name, i, x, y) in [('props', 27, 40, 0), ('props', 23, 330, 0), ('props', 24, 640, 0), ('props', 27, 860, 0), ('props', 13, 180, 70), ('props', 18, 470, 24), ('props', 19, 770, 20), ('props', 14, 960, 90), ('props', 17, 560, 110), ('props', 20, 250, 135), ('props', 20, 900, 150)]:
        put(s3, tint(L(name, i), G), x, y)
    for (x, i) in ((110, 26), (420, 25), (700, 24), (1010, 26)): put(s3, tint(L('terrain', i), (0.34, 0.46, 0.36)), x, 270 - 44 - 36)
    s3.save(O + 'layer3_rear.png')
    W5 = 1500; s5 = Image.new('RGBA', (W5, 270), (0, 0, 0, 0))
    for (i, x, y) in [(0, 20, 0), (1, 420, 0), (1, 760, 0), (0, 1010, 0), (13, 300, 50), (14, 340, 48), (16, 640, 46), (18, 900, 48), (19, 960, 46), (14, 1250, 46), (17, 1300, 45), (3, 1400, 38)]:
        put(s5, L('fg', i), x, y)
    for (i, x) in ((30, 60), (31, 640), (33, 1150)): s5.alpha_composite(L('fg', i), (x, 270 - 16))  # only the tops of the machinery clear the bottom edge
    s5.save(O + 'layer5_fg.png'); print('layers 3/5 baked')
    # ---- one atlas for the engine (fewer requests): assets/feeding/atlas.png + data/feeding_atlas.js
    items = []
    for name in ('terrain', 'props', 'fg'):
        for a in json.load(open(O + name + '/atlas.json')): items.append((name, a['id'], Image.open(O + f"{name}/{a['id']:02d}.png")))
    items.sort(key=lambda t: -t[2].height); AW = 512; x = y = rowh = 0; pos = {}; sheet = Image.new('RGBA', (AW, 700), (0, 0, 0, 0))
    for name, i, im in items:
        if x + im.width > AW: x = 0; y += rowh + 1; rowh = 0
        sheet.alpha_composite(im, (x, y)); pos.setdefault(name, {})[i] = [x, y, im.width, im.height]; x += im.width + 1; rowh = max(rowh, im.height)
    sheet = sheet.crop((0, 0, AW, y + rowh + 1)); sheet.save(O + 'atlas.png')
    open(os.path.join(ROOT, 'data', 'feeding_atlas.js'), 'w').write('/* generated by tools/build_feeding.py */\nwindow.BTK = window.BTK || {};\nBTK.feedingAtlas = ' + json.dumps({'size': list(sheet.size), 'rects': pos}) + ';\n')
    print('atlas', sheet.size)
