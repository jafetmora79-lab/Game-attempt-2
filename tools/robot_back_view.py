"""The 'north' row of the three exploration drones was a rear three-quarter view (it read as up-left). This rebuilds it as a straight BACK view from the
'south' (front) row: the front-only parts go (the cyan lens and side cells become hull plating, the claw becomes a rear plate); the tracks keep rolling.
Original rows are kept in assets/source/robot_front_north_orig/. Run:  python tools/robot_back_view.py"""
import json, re, numpy as np
from PIL import Image
W, H, FR = 72, 70, 7
NORTH, SOUTH = 0, 4
def is_cyan(p): return p[3] > 0 and p[2] > 110 and p[1] > 110 and p[0] < 150 and p[2] >= p[1] * 0.78 and p[2] > p[0] + 30
def process(cell):
    a = np.array(cell).astype(int); out = a.copy()
    cy = np.zeros((H, W), bool)
    for y in range(H):
        for x in range(W): cy[y, x] = is_cyan(a[y, x])
    # grow the cyan mask by one pixel (its dark edge), then fill from the nearest hull colour: orange/brown, not green, not cyan, opaque
    from scipy import ndimage
    m = ndimage.binary_dilation(cy, iterations=1) & (a[:, :, 3] > 0)
    hull = (a[:, :, 3] > 0) & ~m & (a[:, :, 0] > a[:, :, 2] + 25) & (a[:, :, 0] > 90)
    ys, xs = np.nonzero(hull); pts = np.stack([ys, xs], 1)
    for y, x in zip(*np.nonzero(m)):
        d = ((pts - [y, x]) ** 2).sum(1); k = np.argsort(d)[:6]; out[y, x, :3] = np.median(a[pts[k, 0], pts[k, 1], :3], axis=0); out[y, x, 3] = 255
    # the claw: bottom centre, between the tracks. Replace by a dark rear plate with a rim
    return out
def claw_plate(out, box, tone):
    """the rear underbelly between the tracks: a dark recessed plate (not a bright box), with a lighter top lip and two rivets"""
    x0, y0, x1, y1 = box
    for y in range(y0, y1):
        for x in range(x0, x1):
            k = 0.32 + 0.18 * (y - y0) / max(1, y1 - y0)
            if y == y0: k = 0.7
            if x in (x0, x1 - 1) or y == y1 - 1: k = 0.2
            out[y, x] = [*(np.array(tone) * k).astype(int), 255]
    for x in (x0 + 2, x1 - 3): out[y0 + 2, x] = [*(np.array(tone) * 0.9).astype(int), 255]
    return out
BOX = {'robot': (31, 57, 43, 66), 'robot_mk2': (30, 56, 44, 66), 'robot_mk3': (28, 55, 45, 66)}
data = open('data/expedition_robot.js', encoding='utf-8').read()
js = json.loads(re.search(r'BTK\.EXPEDITION_ROBOT = (\{.*\});', data).group(1))
for t, name in enumerate(['robot', 'robot_mk2', 'robot_mk3']):
    im = Image.open('assets/source/robot_front_north_orig/%s.png' % name).convert('RGBA')
    sheet = im.copy(); sheet.paste((0, 0, 0, 0), (0, NORTH * H, W * FR, NORTH * H + H))
    base = np.array(im.crop((0, SOUTH * H, W, SOUTH * H + H)))
    # a tone for the rear plate: the median of the opaque body pixels in the lower-middle
    body = base[44:56, 26:46].reshape(-1, 4); body = body[(body[:, 3] > 0) & (body[:, 0] > body[:, 2] + 25)]; tone = np.median(body[:, :3], axis=0) * 0.8
    for f in range(FR):
        src = f if f < 5 else 0
        cell = im.crop((src * W, SOUTH * H, src * W + W, SOUTH * H + H)); out = claw_plate(process(cell), BOX[name], tone)
        sheet.alpha_composite(Image.fromarray(out.astype(np.uint8), 'RGBA'), (f * W, NORTH * H))
    sheet.save('assets/expedition/%s.png' % name)
    v = js['tiers'][t]['views']; v[NORTH] = {'tank': v[SOUTH]['tank'], 'lens': None, 'cells': [], 'lamps': []}
open('data/expedition_robot.js', 'w', encoding='utf-8').write(re.sub(r'BTK\.EXPEDITION_ROBOT = \{.*\};', lambda m: 'BTK.EXPEDITION_ROBOT = ' + json.dumps(js, separators=(',', ':')) + ';', data))
print('ok')
