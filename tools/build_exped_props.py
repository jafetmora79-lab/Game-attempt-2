"""PixelLab relay and battery frames (tools/pl_anim.py) -> assets/expedition/props.png.
Row 0 (80x80 cells): relay off, four frames of the lever being thrown, then running (green lamp). Row 1 (64x64 cells): the battery cell's eight idle frames.
The numbers here must match PROPS in src/expedition_ui.js."""
import numpy as np
from PIL import Image
D = 'assets/source/pixellab/exped/anim/'


def hard(p):
    a = np.array(Image.open(p).convert('RGBA'))
    a[:, :, 3] = np.where(a[:, :, 3] > 110, 255, 0)
    return a


def greenlamp(a, at):
    """the lamp at (x, y) turns green, whatever colour the generator gave it"""
    out = a.copy()
    yy, xx = np.mgrid[0:a.shape[0], 0:a.shape[1]]
    m = ((xx - at[0]) ** 2 + (yy - at[1]) ** 2 <= 16) & (a[:, :, 3] > 0) & (a[:, :, :3].astype(int).sum(2) > 110)
    lum = a[:, :, :3].astype(float).max(2) / 255.0
    out[m, 0] = (90 * lum[m]).astype(np.uint8); out[m, 1] = (255 * lum[m]).astype(np.uint8); out[m, 2] = (120 * lum[m]).astype(np.uint8)
    return out


run = hard(D + 'relay_throw_5.png')
c = run.astype(int)
yy, xx = np.nonzero((c[:, :, 3] > 0) & (c[:, :, 0] > 200) & (c[:, :, 1] > 180) & (c[:, :, 2] < 110) & (np.arange(80)[:, None] < 30))
lamp = (int(round(xx.mean())), int(round(yy.mean())))
relay = [hard(D + 'relay_throw_0.png'), hard(D + 'relay_throw_1.png'), hard(D + 'relay_throw_2.png'), greenlamp(hard(D + 'relay_throw_3.png'), lamp), greenlamp(hard(D + 'relay_throw_4.png'), lamp), greenlamp(run, lamp)]
cells = [hard(D + 'battery_idle_%d.png' % i) for i in range(8)]
sheet = Image.new('RGBA', (80 * 8, 80 + 64), (0, 0, 0, 0))
for i, a in enumerate(relay): sheet.paste(Image.fromarray(a, 'RGBA'), (i * 80, 0))
for i, a in enumerate(cells): sheet.paste(Image.fromarray(a, 'RGBA'), (i * 64, 80))
sheet.save('assets/expedition/props.png', optimize=True)
print('lamp', lamp, sheet.size)
