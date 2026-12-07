"""Walk cycles from the user's sheets (transparent background).
Leech: assets/source/leech_walk_sheet.webp (one row of 4); retreat is the same cycle played backwards.
Bastion: the TOP row of assets/source/walk_trio_sheet.webp (the scarab; the other two rows are not used). That art faces left, the game's faces right, so it is mirrored.
Each walk is scaled to the width of that fighter's idle and stands on its ground line. usage (from the repo root): python tools/anim/walk_import.py"""
import numpy as np
from PIL import Image
from leech_import import frames, shrink
def walk(row, who, name, cell, left, base, width, mirror=False, order=None):
    cw, ch = cell; n = len(row); sc = width / row[0][0].shape[1]; pitch = np.mean([(row[c][1] - row[0][1]) / c for c in range(1, n)])
    edge = [(x + (a.shape[1] if mirror else 0)) - k * pitch for k, (a, x, _) in enumerate(row)]; ground = max(f[2] for f in row)
    order = order or list(range(n)); sheet = Image.new('RGBA', (cw * len(order), ch), (0, 0, 0, 0))
    for i, k in enumerate(order):
        a, _, bottom = row[k]; img = shrink(a[:, ::-1] if mirror else a, sc)
        px = int(round(left + (edge[0] - edge[k] if mirror else edge[k] - edge[0]) * sc)); py = int(round(base - (ground - bottom) * sc)) - img.height
        assert px >= 0 and py >= 0 and px + img.width <= cw, (who, name, k, px, py, img.size)
        sheet.alpha_composite(img, (i * cw + px, py))
    sheet.save('assets/sprites/%s/%s.png' % (who, name)); print(who, name, len(order), 'frames, scale', round(sc, 3))
if __name__ == '__main__':
    leech = frames('assets/source/leech_walk_sheet.webp', 1, 4)[0]
    walk(leech, 'leech', 'walk', (200, 104), 82 - 121 / 2, 96, 121)
    walk(leech, 'leech', 'retreat', (200, 104), 82 - 121 / 2, 96, 121, order=[3, 2, 1, 0])
    scarab = frames('assets/source/walk_trio_sheet.webp', 3, 4)[0]
    # the Bastion's walk is now built by tools/anim/bastion_import.py from assets/source/bastion_walk_original.png (these frames, at 240x150)
