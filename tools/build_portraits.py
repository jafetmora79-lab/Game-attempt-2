"""Rebuilds the 32x32 HUD / card portraits from the sprite art: a centred 64x64 window on the head, box-filtered 2:1, palette-snapped so the pixels stay hard.
Windows are the top-left corner of the 64x64 crop in the idle frame 0 (measured by eye on a 4x grid). Run: python -m tools.build_portraits"""
from PIL import Image
import re
W = {'leech': ('assets/sprites/leech/idle.png', (168, 104), (98, 29)),
     'butcher': ('assets/sprites/butcher/idle.png', None, (140, 36)),
     'specimen007': ('assets/sprites/specimen007/idle.png', (263, 145), (72, 48))}
BG = (27, 14, 16, 255)
def cell(name):
    s = open('data/%s.js' % name, encoding='utf8').read(); m = re.search(r"cell: \[(\d+), (\d+)\]", s); return int(m.group(1)), int(m.group(2))
for n, (p, c, (x, y)) in W.items():
    c = c or cell(n); f = Image.open(p).convert('RGBA').crop((0, 0, c[0], c[1]))
    pad = Image.new('RGBA', (c[0] + 128, c[1] + 128), (0, 0, 0, 0)); pad.alpha_composite(f, (64, 64)); crop = pad.crop((x + 64, y + 64, x + 128, y + 128))
    bg = Image.new('RGBA', (64, 64), BG); bg.alpha_composite(crop)
    small = bg.convert('RGB').resize((32, 32), Image.BOX).quantize(24, dither=Image.NONE).convert('RGBA')
    small.save('assets/ui/portrait_%s.png' % n); print(n, 'ok')
