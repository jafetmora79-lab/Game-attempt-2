"""Layered articulated rig for Specimen 007, built only from the approved base.png (no PixelLab, no scaling, nearest-neighbour).
Parts are cut from the base by hand-defined masks (see docs/ANATOMY_007.md); hidden attachment stumps are filled from neighbouring body pixels.
Each part is moved per frame by translation + a bend (rotation about a joint whose angle grows toward the tip). python tools/rig/rig007.py"""
import os, sys, math
import numpy as np
from PIL import Image
import scipy.ndimage as ndi
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
CW, CH = 200, 120; OX, OY = 49, 12            # cell 200x120 (40 px more front reach for lunges); anchor x=113 (feet row 106)
BASE = np.array(Image.open(os.path.join(ROOT, 'assets/sprites/specimen007/base.png')).convert('RGBA'))
H, W = BASE.shape[:2]
yy, xx = np.mgrid[0:H, 0:W]
al = BASE[..., 3] > 0
r, g, b = BASE[..., 0].astype(int), BASE[..., 1].astype(int), BASE[..., 2].astype(int)
eyepx = al & (r > 150) & (g > 85) & (r > b + 70) & (((xx >= 47) & (xx <= 57) & (yy >= 30) & (yy <= 40)) | ((xx >= 36) & (xx <= 45) & (yy >= 36) & (yy <= 45)))
eyepx = ndi.binary_dilation(eyepx, iterations=1) & al & ((r > 90) | eyepx)
MASKS = {}
def m(f): return al & f
from PIL import ImageDraw
def poly(pts):
    im = Image.new('L', (W, H), 0); ImageDraw.Draw(im).polygon(pts, fill=255); return al & (np.array(im) > 0)
def tube(pts, rad):
    im = Image.new('L', (W, H), 0); d = ImageDraw.Draw(im)
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        n = int(max(abs(x1 - x0), abs(y1 - y0))) + 1
        for i in range(n + 1):
            cx = x0 + (x1 - x0) * i / n; cy = y0 + (y1 - y0) * i / n; d.ellipse([cx - rad, cy - rad, cx + rad, cy + rad], fill=255)
    return al & (np.array(im) > 0)
TUBES = {
 'L0': ([(10, 55), (5, 62), (2, 70), (4, 79), (7, 87), (8, 92)], 4.2),
 'TA': ([(73, 25), (77, 15), (87, 5), (99, 1), (108, 7), (117, 12), (126, 11), (129, 16), (127, 22)], 4.2),
 'TB': ([(94, 38), (102, 30), (112, 27), (122, 30), (127, 37), (129, 47), (125, 56), (119, 62), (119, 69), (125, 70), (129, 66)], 4.2),
 'TC': ([(99, 50), (110, 54), (114, 60), (112, 70), (105, 76), (101, 82), (106, 87), (115, 86), (121, 80)], 4.2),
 'TD': ([(87, 59), (85, 70), (80, 80), (70, 84), (56, 85), (47, 86), (42, 91)], 4.2),
 'FL': ([(55, 46), (64, 52), (71, 62), (72, 71), (70, 77)], 5.0),
 'FR': ([(86, 38), (87, 50), (86, 60)], 4.0)}
PG = {'jaw': [(16, 56), (26, 54), (40, 56), (46, 64), (46, 76), (36, 82), (24, 78), (18, 68)],
 'crest': [(18, 10), (25, 3), (34, 2), (46, 0), (60, 2), (72, 10), (74, 22), (60, 30), (40, 32), (24, 34), (16, 24)]}
EYES = eyepx
taken = np.zeros_like(al)
for nm in ['eyes', 'L0', 'TA', 'TB', 'TC', 'TD', 'FL', 'FR', 'jaw', 'crest']:
    mk = (EYES if nm == 'eyes' else tube(*TUBES[nm]) if nm in TUBES else poly(PG[nm])) & ~taken; MASKS[nm] = mk; taken |= mk
MASKS['body'] = al & ~taken
# anatomy: joint pivots (base coords) and the axis direction (unit vector pointing from joint toward the tip) + length
PIV = {'L0': ((9, 55), (0, 1), 35), 'TA': ((74, 25), (1, -0.4), 70), 'TB': ((95, 37), (1, 0), 45), 'TC': ((99, 50), (1, 1), 40), 'TD': ((87, 59), (-1, 1), 55),
       'FL': ((55, 46), (0.6, 1), 35), 'FR': ((86, 38), (0, 1), 25), 'jaw': ((42, 52), (-1, 0), 30), 'crest': ((44, 30), (0, -1), 28), 'body': ((60, 90), (0, -1), 90), 'eyes': ((46, 36), (0, 1), 1)}
