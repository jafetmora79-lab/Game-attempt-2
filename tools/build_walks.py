"""Leg-rig walks for Stages I, III, IV and V (Stage II is hand-cut in build_stage2_walk.py). The idle body is split by angle around the body centre: everything outside the body radius is a 'leg group' (a sector),
and each group swings about its own hip (the point where the sector meets the body) by rotating the whole piece with nearest-neighbour (lengths and shapes never change). The top sector (spines, plates, antennae) stays still.
Diagonal groups move in opposition; the body bobs on each footfall. Writes assets/sprites/stageN/walk.png (the painted sheet is kept in assets/source/). 
 python tools/build_walks.py [stage ...]"""
import math, sys, os, shutil
from PIL import Image
# stage: cell, frames, body centre, body radius, swing amplitude (deg), bob px
CFG = {1: dict(cell=(114, 82), n=8, c=(66, 42), R=11, amp=14, bob=1), 3: dict(cell=(199, 132), n=8, c=(115, 72), R=24, amp=8, bob=2),
       4: dict(cell=(204, 116), n=8, c=(115, 62), R=24, amp=8, bob=2), 5: dict(cell=(239, 139), n=8, c=(122, 80), R=28, amp=7, bob=2)}
# sectors in degrees clockwise from +x (0 = right, 90 = down): (from, to, gait set); the top sector (-120..-60) is static
SECT = [(-60, -10, 1), (-10, 40, 0), (40, 75, 1), (75, 105, 0), (105, 140, 1), (140, 190, 0), (190, 240, 1)]
def build(n):
    c = CFG[n]; CW, CH = c['cell']; N = c['n']; cx, cy = c['c']; R = c['R']
    src = f'assets/sprites/stage{n}/idle.png'; keep = f'assets/source/stage{n}_walk_painted.png'
    if not os.path.exists(keep): shutil.copy(f'assets/sprites/stage{n}/walk.png', keep)
    base = Image.open(src).convert('RGBA').crop((0, 0, CW, CH)); bp = base.load()
    # whole legs: 8-connected components of the ink outside the body radius, so no leg is ever cut in two; each component is one rigid piece hinged at its pixel nearest the body centre
    body = base.copy(); bo = body.load(); seen = {}; comps = []
    for y0 in range(CH):
        for x0 in range(CW):
            if not bp[x0, y0][3] or (x0, y0) in seen or math.hypot(x0 - cx, y0 - cy) <= R: continue
            st = [(x0, y0)]; seen[(x0, y0)] = 1; cp = []
            while st:
                x, y = st.pop(); cp.append((x, y))
                for i in (-1, 0, 1):
                    for j in (-1, 0, 1):
                        nx, ny = x + i, y + j
                        if 0 <= nx < CW and 0 <= ny < CH and (nx, ny) not in seen and bp[nx, ny][3] and math.hypot(nx - cx, ny - cy) > R: seen[(nx, ny)] = 1; st.append((nx, ny))
            if len(cp) >= 6: comps.append(cp)
    groups = []; piv = []; meta = []
    for cp in comps:
        mx = sum(x for x, _ in cp) / len(cp); my = sum(y for _, y in cp) / len(cp)
        if my < cy - R * 0.8 and abs(mx - cx) < R * 1.6: continue                        # spines / plates / antennae on top stay still
        g = Image.new('RGBA', (CW, CH), (0, 0, 0, 0)); gq = g.load()
        for x, y in cp: gq[x, y] = bp[x, y]; bo[x, y] = (0, 0, 0, 0)
        hx, hy = min(cp, key=lambda q: (q[0] - cx) ** 2 + (q[1] - cy) ** 2); groups.append(g); piv.append((hx, hy)); meta.append((mx, my))
    order = sorted(range(len(groups)), key=lambda k: meta[k][0]); sets = {k: i % 2 for i, k in enumerate(order)}
    def despeckle(im):
        px = im.load(); out = im.copy(); po = out.load()
        for y in range(1, CH - 1):
            for x in range(1, CW - 1):
                if px[x, y][3] and not any(px[x + i, y + j][3] for i in (-1, 0, 1) for j in (-1, 0, 1) if i or j): po[x, y] = (0, 0, 0, 0)
        return out
    def frame(i):
        ph = 2 * math.pi * i / N; dyb = -round(abs(math.sin(ph)) * c['bob']); out = Image.new('RGBA', (CW, CH), (0, 0, 0, 0)); out.alpha_composite(body, (0, dyb))
        for k, g in enumerate(groups):
            mx, my = meta[k]; side = 1 if mx >= cx else -1; st = sets[k]
            ang = c['amp'] * math.sin(ph + (math.pi if st else 0)) * side; lift = -round(max(0, math.cos(ph + (math.pi if st else 0))) * 2)
            out.alpha_composite(g.rotate(ang, resample=Image.NEAREST, center=piv[k]), (0, lift + dyb))
        return despeckle(out)
    sheet = Image.new('RGBA', (CW * N, CH), (0, 0, 0, 0))
    for i in range(N): sheet.paste(frame(i), (i * CW, 0))
    return sheet, (CW, CH, N)
if __name__ == '__main__':
    which = [int(a) for a in sys.argv[1:] if a.isdigit()] or list(CFG)
    for n in which:
        sheet, (CW, CH, N) = build(n); sheet.save(f'assets/sprites/stage{n}/walk.png'); print('stage', n, sheet.size)
