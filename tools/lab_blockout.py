"""Rough layout guide for the PixelLab lab repaint: v1 composite + story props (jars shelf, cage, banner, cables, blood). Not shipped."""
from PIL import Image, ImageDraw
S = 'C:/Users/Themo/AppData/Local/Temp/claude/182bfd317919c161/6faa14f3-f5b6-4136-95fc-37a5c695303d/scratchpad/'
im = Image.open('assets/source/pixellab/env/lab_blockout_v1.png').convert('RGBA'); d = ImageDraw.Draw(im)
# wall shelf with jars (top-left over analyzer), steel cage (top-right), banner (centre top between lamps)
d.rectangle((6, 52, 92, 56), fill=(70, 60, 56)); [d.rectangle((10 + i * 16, 36, 20 + i * 16, 52), fill=(60, 140, 90), outline=(30, 60, 40)) for i in range(5)]
d.rectangle((300, 30, 400, 96), outline=(90, 84, 84), width=2); [d.line((300 + i * 12, 30, 300 + i * 12, 96), fill=(80, 76, 76)) for i in range(1, 8)]; d.rectangle((412, 44, 448, 100), fill=(120, 24, 28))
# cables from machines up to ceiling and to the tank
for x in (30, 118, 330): d.line((x, 84, x, 0), fill=(40, 40, 46), width=2)
d.line((90, 130, 146, 120), fill=(50, 20, 24), width=2); d.line((292, 140, 335, 130), fill=(50, 20, 24), width=2)
# blood and spill on the floor
for x, y, w in ((60, 236, 30), (200, 244, 40), (400, 232, 24)): d.ellipse((x, y, x + w, y + 6), fill=(110, 20, 24))
im.save(S + 'blk2.png'); im.crop((0, 0, 400, 268)).save(S + 'blk2_L.png'); im.crop((80, 0, 480, 268)).save(S + 'blk2_R.png')
