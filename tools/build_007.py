"""Specimen 007 (Stage VI) sheets rebuilt from the reference form (exact_stage6.png) so the final form matches the reference sheet.
Same animation names and frame counts as before (data/creatures.js moves keep working); every frame is derived from the base by pixel-row work
(breathing, stepping bands, lunge lean/shift, squash, stretch) - no generator re-drawing, so no floating pixels or torn limbs. python tools/build_007.py"""
import os, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_sprites as bs, build_form_frames as bf
CELL, AX, AY = (160, 120), 73, 106
def pad(c):
    o = np.zeros((CELL[1], CELL[0], 4), np.uint8); o[:c.shape[0], :c.shape[1]] = c; return o
def pil(a): return Image.fromarray(a, 'RGBA')
def shift_rows(a, dx, lean):
    """whole-body shift dx plus a lean (top moves `lean` more than the feet); screen-left is the creature's front"""
    ys = np.where(a[..., 3].any(1))[0]; top, bot = ys[0], ys[-1]; out = np.zeros_like(a)
    for y in range(a.shape[0]):
        if not a[y, :, 3].any(): continue
        k = (bot - y) / max(1, bot - top); s = int(round(dx + lean * k)); row = a[y]
        if s > 0: out[y, s:] = row[:-s]
        elif s < 0: out[y, :s] = row[-s:]
        else: out[y] = row
    return out
def stretch(a, k):
    """grow taller by repeating k body rows spread through the middle (feet stay planted)"""
    if k <= 0: return a
    ys = np.where(a[..., 3].any(1))[0]; top, bot = ys[0], ys[-1]; rows = list(range(top, bot + 1)); dup = set(np.linspace(top + (bot - top) * 0.25, top + (bot - top) * 0.7, k).astype(int))
    seq = []
    for y in rows:
        seq.append(y)
        if y in dup: seq.append(y)
    out = np.zeros_like(a); seq = seq[-(bot - top + 1 + k):]; n = len(seq)
    for i, y in enumerate(seq): out[bot - n + 1 + i] = a[y]
    return out
def squash(im, k): return bs.rowdrop(im, k) if k > 0 else im
def make():
    a = bf.base(6); I0a = pad(bf.canvas(a)); I0 = pil(I0a); h = bf.base(6).shape[0]
    Wk = [pad(bf.canvas(w)) for w in bf.walk_frames(6, a, 8)]
    frm = lambda dx=0, lean=0, sq=0, st=0: pil(shift_rows(stretch(np.asarray(squash(I0, sq)).copy() if sq else stretch(I0a, st).copy() if False else np.asarray(squash(I0, sq)).copy(), st), dx, lean))
    S = {}
    S['idle'] = bs.breathe(I0, 16, max(1.5, 0.045 * h), 0.9, AY - 1)
    S['victory'] = bs.breathe(I0, 16, max(2.2, 0.075 * h), 1.4, AY - 1)
    S['walk'] = [pil(w) for w in Wk]
    atk = [(0, 0, 0), (3, 3, 3), (4, 4, 5), (-3, -4, 2), (-10, -9, 0), (-13, -11, 0), (-10, -8, 0), (-5, -4, 2), (0, 0, 0)]
    S['attack'] = [frm(dx, ln, sq) for dx, ln, sq in atk]
    hi = [(0, 0, 0, 0), (2, 2, 2, 0), (0, 0, 0, 2), (-4, -4, 0, 4), (-8, -8, 0, 7), (-10, -10, 0, 8), (-11, -10, 0, 8), (-8, -6, 0, 5), (-2, -2, 0, 2)]
    S['high'] = [frm(dx, ln, sq, st) for dx, ln, sq, st in hi]
    lo = [(0, 0, 0), (3, 2, 4), (5, 3, 8), (-2, -3, 12), (-8, -5, 14), (-12, -6, 18), (-14, -6, 20), (-8, -3, 14), (0, 0, 6)]
    S['low'] = [frm(dx, ln, sq) for dx, ln, sq in lo]
    sp1 = [(0, 0, 0), (3, 3, 3), (5, 5, 6), (2, 2, 3), (-6, -6, 0), (-13, -11, 0), (-17, -13, 0), (-17, -12, 0), (-8, -6, 2)]
    S['special1'] = [frm(dx, ln, sq) for dx, ln, sq in sp1]
    S['special2'] = [frm(dx, ln, 0, st) for (dx, ln, _, st) in [(0, 0, 0, 0), (2, 2, 0, 1), (3, 3, 0, 3), (-2, -3, 0, 6), (-6, -7, 0, 6), (-8, -9, 0, 8), (-9, -9, 0, 8), (-6, -6, 0, 6), (-1, -1, 0, 2)]]
    S['block'] = [frm(1, 1, 3), frm(2, 2, 6), frm(2, 2, 8), frm(2, 2, 8)]; S['lowblock'] = [frm(1, 1, 14), frm(2, 2, 22), frm(2, 2, 26), frm(2, 2, 26)]
    S['crouch'] = [frm(0, 0, 4), frm(0, 0, 10), frm(0, 0, 16), frm(0, 0, 20)]
    S['jump'] = [frm(0, 0, 8), frm(0, 0, 4), pil(Wk[3]), pil(Wk[3]), pil(Wk[3]), frm(0, 0, 4), frm(0, 0, 8)]
    S['hit'] = [frm(5, 3, 3), frm(8, 5, 6), frm(6, 3, 4), frm(3, 2, 2), frm(1, 0, 0)]
    S['guardbreak'] = [frm(4, 2, 6), frm(8, 4, 14), frm(8, 4, 14), frm(4, 2, 6)]
    S['ko'] = [frm(2, 1, 4), frm(4, 2, 10), frm(6, 3, 18), frm(8, 4, 24), frm(10, 4, 30), frm(11, 4, 34), frm(12, 4, 36), frm(12, 4, 36), frm(12, 4, 36)]
    return S
if __name__ == '__main__':
    S = make(); d = 'assets/sprites/specimen007/'
    for k, fr in S.items():
        fr = [pil(np.asarray(bf.tidy(np.asarray(f).copy()))) for f in fr]
        sh = Image.new('RGBA', (CELL[0] * len(fr), CELL[1]), (0, 0, 0, 0))
        for i, f in enumerate(fr): sh.paste(f, (i * CELL[0], 0))
        sh.save(d + k + '.png'); print(k, len(fr))
    Image.fromarray(bf.base(6)).save(d + 'base.png')
