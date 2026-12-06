"""The three drones from the user's sheets (each 4 x 2 on magenta, read left to right = north, then clockwise) ->
assets/expedition/robot.png (Mk I), robot_mk2.png, robot_mk3.png (8 rows x 7 frames) + data/expedition_robot.js, which also lists where each view's lights are
(the lens, the blue cells and small lamps, the green sample tank) so the game can make them glow. Frame 0 stands still; frames 1-4 roll the track links only; frames 5 and 6 open and pinch the claw."""
import json
import numpy as np
from PIL import Image
from scipy import ndimage
from build_monsters import shrink

TIERS = [('assets/source/chatgpt/robot_v2.webp', 'robot', 52), ('assets/source/chatgpt/robot_mk_b.webp', 'robot_mk2', 55), ('assets/source/chatgpt/robot_mk_a.webp', 'robot_mk3', 58)]
DIRS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west']
W, H, BOTTOM, AY = 72, 70, 66, 52          # screen px: canvas; the row every drone's lowest pixel sits on; the footprint anchor


def cut(src):
    a = np.array(Image.open(src).convert('RGB')).astype(int)
    solid = ~((a[:, :, 0] > 170) & (a[:, :, 1] < 110) & (a[:, :, 2] > 170))
    solid = ndimage.binary_opening(solid)
    pink = (a[:, :, 0] - a[:, :, 1] > 60) & (a[:, :, 2] - a[:, :, 1] > 60) & (a[:, :, 0] > 60)
    solid &= ~(pink & ndimage.binary_dilation(~solid, iterations=4))
    lab, k = ndimage.label(solid, np.ones((3, 3)))
    cells = {}
    for i, sl in enumerate(ndimage.find_objects(lab)):
        m = lab[sl] == i + 1
        if m.sum() < 400: continue
        key = (int((sl[0].start + sl[0].stop) / 2 / (a.shape[0] / 2.0)), int((sl[1].start + sl[1].stop) / 2 / (a.shape[1] / 4.0)))
        cells.setdefault(key, []).append((sl, i + 1))
    out, origins = [], []
    for key in sorted(cells):
        parts = cells[key]
        y0 = min(p[0][0].start for p in parts); y1 = max(p[0][0].stop for p in parts)
        x0 = min(p[0][1].start for p in parts); x1 = max(p[0][1].stop for p in parts)
        m = np.isin(lab[y0:y1, x0:x1], [p[1] for p in parts])
        out.append(np.dstack([a[y0:y1, x0:x1], m * 255]).astype(np.uint8)); origins.append((x0, y0))
    assert len(out) == 8, 'expected 8 views, found %d' % len(out)
    return out, origins


def roll(im, sideways, phase):
    """darken / lighten bands across the track links (brown, low on the body): moving the band one pixel per frame reads as rolling"""
    out = im.copy()
    c = im[:, :, :3].astype(float)
    yy, xx = np.mgrid[0:im.shape[0], 0:im.shape[1]]
    solid = im[:, :, 3] > 0
    low = yy > np.nonzero(solid)[0].max() - 17
    brown = solid & (c.sum(2) > 60) & (c.sum(2) < 330) & (c[:, :, 0] >= c[:, :, 1]) & (c[:, :, 1] >= c[:, :, 2] - 6)
    band = ((xx if sideways else yy) - phase) % 4
    for value, factor in ((0, 0.55), (1, 1.5)):
        m = brown & low & (band == value)
        out[m, :3] = np.clip(c[m] * factor, 0, 255).astype(np.uint8)
    return out


# the lights, read off the sheets in sheet pixels, one entry per view (north, then clockwise):
# (tank, lens (x, y, radius) or None, blue cells [(x, y, height)], little lamps [(x, y)])
LIGHTS = {
    'robot': [((225, 140), None, [], []), ((620, 140), None, [], []), ((1090, 120), (1220, 198, 16), [], []), ((1530, 130), (1644, 248, 26), [], []),
              ((230, 560), (224, 694, 28), [], []), ((660, 570), (564, 684, 28), [], []), ((1120, 560), (990, 644, 16), [], []), ((1580, 570), None, [], [])],
    'robot_mk2': [((230, 130), None, [(93, 250, 70)], [(128, 272), (343, 250)]), ((640, 140), None, [], [(573, 285), (683, 288)]), ((1095, 115), (1227, 208, 16), [(975, 290, 70)], []),
                  ((1540, 140), (1638, 248, 27), [(1412, 235, 70)], [(1505, 322)]), ((220, 580), (224, 697, 28), [(95, 700, 65), (352, 702, 65)], [(140, 733), (308, 733)]),
                  ((655, 555), (565, 688, 28), [(790, 695, 62)], [(645, 755)]), ((1105, 560), (978, 645, 16), [(1222, 722, 65)], []), ((1565, 560), None, [(1712, 722, 60)], [(1532, 745)])],
    'robot_mk3': [((215, 110), None, [], [(107, 244), (343, 248)]), ((640, 130), None, [], [(726, 272), (670, 285)]), ((1090, 110), (1227, 188, 18), [(970, 288, 72)], [(1063, 250)]),
                  ((1540, 130), (1646, 248, 28), [(1398, 236, 72)], [(1700, 248)]), ((224, 590), (225, 696, 30), [(86, 698, 72), (362, 698, 72)], [(150, 745), (300, 745)]),
                  ((660, 550), (566, 683, 30), [(808, 682, 66)], [(640, 750)]), ((1105, 555), (975, 645, 18), [(1240, 722, 66)], []), ((1580, 560), None, [(1722, 720, 66)], [])],
}


