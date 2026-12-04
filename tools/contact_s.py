"""Contact sheet of skeleton frames. python tools/contact_s.py <form> <out.png> <anim> [anim...]  (one row per animation, 3x)"""
import sys, glob
from PIL import Image
n, out = sys.argv[1], sys.argv[2]; rows = []
for a in sys.argv[3:]:
    fs = sorted(glob.glob(f'assets/source/pixellab/form{n}s/{a}_[0-9]*.png'), key=lambda p: int(p.rsplit('_', 1)[1][:-4])); rows.append([Image.open(f).convert('RGBA') for f in fs])
W = max(sum(i.width for i in r) for r in rows); H = sum(r[0].height for r in rows); c = Image.new('RGBA', (W, H), (50, 50, 60, 255)); y = 0
for r in rows:
    x = 0
    for im in r: c.alpha_composite(im, (x, y)); x += im.width
    y += r[0].height
k = 2 if W > 1400 else 3; c = c.resize((c.width * k, c.height * k), Image.NEAREST); c.save(out); print(c.size)
