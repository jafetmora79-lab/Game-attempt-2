"""Find (and with --fix remove) detached opaque specks that float below a sprite's feet.
    python tools/blender_rig/strip_specks.py <game_root> <sprite dir> <cell w> <cell h> <anchor y> [--fix]
A speck = a connected group of opaque pixels not touching the largest group, smaller than 60 px and lower than anchor y - 6."""
import glob
import os
import sys
from collections import deque

import numpy as np
from PIL import Image


def groups(m):
    seen = np.zeros(m.shape, bool)
    out = []
    for y, x in zip(*np.where(m)):
        if seen[y, x]:
            continue
        q, cells = deque([(y, x)]), []
        seen[y, x] = True
        while q:
            cy, cx = q.popleft()
            cells.append((cy, cx))
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    ny, nx = cy + dy, cx + dx
                    if 0 <= ny < m.shape[0] and 0 <= nx < m.shape[1] and m[ny, nx] and not seen[ny, nx]:
                        seen[ny, nx] = True
                        q.append((ny, nx))
        out.append(cells)
    return out


root, d, w, h, ay = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), int(sys.argv[5])
fix = '--fix' in sys.argv
for f in sorted(glob.glob(os.path.join(root, 'assets/sprites', d, '*.png'))):
    im = np.array(Image.open(f).convert('RGBA'))
    hits = 0
    for i in range(im.shape[1] // w):
        cell = im[:, i * w:(i + 1) * w]
        gs = groups(cell[..., 3] > 0)
        gs.sort(key=len, reverse=True)
        for g in gs[1:]:
            if len(g) < 60 and min(y for y, _ in g) >= ay - 6:
                hits += 1
                if fix:
                    for y, x in g:
                        im[y, i * w + x] = 0
    if hits:
        print(os.path.basename(f), 'specks', hits, 'removed' if fix else '')
        if fix:
            Image.fromarray(im).save(f)
