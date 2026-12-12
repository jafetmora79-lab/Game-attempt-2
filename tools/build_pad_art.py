# Controller art for the controls page, from the owner's ChatGPT images, reduced to game size.
# The PlayStation image came with Nintendo lettering, so its labels are repainted here. Canvases are not cropped, so the button positions in src/gamepad.js stay true.
import sys
from PIL import Image, ImageDraw, ImageFont
CREAM, INK = (245, 232, 208, 255), (14, 7, 8, 255)

def patch(im, box):      # refill a label box from the clean surface at its two ends, row by row
    x0, y0, x1, y1 = box; px = im.load()
    for y in range(y0, y1):
        a, b = px[x0, y], px[x1, y]
        for x in range(x0, x1 + 1):
            t = (x - x0) / (x1 - x0); px[x, y] = tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(4))

def playstation(im):
    d = ImageDraw.Draw(im); font = ImageFont.truetype('arialbd.ttf', 62); big = ImageFont.truetype('arialbd.ttf', 84)
    for cx, cy, kind in [(1178, 562, 'cross'), (1265, 473, 'circle'), (1086, 470, 'square'), (1174, 377, 'triangle')]:
        fill = im.getpixel((cx - 36, cy)); d.ellipse((cx - 34, cy - 36, cx + 34, cy + 36), fill=fill)
        if kind == 'cross':
            d.line((cx - 22, cy - 22, cx + 22, cy + 22), fill=(122, 168, 255, 255), width=15); d.line((cx - 22, cy + 22, cx + 22, cy - 22), fill=(122, 168, 255, 255), width=15)
        if kind == 'circle': d.ellipse((cx - 26, cy - 26, cx + 26, cy + 26), outline=(255, 110, 110, 255), width=13)
        if kind == 'square': d.rectangle((cx - 23, cy - 23, cx + 23, cy + 23), outline=(240, 154, 208, 255), width=13)
        if kind == 'triangle': d.line([(cx, cy - 27), (cx + 27, cy + 20), (cx - 27, cy + 20), (cx, cy - 27), (cx + 13, cy - 5)], fill=(110, 232, 176, 255), width=13, joint='curve')
    for box, text, c in [((368, 208, 438, 262), 'L1', (403, 236)), ((1098, 208, 1168, 262), 'R1', (1133, 236))]:
        patch(im, box); d.text(c, text, font=font, fill=CREAM, anchor='mm')
    for box, text, c in [((430, 45, 545, 125), 'L2', (483, 84)), ((992, 45, 1112, 125), 'R2', (1053, 84))]:
        d.rectangle(box, fill=(0, 0, 0, 0)); d.text(c, text, font=big, fill=CREAM, anchor='mm', stroke_width=10, stroke_fill=INK)
    for cx in (524, 1008):      # share and options: plain ticks instead of minus and plus
        patch(im, (cx - 32, 366, cx + 32, 414))
        for dy in (-12, 0, 12): d.rectangle((cx - 18, 389 + dy - 3, cx + 18, 389 + dy + 3), fill=CREAM)

sheet = []
for name in ('xbox', 'ps', 'switch'):
    im = Image.open('assets/source/pad_%s_owner.webp' % name).convert('RGBA'); W, H = im.size
    assert (W, H) == (1536, 1024) and im.getpixel((0, 0))[3] == 0, (name, W, H, im.getpixel((0, 0)))
    if name == 'ps': playstation(im)
    w = 200; h = round(H * w / W)
    s = im.convert('RGBa').resize((w, h), Image.LANCZOS).convert('RGBA')
    s.putalpha(s.getchannel('A').point(lambda v: 255 if v > 127 else 0))
    s.save('assets/ui/pad_%s.png' % name); sheet.append(s)
out = Image.new('RGBA', (600, 133), (34, 22, 24, 255))
for i, s in enumerate(sheet): out.alpha_composite(s, (i * 200, 0))
out.resize((1800, 399), Image.NEAREST).save(sys.argv[1])
