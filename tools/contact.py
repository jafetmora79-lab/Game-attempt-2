"""Contact sheet of PixelLab frames for review. python tools/contact.py <out.png> <form> <name> [<form> <name> ...]  (rows per animation, 148x112 frames cropped to content)"""
import sys, glob
from PIL import Image
rows = []
for n, name in zip(sys.argv[2::2], sys.argv[3::2]):
    fs = sorted(glob.glob(f'assets/source/pixellab/form{n}/{name}_[0-9].png')); rows.append([Image.open(f).convert('RGBA') for f in fs])
W = max(sum(i.width for i in r) for r in rows); H = sum(r[0].height for r in rows if r)
c = Image.new('RGBA', (W, H), (50, 50, 60, 255)); y = 0
for r in rows:
    x = 0
    for im in r: c.alpha_composite(im, (x, y)); x += im.width
    y += r[0].height if r else 0
c.save(sys.argv[1]); print(c.size)
