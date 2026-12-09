"""Straight BACK view of the three exploration drones from the generated sheet assets/source/robot_back_chatgpt.webp (3 robots on magenta) -> row 0 ('north') of
assets/expedition/robot*.png, built the same way as the other rows (build_robot_v2.py): cut, palette taken from the existing sprites, hard-edged reduction, a touch more soot,
tracks rolling in frames 1-4. The originals are read from assets/source/robot_front_north_orig/ so this can be re-run.   python tools/robot_back_from_art.py"""
import json, re, numpy as np
from PIL import Image
from scipy import ndimage
from build_monsters import shrink
from build_robot_v2 import roll, W, H, BOTTOM
NAMES = ['robot', 'robot_mk2', 'robot_mk3']
a = np.array(Image.open('assets/source/robot_back_chatgpt.webp').convert('RGB')).astype(int)
solid = ~((a[:, :, 0] > 150) & (a[:, :, 1] < 120) & (a[:, :, 2] > 150))
solid = ndimage.binary_opening(solid)
pink = (a[:, :, 0] - a[:, :, 1] > 60) & (a[:, :, 2] - a[:, :, 1] > 60) & (a[:, :, 0] > 60)
solid &= ~(pink & ndimage.binary_dilation(~solid, iterations=3))
lab, n = ndimage.label(solid, np.ones((3, 3)))
objs = [(i + 1, sl) for i, sl in enumerate(ndimage.find_objects(lab)) if (lab[sl] == i + 1).sum() > 4000]
objs.sort(key=lambda o: o[1][1].start); assert len(objs) == 3, len(objs)
data = open('data/expedition_robot.js', encoding='utf-8').read()
js = json.loads(re.search(r'BTK\.EXPEDITION_ROBOT = (\{.*\});', data).group(1))
for t, (name, (k, sl)) in enumerate(zip(NAMES, objs)):
    m = lab[sl] == k; m = ndimage.binary_fill_holes(m)
    view = np.dstack([a[sl], m * 255]).astype(np.uint8)
    base = Image.open('assets/source/robot_front_north_orig/%s.png' % name).convert('RGBA'); arr = np.array(base)
    south = arr[4 * H:5 * H, :W]; rows, cols = np.nonzero(south[:, :, 3]); sh = rows.max() - rows.min() + 1
    f = (sh + 1) / float(view.shape[0])
    px = np.concatenate([arr[r * H:(r + 1) * H, :W][arr[r * H:(r + 1) * H, :W, 3] > 0][:, :3] for r in range(8)])
    pal = Image.fromarray(px[None, :, :]).quantize(colors=96, method=Image.MEDIANCUT, dither=Image.NONE)
    im = shrink(view, f, pal)
    c = im[:, :, :3].astype(float); c[im[:, :, 3] > 0] *= (0.9, 0.86, 0.84); im[:, :, :3] = c.astype(np.uint8)
    rng = np.random.RandomState(7 + t); low = np.arange(im.shape[0])[:, None] > im.shape[0] * 0.45
    grime = (rng.rand(*im.shape[:2]) < 0.07) & (im[:, :, 3] > 0) & low
    im[grime, :3] = (im[grime, :3] * 0.72).astype(np.uint8)
    r2, c2 = np.nonzero(im[:, :, 3]); tracks = c2[r2 > r2.max() - 14]
    x = int(round(W / 2 - (tracks.min() + tracks.max() + 1) / 2.0)); x = max(-c2.min(), min(W - 1 - c2.max(), x)); y = BOTTOM - r2.max()
    canvas = np.zeros((H, W, 4), np.uint8); canvas[r2 + y, c2 + x] = im[r2, c2]
    base.paste((0, 0, 0, 0), (0, 0, W * 7, H))
    for fr in range(7):
        pic = canvas if fr == 0 or fr > 4 else roll(canvas, False, fr - 1)
        base.paste(Image.fromarray(pic, 'RGBA'), (fr * W, 0))
    base.save('assets/expedition/%s.png' % name, optimize=True)
    ty = int(r2.min() + y + (r2.max() - r2.min()) * 0.28)
    js['tiers'][t]['views'][0] = {'tank': [int(round((c2.min() + c2.max()) / 2)) + x, ty], 'lens': None, 'cells': [], 'lamps': []}
    print(name, 'scale %.3f' % f, 'size', im.shape[1], im.shape[0])
open('data/expedition_robot.js', 'w', encoding='utf-8', newline='\n').write(re.sub(r'BTK\.EXPEDITION_ROBOT = \{.*\};', lambda m_: 'BTK.EXPEDITION_ROBOT = ' + json.dumps(js, separators=(',', ':')) + ';', data))
