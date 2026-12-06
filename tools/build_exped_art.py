"""Packs the paid PixelLab sources (assets/source/pixellab/exped/) into the expedition atlas: assets/expedition/atlas.png + data/expedition_art.js. No API calls.
Everything is at the final 32 px-per-tile scale (64 px source cells halved with a box filter, then a hard alpha edge). Rules enforced here:
 * ONE master floor tile; every floor variant gets the master's border ring pixel-for-pixel (identical borders / corners / edge shading), and damage / rust / dirt are separate transparent overlays
 * wall materials are plain swatches (the renderer builds the connected wall structure, seams, pipes and the continuous outline procedurally)"""
import json
from PIL import Image, ImageEnhance
S = 'assets/source/pixellab/exped/'
def L(n): return Image.open(S + n).convert('RGBA')
def half(im):
    h = im.resize((max(1, im.width // 2), max(1, im.height // 2)), Image.BOX); r, g, b, al = h.split(); return Image.merge('RGBA', (r, g, b, al.point(lambda v: 255 if v >= 110 else 0)))
def scale(im, f):
    h = im.resize((max(1, round(im.width * f)), max(1, round(im.height * f))), Image.BOX); r, g, b, al = h.split(); return Image.merge('RGBA', (r, g, b, al.point(lambda v: 255 if v >= 110 else 0)))
def cell(sheet, c, r, n=64, hh=None): return sheet.crop((c * n, r * (hh or n), c * n + n, r * (hh or n) + (hh or n)))
def trim(im):
    bb = im.getchannel('A').point(lambda a: 255 if a > 40 else 0).getbbox(); return im.crop(bb) if bb else im
def unwhite(im, n=64, ch=None):
    im = im.copy(); px = im.load(); W, H = im.size; ch = ch or n; seen = set()
    for cy in range(0, H, ch):
        for cx in range(0, W, n):
            st = [(x, y) for x in range(cx, cx + n) for y in (cy, cy + ch - 1)] + [(x, y) for y in range(cy, cy + ch) for x in (cx, cx + n - 1)]
            while st:
                x, y = st.pop()
                if (x, y) in seen or not (cx <= x < cx + n and cy <= y < cy + ch): continue
                r, g, b, a = px[x, y]
                if a == 0 or (r > 215 and g > 215 and b > 215): seen.add((x, y)); px[x, y] = (0, 0, 0, 0); st += [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]
    return im
items = {}
# ---------------------------------------------------------------- floors: master + variants sharing its border ring
fl = L('floors_c1.png'); fcell = lambda i: half(cell(fl, i % 4, i // 4)).convert('RGBA')
master = fcell(0); RING = 2
mp = master.load(); inner = [mp[x, y][:3] for y in range(RING + 2, 32 - RING - 2) for x in range(RING + 2, 32 - RING - 2)]; avg = tuple(sum(c[i] for c in inner) // len(inner) for i in range(3))
for y in range(32):
    for x in range(32):
        if x < RING or y < RING or x >= 32 - RING or y >= 32 - RING:
            r, g, b, a = mp[x, y]; mp[x, y] = tuple(int(0.62 * v + 0.38 * w) for v, w in zip((r, g, b), avg)) + (255,)   # softer seams: no heavy checkerboard
items['floorM'] = master
for name, i in (('floorB', 1), ('floorRust', 2), ('floorCrack', 3), ('floorHeavy', 4), ('floorGrate', 5), ('floorHazard', 6), ('floorReinf', 7)):
    v = fcell(i); vp = v.load()
    for y in range(32):
        for x in range(32):
            if x < RING or y < RING or x >= 32 - RING or y >= 32 - RING: vp[x, y] = mp[x, y]
            else: vp[x, y] = vp[x, y][:3] + (255,)
    items[name] = v
fo = L('floorov_c2.png')
for k, (c, r) in {'ovScratch': (0, 0), 'ovRust': (1, 0), 'ovCrack': (2, 0), 'ovStain': (3, 0), 'ovChip': (0, 1), 'ovSoot': (2, 1), 'ovDust': (2, 1), 'ovResidue': (3, 1)}.items(): items[k] = half(cell(fo, c, r))
items['ovDust'] = half(cell(fo, 2, 1)); items['ovSoot'] = half(cell(fo, 1, 1))
# ---------------------------------------------------------------- wall materials (plain swatches)
wt = L('walltex_c2.png')
for i in range(4): items[f'texF{i}'] = half(cell(wt, i, 0)).convert('RGBA')
for i in range(4): items[f'texT{i}'] = half(cell(wt, i, 1)).convert('RGBA')
for k in list(items):
    if k.startswith('tex'):
        px = items[k].load()
        for y in range(32):
            for x in range(32): px[x, y] = px[x, y][:3] + (255,)
# ---------------------------------------------------------------- standing props (8 new + the 4 approved earlier)
pr = L('props_s1_0.png')
for k, c in (('biomass', 0), ('crate', 1), ('barrel', 2), ('terminal', 3)): items[k] = trim(half(pr.crop((c * 64, 0, c * 64 + 64, 128))))
b = items['biomass']; d = ImageEnhance.Color(ImageEnhance.Brightness(b).enhance(0.45)).enhance(0.35); items['biomass_dep'] = d.resize((d.width, max(4, d.height * 6 // 10)), Image.BOX)
p2 = L('props_c2.png')
for k, (c, r) in {'pCrateDmg': (0, 0), 'pTank': (1, 0), 'pTankDmg': (2, 0), 'pWork': (3, 0), 'pVent': (0, 1), 'pDebris': (1, 1), 'pPipes': (2, 1), 'pDrum': (3, 1)}.items(): items[k] = trim(half(cell(p2, c, r)))
wp = L('wallprops_c2.png')
WFIT = {'wCabinet': 0.72, 'wManifold': 0.75, 'wGrille': 0.75, 'wMonitor': 0.66, 'wHole': 0.7, 'wCables': 0.72, 'wLamp': 0.8, 'wHatch': 0.7}   # fixtures must fit the 25 px wall panel (mounted on it, not standing over it)
for k, (c, r) in {'wCabinet': (0, 0), 'wManifold': (1, 0), 'wGrille': (2, 0), 'wMonitor': (3, 0), 'wHole': (0, 1), 'wCables': (1, 1), 'wLamp': (2, 1), 'wHatch': (3, 1)}.items(): items[k] = trim(scale(trim(half(cell(wp, c, r))), WFIT[k]))
# ---------------------------------------------------------------- organic pieces
def clean(im):
    im = im.copy(); px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a and not (r - g > 22 or (b - g > 22 and b > 70)): px[x, y] = (0, 0, 0, 0)
    return im
og = L('organic_c1.png')
for k, c, r, cl in (('orgCornerL', 0, 0, 1), ('orgCornerR', 1, 0, 1), ('orgPods', 2, 0, 0), ('orgFungus', 3, 0, 0), ('orgBase', 0, 1, 1), ('orgEggs', 1, 1, 0), ('orgStain', 2, 1, 0), ('orgRoots', 3, 1, 0)):
    ce = cell(og, c, r); ce = clean(ce) if cl else ce
    items[k] = scale(ce, 0.75) if (cl and k != 'orgBase') else (half(ce) if cl else trim(half(ce)))
o2 = L('organic_c2.png')
for k, (c, r) in {'oMembrane': (0, 0), 'oPipeWrap': (1, 0), 'oFloorTend': (2, 0), 'oResidue': (3, 0), 'oCrackGrowth': (0, 1), 'oDrain': (1, 1), 'oEggStalk': (2, 1), 'oMoss': (3, 1)}.items(): items[k] = trim(half(cell(o2, c, r)))
# ---------------------------------------------------------------- resource nodes and pads
nd = L('nodes_c2.png')
for k, (c, r) in {'nGen': (0, 0), 'nGen2': (1, 0), 'nGenDep': (2, 0), 'nGenDep2': (3, 0), 'nScrap': (0, 1), 'nScrap2': (1, 1), 'nScrapDep': (2, 1), 'nScrapDep2': (3, 1)}.items(): items[k] = trim(half(cell(nd, c, r)))
pd = L('pads_c2.png'); pc = lambda c, r: pd.crop((c * 128, r * 64, c * 128 + 128, r * 64 + 64))
items['padOn'] = scale(trim(pc(0, 0)), 0.75); items['padLit'] = scale(trim(pc(1, 0)), 0.75); items['deploy'] = scale(trim(pc(0, 1)), 0.5); items['hatch'] = scale(trim(pc(1, 1)), 0.5)
FIT = {'pBarrel': 0.65, 'nScrapS': 0.5, 'nScrapS2': 0.5, 'biomassS': 0.75, 'nGenS': 0.65, 'pCrateS': 0.6, 'pWorkL': 0.85, 'pCase': 0.65}   # final height as a fraction of the half-scale art, chosen against the robot (47-55 px)
# ---------------------------------------------------------------- scale pass (props_d1..d3): sized against the robot (~50 px tall); 128 px cells halved to the atlas scale
for sh, m in (('props_d1.png', {'pCrateL': (0, 0), 'pBarrel': (0, 1), 'pWorkL': (1, 1)}), ('props_d2.png', {'pTankL': (0, 0), 'pTankLDmg': (1, 0), 'nGenS': (0, 1), 'biomassS': (1, 1)}), ('props_d3.png', {'nScrapS': (0, 0), 'pCrateS': (1, 0), 'pCase': (0, 1), 'nScrapS2': (1, 1)})):
    d = L(sh)
    for k, (c, r) in m.items(): items[k] = trim(half(cell(d, c, r, 128))) if k not in FIT else trim(scale(trim(half(cell(d, c, r, 128))), FIT[k]))
# ---------------------------------------------------------------- ChatGPT wall kit (faces, slabs, fixtures): replaces the PixelLab wall swatches and wall props so the wall system is one hand-drawn style
import sys; sys.path.insert(0, 'tools')
from build_chatgpt_walls import cut
cg = cut()
for i in range(4): items['kf%d' % i] = cg['kf%d' % i]; items['texT%d' % i] = cg['ks%d' % i]; items['kH%d' % i] = cg['ksH%d' % i]
for i in range(4): items.pop('texF%d' % i, None)
from build_chatgpt_walls import cut_cells
items.update(cut_cells())
def fith(im, h):
    return scale(im, h / im.height) if im.height > h else im
for k in ('wCabinet', 'wLamp', 'wMonitor', 'wGrille', 'wManifold', 'wCables', 'wHatch', 'wHole'): items[k] = fith(cg[k], 20)
# ---------------------------------------------------------------- pack
order = list(items); x = y = rowh = 0; W = 512; rects = {}
for k in order:
    im = items[k]
    if x + im.width > W: x = 0; y += rowh + 1; rowh = 0
    rects[k] = [x, y, im.width, im.height]; x += im.width + 1; rowh = max(rowh, im.height)
atlas = Image.new('RGBA', (W, y + rowh + 1))
for k in order: atlas.alpha_composite(items[k], tuple(rects[k][:2]))
atlas.save('assets/expedition/atlas.png')
open('data/expedition_art.js', 'w').write('/* generated by tools/build_exped_art.py: rectangles [x,y,w,h] inside assets/expedition/atlas.png (final 32 px-per-tile scale) */\nwindow.BTK = window.BTK || {};\nBTK.EXPEDITION_ART = ' + json.dumps(rects) + ';\n')
print(atlas.size, len(rects), 'items')
