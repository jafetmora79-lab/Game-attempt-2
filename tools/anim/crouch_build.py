"""Crouch and low-block sheets for SPECIMEN 007 stages I-V, built from each form's own idle frame so size and colour can never drift.
The body drops toward the floor, the legs fold (the lower part of the sprite is compressed) and spread a little, the feet stay on the ground line. usage: python tools/anim/crouch_build.py"""
import re
import numpy as np
from PIL import Image
LEG, DROP, SPREAD = 0.42, 0.22, 0.14          # share of the height that is leg, how far the body sinks, how much the feet splay
def info(n):
    s = open('data/forms.js', encoding='utf8').read(); i = s.index('"dir": "assets/sprites/%s/"' % n)
    c = re.search(r'"cell":\s*\[\s*(\d+),\s*(\d+)', s[i:]); return int(c.group(1)), int(c.group(2))
def pose(a, amount, shift=0, legs=LEG, sink=DROP):
    ys, xs = np.nonzero(a[:, :, 3] > 128); ground, top = ys.max(), ys.min(); h = ground - top + 1; cx = (xs.min() + xs.max()) / 2
    leg = max(4, round(h * legs)); drop = round(h * sink * amount); split = ground - leg; new_split = split + drop
    out = np.zeros_like(a); H, W = a.shape[:2]
    for y in range(H):
        sy = y - drop if y <= new_split else split + (y - new_split) * (ground - split) / max(1, ground - new_split)
        sy = int(round(sy))
        if sy < 0 or sy >= H or y > ground: continue
        t = min(1.0, max(0.0, (y - (new_split - leg * 0.5)) / (leg * 0.8))); k = 1 + SPREAD * amount * t
        for x in range(W):
            sx = int(round(cx + (x - shift - cx) / k))
            if 0 <= sx < W: out[y, x] = a[sy, sx]
    return out
def main():
    for n in ('stage1', 'stage2', 'stage3', 'stage4', 'stage5'):
        cw, ch = info(n); idle = np.array(Image.open('assets/sprites/%s/idle.png' % n).convert('RGBA'))[:, :cw]
        legs, sink = (0.24, 0.13) if n == 'stage1' else (LEG, DROP)      # stage I is a blob with stubs: less to fold, and its eye stays open
        for name, amounts, shift in (('crouch', (0.45, 0.85, 1.0), 0), ('lowblock', (0.8, 1.0, 1.0), 2)):      # these forms face left in the sheet: +x is backwards
            count = Image.open('assets/sprites/%s/%s.png' % (n, name)).width // cw
            sheet = np.concatenate([pose(idle, amounts[min(i, len(amounts) - 1)], shift if i else shift // 2, legs, sink) for i in range(count)], axis=1)
            Image.fromarray(sheet).save('assets/sprites/%s/%s.png' % (n, name))
        print(n, 'ok')
if __name__ == '__main__': main()
