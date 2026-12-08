"""Assemble the eight Stage II mid-attack review frames from three generated pose sheets.

The generated images are source art. This writes a candidate sheet and review image;
the live sprite stays unchanged until the rest of Stage II matches it.
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import label, find_objects

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / 'assets/source'
SHEETS = [
    SRC / 'stage2_attack_windup_generated.png',
    SRC / 'stage2_attack_contact_generated.png',
    SRC / 'stage2_attack_recovery_generated.png',
]
CELL = (155, 98)
ANCHOR = (90, 79)
SCALE = 0.155


def poses(path):
    data = np.asarray(Image.open(path).convert('RGBA'))
    opaque = data[:, :, 3] > 220
    counts = opaque.sum(axis=0)
    runs, start = [], None
    for x, n in enumerate(counts):
        if n > 3 and start is None:
            start = x
        elif n <= 3 and start is not None:
            if x - start > 100:
                runs.append((start, x))
            start = None
    assert len(runs) == 3, (path, runs)
    result = []
    for left, right in runs:
        piece = data[:, left:right].copy()
        r, g, b, a = [piece[:, :, i].astype(np.int16) for i in range(4)]
        cream = (a > 220) & (r > 160) & (g > 120) & (b > 100)
        labs, _ = label(cream)
        eyes = []
        for i, sl in enumerate(find_objects(labs), 1):
            if sl is None:
                continue
            sy, sx = sl
            w, h = sx.stop - sx.start, sy.stop - sy.start
            cy = (sy.start + sy.stop) / 2
            area = int((labs[sl] == i).sum())
            if 35 <= w <= 100 and 35 <= h <= 100 and 320 < cy < 460 and area > 700:
                eyes.append((area, (sx.start + sx.stop) / 2))
        assert eyes, (path, left, right)
        eye_x = max(eyes)[1]
        piece[piece[:, :, 3] < 128] = 0
        piece[:, :, 3] = np.where(piece[:, :, 3] > 0, 255, 0).astype(np.uint8)
        ys, xs = np.where(piece[:, :, 3] > 0)
        y0, y1 = int(ys.min()), int(ys.max()) + 1
        x0, x1 = int(xs.min()), int(xs.max()) + 1
        sprite = Image.fromarray(piece[y0:y1, x0:x1]).resize(
            (round((x1 - x0) * SCALE), round((y1 - y0) * SCALE)), Image.Resampling.NEAREST
        )
        result.append((sprite, (eye_x - x0) * SCALE))
    return result


windup, contact, recovery = map(poses, SHEETS)
# The existing attack data has eight frames and active frames 2-3.
sequence = [windup[0], windup[1], windup[2], contact[1], recovery[0], recovery[1], recovery[2], contact[2]]
offsets = [0, -2, -8, -10, -8, -3, 0, 0]
sheet = Image.new('RGBA', (CELL[0] * 8, CELL[1]))
review = Image.new('RGB', (CELL[0] * 8, CELL[1] + 14), (21, 13, 18))
draw = ImageDraw.Draw(review)
loop = []
for i, ((sprite, eye_x), dx) in enumerate(zip(sequence, offsets)):
    frame = Image.new('RGBA', CELL)
    x = round(ANCHOR[0] - eye_x + dx)
    y = ANCHOR[1] - sprite.height
    frame.alpha_composite(sprite, (x, y))
    sheet.alpha_composite(frame, (i * CELL[0], 0))
    review.paste(frame, (i * CELL[0], 0), frame)
    draw.text((i * CELL[0] + 4, CELL[1] + 1), str(i) + (' HIT' if i in (2, 3) else ''), fill=(222, 195, 150))
    bg = Image.new('RGBA', CELL, (21, 13, 18, 255))
    bg.alpha_composite(frame)
    loop.append(bg.convert('RGB').resize((CELL[0] * 3, CELL[1] * 3), Image.Resampling.NEAREST))

out = SRC / 'stage2_mid_attack_candidate.png'
sheet.save(out)
review.resize((review.width * 2, review.height * 2), Image.Resampling.NEAREST).save(ROOT / 'docs/stage2_mid_attack_review.png')
loop[0].save(ROOT / 'docs/stage2_mid_attack_preview.gif', save_all=True, append_images=loop[1:],
             duration=[70, 70, 55, 65, 65, 70, 75, 90], loop=0)
print(out, sheet.size)
