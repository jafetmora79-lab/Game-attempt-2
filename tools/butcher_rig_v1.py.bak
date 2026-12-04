"""The Butcher: limb-cut rig built from the approved base sprite (assets/source/butcher/base_draft.png, 195x108, facing right). 0 credits.
Parts are cut with hand-placed polygons; holes left in the torso are filled from neighbouring torso pixels; every part is later rotated about its joint
with nearest-neighbour sampling (hard pixel edges). Importing this module gives PARTS, PIV and render(pose)."""
from PIL import Image, ImageDraw
import numpy as np
BASE = Image.open('assets/source/butcher/base_draft.png').convert('RGBA'); SW, SH = BASE.size
POLY = {
 'armL': [(44,26),(60,30),(64,44),(58,56),(46,63),(37,72),(34,86),(32,108),(0,108),(0,72),(12,48),(30,30)],
 'armR': [(128,60),(140,54),(152,46),(176,42),(184,58),(194,78),(195,108),(172,108),(160,94),(150,84),(138,84),(128,76)],
 'head': [(121,34),(140,28),(157,33),(160,52),(153,63),(138,67),(124,63),(117,50)],
 'legL': [(30,56),(60,54),(86,58),(90,78),(80,90),(78,104),(30,104)],
 'legR': [(90,64),(118,62),(140,74),(140,92),(138,104),(90,104)],
}
PIV = {'armL': (54, 40), 'armR': (136, 68), 'head': (122, 50), 'legL': (68, 62), 'legR': (108, 68)}
TORSO_FILL = [(50,28),(92,20),(124,24),(134,52),(140,70),(134,82),(100,82),(66,80),(52,62)]
def mask(poly):
    m = Image.new('L', (SW, SH), 0); ImageDraw.Draw(m).polygon(poly, fill=255); return m
alpha = np.array(BASE.getchannel('A')) > 0
M = {k: (np.array(mask(p)) > 0) & alpha for k, p in POLY.items()}
# parts overlap at the edges: later parts in this order own shared pixels
owner = np.full((SH, SW), '', dtype=object)
for k in ['legR', 'legL', 'head', 'armL', 'armR']:
    owner[M[k]] = k
PARTS = {}
arr = np.array(BASE)
for k in POLY:
    sel = owner == k; a = np.zeros_like(arr); a[sel] = arr[sel]; PARTS[k] = Image.fromarray(a, 'RGBA')
bodyarr = arr.copy(); bodyarr[owner != ''] = 0
# fill holes that lie inside the torso from the nearest remaining torso pixels (dilation)
fill = np.array(mask(TORSO_FILL)) > 0; hole = fill & (owner != '') & alpha
cur = bodyarr.copy()
for _ in range(14):
    new = cur.copy(); empty = hole & (cur[..., 3] == 0)
    if not empty.any(): break
    for dy, dx in ((0,1),(0,-1),(1,0),(-1,0)):
        sh = np.roll(np.roll(cur, dy, 0), dx, 1); take = empty & (new[..., 3] == 0) & (sh[..., 3] > 0); new[take] = sh[take]
    cur = new
PARTS['body'] = Image.fromarray(cur, 'RGBA')
W, H, AX, AY = 330, 240, 165, 190            # working canvas; sprite feet anchor (97, 99) lands on (AX, AY)
OX, OY = AX - 97, AY - 99
FLOOR = AY + 9          # rest tips of the cleavers hang 9 px under the feet anchor in the approved art
def place(im, dx=0, dy=0, ang=0, piv=(0, 0)):
    """rotate `im` (sprite-space) clockwise by ang about piv, shift by (dx,dy) and put it on the working canvas"""
    c = Image.new('RGBA', (W, H), (0, 0, 0, 0)); c.paste(im, (OX, OY))
    if ang: c = c.rotate(-ang, resample=Image.NEAREST, center=(piv[0] + OX, piv[1] + OY))
    if dx or dy:
        s = Image.new('RGBA', (W, H), (0, 0, 0, 0)); s.paste(c, (int(round(dx)), int(round(dy)))); c = s
    return c
