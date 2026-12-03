"""Second pass on The Pit: hand-posed crowd with rim light, smooth stepped lamp light baked into the surfaces it hits, banner, vents, barbed wire,
worn floor, shaded foreground pipes. Wraps layers.py (each function returns the first pass's layer, then adds to it)."""
import math, random
import layers as A
from pit import *
LAMPS = A.LAMPS; FLOOR_Y = A.FLOOR_Y
BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]
def bay(x, y): return (BAYER[y % 4][x % 4] + 0.5) / 16.0
def lamp_i(x, y, reach=1.0):
    """How strongly the nearest lamp lights this point (0..1): a cone that spreads and fades with distance below the lamp."""
    best = 0.0
    for lx, ly in LAMPS:
        if y <= ly + 4: continue
        k = (y - ly) / (95.0 * reach); half = 11 + (y - ly) * 0.62
        d = abs(x - lx) / half
        if d >= 1 or k >= 1: continue
        best = max(best, (1 - d ** 1.6) * (1 - k) ** 0.8)
    return best
def floor_i(x, y):
    best = 0.0
    for lx, _ in LAMPS:
        d = ((x - lx) / 38.0) ** 2 + ((y - 214) / 11.0) ** 2
        if d < 1: best = max(best, (1 - d) ** 0.9)
    return best

# ---------------------------------------------------------------- crowd
def crowd():
    L = Layer('3 spectator silhouettes'); rnd = random.Random(33)
    def person(cx, base, pose, row):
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
        sh = rnd.choice((8.5, 9.5, 10.5)); hy = base - 22
        disc(cx, hy, 4.3, 4.9)                                       # head
        if pose == 'cap': [m.add((cx + dx, hy - 4)) for dx in range(-4, 5)]; [m.add((cx + dx, hy - 5)) for dx in range(-3, 4)]
        if pose == 'hood': disc(cx, hy + 1, 4.6, 5.0)
        for dy in range(5, 24):                                      # neck, shoulders, torso
            half = 2.5 if dy < 7 else min(sh, 2.5 + (dy - 6) * 2.4)
            for dx in range(-int(half), int(half) + 1): m.add((cx + dx, hy + dy))
        sx = int(sh) - 1
        if pose in ('fist_r', 'both'): limb(cx + sx, hy + 9, cx + sx + 3, hy - 3, 2); disc(cx + sx + 3, hy - 6, 2.8, 3.0)
        if pose in ('fist_l', 'both'): limb(cx - sx, hy + 9, cx - sx - 3, hy - 3, 2); disc(cx - sx - 3, hy - 6, 2.8, 3.0)
        if pose == 'point': limb(cx + sx, hy + 9, cx + sx + 8, hy + 2, 1)
        if pose == 'lean': limb(cx - sx, hy + 10, cx - sx - 6, hy + 14, 1)
        near = min(abs(cx - lx) for lx, _ in LAMPS) < 50
        for (x, y) in m:
            if row == 'back': col = 'k1'
            else: col = 'k0' if (x + y) % 11 else 'k1'
            L.px(x, y, col)
        for (x, y) in m:                                             # rim light on the sides that face the lamps
            up = (x, y - 1) not in m; left = (x - 1, y) not in m
            if up and (x + y) % 2 == 0 or up and left: L.px(x, y, 'b4' if near and row == 'front' else 'b3' if row == 'front' else 'b2')
            elif left and rnd.random() < .6: L.px(x, y, 'b3' if row == 'front' else 'b2')
    poses = ['idle', 'fist_r', 'fist_l', 'both', 'cap', 'hood', 'point', 'lean', 'idle', 'fist_r', 'both']
    for lo, hi in ((24, 218), (262, 458)):
        x = lo + 9
        while x < hi:                                                # back row first (further, higher, darker)
            person(x + 6, 108 + rnd.randint(-2, 1), rnd.choice(poses), 'back'); x += rnd.randint(15, 21)
        x = lo + 4
        while x < hi:
            person(x, 124 + rnd.randint(-2, 2), rnd.choice(poses), 'front'); x += rnd.randint(13, 18)
    return L

