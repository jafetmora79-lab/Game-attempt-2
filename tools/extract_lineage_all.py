"""Extract Stage III-VI of every lineage from the concept sheet at the shipped native density (devourer sheet width / shipped width per stage)."""
import numpy as np, sys, os
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from extract_forms_ref import blocks, tidy
im = Image.open('assets/reference/lineages/lineage_sheet.png').convert('RGBA'); a = np.array(im)
BANDS = {'juggernaut': (0, 226), 'devourer': (226, 446), 'nightmare': (446, 667)}
def columns(gap=14):
    m = (a[350:, :, 3] > 8).any(0); xs = np.where(m)[0]; cols = []; s = xs[0]; p = xs[0]
    for x in xs[1:]:
        if x - p > gap: cols.append((s, p + 1)); s = x
        p = x
    cols.append((s, p + 1)); return cols
if __name__ == '__main__':
    cols = columns()[1:]; print(cols)
    shipped = {3: 'assets/source/monster_stages/exact_stage3.png', 4: 'assets/source/monster_stages/exact_stage4.png', 5: 'assets/source/monster_stages/exact_stage5.png', 6: 'assets/sprites/specimen007/base.png'}
    out = {}
    for k, (y0, y1) in BANDS.items():
        for st, (x0, x1) in zip((3, 4, 5, 6), cols):
            sub = a[y0:y1, x0 - 4:x1 + 4].copy(); m = sub[..., 3] > 8; ys, xs = np.where(m); c = sub[ys.min():ys.max() + 1, xs.min():xs.max() + 1].copy(); c[..., 3] = np.where(c[..., 3] > 127, 255, 0)
            out[(k, st)] = c; print(k, st, c.shape[1], c.shape[0])
    for st in (3, 4, 5, 6):
        sh = Image.open(shipped[st]).convert('RGBA'); sh = sh.crop(sh.getchannel('A').getbbox()); S = out[('devourer', st)].shape[1] / sh.width; print('stage', st, 'shipped', sh.size, 'scale', round(S, 3))
        for k in BANDS:
            c = out[(k, st)]; w = round(c.shape[1] / S); o = tidy(blocks(c, w)); Image.fromarray(o).save(f'assets/source/lineages/{k}_{st}_exact.png'); Image.fromarray(c).save(f'assets/reference/lineages/{k}_{st}_ref.png'); print(' ', k, st, 'native', o.shape[1], 'x', o.shape[0])
