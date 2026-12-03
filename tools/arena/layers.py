import math, random
from pit import *
FLOOR_Y = 180
LAMPS = [(99, 50), (152, 50), (316, 50)]
_O = (W - 480) // 2
PILLAR = (224 + _O, 256 + _O); VPXC = 240 + _O

def wall():
    L = Layer('1 distant walls')
    rnd = random.Random(4)
    # dark brick-and-plate wall, darkest at the ceiling, warmer toward the middle where the lamps throw their light
    L.rect(0, 0, W - 1, FLOOR_Y + 3, 'c0')
    for y in range(0, FLOOR_Y + 4):
        if y < 28: continue
        t = (y - 28) / 150.0
        band = 'c1' if t < 0.25 else 'b0' if t < 0.7 else 'c1'
        if (y // 3) % 2 == 0 and 0.12 < t < 0.85: L.hline(0, W - 1, y, band)
    # plates: panel seams every 40px, bolted, with a lit top edge on each plate
    for x in range(0, W, 40):
        L.vline(x, 20, FLOOR_Y + 3, 'k1'); L.vline(x + 1, 20, FLOOR_Y + 3, 'c2')
        for y in (36, 86, 136, 172): rivet(L, x + 5, y); rivet(L, x + 33, y)
    for y in (60, 112, 164):
        L.hline(0, W - 1, y, 'k1'); L.hline(0, W - 1, y + 1, 'c2')
    # rust stains running from the seams (a few deliberate drips, not noise)
    for x, y0, ln in ((81, 62, 22), (121, 113, 30), (201, 62, 18), (281, 113, 26), (361, 62, 24), (441, 113, 20), (40, 62, 14), (321, 62, 16)):
        for i in range(ln):
            L.px(x, y0 + i, 'r1' if i % 3 else 'r0')
            if i % 5 == 0: L.px(x + 1, y0 + i, 'r0')
    # the red-orange glow behind the crowd, so the silhouettes stand out: solid bands, stepped dithers between them
    for y in range(60, 122):
        for x in range(W):
            d = min(abs(x - lx) for lx, _ in LAMPS)
            hot = d < 80
            if 96 <= y <= 112: L.px(x, y, 'b3' if hot or (x + y) % 2 == 0 else 'b2')
            elif 88 <= y < 96: L.px(x, y, 'b3' if hot and (x + y) % 2 == 0 else 'b2')
            elif 80 <= y < 88: L.px(x, y, 'b2' if (x + y) % 2 == 0 else 'b1')
            elif 70 <= y < 80 and (x + y) % 2 == 0: L.px(x, y, 'b1')
            elif 112 < y <= 118: L.px(x, y, 'b1' if (x + y) % 2 == 0 else 'b2')
            elif 118 < y < 124 and (x + y) % 2 == 0: L.px(x, y, 'b1')
    return L

def structures():
    L = Layer('2 background pipes and structures')
    # ceiling girders with cross bracing
    steel(L, 0, 0, W - 1, 11, vertical=False)
    for x in range(0, W, 30):
        L.line(x, 12, x + 30, 30, 'c2'); L.line(x + 30, 12, x, 30, 'c1')
        L.vline(x, 12, 30, 'k0'); L.vline(x + 1, 12, 30, 'c3')
    steel(L, 0, 30, W - 1, 34, vertical=False)
    # long rusty ceiling pipes
    pipe(L, 0, 15, PILLAR[0] - 9, 21); pipe(L, PILLAR[1] + 6, 15, W - 1, 21)
    pipe(L, 0, 24, 108, 28, ramp=('r0', 'r1', 'r2', 'r3', 'r4'))
    # vertical pipes either side of the centre pillar, with an elbow into the wall
    pipe(L, 205, 34, 211, 178, vertical=True); pipe(L, 269, 34, 275, 178, vertical=True)
    pipe(L, 275, 140, 300, 146); pipe(L, 296, 140, 302, 176, vertical=True)
    pipe(L, 180, 120, 205, 126)
    # hanging lamp housings on short chains, glowing underneath
    for lx, ly in LAMPS:
        L.vline(lx - 7, 34, ly - 6, 'c2'); L.vline(lx + 7, 34, ly - 6, 'c2')
        for i in range(34, ly - 6, 2): L.px(lx - 7, i, 'c3'); L.px(lx + 7, i, 'c3')
        for k in range(8):                                            # the cone shade
            w = 6 + k
            L.hline(lx - w, lx + w, ly - 6 + k, 'c3' if k < 2 else 'c2'); L.px(lx - w, ly - 6 + k, 'k0'); L.px(lx + w, ly - 6 + k, 'k0')
            L.px(lx - w + 1, ly - 6 + k, 'c4'); L.px(lx + w - 1, ly - 6 + k, 'c1')
        L.hline(lx - 14, lx + 14, ly + 2, 'k0')
        L.hline(lx - 11, lx + 11, ly + 3, 'a3'); L.hline(lx - 8, lx + 8, ly + 4, 'a4'); L.hline(lx - 5, lx + 5, ly + 5, 'a3')
    # long chains and sagging cables
    for cx, ln in ((46, 38), (136, 30), (186, 44), (292, 36), (392, 40), (434, 30)):
        for i in range(ln):
            if i % 3 == 0: L.px(cx, 35 + i, 'c4'); L.px(cx, 36 + i, 'c3')
            else: L.px(cx + (1 if i % 3 == 1 else -1), 35 + i, 'c2')
    for x0, x1, y, sag, c in ((10, 90, 36, 12, 'k0'), (112, 205, 36, 10, 'k0'), (276, 380, 36, 14, 'k0'), (330, 470, 37, 18, 'c1')):
        for x in range(x0, x1 + 1):
            t = (x - x0) / (x1 - x0); yy = y + int(sag * 4 * t * (1 - t)); L.px(x, yy, c); L.px(x, yy + 1, 'c0')
    return L

def crowd():
    L = Layer('3 spectator silhouettes')
    rnd = random.Random(21)
    def person(cx, base, big, fist):
        # head: a 7px disc; neck; shoulders sweeping out; optional raised arm with a fist
        hy = base - (17 if big else 14)
        r = 4.6 if big else 4.0
        for dy in range(-5, 6):
            for dx in range(-5, 6):
                if dx * dx + dy * dy <= r * r + 0.5: L.px(cx + dx, hy + dy, 'k1')
        for dy in range(0, 18):
            half = 4 + int(min(dy, 7) * 1.6)
            for dx in range(-half, half + 1): L.px(cx + dx, hy + 4 + dy, 'k1')
        L.px(cx - 3, hy - 2, 'b2'); L.px(cx - 2, hy - 3, 'b2')       # lamp-side rim on the head
        L.px(cx - half, hy + 5, 'b2')
        if fist:
            side = rnd.choice((-1, 1)); ax = cx + side * (half - 1)
            for i in range(13): L.px(ax + side * (i // 4), hy + 7 - i, 'k1'); L.px(ax + side * (i // 4) + side, hy + 7 - i, 'k1'); L.px(ax + side * (i // 4) + 2 * side, hy + 7 - i, 'k1')
            L.rect(ax + side * 3 - 2, hy - 8, ax + side * 3 + 1, hy - 5, 'k1'); L.px(ax + side * 3 - 2, hy - 8, 'b3')
    for lo, hi in ((20, PILLAR[0] - 12), (PILLAR[1] + 6, W - 20)):
        x = lo + 6
        while x < hi:
            person(x + rnd.randint(-1, 1), 119 + rnd.randint(-2, 2), rnd.random() < .5, rnd.random() < .45)
            x += rnd.randint(11, 15)
        x = lo + 12                                                   # a second, higher row, dimmer
        while x < hi:
            person(x, 100 + rnd.randint(-2, 1), False, rnd.random() < .2); x += rnd.randint(16, 22)
    # darken the back row so it reads as further away
    for y in range(80, 112):
        for x in range(W):
            if L.get(x, y)[3] and (x + y) % 2 and y < 90: L.px(x, y, 'k0')
    return L

def fences():
    L = Layer('4 containment fences and pillars')
    rnd = random.Random(8)
    TOP, BOT = 112, 174
    for lo, hi in ((20, PILLAR[0]), (PILLAR[1], W - 20)):
        # chain link: crossed diagonals every 5px
        for y in range(TOP + 3, BOT):
            for x in range(lo, hi):
                u = (x + y) % 6; v = (x - y) % 6
                if u == 0 or v == 0: L.px(x, y, 'c1' if (x // 6 + y // 6) % 3 else 'c2')
        # top and bottom rails
        steel(L, lo, TOP, hi, TOP + 4, vertical=False); steel(L, lo, BOT - 3, hi, BOT + 1, vertical=False)
        for x in range(lo, hi, 36 if lo < 100 else 34): steel(L, x, TOP - 3, x + 4, BOT + 1)                 # posts
    # side pillars
    for x0, x1 in ((0, 21), (W - 21, W - 1)):
        steel(L, x0, 0, x1, FLOOR_Y + 2)
        for y in (40, 90, 150): rivet(L, x0 + 6, y); rivet(L, x1 - 8, y)
        L.rect(x0, 112, x1, 124, 'y0')                                                                    # hazard band
        for i in range(-12, 24, 8):
            for k in range(13): L.px(x0 + i + k, 112 + k if True else 0, 'k0'); L.px(x0 + i + k + 1, 112 + k, 'k0'); L.px(x0 + i + k + 2, 112 + k, 'y1')
        L.hline(x0, x1, 112, 'k0'); L.hline(x0, x1, 124, 'k0')
        for y in range(40, 110, 3): L.px(x0 + 12, y, 'r1')                                                # rust streak
        # red emergency light
        cx = 10 if x0 == 0 else W - 11
        L.rect(cx - 5, 66, cx + 5, 84, 'k0'); L.rect(cx - 4, 67, cx + 4, 83, 'c2'); L.rect(cx - 3, 70, cx + 3, 80, 'b2')
        L.rect(cx - 2, 72, cx + 2, 78, 'rd'); L.px(cx - 1, 73, 'rd2'); L.px(cx - 1, 74, 'rd2')
    # the central pillar
    x0, x1 = PILLAR
    steel(L, x0 + 4, 0, x1 - 4, 62)                                                                       # the shaft above the sign
    for y in (18, 40): L.rect(x0 + 2, y, x1 - 2, y + 3, 'k0'); L.hline(x0 + 3, x1 - 3, y + 1, 'c3'); L.hline(x0 + 3, x1 - 3, y + 2, 'c1')
    # sign plate
    L.rect(x0 - 1, 63, x1 + 1, 107, 'k0'); L.rect(x0, 64, x1, 106, 'r2'); L.rect(x0 + 1, 65, x1 - 1, 105, 'r1')
    L.hline(x0, x1, 64, 'r4'); L.vline(x0, 64, 106, 'r4'); L.hline(x0 + 1, x1, 106, 'r0'); L.vline(x1, 65, 106, 'r0')
    for (rx, ry) in ((x0 + 3, 67), (x1 - 5, 67), (x0 + 3, 100), (x1 - 5, 100)): rivet(L, rx, ry)
    text(L, 'THE', x0 + 7, 72, 'a3'); text(L, 'PIT', x0 + 7, 84, 'a3')
    for x in range(x0 + 4, x1 - 3, 6): L.px(x, 96, 'r3')
    # hazard stripes
    for yy in range(108, 126): 
        for xx in range(x0, x1 + 1):
            L.px(xx, yy, 'y1' if ((xx + yy) // 5) % 2 == 0 else 'k1')
    L.hline(x0, x1, 108, 'k0'); L.hline(x0, x1, 125, 'k0'); L.vline(x0, 108, 125, 'k0'); L.vline(x1, 108, 125, 'k0')
    for y in range(109, 125):
        for x in range(x0 + 1, x1):
            if L.get(x, y)[:3] == PAL['y1'] and y > 120: L.px(x, y, 'y0')
    # the pillar's foot: wider, rusted, bolted
    steel(L, x0 - 4, 126, x1 + 4, FLOOR_Y + 2, ramp=('r0', 'r1', 'r2', 'r3', 'r4'))
    for y in (136, 150, 164): rivet(L, x0 + 2, y); rivet(L, x1 - 4, y)
    for x, y0, ln in ((x0 + 6, 128, 22), (x0 + 15, 130, 34), (x1 - 8, 129, 18)):
        for i in range(ln): L.px(x, y0 + i, 'r0')
    return L

def floor():
    L = Layer('5 fighting surface')
    rnd = random.Random(2)
    VPX = VPXC; KR = int(max(VPX, W - VPX) / 34) + 2
    VPY = 96                                                          # the floor's vanishing height
    L.rect(0, FLOOR_Y + 3, W - 1, H - 1, 'c1')
    # back edge: a metal kickplate with a hot lit top
    L.hline(0, W - 1, FLOOR_Y + 3, 'k0'); L.hline(0, W - 1, FLOOR_Y + 4, 'c4'); L.hline(0, W - 1, FLOOR_Y + 5, 'c3')
    # seams: horizontal rows spaced wider toward the viewer, verticals converging on the vanishing point
    rows = [188, 199, 213, 231, 254]
    for y in rows: L.hline(0, W - 1, y, 'k0'); L.hline(0, W - 1, y + 1, 'c3')
    for k in range(-KR, KR + 1):
        xb = VPX + k * 64
        for y in range(FLOOR_Y + 6, H):
            x = round(VPX + (xb - VPX) * (y - VPY) / (H - VPY))
            if 0 <= x < W: L.px(x, y, 'k0'); L.px(x + 1, y, 'c2')
    # plate tone: alternate plates a step lighter/darker so the surface reads as separate panels
    for yi in range(len(rows) - 1):
        y0, y1 = rows[yi] + 2, rows[yi + 1] - 1
        for k in range(-KR, KR):
            if (k + yi) % 2: continue
            for y in range(y0, y1 + 1):
                xa = round(VPX + (k * 64) * (y - VPY) / (H - VPY)); xb2 = round(VPX + ((k + 1) * 64) * (y - VPY) / (H - VPY))
                for x in range(xa + 2, xb2):
                    if 0 <= x < W and (x + y) % 2 == 0 and L.get(x, y)[:3] == PAL['c1']: L.px(x, y, 'c2')
    # rivets at plate corners
    for y in rows:
        for k in range(-KR, KR + 1):
            x = round(VPX + (k * 64) * (y - VPY) / (H - VPY)) + 4
            if 4 < x < W - 6: rivet(L, x, y + 3)
    # the central drainage grate
    gx0, gx1, gy0, gy1 = 204 + _O, 276 + _O, 232, 246
    L.rect(gx0 - 1, gy0 - 1, gx1 + 1, gy1 + 1, 'c0'); L.rect(gx0, gy0, gx1, gy1, 'c0')
    for x in range(gx0 + 2, gx1, 3): L.vline(x, gy0 + 1, gy1 - 1, 'c2')
    for y in (gy0 + 6,): L.hline(gx0, gx1, y, 'c3')
    
    # bloodstains: a few deliberate splashes and drag marks, not scattered noise
    def splat(cx, cy, r, drag=0):
        for dy in range(-r, r + 1):
            for dx in range(-r * 2, r * 2 + 1):
                if (dx / 2) ** 2 + dy * dy <= r * r + rnd.random() * 1.6: L.px(cx + dx, cy + dy, 'bl0' if (dx + dy) % 3 else 'bl1')
        for i in range(drag): L.px(cx + 2 * r + i, cy + (i // 4), 'bl0')
        for i in range(r * 3):
            a = rnd.random() * math.tau; d = r * 2 + rnd.random() * r * 2; L.px(cx + math.cos(a) * d * 1.5, cy + math.sin(a) * d * .6, 'bl1' if i % 2 else 'bl0')
    splat(60, 240, 4, 14); splat(112, 251, 2); splat(30, 226, 2, 6); splat(430, 244, 3, 9); splat(380, 258, 2); splat(262, 214, 2)
    return L

def foreground():
    L = Layer('6 foreground pipes and barriers')
    # lower-left: a pipe bank with a valve wheel and a low barrier
    for (x0, x1, flip) in ((0, 84, False), (0, 84, True)):
        def X(x): return (W - 1 - x) if flip else x
        def rect(a, b, c, d, col): L.rect(min(X(a), X(b)), c, max(X(a), X(b)), d, col)
        # horizontal pipes
        for y0, y1 in ((236, 246), (250, 258)):
            for x in range(x0, x1 + 1):
                xx = X(x)
                L.vline(xx, y0, y1, 'r2'); L.px(xx, y0, 'k0'); L.px(xx, y1, 'k0')
                L.px(xx, y0 + 1, 'r4'); L.px(xx, y0 + 2, 'r5' if (x // 3) % 7 else 'r4'); L.px(xx, y1 - 1, 'r1'); L.px(xx, y1 - 2, 'r1')
        # vertical riser with an elbow
        for x in range(x0 + 10, x0 + 24):
            xx = X(x); L.vline(xx, 200, 270, 'r2'); L.vline(xx, 200, 270, 'r2')
        for x in range(x0 + 10, x0 + 24):
            xx = X(x); t = x - (x0 + 10)
            col = 'k0' if t in (0, 13) else 'r4' if t in (2, 3) else 'r5' if t == 3 else 'r1' if t >= 10 else 'r2'
            L.vline(xx, 200, 270, col)
        for y in (212, 232): rect(x0 + 8, x0 + 26, y, y + 3, 'k0'); rect(x0 + 9, x0 + 25, y + 1, y + 1, 'r4')
        # low steel barrier, hazard-edged
        for y in range(262, 270):
            for x in range(x0 + 28, x1 + 1):
                xx = X(x); L.px(xx, y, 'c1' if y > 263 else 'c3')
        for x in range(x0 + 28, x1 + 1): L.px(X(x), 262, 'k0'); L.px(X(x), 263, 'c4')
        for x in range(x0 + 30, x1 - 2, 14):
            for k in range(6): L.px(X(x + k), 265 + (k % 2), 'y1')
    return L

def light():
    L = Layer('7 lighting and environmental details')
    rnd = random.Random(9)
    # light cones from each lamp: stepped bands, each a clean dither (checker near the beam's heart, sparse dots at its edge)
    for lx, ly in LAMPS:
        for y in range(ly + 6, 118):
            half = int(9 + (y - ly) * 0.55); k = (y - ly) / 62.0
            for x in range(lx - half, lx + half + 1):
                d = abs(x - lx) / half
                if d > 0.98: continue
                if d < 0.3 and k < 0.6: L.px(x, y, 'a1') if (x + y) % 2 == 0 else None
                elif d < 0.55 and k < 0.85 and (x + y) % 2 == 0: L.px(x, y, 'a0')
                elif d < 0.98 and x % 2 == 0 and y % 2 == 0 and k < 0.95: L.px(x, y, 'a0')
        for r, c in ((11, 'a0'), (7, 'a1')):
            for dy in range(0, r + 1):
                for dx in range(-r, r + 1):
                    if dx * dx + dy * dy <= r * r and (dx + dy) % 2 == 0: L.px(lx + dx, ly + 6 + dy, c)
    # warm pools of light on the floor under each lamp: stepped ellipses, clean checker dither
    for lx, _ in LAMPS:
        for (rx, ry, c) in ((30, 8, 'r1'), (18, 5, 'a0')):
            for dy in range(-ry, ry + 1):
                for dx in range(-rx, rx + 1):
                    if (dx / rx) ** 2 + (dy / ry) ** 2 <= 1 and (dx + dy) % 2 == 0: L.px(lx + dx, 214 + dy, c)
    # red emergency glow round the two side lights
    for cx in (10, 469):
        for r, c in ((14, 'b1'), (9, 'b2')):
            for dy in range(-r, r + 1):
                for dx in range(-r, r + 1):
                    if dx * dx + dy * dy <= r * r and (dx + dy) % 2 == 0: L.px(cx + dx, 75 + dy, c)
    # amber reflections on the floor under each lamp: short vertical streaks
    for lx, _ in LAMPS:
        for dx in range(-14, 15, 2):
            ln = 12 - abs(dx) // 2
            for i in range(ln): L.px(lx + dx + (i // 6), 196 + i * 2 + abs(dx) // 3, 'a1' if i < ln // 2 else 'a0')
    # sparks of rust-lit dust hanging in the cones
    for _ in range(26):
        x = rnd.randint(40, 440); y = rnd.randint(60, 170)
        if any(abs(x - lx) < (y - ly) * .5 + 6 for lx, ly in LAMPS): L.px(x, y, 'a3')
    # corner vignette: a checker of near-black at the edges
    for y in range(H):
        for x in range(W):
            e = min(x, W - 1 - x, y) 
            if e < 7 and (x + y) % 2 == 0 and L.get(x, y)[3] == 0: L.px(x, y, 'k0')
            elif e < 14 and (x + y) % 4 == 0 and L.get(x, y)[3] == 0: L.px(x, y, 'k1')
    return L