# ---------------------------------------------------------------- walls, structures: banner, vents, haze
def wall():
    L = A.wall()
    # light spilling on the wall from each lamp, baked into the plates (not an overlay)
    for y in range(34, 100):
        for x in range(W):
            i = lamp_i(x, y, 0.95) * 0.85
            if i <= 0: continue
            p = L.get(x, y)[:3]
            if p == PAL['c0'] and i > bay(x, y): L.px(x, y, 'c1')
            elif p == PAL['c1'] and i > bay(x, y) * 0.9: L.px(x, y, 'r0')
            elif p == PAL['b0'] and i > bay(x, y): L.px(x, y, 'b1')
    return L

BANNER_FONT = {'B': ["###.", "#..#", "###.", "#..#", "###."], 'R': ["###.", "#..#", "###.", "#.#.", "#..#"], 'E': ["###", "#..", "##.", "#..", "###"],
               'D': ["##..", "#.#.", "#..#", "#.#.", "##.."], 'T': ["###", ".#.", ".#.", ".#.", ".#."], 'O': [".##.", "#..#", "#..#", "#..#", ".##."],
               'K': ["#..#", "#.#.", "##..", "#.#.", "#..#"], 'I': ["###", ".#.", ".#.", ".#.", "###"], 'L': ["#..", "#..", "#..", "#..", "###"]}
