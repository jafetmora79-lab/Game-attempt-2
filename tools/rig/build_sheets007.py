"""Writes the Specimen 007 sheets: rig animations (idle, walk, crouch, attack, high, low, special1, special2) + the remaining old animations re-padded to the wider 200x120 cell.
Also prints visible-contact hitboxes measured from the art. python tools/rig/build_sheets007.py"""
import os, sys, shutil
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import numpy as np
from PIL import Image
import anims007 as A, rig007 as R
import build_form_frames as bf
ROOT = R.ROOT; D = os.path.join(ROOT, 'assets/sprites/specimen007/'); OLD = D + 'old160/'
AX, AY = 113, 106
os.makedirs(OLD, exist_ok=True)
NEW = ['idle', 'walk', 'crouch']      # attacks from the rig are candidates only (docs/rig007/candidates), not approved
CAND = ['attack', 'high', 'low', 'special1', 'special2']
KEEP = CAND + ['jump', 'block', 'lowblock', 'hit', 'guardbreak', 'ko', 'victory']
for k in NEW + KEEP:           # keep the pre-rig 160x120 sheets for the before/after comparison (only the first time)
    if not os.path.exists(OLD + k + '.png') and os.path.exists(D + k + '.png') and Image.open(D + k + '.png').height == 120 and Image.open(D + k + '.png').width % 160 == 0: shutil.copy(D + k + '.png', OLD + k + '.png')
def save(k, frames):
    sh = Image.new('RGBA', (R.CW * len(frames), R.CH), (0, 0, 0, 0))
    for i, f in enumerate(frames): sh.paste(Image.fromarray(np.asarray(bf.tidy(np.asarray(f).copy())), 'RGBA'), (i * R.CW, 0))
    sh.save(D + k + '.png')
os.makedirs(os.path.join(ROOT, 'docs/rig007/candidates'), exist_ok=True)
for k in CAND:
    fr = A.render(k); sh = Image.new('RGBA', (R.CW * len(fr), R.CH), (0, 0, 0, 0))
    for i, f in enumerate(fr): sh.paste(Image.fromarray(f, 'RGBA'), (i * R.CW, 0))
    sh.save(os.path.join(ROOT, 'docs/rig007/candidates/' + k + '.png'))
for k in NEW: save(k, A.render(k)); print('rig', k, len(A.ANIMS[k][0]))
for k in KEEP:                  # re-pad old sheets: content moves +40 px right so the anchor is x=113
    im = Image.open(OLD + k + '.png'); n = im.width // 160; fr = []
    for i in range(n):
        c = np.zeros((R.CH, R.CW, 4), np.uint8); c[:, 40:200] = np.asarray(im.crop((i * 160, 0, i * 160 + 160, 120))); fr.append(c)
    save(k, fr); print('repad', k, n)
def reach(name, parts, frames):
    poses = A.ANIMS[name][0]; out = A.render(name); fx = []
    for f in frames: ys, xs = np.where(out[f][..., 3] > 0); fx.append(AX - xs.min())
    keep = R.ORDER; ys_ = []
    for f in frames:
        R.ORDER = list(parts); cv = R.compose(poses[f]); R.ORDER = keep; yy, xx = np.where(cv[..., 3] > 0); ys_ += [yy.min(), yy.max()]
    front = max(fx); y0, y1 = min(ys_), max(ys_); print(name, 'front reach', front, 'part y', y0 - AY, y1 - AY, '-> box x', front - 34, 'y', y0 - AY - 1, 'w 34 h', y1 - y0 + 2)
for nm, parts, fr in [('attack', ['FL'], [4, 5]), ('high', ['FL', 'FR'], [5, 6]), ('low', ['L0'], [4, 5]), ('special1', ['jaw'], [4, 5, 6]), ('special2', ['TD'], [5, 6])]: reach(nm, parts, fr)
