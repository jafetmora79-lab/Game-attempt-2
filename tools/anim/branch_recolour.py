"""Bring the Juggernaut and Nightmare forms into the Devourer's colours: same hue and darkness as the Devourer of the same stage, same dark outline.
Only colours change; shapes, frames and timing are untouched. python tools/anim/branch_recolour.py   (run from the repo root)
The originals are read from git (ORIGINAL), so running it again never darkens twice.
Run branch_moves.py after this: this script writes the OLD rigged poses back, recoloured."""
import io
import subprocess
import numpy as np
from PIL import Image

ORIGINAL = 'be93aab'      # last commit with the untouched branch art
REF = {3: ('stage3', 199, 132), 4: ('stage4', 204, 116), 5: ('stage5', 239, 139), 6: ('specimen007', 263, 145)}
LIFT = {3: 1.45, 4: 1.45, 5: 1.45, 6: 1.0}      # III-V sit a little above the Devourer's mean (the branch art turns black at 1.0); VI's Devourer is already bright


def original(path):
    return Image.open(io.BytesIO(subprocess.check_output(['git', 'show', ORIGINAL + ':' + path]))).convert('RGBA')


def erode(m):
    m = np.pad(m, 1)
    return m[1:-1, 1:-1] & m[:-2, 1:-1] & m[2:, 1:-1] & m[1:-1, :-2] & m[1:-1, 2:]


def gammas(pixels, target):
    """a gamma per channel brings the mean down to the target while the highlights stay bright"""
    out = []
    for c in range(3):
        lo, hi = 0.5, 4.0
        for _ in range(30):
            g = (lo + hi) / 2
            if (pixels[:, c] ** g).mean() * 255 > target[c]:
                lo = g
            else:
                hi = g
        out.append(g)
    return np.array(out)


def main():
    for stage, (ref, rw, rh) in REF.items():
        r = np.array(Image.open('assets/sprites/%s/idle.png' % ref).convert('RGBA').crop((0, 0, rw, rh)))
        ink = r[r[..., 3] > 128][:, :3].astype(float)
        palette = Image.fromarray(ink.astype(np.uint8)[None], 'RGB').quantize(255, method=Image.MEDIANCUT, dither=Image.NONE)
        outline = ink[ink.sum(1) <= np.percentile(ink.sum(1), 8)].mean(0)
        for branch in ('jug', 'nm'):
            d = 'assets/sprites/%s%d/' % (branch, stage)
            idle = np.array(original(d + 'idle.png'))
            g = gammas(idle[idle[..., 3] > 128][:, :3].astype(float) / 255, ink.mean(0) * LIFT[stage])      # one curve for the whole form
            names = subprocess.check_output(['git', 'ls-tree', '--name-only', ORIGINAL, d], text=True).split()
            cell = cell_width(branch, stage)
            for path in names:
                a = np.array(original(path))
                mask = a[..., 3] > 128
                rgb = ((a[..., :3] / 255.0) ** g * 255).astype(np.uint8)
                out = np.array(Image.fromarray(rgb, 'RGB').quantize(palette=palette, dither=Image.NONE).convert('RGBA'))
                out[..., 3] = np.where(mask, 255, 0)
                for x in range(0, a.shape[1], cell):
                    m = mask[:, x:x + cell]
                    out[:, x:x + cell][m & ~erode(m), :3] = outline
                Image.fromarray(out, 'RGBA').save(path, optimize=True)
            print(branch, stage, len(names), 'sheets, gamma', g.round(2).tolist())


def cell_width(branch, stage):
    code = "global.window=global;global.BTK={creatures:{}};require('./data/lineage_forms.js');console.log(BTK.lineageForms['%s%d'].cell[0])" % (branch, stage)
    return int(subprocess.check_output(['node', '-e', code], text=True))


if __name__ == '__main__':
    main()
