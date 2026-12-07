"""The Leech's high bite, low lash, lunge, blocks, hit, guard break, crouch and jump, built from the artist's own WHOLE frames
(idle, bite, knockout, victory). Nothing is cut into parts: a frame is only shown as drawn, or leaned/shifted as one piece.
These replace the rigged versions from tools/anim/leech.py, which tore the mouth and legs. python tools/anim/leech_poses.py   (run from the repo root)"""
import numpy as np
from PIL import Image

CW, CH = 200, 104
OUT = 'assets/sprites/leech/'


def frames(name):
    s = Image.open(OUT + name + '.png').convert('RGBA')
    return [s.crop((i * CW, 0, i * CW + CW, CH)) for i in range(s.width // CW)]


IDLE, BITE, KO, WIN = frames('idle'), frames('attack'), frames('ko'), frames('victory')
STAND = IDLE[0]
GROUND = STAND.getbbox()[3] - 1


def lunge(base, dx):
    """the whole body drives forward (dx > 0) or rocks back (dx < 0): part step, part lean over the planted feet"""
    a = np.array(base)
    full, still = GROUND - 34, GROUND - 4
    f = np.zeros_like(a)
    step = int(round(dx * 0.45))
    for y in range(CH):
        t = min(1, max(0, (still - y) / (still - full)))
        f[y] = np.roll(a[y], step + int(round(dx * 0.55 * t)), axis=0)
    return Image.fromarray(f, 'RGBA')


def sink(base, dy):
    """a small settle onto the feet before a spring"""
    a = np.array(base)
    full, still = GROUND - 28, GROUND - 8
    f = np.zeros_like(a)
    for y in range(CH):
        t = min(1, max(0, (still - y) / (still - full)))
        m = a[y, :, 3] > 0
        f[min(CH - 1, y + int(round(dy * t)))][m] = a[y][m]
    return Image.fromarray(f, 'RGBA')


def strip(name, cells):
    im = Image.new('RGBA', (CW * len(cells), CH))
    for i, c in enumerate(cells):
        im.paste(c, (i * CW, 0))
    im.save(OUT + name + '.png', optimize=True)


# frame counts match data/creatures.js
strip('high', [sink(STAND, 4), BITE[2], BITE[3], lunge(BITE[3], 6), lunge(BITE[4], 9), BITE[5], BITE[7]])             # 3-4 the leaping snap
strip('low', [STAND, KO[2], KO[3], lunge(KO[3], -6), lunge(KO[4], 10), lunge(KO[5], 16), lunge(KO[5], 12), lunge(KO[3], 5), KO[2]])   # 4-6 along the floor
strip('special1', [KO[2], lunge(KO[3], -8), lunge(BITE[2], 6), lunge(BITE[3], 14), lunge(BITE[4], 14), lunge(BITE[5], 7), BITE[7]])  # 3-4 contact
strip('block', [KO[2], KO[3], KO[3], KO[3]])
strip('lowblock', [KO[3], KO[4], KO[4], KO[4]])
strip('crouch', [KO[2], KO[3], KO[4]])
strip('hit', [lunge(BITE[2], -8), lunge(BITE[3], -11), lunge(BITE[2], -7), lunge(STAND, -3), STAND])
strip('guardbreak', [lunge(WIN[4], -6), lunge(WIN[8], -10), lunge(WIN[8], -8), WIN[4]])
strip('jump', [sink(STAND, 5), BITE[2], BITE[3], BITE[3], BITE[2], sink(STAND, 3)])
print('done')