ORDER = ['body', 'legR', 'legL', 'armL', 'armR', 'head']
def render(p):
    """p = {'body': (dx,dy), part: (angle, dx, dy)}; arms, head and legs follow the body offset. Returns an RGBA working-canvas frame."""
    bx, by = p.get('body', (0, 0)); out = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    for k in ORDER:
        if k == 'body': out.alpha_composite(place(PARTS['body'], bx, by)); continue
        a, dx, dy = p.get(k, (0, 0, 0)); follow = k in ('armL', 'armR', 'head'); fx, fy = dx + (bx if follow else 0), dy + (by if follow else 0)
        sm = p.get('smear')
        if sm and sm[0] == k:           # motion smear: dithered, pale copies of the limb along its swing arc, drawn behind it (hard pixels only)
            for n, ang in enumerate(sm[1]):
                g = place(PARTS[k], fx, fy, ang, PIV[k])
                if g.getchannel('A').getbbox()[3] > FLOOR: continue
                ga = np.array(g); yy, xx = np.mgrid[0:H, 0:W]
                keep = ((xx % 2 == 0) & (yy % 2 == 0)); ga[..., :3] = (ga[..., :3].astype(int) * 0.35 + np.array([245, 225, 175]) * 0.65).astype(np.uint8)
                ga[..., 3] = np.where(keep & (ga[..., 3] > 0), 255, 0); out.alpha_composite(Image.fromarray(ga, 'RGBA'))
        img = place(PARTS[k], fx, fy, a, PIV[k])
        if k in ('armL', 'armR'):       # the cleavers may rest on the floor but never sink through it: swing the tip up until it clears
            if img.getchannel('A').getbbox()[3] > FLOOR:        # try both swing directions, keep the smallest rotation that clears the floor
                best = None
                for n in range(1, 61):
                    for st in (-1, 1):
                        t = place(PARTS[k], fx, fy, a + st * n, PIV[k])
                        if t.getchannel('A').getbbox()[3] <= FLOOR: best = t; break
                    if best is not None: break
                if best is not None: img = best
        out.alpha_composite(img)
    for (dx, dy, r) in p.get('dust', []):   # hard-edged dust / debris puffs relative to the feet anchor
        px = out.load(); cols = [(96, 72, 58, 255), (150, 120, 96, 255), (205, 180, 150, 255)]
        for i in range(r * 5):
            ox = int(((i * 37) % (2 * r + 3)) - r - 1); oy = -int(((i * 53) % (r + 2)))
            x, y = AX + dx + ox, AY + 8 + dy + oy
            if 0 <= x < W and 0 <= y < H and px[x, y][3] == 0 or (0 <= x < W and 0 <= y < H and y > AY): px[x, y] = cols[(i + r) % 3]
    return out
if __name__ == '__main__':
    # debug preview: each part tinted, neutral and a swung pose
    cols = {'armL': (60,160,255), 'armR': (80,255,120), 'head': (255,230,60), 'legL': (255,120,255), 'legR': (60,255,255), 'body': None}
    im = Image.new('RGBA', (SW, SH), (40, 40, 50, 255))
    for k in ['body', 'legR', 'legL', 'head', 'armL', 'armR']:
        p = PARTS[k].copy()
        if cols[k]:
            px = p.load()
            for y in range(SH):
                for x in range(SW):
                    r, g, b, a = px[x, y]
                    if a: px[x, y] = ((r + cols[k][0]) // 2, (g + cols[k][1]) // 2, (b + cols[k][2]) // 2, 255)
        im.alpha_composite(p)
    im.resize((SW * 4, SH * 4), Image.NEAREST).save('assets/source/butcher/parts_debug.png')
