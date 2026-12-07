# Cuts assets/source/art_sheet.png (5 x 4 cells on magenta) into the ability icons, cargo item icons and harvest bodies. usage: python tools/build_art_sheet.py
from PIL import Image
im = Image.open('assets/source/art_sheet.png').convert('RGBA'); W, H = im.size
px = im.load()
for y in range(H):
    for x in range(W):
        r, g, b, a = px[x, y]
        if r > 150 and b > 150 and g < 90 and abs(r - b) < 80: px[x, y] = (0, 0, 0, 0)
def cell(i):
    c, r = i % 5, i // 5; Y = (0, 264, 516, 752, H)      # the rows as drawn: the bodies of the last row start a little above the quarter line
    s = im.crop((c * W // 5, Y[r], (c + 1) * W // 5, Y[r + 1])); return s.crop(s.getbbox())
def fit(s, w, h):
    k = min(w / s.width, h / s.height); t = s.resize((max(1, round(s.width * k)), max(1, round(s.height * k))), Image.BOX)
    a = t.getchannel('A').point(lambda v: 255 if v >= 128 else 0); t = t.convert('RGB').quantize(64, method=Image.MEDIANCUT, dither=Image.Dither.NONE).convert('RGBA'); t.putalpha(a); return t
def sheet(ids, w, h, name):
    out = Image.new('RGBA', (w * len(ids), h))
    for n, i in enumerate(ids):
        t = fit(cell(i), w, h); out.alpha_composite(t, (n * w + (w - t.width) // 2, h - t.height if name == 'harvest_bodies' else (h - t.height) // 2))
    out.save('assets/ui/%s.png' % name); print(name, out.size)
sheet(range(10), 28, 28, 'abilities')          # bite lash guard slam breaker fortress dash rend phantom apex
sheet(range(10, 16), 32, 32, 'cargo_items')    # biomass muscle bone neural sample scrap (inventory squares)
sheet(range(10, 16), 20, 20, 'cargo_world')    # the same, lying on the floor after being dropped
sheet(range(10, 16), 11, 11, 'cargo_hud')      # the same, next to the counts
sheet(range(16, 20), 40, 30, 'harvest_bodies') # muscle full, muscle empty, bone full, bone empty (smaller than the drone)
