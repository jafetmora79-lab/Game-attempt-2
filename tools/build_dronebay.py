# Cuts the drone-upgrade props out of assets/source/drone_bay_sheet.webp (magenta background) into assets/expedition/dronebay.png.
# Prints the atlas table that src/droneup.js carries. The cinematic paints into a half-size canvas shown at 2x (the drone's own pixel size),
# so every prop is cut at HALF the size it appears on screen.
import numpy as np, json
from PIL import Image

SRC = np.array(Image.open('assets/source/drone_bay_sheet.webp').convert('RGB')).astype(int)
r, g, b = SRC[..., 0], SRC[..., 1], SRC[..., 2]
SOLID = (np.minimum(r, b) - g) < 40                          # magenta and every blend with it is background
SPARK = (g > 120) & (b < g + 40)                             # the bursts keep only their warm pixels

# name: (crop box on the sheet, scale, pivot points on the sheet)
P = {
 'rail':     ((40, 92, 1496, 196), 0.25, {}),
 'shoulder': ((55, 268, 230, 442), 0.22, {'p': (141, 380)}),
 'upper':    ((290, 298, 736, 436), 0.22, {'a': (327, 355), 'b': (699, 355)}),
 'fore':     ((780, 322, 1126, 390), 0.22, {'a': (813, 355), 'b': (1092, 355)}),
 'joint':    ((1165, 292, 1294, 420), 0.18, {'p': (1229, 355)}),
 'torch':    ((1340, 258, 1456, 468), 0.22, {'p': (1399, 290), 'tip': (1405, 460)}),
 'bench':    ((56, 512, 876, 732), 0.25, {'p': (466, 578)}),
 'lampOff':  ((956, 546, 1102, 692), 0.11, {}),
 'lampRed':  ((1134, 546, 1280, 692), 0.11, {}),
 'lampGreen':((1312, 546, 1458, 692), 0.11, {}),
 'spark1':   ((90, 845, 170, 922), 0.25, {'p': (129, 884)}),
 'spark2':   ((252, 812, 398, 948), 0.25, {'p': (321, 881)}),
 'spark3':   ((460, 765, 692, 975), 0.25, {'p': (574, 878)}),
 'emitL':    ((826, 798, 968, 944), 0.2, {'p': (950, 873)}),
 'beam':     ((1030, 855, 1200, 895), 0.2, {}),
 'emitR':    ((1270, 798, 1412, 944), 0.2, {'p': (1288, 873)}),
}

def cut(name, box, s):
    x0, y0, x1, y1 = box
    s = s / 2
    m = (SPARK if name.startswith('spark') else SOLID)[y0:y1, x0:x1]
    ys, xs = np.nonzero(m); x0, x1, y0, y1 = x0 + xs.min(), x0 + xs.max() + 1, y0 + ys.min(), y0 + ys.max() + 1
    m = (SPARK if name.startswith('spark') else SOLID)[y0:y1, x0:x1]
    rgb = SRC[y0:y1, x0:x1] * m[..., None]
    w, h = max(1, round((x1 - x0) * s)), max(1, round((y1 - y0) * s))
    shrink = lambda a: np.array(Image.fromarray(a.astype(np.float32), 'F').resize((w, h), Image.BOX))
    a = shrink(m * 1.0)
    col = np.dstack([shrink(rgb[..., i]) for i in range(3)]) / np.maximum(a, 1e-3)[..., None]      # averaged over the piece's own pixels only: no pink fringe
    keep = a > (0.25 if name.startswith('spark') else 0.5)
    out = np.dstack([np.clip(col, 0, 255), keep * 255]).astype(np.uint8)
    out[~keep] = 0
    return Image.fromarray(out, 'RGBA'), (x0, y0)

pieces, meta = {}, {}
for n, (box, s, piv) in P.items():
    im, (ox, oy) = cut(n, box, s)
    pieces[n] = im
    meta[n] = {k: [round((v[0] - ox) * s / 2), round((v[1] - oy) * s / 2)] for k, v in piv.items()}

W = 256; x = y = rowh = 0
pos = {}
for n, im in pieces.items():
    if x + im.width > W: x, y, rowh = 0, y + rowh + 1, 0
    pos[n] = (x, y); x += im.width + 1; rowh = max(rowh, im.height)
atlas = Image.new('RGBA', (W, y + rowh), (0, 0, 0, 0))
for n, im in pieces.items():
    atlas.paste(im, pos[n])
    meta[n]['r'] = [pos[n][0], pos[n][1], im.width, im.height]
atlas.save('assets/expedition/dronebay.png')
print(json.dumps(meta, separators=(',', ':')))

# the room behind it all: the owner's painting at the screen's own size
Image.open('assets/source/drone_bay_room.webp').convert('RGB').resize((480, 270), Image.LANCZOS).save('assets/expedition/dronebay_room.png', optimize=True)
