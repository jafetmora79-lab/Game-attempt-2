"""PixelLab relay and battery frames (tools/pl_anim.py) -> assets/expedition/props.png.
Row 0 (80x80 cells): relay off, four frames of the lever being thrown, then running (green lamp). Row 1 (64x64 cells): the battery cell's eight idle frames.
The numbers here must match PROPS in src/expedition_ui.js. The generated frames are larger than the drone, so they are shrunk to prop size here."""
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
def shrink(a, size):
    """downscale with hard edges, keeping a dark outline"""
    im = Image.fromarray(a, 'RGBA').resize((size, size), Image.LANCZOS)
    b = np.array(im)
    on = b[:, :, 3] > 120
    p = np.pad(on, 1)
    edge = on & ~(p[:-2, 1:-1] & p[2:, 1:-1] & p[1:-1, :-2] & p[1:-1, 2:])
    b[edge, :3] = (b[edge, :3] * 0.45).astype(np.uint8)
    b[:, :, 3] = np.where(on, 255, 0)
    return Image.fromarray(b, 'RGBA')


R, C = 50, 36      # relay and battery cell sizes in screen px (the drone is 72 x 70)
sheet = Image.new('RGBA', (R * 8, R + C), (0, 0, 0, 0))
for i, a in enumerate(relay): sheet.paste(shrink(a, R), (i * R, 0))
for i, a in enumerate(cells): sheet.paste(shrink(a, C), (i * C, R))
sheet.save('assets/expedition/props.png', optimize=True)
print('lamp', lamp, sheet.size)
