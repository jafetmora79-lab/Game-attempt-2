"""Draft hitbox changes from the art actually on screen. Prints a markdown table; edits nothing.
    python tools/blender_rig/propose_boxes.py <game_root> moves.json
moves.json: {creature: {nativeFacing, cell, anchor, moves: {name: {anim, seq, active, box, ...}}}}
Rule: the far edge goes to the furthest art pixel (inside the box height band, any active frame) + MARGIN.
Boxes are only ever shortened, never lengthened. The height is moved only when the art covers under 25% of the box."""
import json
import os
import sys

import numpy as np
from PIL import Image

ROOT, MOVES = sys.argv[1], json.load(open(sys.argv[2]))
MARGIN = 6
SKIP = ('proj', 'zones', 'utility', 'exposed')      # projectiles and ground/area effects: the box is not the sprite
rows = []
for cname, c in MOVES.items():
    cw, ch = c['cell']; ax, ay = c['anchor']
    for mn, m in c['moves'].items():
        b = m['box']
        kind = 'area/projectile' if any(k in m.get('keys', []) for k in SKIP) else ''
        sh = np.array(Image.open(os.path.join(ROOT, 'assets/sprites', m.get('dir', cname), m['anim'] + '.png')).convert('RGBA'))
        reach, cover = 0, 100.0
        for si in range(m['active'][0], m['active'][1] + 1):
            f = sh[:, m['seq'][min(si, len(m['seq']) - 1)] * cw:(m['seq'][min(si, len(m['seq']) - 1)] + 1) * cw, 3] > 128
            axx = ax
            if c['nf'] == -1:
                f = f[:, ::-1]; axx = cw - 1 - ax
            y0, y1 = max(0, ay + b['y']), min(ch, ay + b['y'] + b['h'])
            band = f[y0:y1, :]
            xs = np.where(band.any(axis=0))[0]
            reach = max(reach, int(xs.max() - axx) if len(xs) else 0)
            x0, x1 = max(0, axx + b['x']), min(cw, axx + b['x'] + b['w'])
            cover = min(cover, 100 * f[y0:y1, x0:x1].mean())
        far = b['x'] + b['w']
        new_far = min(far, reach + MARGIN)
        rows.append((cname, mn, b, far, reach, new_far, cover, kind))
print('| creature | move | box now (x,w) | far edge | art reach | proposed w | shortened by | note |\n|---|---|---|---|---|---|---|---|')
for cname, mn, b, far, reach, new_far, cover, kind in rows:
    if kind:
        print(f'| {cname} | {mn} | {b["x"]},{b["w"]} | {far} | {reach} | unchanged | - | {kind}: not a sprite box, left alone |')
        continue
    if far - (reach + MARGIN) <= 4:
        print(f'| {cname} | {mn} | {b["x"]},{b["w"]} | {far} | {reach} | unchanged | - | already fits the art |')
        continue
    note = 'art covers only %d%% of the box: height also looks misplaced, check by eye' % cover if cover < 25 else ''
    print(f'| {cname} | {mn} | {b["x"]},{b["w"]} | {far} | {reach} | {new_far - b["x"]} | {far - new_far} px | {note} |')
