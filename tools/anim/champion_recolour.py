"""Champion colouring chosen by the owner (colours only; shapes, frames and timing are untouched).
  B = the Devourer's red palette and outline:        leech, spitter, butcher, vesper, sovereign, ravager
  A = darker with their own colours, dark outline:   bastion, myceliarch
python tools/anim/champion_recolour.py     (run from the repo root)
The untouched art is kept in assets/source/champion_orig/ and is what gets read, so running it again never darkens twice.
After re-running an importer (butcher_import.py, ravager_import.py, ...) delete that champion's folder there first, then run this."""
import glob
import json
import os
import shutil
import subprocess
import numpy as np
from PIL import Image

MODE = dict(leech='B', spitter='B', butcher='B', vesper='B', sovereign='B', ravager='B', bastion='A', myceliarch='A')
ORIG = 'assets/source/champion_orig/'
LUMA = np.array([.299, .587, .114])

_r = np.array(Image.open('assets/sprites/stage5/idle.png').convert('RGBA').crop((0, 0, 239, 139)))
INK = _r[_r[..., 3] > 128][:, :3].astype(float)      # Devourer V is the colour reference
PALETTE = Image.fromarray(INK.astype(np.uint8)[None], 'RGB').quantize(255, method=Image.MEDIANCUT, dither=Image.NONE)
OUTLINE = INK[INK.sum(1) <= np.percentile(INK.sum(1), 8)].mean(0)
TARGET = INK.mean(0) * 1.45      # the same lift as the Juggernaut and Nightmare forms


def original(path):
    """the untouched copy of an art file (made the first time it is seen)"""
    keep = ORIG + path.replace('assets/', '', 1)
    if not os.path.exists(keep):
        os.makedirs(os.path.dirname(keep), exist_ok=True)
        shutil.copyfile(path, keep)
    return Image.open(keep).convert('RGBA')


def gamma(values, over):
    lo, hi = 0.5, 4.0
    for _ in range(30):
        g = (lo + hi) / 2
        if over(values ** g) > 0:
            lo = g
        else:
            hi = g
    return g


def curve(frame, mode):
    """the darkening curve of a champion, taken from its standing frame and used on all of its art"""
    a = np.array(frame)
    p = a[a[..., 3] > 128][:, :3].astype(float) / 255
    if mode == 'B':
        return np.array([gamma(p[:, c], lambda q: q.mean() * 255 - TARGET[c]) for c in range(3)])
    return max(1.0, gamma(p, lambda q: (q @ LUMA).mean() * 255 - TARGET @ LUMA))


def erode(m):
    m = np.pad(m, 1)
    return m[1:-1, 1:-1] & m[:-2, 1:-1] & m[2:, 1:-1] & m[1:-1, :-2] & m[1:-1, 2:]


def grow(m):
    m = np.pad(m, 1)
    return m[1:-1, 1:-1] | m[:-2, 1:-1] | m[2:, 1:-1] | m[1:-1, :-2] | m[1:-1, 2:] | m[:-2, :-2] | m[2:, 2:] | m[:-2, 2:] | m[2:, :-2]


def recolour(im, g, mode, portrait=False):
    a = np.array(im)
    rgb = (((a[..., :3] / 255.0) ** g) * 255).astype(np.uint8)
    if mode == 'B':
        rgb = np.array(Image.fromarray(rgb, 'RGB').quantize(palette=PALETTE, dither=Image.NONE).convert('RGB'))
    out = np.dstack([rgb, a[..., 3]])
    if portrait:
        back = (a[..., :3] @ LUMA) < 30      # the portrait's dark backdrop stays as it is
        out[back] = a[back]
    else:
        mask = a[..., 3] > 128
        inside = erode(mask)
        edge = mask & ~inside & grow(inside)      # only the rim of solid parts: drops and thin tips keep their colour
        out[edge, :3] = OUTLINE if mode == 'B' else (out[edge, :3] * 0.28).astype(np.uint8)
    return Image.fromarray(out, 'RGBA')


def cells():
    code = ("global.window=global;global.BTK={creatures:{}};for(const f of ['creatures','forms','roster','butcher','spitter','vesper','bastion','ravager','myceliarch','sovereign'])"
            "require('./data/'+f+'.js');console.log(JSON.stringify(Object.fromEntries(Object.entries(BTK.creatures).map(([k,d])=>[k,d.cell]))))")
    return json.loads(subprocess.check_output(['node', '-e', code]))


def main():
    cell = cells()
    for name, mode in MODE.items():
        cw, ch = cell[name]
        stand = original('assets/sprites/%s/idle.png' % name).crop((0, 0, cw, ch))
        g = curve(stand.crop(stand.getbbox()), mode)
        paths = sorted(p.replace(os.sep, '/') for p in glob.glob('assets/sprites/%s/**/*.png' % name, recursive=True))
        for path in paths:
            recolour(original(path), g, mode).save(path, optimize=True)
        portrait = 'assets/ui/portrait_%s.png' % name
        recolour(original(portrait), g, mode, portrait=True).save(portrait, optimize=True)
        print(name, mode, len(paths), 'sheets + portrait')


if __name__ == '__main__':
    main()