# the claw on each built sheet, in canvas px (x0, y0, x1, y1), per view north-east .. north-west (north hides it).
# Views south-east, south and south-west see its two jaws side by side; the others see them one above the other.
CLAWS = {
    'robot': [None, (53, 40, 64, 49), (50, 49, 62, 60), (44, 57, 59, 65), (29, 58, 45, 66), (13, 56, 29, 65), (12, 50, 22, 60), (7, 42, 17, 51)],
    'robot_mk2': [None, (57, 37, 65, 49), (53, 47, 64, 58), (43, 54, 60, 66), (29, 56, 46, 66), (12, 54, 29, 66), (10, 48, 21, 59), (6, 41, 15, 50)],
    'robot_mk3': [None, (57, 36, 67, 45), (50, 44, 63, 59), (43, 55, 61, 66), (28, 55, 44, 66), (11, 52, 28, 64), (8, 48, 20, 59), (4, 38, 13, 49)],
}


def pinch(im, box, side_by_side, d):
    """move the claw's two jaws apart (d > 0) or together (d < 0); only the pixels inside the claw's box move"""
    if not box: return im
    x0, y0, x1, y1 = box
    a = im if side_by_side else im.transpose(1, 0, 2)
    if not side_by_side: x0, y0, x1, y1 = y0, x0, y1, x1
    out = a.copy()
    out[y0:y1 + 1, x0:x1 + 1] = 0
    mid = (x0 + x1 + 1) // 2
    for lo, hi, way in ((x0, mid, -1), (mid, x1 + 1, 1)):
        for x in range(lo, hi):
            to = x + way * d
            if 0 <= to < out.shape[1]:
                col = a[y0:y1 + 1, x]
                out[y0:y1 + 1, to][col[:, 3] > 0] = col[col[:, 3] > 0]
    return out if side_by_side else out.transpose(1, 0, 2)


def lights(entry, f, origin, x0, y0):
    at = lambda x, y: [int(round((x - origin[0]) * f)) + x0, int(round((y - origin[1]) * f)) + y0]
    tank, lens, cells, lamps = entry
    return {'tank': at(*tank), 'lens': at(*lens[:2]) + [max(2, int(round(lens[2] * f)))] if lens else None,
            'cells': [at(x, y) + [max(4, int(round(h * f)))] for x, y, h in cells], 'lamps': [at(*p) for p in lamps]}


def build():
    meta = {'w': W, 'h': H, 'ax': W // 2, 'ay': AY, 'frames': 7, 'dirs': {d: i for i, d in enumerate(DIRS)}, 'tiers': []}
    for src, name, tall in TIERS:
        views, origins = cut(src)
        px = np.concatenate([v[:, :, :3][v[:, :, 3] > 0] for v in views])
        lens = px[(px[:, 2] > 190) & (px[:, 1] > 190) & (px[:, 0] < 150)]          # the small cyan lens would vanish from the palette: give it weight
        px = np.concatenate([px[::3]] + [lens] * 8)
        pal = Image.fromarray(px[None, :, :]).quantize(colors=96, method=Image.MEDIANCUT, dither=Image.NONE)
        f = tall / float(views[4].shape[0])
        sheet = Image.new('RGBA', (W * 7, H * 8), (0, 0, 0, 0))
        info = []
        for row, view in enumerate(views):
            im = shrink(view, f, pal)
            c = im[:, :, :3].astype(float)
            c[im[:, :, 3] > 0] *= (0.9, 0.86, 0.84)                   # a touch more soot
            im[:, :, :3] = c.astype(np.uint8)
            rows, cols = np.nonzero(im[:, :, 3])
            tracks = cols[rows > rows.max() - 14]
            x = int(round(W / 2 - (tracks.min() + tracks.max() + 1) / 2.0))
            x = max(-cols.min(), min(W - 1 - cols.max(), x))
            y = BOTTOM - rows.max()
            canvas = np.zeros((H, W, 4), np.uint8)
            canvas[rows + y, cols + x] = im[rows, cols]
            info.append(lights(LIGHTS[name][row], f, origins[row], x, y))
            for frame in range(5):
                pic = canvas if frame == 0 else roll(canvas, DIRS[row] in ('east', 'west'), frame - 1)
                sheet.paste(Image.fromarray(pic, 'RGBA'), (frame * W, row * H))
            for frame, d in ((5, 1), (6, -2)):
                sheet.paste(Image.fromarray(pinch(canvas, CLAWS[name][row], row in (3, 4, 5), d), 'RGBA'), (frame * W, row * H))
        sheet.save('assets/expedition/%s.png' % name, optimize=True)
        meta['tiers'].append({'img': name, 'views': info})
    with open('data/expedition_robot.js', 'w', newline='\n') as fh:
        fh.write('/* generated by tools/build_robot_v2.py */\nwindow.BTK = window.BTK || {};\nBTK.EXPEDITION_ROBOT = %s;\n' % json.dumps(meta, separators=(',', ':'), default=int))
    print([t['img'] for t in meta['tiers']])


if __name__ == '__main__':
    build()
