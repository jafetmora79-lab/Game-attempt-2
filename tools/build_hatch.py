# The intro's hatching specimen: assets/source/specimen_hatch_sheet.webp (12 x 5 frames on magenta) -> assets/cine/specimen_hatch.webp
# Frames are twice the lab sprite's density (the intro shows the lab at 2x), 125 x 100 per cell, same grid as the source. usage: python tools/build_hatch.py
from PIL import Image
src = Image.open('assets/source/specimen_hatch_sheet.webp').convert('RGBA'); W, H = src.size; px = src.load()
for y in range(H):
    for x in range(W):
        r, g, b, a = px[x, y]
        if r > 150 and b > 110 and b > g + 60: px[x, y] = (0, 0, 0, 0)      # the magenta: the creature's browns never have that much blue
        elif b > g + 28 and b > r * 0.55: px[x, y] = (34, 8, 10, a)         # where it bled into the dark outline: back to the outline colour, not a purple rim
CW, CH = 125, 100
out = Image.new('RGBA', (CW * 12, CH * 5))
pm = src.convert('RGBa')
for r in range(5):
    for c in range(12):
        t = pm.resize((CW, CH), Image.BOX, box=(c * W / 12, r * H / 5, (c + 1) * W / 12, (r + 1) * H / 5)).convert('RGBA'); out.paste(t, (c * CW, r * CH))
alpha = out.getchannel('A').point(lambda v: 255 if v >= 128 else 0)
out = out.convert('RGB').quantize(48, method=Image.MEDIANCUT, dither=Image.Dither.NONE).convert('RGB'); out.putalpha(alpha)
clear = Image.new('RGBA', out.size); clear.paste(out, (0, 0), alpha); clear.save('assets/cine/specimen_hatch.webp', lossless=True, method=6)
print(clear.size, 'frame 0', clear.crop((0, 0, CW, CH)).getbbox(), 'frame 36', clear.crop((0, 300, CW, 400)).getbbox())
