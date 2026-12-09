"""Hitbox-vs-art audit for every champion, comparing a game checkout with the sprites it holds.
    python tools/blender_rig/audit_champions.py <game_root> [creature ...]
Same measures as tools/audit_hitboxes.py (band art %, box far edge, art reach, gap) but for all champions,
plus a check that frame counts and sprite height match the data. Prints a table; writes nothing."""
import json
import os
import subprocess
import sys

import numpy as np
from PIL import Image

ROOT = os.path.abspath(sys.argv[1])
ONLY = sys.argv[2:]
LOAD = ['creatures', 'forms', 'roster', 'butcher', 'bastion', 'ravager', 'myceliarch', 'spitter', 'vesper', 'sovereign', 'lab']
js = ("global.window=global;global.document={};" + f"{LOAD!r}.forEach(f=>{{try{{require('./data/'+f+'.js')}}catch(e){{}}}});"
      "const o={};for(const k of Object.keys(BTK.creatures)){const c=BTK.creatures[k];if(c&&c.moves&&c.dir&&!/^stage|^specimen/.test(k))o[k]=c}"
      "for(const e of (BTK.LAB&&BTK.LAB.champ)||[]){const c=BTK.creatures[e.creature];if(c&&c.moves&&!o[e.creature])o[e.creature]=c}"
      "console.log(JSON.stringify(o))")
data = json.loads(subprocess.check_output(['node', '-e', js], cwd=ROOT))
sheets = {}


def sheet(c, anim):
    key = (c['dir'], anim)
    if key not in sheets:
        p = os.path.join(ROOT, c['dir'], anim + '.png')
        sheets[key] = np.array(Image.open(p).convert('RGBA')) if os.path.exists(p) else None
    return sheets[key]


print('| creature | move | active | band % | box far | art reach | gap | note |\n|---|---|---|---|---|---|---|---|')
for name, c in data.items():
    if ONLY and name not in ONLY:
        continue
    cw, ch = c['cell']; ax, ay = c['anchor']
    for anim, v in c['anims'].items():
        sh = sheet(c, anim)
        if sh is None:
            print(f'| {name} | {anim} | - | - | - | - | - | MISSING STRIP |')
        elif sh.shape[1] // cw != v['frames'] or sh.shape[0] != ch:
            print(f'| {name} | {anim} | - | - | - | - | - | FRAMES {sh.shape[1] // cw}/{v["frames"]} h{sh.shape[0]}/{ch} |')
    for mn, mv in c['moves'].items():
        sh = sheet(c, mv['anim'])
        if sh is None or 'box' not in mv:
            continue
        flip = c.get('nativeFacing', 1) == -1
        rows = []
        for si in range(mv['active'][0], mv['active'][1] + 1):
            fi = mv['seq'][min(si, len(mv['seq']) - 1)]
            f = sh[:, fi * cw:(fi + 1) * cw, 3] > 128
            axx = ax
            if flip:
                f = f[:, ::-1]; axx = cw - 1 - ax
            b = mv['box']
            x0, x1 = int(axx + b['x']), int(axx + b['x'] + b['w'])
            y0, y1 = int(ay + b['y']), int(ay + b['y'] + b['h'])       # a lifted move lifts sprite and box together
            X0, X1, Y0, Y1 = max(0, x0), min(cw, x1), max(0, y0), min(ch, y1)
            region = f[Y0:Y1, X0:X1] if X1 > X0 and Y1 > Y0 else np.zeros((1, 1), bool)
            band = f[Y0:Y1, :] if Y1 > Y0 else np.zeros((1, cw), bool)
            xs = np.where(band.any(axis=0))[0]
            reach = int(xs.max() - axx) if len(xs) else 0
            rows.append((100 * region.mean(), b['x'] + b['w'], reach))
        worst = min(rows, key=lambda r: r[2] - r[1])
        gap = worst[1] - worst[2]
        note = 'ok'
        if gap > 12: note = 'BOX STICKS OUT past the art'
        elif gap < -24: note = 'ART reaches past the box'
        if min(r[0] for r in rows) < 8: note += ' / thin air on a frame'
        print(f"| {name} | {mn} | {mv['active'][0]}-{mv['active'][1]} | {min(r[0] for r in rows):.0f} | {worst[1]} | {worst[2]} | {gap:+d} | {note} |")
