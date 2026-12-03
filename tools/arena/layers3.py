"""Third (final static) pass on The Pit: stepped warm light baked into surfaces, deliberately placed damage and repairs, a leaner crowd, a calmer floor,
foreground kept out of the combat space, aged signage. Builds on layers.py (the composition) and keeps its seven layers and palette."""
import math, random
import layers as A
from pit import *
LAMPS = A.LAMPS; FLOOR_Y = A.FLOOR_Y; REDS = [10, W - 11]
def h2(x, y, s=0):
    return ((x * 73856093) ^ (y * 19349663) ^ (s * 83492791)) % 1000 / 1000.0
def lamp_i(x, y, reach=1.0):
    best = 0.0
    for lx, ly in LAMPS:
        if y <= ly + 4: continue
        k = (y - ly) / (95.0 * reach); half = 11 + (y - ly) * 0.62; d = abs(x - lx) / half
        if d >= 1 or k >= 1: continue
        best = max(best, (1 - d ** 1.6) * (1 - k) ** 0.8)
    return best
def floor_i(x, y):
    best = 0.0
    for lx, _ in LAMPS:
        d = ((x - lx) / 36.0) ** 2 + ((y - 214) / 10.0) ** 2
        if d < 1: best = max(best, (1 - d))
    return best
def step(i, x, y):
    """Light as four hard steps; the step edges wobble in 3px blocks so they read as clusters, never as a checkerboard."""
    j = (h2(x // 3, y // 3) - .5) * 0.10
    v = i + j
    return 0 if v < .16 else 1 if v < .36 else 2 if v < .58 else 3
UP = {'c0': 'c1', 'c1': 'c2', 'c2': 'c3', 'c3': 'c4', 'r0': 'r1', 'r1': 'r2', 'r2': 'r3', 'r3': 'r4', 'r4': 'r5', 'b0': 'b1', 'b1': 'b2', 'b2': 'b3', 'k1': 'k2'}
INV = {v: k for k, v in PAL.items()}
FLOORUP = {'c1': 'r0', 'c2': 'r1', 'c3': 'r2', 'c4': 'r3', 'r0': 'r1', 'r1': 'r2', 'r2': 'r3', 'r3': 'r4'}
def relight(L, y0, y1, fn=lamp_i, reach=1.0, weak=True, up=None):
    for y in range(y0, y1):
        for x in range(W):
            p = L.get(x, y)
            if not p[3]: continue
            n = INV.get(p[:3]); M = up or UP
            if n not in M: continue
            lv = step(fn(x, y, reach) if fn is lamp_i else fn(x, y), x, y)
            if lv == 0: continue
            c = n
            for _ in range(1 if lv < 3 else 2): c = M.get(c, c)
            if lv == 1 and n in ('c3', 'c4', 'r2', 'r3'): continue                  # the faintest step only lifts the darkest tones
            L.px(x, y, c)
def blob(L, cx, cy, rx, ry, cols, seed, over=None):
    """An irregular, blocky patch (rust, grime): base colour, a smaller core, ragged at the edge."""
    for y in range(cy - ry - 2, cy + ry + 3):
        for x in range(cx - rx - 2, cx + rx + 3):
            p = L.get(x, y)
            if not p[3] or (over and INV.get(p[:3]) not in over): continue
            d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + (h2(x // 2, y // 2, seed) - .5) * .9
            if d < 1: L.px(x, y, cols[0] if d > .35 else cols[min(1, len(cols) - 1)])
def clear(L, x0, y0, x1, y1):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            if 0 <= x < W and 0 <= y < H: L.im.putpixel((x, y), (0, 0, 0, 0))
def hole(L, x, y):                                                             # a missing bolt: dark socket and a rust tear below it
    L.rect(x, y, x + 1, y + 1, 'k0'); L.px(x, y + 2, 'r1'); L.px(x, y + 3, 'r0'); L.px(x + 1, y + 2, 'r0')
def drip(L, x, y, n, c='r1'):
    for i in range(n): L.px(x, y + i, c if i % 3 else 'r0')
def patch_plate(L, x0, y0, x1, y1):
    """A welded repair: a lighter plate, slightly off true, four bolts, a dotted weld."""
    L.rect(x0, y0, x1, y1, 'k0'); L.rect(x0 + 1, y0 + 1, x1 - 1, y1 - 1, 'c2'); L.hline(x0 + 1, x1 - 1, y0 + 1, 'c4'); L.vline(x0 + 1, y0 + 1, y1 - 1, 'c3')
    for (rx, ry) in ((x0 + 3, y0 + 3), (x1 - 4, y0 + 3), (x0 + 3, y1 - 4), (x1 - 4, y1 - 4)): rivet(L, rx, ry)
    for x in range(x0 + 1, x1, 2): L.px(x, y1 + 1, 'a1')
    for y in range(y0 + 1, y1, 2): L.px(x1 + 1, y, 'a0')
def dent(L, cx, cy, r):
    for dy in range(-r, r + 1):
        for dx in range(-r - 2, r + 3):
            q = (dx / (r + 2)) ** 2 + (dy / r) ** 2
            if q < 1:
                p = L.get(cx + dx, cy + dy)
                n = INV.get(p[:3])
                if p[3] and n in UP: L.px(cx + dx, cy + dy, ('r1' if n[0] == 'r' else 'c1') if dx + dy > 0 else ('r4' if n[0] == 'r' else 'c3'))
def cables(L, x, y, n, ln, colours):
    for i, c in enumerate(colours[:n]):
        x0 = x + i * 2 - n
        for k in range(ln):
            xx = x0 + int(math.sin(k * .45 + i) * (1 + k * .08)); L.px(xx, y + k, c)
            if k % 4 == 0: L.px(xx + 1, y + k, 'k0')

# ---------------------------------------------------------------- 1 walls
def wall():
    L = A.wall()
    relight(L, 34, 120, reach=0.95)
    for (cx, cy, rx, ry, sd) in ((58, 92, 11, 5, 1), (250, 72, 8, 4, 2), (333, 162, 13, 6, 3), (190, 152, 9, 4, 4), (432, 126, 6, 10, 5), (112, 168, 7, 3, 6)):
        blob(L, cx, cy, rx, ry, ('r0', 'r1'), sd)
    for (x, y) in ((45, 86), (73, 136), (205, 86), (233, 172), (325, 136), (405, 86), (445, 172)): hole(L, x, y)
    # a torn panel, left of centre: void, bent flap, exposed wiring
    for y in range(124, 166):
        for x in range(128, 168):
            edge = 3 + int(h2(x, y // 3, 9) * 3)
            if 128 + edge <= x <= 167 - edge and 124 + int(h2(x // 2, 1, 4) * 4) <= y <= 164 - int(h2(x // 3, 2, 5) * 5): L.px(x, y, 'k0')
    for x in range(128, 146): L.hline(x, x + 4, 124 + (x - 128) // 3, 'c3')                       # the flap bent outward
    L.line(129, 124, 150, 136, 'c4'); L.line(150, 136, 144, 142, 'c1')
    cables(L, 146, 150, 5, 22, ['b3', 'c4', 'a2', 'c3', 'b2'])
    for x, y in ((140, 128), (156, 130), (150, 160)): L.px(x, y, 'a3')                              # a spark
    dent(L, 304, 146, 4); patch_plate(L, 378, 128, 404, 150); L.hline(379, 403, 140, 'k1')
    return L

# ---------------------------------------------------------------- 2 structures
def structures():
    L = A.structures()
    relight(L, 30, 190, reach=1.1)
    # the ceiling pipe parts company at one joint: a gap, a misaligned far end, a rust collar and a slow leak
    clear(L, 151, 13, 170, 24)
    L.rect(146, 14, 150, 22, 'k0'); L.rect(147, 15, 149, 21, 'r2'); L.vline(147, 15, 21, 'r4')
    L.rect(171, 17, 175, 24, 'k0'); L.rect(172, 18, 174, 23, 'r1'); L.px(172, 19, 'r3')
    drip(L, 160, 24, 7, 'r2'); L.px(160, 33, 'a2'); L.px(160, 38, 'a1')
    for (x, y) in ((158, 22), (162, 22)): L.px(x, y, 'k0')
    # an extra branch on the right only, running off at an angle
    pipe(L, 330, 34, 336, 66, vertical=True); pipe(L, 330, 62, 362, 68)
    L.rect(361, 60, 366, 74, 'k0'); L.vline(363, 61, 73, 'r3')
    # a loose cable end
    for k in range(18): L.px(296 + int(math.sin(k * .5) * 2), 36 + k, 'k0')
    L.px(298, 54, 'a3'); L.px(297, 55, 'a2'); L.px(299, 56, 'a2')
    # the banner: worn cloth, ragged edge, natural folds, proper bitmap lettering
    bx0, bx1, by0, by1 = 384, 458, 40, 94
    rag = [5, 2, 6, 3, 8, 4, 2, 7, 3, 5, 9, 4, 3, 6, 2, 8, 5, 3, 7, 4, 2, 6, 9, 5, 3, 4, 7, 2, 5, 8, 3, 6, 4, 2, 7, 5, 3, 6, 9, 4, 3, 5, 7, 2, 6, 4, 8, 3, 5, 2, 7, 4, 6, 3, 5, 8, 2, 4, 7, 5, 3, 6, 4, 2, 5, 7, 3, 6, 8, 4, 2, 5, 3, 6]
    folds = [(393, 2), (410, 3), (428, 2), (445, 3)]
    for x in range(bx0, bx1):
        bot = by1 - rag[(x - bx0) % len(rag)] // 2 - (4 if x > 452 else 0) * ((x - 452) // 2)       # torn corner at the right
        for y in range(by0, bot):
            c = 'b3'
            for fx, fw in folds:
                if fx <= x < fx + fw: c = 'b1'
                elif x == fx + fw: c = 'b4' if y % 7 else 'b3'
            if h2(x // 2, y // 2, 3) < .10: c = 'b2'                                           # faded patches
            L.px(x, y, c)
    for x in range(bx0, bx1): L.px(x, by0, 'b4' if x % 3 else 'b2'); L.px(x, by0 + 1, 'b1')    # stitched hem
    L.rect(bx0 - 2, by0 - 4, bx1 + 1, by0 - 2, 'k0'); L.hline(bx0 - 1, bx1, by0 - 3, 'c3')
    for x in (bx0 + 6, 420, bx1 - 8): L.vline(x, 34, by0 - 4, 'c2')
    for y in range(by0 + 2, by0 + 40):
        if h2(1, y, 8) < .5: L.px(bx0, y, 'b1')
    F = {'B': ["####.", "#...#", "####.", "#...#", "#...#", "#...#", "####."], 'R': ["####.", "#...#", "#...#", "####.", "#.#..", "#..#.", "#...#"],
         'E': ["#####", "#....", "#....", "####.", "#....", "#....", "#####"], 'D': ["####.", "#...#", "#...#", "#...#", "#...#", "#...#", "####."],
         'T': ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "..#.."], 'O': [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
         'K': ["#...#", "#..#.", "#.#..", "##...", "#.#..", "#..#.", "#...#"], 'I': ["###", ".#.", ".#.", ".#.", ".#.", ".#.", "###"],
         'L': ["#....", "#....", "#....", "#....", "#....", "#....", "#####"], ' ': ["..", "..", "..", "..", "..", "..", ".."]}
    def word(sx, x, y, sc=1):
        cx = x
        for ch in sx:
            g = F[ch]
            for yy, row in enumerate(g):
                for xx, v in enumerate(row):
                    if v != '#': continue
                    for a in range(sc):
                        for b in range(sc):
                            px_, py_ = cx + xx * sc + a, y + yy * sc + b
                            if h2(px_, py_, 11) < .05: continue                                    # paint worn off the cloth
                            L.px(px_ + 1, py_ + 1, 'b0'); 
            for yy, row in enumerate(g):
                for xx, v in enumerate(row):
                    if v != '#': continue
                    for a in range(sc):
                        for b in range(sc):
                            px_, py_ = cx + xx * sc + a, y + yy * sc + b
                            if h2(px_, py_, 11) < .05: continue
                            L.px(px_, py_, 'r5' if (xx + yy) % 5 else 'r4')
            cx += (len(g[0]) + 1) * sc
        return cx - x - sc
    word('BRED TO', bx0 + 7, by0 + 6, 1); word('KILL', bx0 + 15, by0 + 17, 1)
    for i in range(20):                                                                         # the DNA helix, two strands with rungs
        y = by0 + 28 + i; a = math.sin(i * 0.55) * 6; cx = (bx0 + bx1) // 2 + 2
        L.px(cx + int(a), y, 'r4'); L.px(cx - int(a), y, 'r3'); L.px(cx + int(a) + 1, y, 'r4')
        if i % 3 == 0 and abs(a) > 1: L.hline(cx - int(abs(a)), cx + int(abs(a)), y, 'b4')
    return L

# ---------------------------------------------------------------- 3 crowd
def crowd():
    L = Layer('3 spectator silhouettes'); rnd = random.Random(41)
    people = []
    def person(cx, base, pose, row, scale, lit):
        m = set()
        def disc(x, y, rx, ry):
            for dy in range(-int(ry) - 1, int(ry) + 2):
                for dx in range(-int(rx) - 1, int(rx) + 2):
                    if (dx / rx) ** 2 + (dy / ry) ** 2 <= 1.05: m.add((x + dx, y + dy))
        def limb(x0, y0, x1, y1, t=1):
            n = max(abs(x1 - x0), abs(y1 - y0)) or 1
            for i in range(n + 1):
                x = round(x0 + (x1 - x0) * i / n); y = round(y0 + (y1 - y0) * i / n)
                for a in range(-t, t + 1): m.add((x + a, y)); m.add((x, y + a))
        sh = rnd.choice((7, 8.5, 10)) * scale; hy = round(base - 22 * scale); hr = 4.3 * scale
        disc(cx, hy, hr, hr * 1.12)
        if pose == 'cap': [m.add((cx + dx, hy - int(hr) - 1)) for dx in range(-int(hr) - 1, int(hr) + 2)]
        if pose == 'hood': disc(cx, hy + 1, hr + 1, hr * 1.2)
        for dy in range(int(hr) + 1, 26):
            half = 2.5 if dy < int(hr) + 3 else min(sh, 2.5 + (dy - int(hr) - 2) * 2.3)
            for dx in range(-int(half), int(half) + 1): m.add((cx + dx, hy + dy))
        sx = int(sh) - 1
        if pose in ('fist_r', 'both'): limb(cx + sx, hy + 9, cx + sx + 3, hy - 3, 2); disc(cx + sx + 3, hy - 6, 2.8, 3.0)
        if pose in ('fist_l', 'both'): limb(cx - sx, hy + 9, cx - sx - 3, hy - 3, 2); disc(cx - sx - 3, hy - 6, 2.8, 3.0)
        if pose == 'point': limb(cx + sx, hy + 9, cx + sx + 8, hy + 2, 1)
        if pose == 'lean': limb(cx - sx, hy + 10, cx - sx - 6, hy + 14, 1)
        people.append((m, row, lit))
    poses = ['idle', 'fist_r', 'fist_l', 'both', 'cap', 'hood', 'point', 'lean', 'idle', 'fist_r', 'both', 'idle']
    for lo, hi in ((24, A.PILLAR[0] - 6), (A.PILLAR[1] + 6, W - 22)):
        x = lo + 8
        while x < hi:                                                                          # back row: smaller, higher, fainter
            person(x + 5, 110 + rnd.randint(-3, 1), rnd.choice(poses), 'back', rnd.choice((0.85, 0.9, 1.0)), rnd.random() < .12); x += rnd.randint(14, 22)
        x = lo + 2
        while x < hi:                                                                          # front row: bigger, overlapping, uneven heights
            person(x, 124 + rnd.randint(-4, 3), rnd.choice(poses), 'front', rnd.choice((0.95, 1.0, 1.1, 1.18)), rnd.random() < .26); x += rnd.randint(11, 19)
    owner = {}
    for pi, (m, row, lit) in enumerate(people):
        for (x, y) in m:
            if y > 115: continue                                                              # below the fence rail the crowd is hidden
            owner[(x, y)] = pi
            L.px(x, y, 'k1' if row == 'back' else ('k0' if (x * 3 + y) % 13 else 'k1'))
    for (x, y), pi in owner.items():                                                          # warm rim only on chosen figures, only on truly exposed edges
        m, row, lit = people[pi]
        if not lit: continue
        up = owner.get((x, y - 1)) is None; left = owner.get((x - 1, y)) is None
        if up or left: L.px(x, y, ('b2' if row == 'back' else 'b3') if not (up and left) else ('b3' if row == 'back' else 'b4'))
    return L

# ---------------------------------------------------------------- 4 fences and pillars
def fences():
    L = A.fences()
    relight(L, 28, 180, reach=1.3)
    x0, x1 = A.PILLAR
    # worn hazard stripes: chips down to steel and rust, in clusters where hands and chains would catch them
    for (cx, cy) in ((232, 112), (241, 120), (249, 114), (236, 122), (4, 118), (15, 114), (468, 119), (475, 115)):
        for dx in range(-1, 3):
            for dy in range(-1, 2):
                p = L.get(cx + dx, cy + dy)
                if p[3] and INV.get(p[:3]) in ('y1', 'y0', 'k1') and h2(cx + dx, cy + dy, 7) < .75: L.px(cx + dx, cy + dy, 'r2' if (dx + dy) % 2 else 'c2')
    # THE PIT: an aged plate, not a clean panel: chipped letters, grime, a missing bolt, a corner bent in
    for y in range(66, 104):
        for x in range(x0 + 2, x1 - 1):
            p = L.get(x, y)
            if p[3] and INV.get(p[:3]) == 'a3' and h2(x, y, 5) < .22: L.px(x, y, 'a1')
            if p[3] and INV.get(p[:3]) == 'r1' and y > 92 and h2(x // 2, y, 6) < .45: L.px(x, y, 'r0')
    hole(L, x1 - 5, 100); L.px(x0 + 1, 64, 'k0'); L.px(x0 + 2, 64, 'k0'); L.px(x0 + 1, 65, 'r0')
    for x in (x0 + 5, x0 + 18): drip(L, x, 105, 3, 'r1')
    blob(L, x0 + 24, 70, 4, 3, ('r2', 'r3'), 12, over=('r1', 'r2', 'r4'))
    # scratched edges: breaks in the lit edge of the pillars
    for (xx, yy) in ((x0 + 6, 20), (x0 + 6, 33), (x0 + 6, 51), (2, 40), (2, 70), (2, 142), (460, 45), (460, 130), (460, 160)):
        for k in range(4): L.px(xx, yy + k, 'c2')
    for (xx, yy) in ((10, 30), (8, 52), (14, 150), (470, 100), (472, 60)): L.line(xx, yy, xx + 4, yy + 3, 'c4')
    # welded repair and a dent on the pillar's foot
    patch_plate(L, x0 - 1, 142, x0 + 13, 158); dent(L, x1 - 6, 140, 3); blob(L, x1 - 10, 168, 6, 3, ('r1', 'r2'), 14)
    # bent fence: mesh pushed in and torn, cut wires standing out
    for y in range(138, 168):
        for x in range(300, 338):
            if ((x - 318) / 7.0) ** 2 + ((y - 154) / 9.0) ** 2 < 1 + (h2(x // 2, y // 2, 2) - .5) * .5: L.im.putpixel((x, y), (0, 0, 0, 0))
    for i in range(7): L.line(306 + i * 4, 138 + (i % 3), 304 + i * 4, 133 + (i * 3) % 5, 'c4')
    for k in range(12): L.px(318 + (k % 3), 150 + k, 'c1')
    # uneven bolts along the fence rails: a few missing
    for x in (68, 140, 340, 404): hole(L, x, 113)
    return L

# ---------------------------------------------------------------- 5 fighting surface
def floor():
    L = A.floor(); rnd = random.Random(23)
    relight(L, 190, H, fn=floor_i, up=FLOORUP)
    # irregular wear, plate by plate: bright scuffs where boots and bodies drag, darker oil, nothing high-contrast near the combat line
    for (cx, cy, rx, ry, kind) in ((70, 212, 20, 3, 's'), (130, 232, 14, 3, 'o'), (210, 206, 24, 3, 's'), (268, 222, 10, 2, 'o'), (340, 238, 22, 3, 's'),
                                   (410, 214, 14, 3, 'o'), (170, 252, 18, 3, 's'), (44, 246, 10, 2, 'o'), (450, 240, 10, 3, 's'), (300, 200, 16, 2, 's')):
        blob(L, cx, cy, rx, ry, ('c3', 'c2') if kind == 's' else ('c0', 'c0'), cx + cy, over=('c1', 'c2', 'r0', 'r1', 'r2'))
    for _ in range(26):                                                                          # bare-metal scratches along the fight axis
        x = rnd.randint(40, 440); y = rnd.randint(194, 258); ln = rnd.randint(5, 14)
        for i in range(ln):
            p = L.get(x + i, y + (i // 6))
            if p[3] and INV.get(p[:3]) in ('c1', 'c2', 'r0', 'r1', 'r2'): L.px(x + i, y + i // 6, 'c4' if i % 3 == 0 else 'c3')
    # restrained amber reflections: one soft streak under each lamp
    for lx, _ in LAMPS:
        for i in range(10):
            for dx in (-1, 0, 1):
                p = L.get(lx + dx, 224 + i)
                if p[3]: L.px(lx + dx, 224 + i, 'a1' if i < 3 and dx == 0 else 'a0')
    # a replaced plate: a shade lighter, bright weld at its edge
    for y in range(236, 252):
        for x in range(392, 424):
            p = L.get(x, y)
            if p[3] and INV.get(p[:3]) in ('c1', 'c2', 'r0', 'r1'): L.px(x, y, 'c2')
    L.hline(392, 423, 236, 'c3'); L.vline(392, 236, 251, 'c3')
    for x in range(393, 423, 3): L.px(x, 237, 'a1')
    # a dented, bent plate corner near the left wall and a rust bloom
    dent(L, 96, 200, 5); blob(L, 24, 196, 12, 3, ('r0', 'r1'), 31, over=('c1', 'c2'))
    return L

# ---------------------------------------------------------------- 6 foreground, kept out of the combat space
def foreground():
    L = Layer('6 foreground pipes and barriers')
    def hpipe(x0, x1, y0, th, flange=()):
        bands = ['k0', 'r0', 'r2', 'r4', 'r5', 'r3', 'r1', 'r0', 'k0']
        for i in range(th): L.hline(x0, x1, y0 + i, bands[int(i / (th - 1) * (len(bands) - 1))])
        for x in range(x0, x1 + 1):
            if (x // 5) % 3 == 0 and h2(x, y0, 3) < .8: L.px(x, y0 + 2, 'r5')
        for fx in flange:
            L.rect(fx, y0 - 2, fx + 3, y0 + th + 1, 'k0'); L.rect(fx + 1, y0 - 1, fx + 2, y0 + th, 'c3'); L.px(fx + 1, y0 - 1, 'c4')
    def vpipe(x0, x1, y0, y1, flange=()):
        bands = ['k0', 'r3', 'r5', 'r4', 'r2', 'r1', 'r0', 'k0']; w = x1 - x0 + 1
        for j in range(w): L.vline(x0 + j, y0, y1, bands[int(j / max(1, w - 1) * (len(bands) - 1))])
        for fy in flange: L.rect(x0 - 2, fy, x1 + 2, fy + 3, 'k0'); L.rect(x0 - 1, fy + 1, x1 + 1, fy + 2, 'c3'); L.px(x0 - 1, fy + 1, 'c4')
    def barrier(x0, x1):
        for y in range(262, 270): L.hline(x0, x1, y, 'c1' if y > 264 else 'c3')
        L.hline(x0, x1, 261, 'k0'); L.hline(x0, x1, 262, 'c4'); L.hline(x0, x1, 264, 'k0')
        for x in range(x0 + 3, x1 - 3, 14):
            if h2(x, 1, 2) > .25:
                for k in range(8): L.px(x + k, 265 + (k // 4), 'y1' if k % 2 == 0 else 'k0')
    # left: a riser at the very edge and a short low pipe under the combat line, none of it above y 252
    vpipe(0, 12, 226, 270, flange=(236, 256)); hpipe(0, 64, 255, 7, flange=(30,)); barrier(0, 80)
    blob(L, 6, 244, 4, 3, ('r1', 'r2'), 2, over=('r3', 'r4', 'r2', 'r5')); drip(L, 22, 262, 0)
    # right: a different arrangement (a taller riser, a longer low run, no flange where the bolts are gone)
    vpipe(466, 479, 218, 270, flange=(230, 250)); hpipe(396, 479, 257, 6, flange=(430,)); barrier(404, 479)
    hole(L, 472, 232)
    return L

# ---------------------------------------------------------------- 7 lighting
def light():
    L = Layer('7 lighting and environmental details'); rnd = random.Random(8)
    for lx, ly in LAMPS:
        for y in range(ly + 6, 84):                                                           # beams stop at the crowd: the fighters stay clear
            for x in range(lx - 60, lx + 61):
                i = lamp_i(x, y, 0.55) * 0.9
                if i <= 0.05: continue
                lv = step(i, x, y)
                if lv == 0: continue
                if lv == 1:
                    if h2(x // 2, y // 2, 6) < .5 and (x // 2 + y // 2) % 2 == 0: L.px(x, y, 'a0'); L.px(x + 1, y, 'a0'); L.px(x, y + 1, 'a0'); L.px(x + 1, y + 1, 'a0')   # clusters, 2x2
                elif lv == 2: L.px(x, y, 'a0')
                else: L.px(x, y, 'a1')
        for (r, c) in ((12, 'a0'), (7, 'a1')):                                                 # bulb bloom: two solid steps
            for dy in range(-1, r + 1):
                for dx in range(-r, r + 1):
                    if dx * dx + dy * dy * 1.5 <= r * r and L.get(lx + dx, ly + 5 + dy)[3] == 0: L.px(lx + dx, ly + 5 + dy, c)
        L.hline(lx - 16, lx + 16, ly + 5, 'a3'); L.hline(lx - 9, lx + 9, ly + 6, 'a4')
        for k in range(26):                                                                   # restrained haze: sparse 2x2 clusters in a ring, above the crowd only
            ang = rnd.random() * math.tau; rr = 18 + rnd.random() * 20
            x = int(lx + math.cos(ang) * rr * 1.3); y = int(ly + 4 + math.sin(ang) * rr * .6)
            if 38 < y < 76 and L.get(x, y)[3] == 0: L.rect(x, y, x + 1, y + 1, 'b1')
    for cx in REDS:                                                                      # the red lamps: two solid steps of glow
        for r, c in ((13, 'b1'), (8, 'b2')):
            for dy in range(-r, r + 1):
                for dx in range(-r, r + 1):
                    if dx * dx + dy * dy <= r * r and L.get(cx + dx, 75 + dy)[3] == 0 and not (abs(dx) <= 6 and 65 <= 75 + dy <= 85): L.px(cx + dx, 75 + dy, c)
    for _ in range(30):
        x = rnd.randint(40, 440); y = rnd.randint(56, 112)
        if lamp_i(x, y) > .3: L.px(x, y, 'a3')
    for y in range(H):
        for x in range(W):
            e = min(x, W - 1 - x, y, (H - 1 - y) * 1.6)
            if L.get(x, y)[3] == 0:
                if e < 5: L.px(x, y, 'k0') if (x + y) % 2 == 0 else None
                elif e < 10 and h2(x // 2, y // 2, 1) < (10 - e) / 10.0: L.px(x, y, 'k1')
    return L