def layer(mk):
    a = np.zeros((H, W, 4), np.uint8); a[mk] = BASE[mk]; return a
PART = {k: layer(v) for k, v in MASKS.items()}
# body: inpaint the stumps under each attached part (darkened nearest body colour) so that moving a part never opens a hole
bodym = MASKS['body']; idx = ndi.distance_transform_edt(~bodym, return_indices=True)
d = ndi.distance_transform_edt(~bodym)
INTERNAL = MASKS['crest'] | MASKS['jaw'] | MASKS['FL'] | MASKS['FR'] | MASKS['eyes']
stump = (al & ~bodym & (d <= 4)) | (INTERNAL & ndi.binary_erosion(al, iterations=4))
fill = PART['body'].copy()
iy, ix = idx[1][0], idx[1][1]
for (y, x) in zip(*np.where(stump)):
    c = BASE[iy[y, x], ix[y, x]].copy(); c[:3] = (c[:3] * 0.5).astype(np.uint8); fill[y, x] = c
PART['body'] = fill
# eye lids: dark flesh colour sampled beside the eyes
LID = np.array([54, 12, 20, 255], np.uint8)
def warp(part, dx, dy, ang, name, extra=(0, 0)):
    """translate + bend: a part pixel at distance t (0..1) along the limb axis is rotated about the joint by ang*t degrees (nearest-neighbour, no scaling)"""
    (px, py), (ax, ay), ln = PIV[name]; n = math.hypot(ax, ay); ax, ay = ax / n, ay / n
    out = np.zeros((CH, CW, 4), np.uint8); src = part
    ys, xs = np.mgrid[0:CH, 0:CW]
    vx = xs - OX - dx - px; vy = ys - OY - dy - py
    if ang:
        t = np.clip((vx * ax + vy * ay) / ln, 0, 1); th = -np.deg2rad(ang) * t
        c, s = np.cos(th), np.sin(th); vx, vy = vx * c - vy * s, vx * s + vy * c
    sx = np.rint(vx + px).astype(int); sy = np.rint(vy + py).astype(int)
    ok = (sx >= 0) & (sx < W) & (sy >= 0) & (sy < H)
    out[ok] = src[sy[ok], sx[ok]]
    if ang:   # close 1-px tears from the nearest-neighbour bend: a hole between opaque left/right or up/down neighbours takes their colour
        a = out[..., 3] > 0; P = np.pad(a, 1); L, R, U, D = P[1:-1, :-2], P[1:-1, 2:], P[:-2, 1:-1], P[2:, 1:-1]
        hole = ~a & ((L & R) | (U & D)); PO = np.pad(out, ((1, 1), (1, 1), (0, 0)))
        for (yy_, xx_) in zip(*np.where(hole)):
            out[yy_, xx_] = PO[yy_ + 1, xx_] if U[yy_, xx_] else PO[yy_ + 1, xx_ + 2] if R[yy_, xx_] else PO[yy_ + 1, xx_]
    return out
ORDER = ['TA', 'TB', 'TC', 'TD', 'body', 'FR', 'FL', 'L0', 'jaw', 'crest', 'eyes']
HEAD = ('jaw', 'crest', 'eyes')
def compose(pose, blink=0):
    """pose: {'root': (dx,dy,lean), part: (dx,dy,ang)}; parts inherit the root offset; head parts inherit the 'head' pose; lean shifts parts by height"""
    cv = np.zeros((CH, CW, 4), np.uint8)
    rx, ry, lean = pose.get('root', (0, 0, 0)); hd = pose.get('head', (0, 0, 0))
    for nm in ORDER:
        dx, dy, ang = pose.get(nm, (0, 0, 0))
        cyp = PIV[nm][0][1]; k = max(0.0, (90 - cyp) / 90)
        ox_ = dx + rx + lean * k; oy_ = dy + ry
        if nm in HEAD: ox_ += hd[0]; oy_ += hd[1]; ang += hd[2] if nm != 'eyes' else 0
        part = PART[nm]
        if nm == 'eyes' and blink:
            part = part.copy(); mk = part[..., 3] > 0
            if blink == 1: mk2 = mk.copy(); mk2[:, :] = False; rows = np.where(mk.any(1))[0]; mid = rows[len(rows) // 2]; part[mk & (np.arange(H)[:, None] != mid)] = LID
            else: part[mk] = LID
        lay = warp(part, int(round(ox_)), int(round(oy_)), ang, nm)
        mk = lay[..., 3] > 0; cv[mk] = lay[mk]
    cv[..., 3] = np.where(cv[..., 3] > 0, 255, 0)
    return cv