def structures():
    L = A.structures()
    # the banner, right: heavy cloth, torn bottom edge, DNA helix
    bx0, bx1, by0, by1 = 384, 456, 58, 106
    for y in range(by0, by1):
        for x in range(bx0, bx1):
            L.px(x, y, 'b3' if (x // 3 + y // 3) % 7 else 'b2')
    for x in range(bx0, bx1, 4): L.vline(x, by0, by1 - 1, 'b2')                          # folds
    L.rect(bx0, by0 - 3, bx1 - 1, by0, 'k0'); L.hline(bx0, bx1 - 1, by0 - 2, 'c3')       # the rod
    for x in range(bx0 + 3, bx1 - 3, 9): L.vline(x, 34, by0 - 3, 'c2')                   # cords
    for x in range(bx0, bx1, 3): L.vline(x, by1 - 1 - (x % 5 == 0) - (x % 7 == 0) * 2, by1, 'k0') if False else None
    for x in range(bx0, bx1):
        cut = (x * 7 + 3) % 5
        for y in range(by1 - cut, by1): L.px(x, y, 'k0') if False else None
    for y in range(by0, by1):                                                           # soft dark edge each side
        L.px(bx0, y, 'b1'); L.px(bx1 - 1, y, 'b1')
    def word(s, x, y, c):
        cx = x
        for ch in s:
            g = BANNER_FONT[ch]
            for yy, row in enumerate(g):
                for xx, v in enumerate(row):
                    if v == '#': L.px(cx + xx + 1, y + yy + 1, 'b0'); 
            for yy, row in enumerate(g):
                for xx, v in enumerate(row):
                    if v == '#': L.px(cx + xx, y + yy, c)
            cx += len(g[0]) + 1
        return cx - x - 1
    word('BRED', bx0 + 6, by0 + 8, 'r5'); word('TO', bx0 + 41, by0 + 8, 'r5'); word('KILL', bx0 + 21, by0 + 16, 'r5')
    for i in range(18):                                                                 # DNA helix
        x = 420 + int(5 * math.sin(i * 0.7)); y = by0 + 26 + i
        L.px(x, y, 'r4'); L.px(840 - 420 - x + 0, y, 'r3') if False else L.px(420 - int(5 * math.sin(i * 0.7)), y, 'r3')
        if i % 3 == 0: L.hline(min(x, 840 - x - 420 + 0), max(x, 420 - int(5 * math.sin(i * 0.7))), y, 'b4') if False else None
    # barbed wire along the fence top
    for lo, hi in ((20, 224), (256, 460)):
        for x in range(lo, hi):
            L.px(x, 108 + (1 if (x // 3) % 2 else 0), 'k0')
        for x in range(lo + 4, hi, 11): L.px(x, 106, 'c4'); L.px(x - 1, 107, 'c3'); L.px(x + 1, 107, 'c3')
    return L

# ---------------------------------------------------------------- fences with lit steel
def fences():
    L = A.fences()
    for y in range(110, 180):
        for x in range(W):
            i = lamp_i(x, y, 1.3) * 0.9
            if i <= 0: continue
            p = L.get(x, y)[:3]
            if p in (PAL['c1'], PAL['c2'], PAL['c3']) and i > bay(x, y) * 0.8: L.px(x, y, {'c1': 'r1', 'c2': 'r2', 'c3': 'r3'}[[k for k, v in PAL.items() if v == p][0]])
    return L

# ---------------------------------------------------------------- floor: lit plates, wear, markings, puddles
def floor():
    L = A.floor(); rnd = random.Random(14)
    # warm light pools baked into the plates
    for y in range(190, H):
        for x in range(W):
            i = floor_i(x, y)
            if i <= 0: continue
            p = L.get(x, y)[:3]
            if p == PAL['c1'] and i > bay(x, y): L.px(x, y, 'r1')
            elif p == PAL['c2'] and i > bay(x, y) * 0.9: L.px(x, y, 'r2')
            elif p == PAL['c3'] and i > bay(x, y) * 0.7: L.px(x, y, 'r4')
            if i > 0.6 and L.get(x, y)[:3] in (PAL['r1'], PAL['r2']) and i > bay(x, y) * 1.3: L.px(x, y, 'a0')
    # scratches and scuffs: short deliberate strokes, mostly along the direction of fighting
    for _ in range(46):
        x = rnd.randint(30, 440); y = rnd.randint(192, 258); ln = rnd.randint(4, 12)
        for i in range(ln):
            if L.get(x + i, y + i // 5)[:3] in (PAL['c1'], PAL['c2'], PAL['r1'], PAL['r2']): L.px(x + i, y + i // 5, 'c4' if i % 2 else 'c3')
    # rust blooms at the plate seams near the walls and corners
    for cx, cy in ((22, 196), (70, 198), (180, 192), (300, 193), (410, 197), (462, 195)):
        for dy in range(-3, 4):
            for dx in range(-9, 10):
                if (dx / 9) ** 2 + (dy / 3) ** 2 <= 1 and rnd.random() < .6 and L.get(cx + dx, cy + dy)[3]: L.px(cx + dx, cy + dy, 'r1' if rnd.random() < .6 else 'r0')
    # a wet patch under the grate: reflections of the lamps, short and bright
    for lx, _ in LAMPS:
        if 130 < lx < 340:
            for i in range(10): L.px(lx - 6 + (i % 2), 230 + i, 'a1' if i < 6 else 'a0')
    return L

# ---------------------------------------------------------------- foreground: shaded round pipes, flanges, valve wheels
def foreground():
    L = Layer('6 foreground pipes and barriers')
    def hpipe(x0, x1, y0, th, flange=()):
        bands = ['k0', 'r0', 'r2', 'r4', 'r5', 'r3', 'r1', 'r0', 'k0']
        for i in range(th):
            t = i / (th - 1); c = bands[int(t * (len(bands) - 1))]
            L.hline(x0, x1, y0 + i, c)
        for x in range(x0, x1 + 1):
            if (x // 5) % 3 == 0: L.px(x, y0 + 2, 'r5')                                  # a lit speck along the top
        for fx in flange:
            L.rect(fx, y0 - 2, fx + 3, y0 + th + 1, 'k0'); L.rect(fx + 1, y0 - 1, fx + 2, y0 + th, 'c3'); L.px(fx + 1, y0 - 1, 'c4')
            for k in (0, th - 1): rivet(L, fx, y0 + k) if False else None
    def vpipe(x0, x1, y0, y1, flange=()):
        bands = ['k0', 'r3', 'r5', 'r4', 'r2', 'r1', 'r0', 'k0']
        w = x1 - x0 + 1
        for j in range(w):
            c = bands[int(j / max(1, w - 1) * (len(bands) - 1))]
            L.vline(x0 + j, y0, y1, c)
        for fy in flange:
            L.rect(x0 - 2, fy, x1 + 2, fy + 3, 'k0'); L.rect(x0 - 1, fy + 1, x1 + 1, fy + 2, 'c3'); L.px(x0 - 1, fy + 1, 'c4')
    def wheel(cx, cy):
        for a in range(0, 360, 10):
            r1 = 9; x = cx + r1 * math.cos(math.radians(a)); y = cy + r1 * math.sin(math.radians(a)) * 0.9
            L.px(x, y, 'k0'); L.px(cx + 8 * math.cos(math.radians(a)), cy + 8 * math.sin(math.radians(a)) * 0.9, 'b3' if 200 < a < 340 else 'b2')
        for a in (0, 60, 120): 
            L.line(cx - 8 * math.cos(math.radians(a)), cy - 7 * math.sin(math.radians(a)), cx + 8 * math.cos(math.radians(a)), cy + 7 * math.sin(math.radians(a)), 'b1')
        L.rect(cx - 2, cy - 2, cx + 2, cy + 2, 'k0'); L.rect(cx - 1, cy - 1, cx + 1, cy + 1, 'c3'); L.px(cx - 1, cy - 1, 'c4')
    def barrier(x0, x1):
        for y in range(258, 270):
            L.hline(x0, x1, y, 'c1' if y > 261 else 'c3')
        L.hline(x0, x1, 257, 'k0'); L.hline(x0, x1, 258, 'c4'); L.hline(x0, x1, 261, 'k0')
        for x in range(x0 + 2, x1 - 3, 12):
            for k in range(8): L.px(x + k, 259 + (k // 4), 'y1' if k % 2 == 0 else 'k0')
        for x in range(x0 + 6, x1, 26): rivet(L, x, 264)
    # left bank
    hpipe(0, 96, 232, 11, flange=(30, 66)); hpipe(0, 96, 248, 9, flange=(40, 78))
    vpipe(14, 28, 196, 270, flange=(206, 238, 252)); vpipe(34, 40, 220, 232)
    wheel(46, 214); L.vline(46, 224, 232, 'c3')
    barrier(0, 100)
    # right bank: its own layout (light stays on the left of each round part)
    hpipe(386, 479, 236, 10, flange=(410, 444)); hpipe(386, 479, 251, 8, flange=(420,))
    vpipe(451, 465, 196, 270, flange=(208, 240, 254)); vpipe(440, 446, 222, 234)
    wheel(434, 218); L.vline(434, 227, 234, 'c3')
    barrier(380, 479)
    return L

# ---------------------------------------------------------------- light: smooth stepped beams, bloom, red glow
def light():
    L = Layer('7 lighting and environmental details'); rnd = random.Random(5)
    for y in range(36, 186):
        for x in range(W):
            i = lamp_i(x, y) * 0.95
            if i <= 0.02: continue
            if i > 0.5: col = 'a1' if (i - 0.5) * 2 > bay(x, y) else 'a0'
            else: col = 'a0' if i * 2 > bay(x, y) else None
            if col: L.px(x, y, col)
    for lx, ly in LAMPS:                                                              # bloom at each bulb, with a small flare
        for r, c in ((16, 'a0'), (11, 'a0'), (7, 'a1')):
            for dy in range(-2, r + 1):
                for dx in range(-r, r + 1):
                    if dx * dx + dy * dy * 1.4 <= r * r and (dx + dy + r) % 2 == 0 and L.get(lx + dx, ly + 5 + dy)[3] == 0: L.px(lx + dx, ly + 5 + dy, c)
        L.hline(lx - 20, lx + 20, ly + 5, 'a3'); L.hline(lx - 12, lx + 12, ly + 6, 'a4')
    for cx in (10, 469):                                                              # red lamps: strong glow in stepped rings
        for r, c in ((22, 'b1'), (16, 'b2'), (11, 'b3')):
            for dy in range(-r, r + 1):
                for dx in range(-r, r + 1):
                    if dx * dx + dy * dy <= r * r and (dx + dy) % 2 == 0 and L.get(cx + dx, 75 + dy)[3] == 0: L.px(cx + dx, 75 + dy, c)
    for _ in range(40):                                                               # dust in the beams
        x = rnd.randint(40, 440); y = rnd.randint(54, 170)
        if lamp_i(x, y) > .25: L.px(x, y, 'a3' if rnd.random() < .5 else 'a2')
    for y in range(H):                                                                # corner vignette, stepped
        for x in range(W):
            e = min(x, W - 1 - x, y, (H - 1 - y) * 1.6)
            if L.get(x, y)[3] == 0:
                if e < 5 and (x + y) % 2 == 0: L.px(x, y, 'k0')
                elif e < 11 and bay(x, y) > e / 11.0: L.px(x, y, 'k1')
    return L
