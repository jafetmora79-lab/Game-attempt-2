"""Slices the paid PixelLab sources (assets/source/pixellab/exped/) into the expedition atlas: assets/expedition/atlas.png + atlas.json.
Tiles 32x32 (64px source cells halved, box filter), props/nodes halved and cropped (anchor = bottom centre), robot on a 64x64 canvas.
Re-run after replacing a source; it makes no API calls."""
import json
from PIL import Image, ImageEnhance
S = 'assets/source/pixellab/exped/'
wf = Image.open(S + 'wallfloor_s1_0.png').convert('RGBA'); pr = Image.open(S + 'props_s1_0.png').convert('RGBA'); rb = Image.open(S + 'robot_r1_1.png').convert('RGBA')
def half(im):  # box filter, then a hard alpha edge (no semi-transparent fringe)
    h = im.resize((max(1, im.width // 2), max(1, im.height // 2)), Image.BOX); r, g, b, al = h.split(); return Image.merge('RGBA', (r, g, b, al.point(lambda v: 255 if v >= 110 else 0)))
def cell(sheet, c, r, n=64): return half(sheet.crop((c * n, r * n, c * n + n, r * n + n)))
def trim(im):
    bb = im.getchannel('A').point(lambda a: 255 if a > 40 else 0).getbbox(); return im.crop(bb)
items = {}
def unwhite(im, n=64, ch=None):
    """the wall sheet came back on a white background (no_background was not set): flood-fill white away from every cell border, cell by cell"""
    im = im.copy(); px = im.load(); W, H = im.size; ch = ch or n; seen = set()
    for cy in range(0, H, ch):
        for cx in range(0, W, n):
            ch_ = min(ch, H - cy); st = [(x, y) for x in range(cx, cx + n) for y in (cy, cy + ch_ - 1)] + [(x, y) for y in range(cy, cy + ch_) for x in (cx, cx + n - 1)]
            while st:
                x, y = st.pop()
                if (x, y) in seen or not (cx <= x < cx + n and cy <= y < cy + ch_): continue
                r, g, b, a = px[x, y]
                if a == 0 or (r > 215 and g > 215 and b > 215):
                    seen.add((x, y)); px[x, y] = (0, 0, 0, 0); st += [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]
    return im
fl = Image.open(S + 'floors_c1.png').convert('RGBA'); wl = Image.open(S + 'walls_c1.png').convert('RGBA'); _top = unwhite(wl.crop((0, 0, 256, 96)), 64, 96); _bot = unwhite(wl.crop((0, 96, 256, 224)), 64, 64); wl = Image.new('RGBA', (256, 224)); wl.paste(_top, (0, 0)); wl.paste(_bot, (0, 96)); og = Image.open(S + 'organic_c1.png').convert('RGBA')
# floors (stage C, matched to the approved mockup): 0,1,7 plain, 2 rust, 3 cracks, 4 heavy damage, 5 drain grate, 6 hazard stripes
for i in range(8): items[f'floor{i}'] = cell(fl, i % 4, i // 4)
# wall front faces: 64x96 cells (cap on top, face below) -> 32x48, anchored bottom-left on the tile
for i in range(4): items[f'wfront{i}'] = half(wl.crop((i * 64, 0, i * 64 + 64, 96)))
# wall top surfaces (row 2 / row 3): H run, V run, plain slab, corner/elbow, end, cross, junction box, rusty slab
for k, (c, r) in {'wtopH': (0, 1), 'wtopV': (1, 1), 'wtopS': (2, 1), 'wtopC': (3, 1), 'wtopE': (0, 2), 'wtopX': (1, 2), 'wtopJ': (2, 2), 'wtopR': (3, 2)}.items(): items[k] = half(wl.crop((c * 64, 96 + (r - 1) * 64, c * 64 + 64, 96 + r * 64)))
def clean(im):  # drop the grey wall remnant some organic cells carry: keep red / purple pixels only
    im = im.copy(); px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a and not (r - g > 22 or (b - g > 22 and b > 70)): px[x, y] = (0, 0, 0, 0)
    return im
for k, c, r, cl in (('orgCornerL', 0, 0, 1), ('orgCornerR', 1, 0, 1), ('orgPods', 2, 0, 0), ('orgFungus', 3, 0, 0), ('orgBase', 0, 1, 1), ('orgEggs', 1, 1, 0), ('orgStain', 2, 1, 0), ('orgRoots', 3, 1, 0)):
    cellim = og.crop((c * 64, r * 64, c * 64 + 64, r * 64 + 64)); cellim = clean(cellim) if cl else cellim
    if cl and k != 'orgBase':  # corner tendrils are drawn bigger (0.75x of the source, 48 px) so the infestation reads at gameplay scale
        sm = cellim.resize((48, 48), Image.BOX); r_, g_, b_, a_ = sm.split(); items[k] = Image.merge('RGBA', (r_, g_, b_, a_.point(lambda v: 255 if v >= 110 else 0)))
    else: im = half(cellim); items[k] = trim(im) if not cl else im
for k, c in (('biomass', 0), ('crate', 1), ('barrel', 2), ('terminal', 3)): items[k] = trim(half(pr.crop((c * 64, 0, c * 64 + 64, 128))))
b = items['biomass']; d = ImageEnhance.Color(ImageEnhance.Brightness(b).enhance(0.45)).enhance(0.35)
items['biomass_dep'] = d.resize((d.width, max(4, d.height * 6 // 10)), Image.BOX)
rob = trim(half(rb)); can = Image.new('RGBA', (64, 64)); can.alpha_composite(rob, ((64 - rob.width) // 2, 64 - rob.height - 2)); items['robot'] = can
order = list(items); x = y = rowh = 0; W = 256; rects = {}
for k in order:
    im = items[k]
    if x + im.width > W: x = 0; y += rowh + 1; rowh = 0
    rects[k] = [x, y, im.width, im.height]; x += im.width + 1; rowh = max(rowh, im.height)
atlas = Image.new('RGBA', (W, y + rowh + 1))
for k in order: atlas.alpha_composite(items[k], tuple(rects[k][:2]))
atlas.save('assets/expedition/atlas.png'); json.dump(rects, open('assets/expedition/atlas.json', 'w')); print(atlas.size, {k: v[2:] for k, v in rects.items()})
open('data/expedition_art.js', 'w').write('/* generated by tools/build_exped_art.py: rectangles [x,y,w,h] inside assets/expedition/atlas.png */\nwindow.BTK = window.BTK || {};\nBTK.EXPEDITION_ART = ' + json.dumps(rects) + ';\n')
