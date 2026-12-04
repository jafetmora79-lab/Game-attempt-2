"""python -m tools.butcher_reach -> per active frame: the visible cleaver blade bbox relative to the feet anchor (px), to be compared with each move's hitbox"""
import tools.build_butcher as B, tools.butcher_rig as R, numpy as np, re
src = open('data/butcher.js').read()
def blade_box(p, parts=('armR_c',)):
    p = dict(p)
    for side, v in p.get('ik', {}).items(): R.solve_leg(p, side, v[:2], v[2] if len(v) > 2 else 1)
    for side in p.get('plant', ['L', 'R']): R.plant_arm(p, side, -90, 90)
    x0 = y0 = 1e9; x1 = y1 = -1e9
    for k in parts:
        bb = R.place(R.PARTS[k], R.world(p, k)).getchannel('A').getbbox()
        if bb: x0, y0, x1, y1 = min(x0, bb[0]), min(y0, bb[1]), max(x1, bb[2]), max(y1, bb[3])
    return (x0 - R.AX, y0 - R.AY, x1 - R.AX, y1 - R.AY)
for name, frames, parts in (('attack', range(6), ('armR_c',)), ('high', range(8), ('armR_c',)), ('low', range(8), ('armR_c',)), ('special1', range(8), ('armR_c', 'armL_c', 'head'))):
    print(name)
    for i in frames:
        b = blade_box(B.ANIMS[name][i], parts); print('  f%d  x %4d..%4d   y %4d..%4d' % (i, b[0], b[2], b[1], b[3]))
