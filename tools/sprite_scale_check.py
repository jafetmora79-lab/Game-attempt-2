"""Guards against animations drawn at the wrong size: for every fighter sheet, the body in each animation is compared with that fighter's own idle.
scale = sqrt(ink area / idle ink area), taken as the median over the frames. Poses change the silhouette (a crouch, a collapse, a lunge with effects), so only a clearly different size fails.
usage: python tools/sprite_scale_check.py [-v]"""
import re, sys, glob, os
import numpy as np
from PIL import Image
LO, HI = 0.72, 1.28
def cell_of(name):
    for f in glob.glob('data/*.js'):
        s = open(f, encoding='utf8').read()
        i = s.find('"dir": "assets/sprites/%s/"' % name)
        if i >= 0:
            c = re.search(r'"cell":\s*\[\s*(\d+),\s*(\d+)', s[i:]); return int(c.group(1)), int(c.group(2))
        m = re.search(r"dir: 'assets/sprites/%s/'[^\n]*?cell: \[(\d+), (\d+)\]" % name, s) or re.search(r"cell: \[(\d+), (\d+)\][^\n]*?dir: 'assets/sprites/%s/'" % name, s)
        if m: return int(m.group(1)), int(m.group(2))
    return None
def scales(name):
    cw, ch = cell_of(name); area = {}
    for p in sorted(glob.glob('assets/sprites/%s/*.png' % name)):
        a = np.array(Image.open(p).convert('RGBA'))[:, :, 3] > 128
        if a.shape[0] != ch or a.shape[1] % cw: continue
        v = [a[:, i:i + cw].sum() for i in range(0, a.shape[1], cw)]; v = [x for x in v if x > 50]
        if v: area[os.path.basename(p)[:-4]] = float(np.median(v))
    return {k: (v / area['idle']) ** 0.5 for k, v in area.items()} if 'idle' in area else {}
def ducks(name):
    cw, ch = cell_of(name); h = {}
    for a in ('idle', 'crouch'):
        p = 'assets/sprites/%s/%s.png' % (name, a)
        if not os.path.exists(p): continue
        im = np.array(Image.open(p).convert('RGBA'))[:, :, 3] > 128
        v = [np.nonzero(im[:, i:i + cw])[0] for i in range(0, im.shape[1], cw)]; h[a] = max(y.max() - y.min() + 1 for y in v if len(y))
    return [('crouch', h['crouch'] / h['idle'])] if 'crouch' in h and name != 'leech' else []
if __name__ == '__main__':
    names = ['stage1', 'stage2', 'stage3', 'stage4', 'stage5', 'specimen007', 'jug3', 'jug4', 'jug5', 'jug6', 'nm3', 'nm4', 'nm5', 'nm6', 'leech', 'spitter', 'butcher', 'vesper', 'bastion', 'ravager', 'myceliarch', 'sovereign']; bad = []
    for n in names:
        s = scales(n); out = {k: round(v, 2) for k, v in s.items() if not LO <= v <= HI}
        print('%-11s %2d animations, %.2f - %.2f %s' % (n, len(s), min(s.values()), max(s.values()), out if out else 'ok'))
        if '-v' in sys.argv: print('   ', {k: round(v, 2) for k, v in s.items()})
        bad += [(n, k, v) for k, v in out.items()]
        for a, ratio in ducks(n):                                            # a duck is never taller than standing
            if ratio > 1.05: print('   %s is %.2f times the standing height' % (a, ratio)); bad.append((n, a, ratio))
    print('ALL PASSED' if not bad else '%d FAILED' % len(bad)); sys.exit(1 if bad else 0)
