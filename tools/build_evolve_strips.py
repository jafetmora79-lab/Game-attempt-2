"""The evolution strips (assets/sprites/evolve1_2..5_6.png), built from the CURRENT idle frame of each stage, so the tank never shows an
older design. 13 frames: shake and whiten the old form (4), ordered-dither dissolve into the new one (5), settle (4).
Each form sits with its feet anchor at (CX, FEET), the same spot the tank draws the idle creature (src/labui.js chamber, which uses these numbers).
Run again after any change to a stage's idle art:  python tools/build_evolve_strips.py   (from the repo root)"""
import json
import subprocess
import numpy as np
from PIL import Image

CW, CH, CX, FEET, N = 164, 126, 82, 122, 13
BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16.0
JS = """global.window=global; global.BTK={creatures:{}};
require('./data/creatures.js'); require('./data/forms.js'); require('./data/roster.js');
console.log(JSON.stringify(window.BTK.STAGES.slice(1).map(d => ({dir: d.dir, cell: d.cell, anchor: d.anchor}))))"""


def form(d):
    """the stage's idle frame 0 on the strip canvas"""
    (w, h), (ax, ay) = d['cell'], d['anchor']
    f = Image.open(d['dir'] + 'idle.png').convert('RGBA').crop((0, 0, w, h))
    x0, y0, x1, y1 = f.getbbox()
    assert CX + x0 - ax >= 1 and CX + x1 - ax <= CW - 1 and FEET + y0 - ay >= 0 and FEET + y1 - ay <= CH, 'does not fit: ' + d['dir']
    out = Image.new('RGBA', (CW, CH))
    out.paste(f, (CX - ax, FEET - ay))
    return np.array(out)


def tint(a, k, dx=0):
    o = np.roll(a, dx, axis=1)
    m = o[..., 3] > 0
    o[..., :3][m] = (o[..., :3][m] * (1 - k) + np.array([255, 245, 230]) * k).astype(np.uint8)
    return o


def frames(a, b):
    dither = np.tile(BAYER, (CH // 4 + 1, CW // 4 + 1))[:CH, :CW]
    out = [tint(a, k, dx) for k, dx in zip((0.0, 0.2, 0.4, 0.65), (0, 1, -1, 1))]
    for t in range(5):
        p = t / 4.0
        f = np.where((p > dither)[..., None], tint(b, 0.8 - 0.4 * p), tint(a, 0.8))
        f[f[..., 3] == 0] = 0
        out.append(f)
    out += [tint(b, k, dx) for k, dx in zip((0.5, 0.3, 0.15, 0.0), (1, -1, 1, 0))]
    assert len(out) == N
    return out


def main():
    stages = json.loads(subprocess.check_output(['node', '-e', JS], text=True))
    forms = [form(d) for d in stages]
    for n in range(1, len(forms)):
        path = 'assets/sprites/evolve%d_%d.png' % (n, n + 1)
        Image.fromarray(np.concatenate(frames(forms[n - 1], forms[n]), axis=1), 'RGBA').save(path, optimize=True)
        print(path, (CW * N, CH))


if __name__ == '__main__':
    main()
