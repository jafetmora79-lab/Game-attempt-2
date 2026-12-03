"""THE PIT arena at native 480x270, drawn as seven separate transparent layers on one 40-colour palette (no generators, no credits).
Light from the lamps above: warm amber from the top, burgundy bounce. python tools/pit/pit.py -> assets/wip/pit/"""
import math, random, os
from PIL import Image
W, H = int(os.environ.get("ARENA_W", 480)), 270
PAL = {k: tuple(int(v[i:i+2], 16) for i in (1, 3, 5)) for k, v in dict(
    k0='#0a0608', k1='#140c0f', k2='#1e1216',
    c0='#1b1413', c1='#2a1f1c', c2='#3b2c26', c3='#524034', c4='#715a48',
    r0='#2b1a14', r1='#44261a', r2='#60341f', r3='#82482a', r4='#a8602f', r5='#c9803f',
    b0='#2a0f14', b1='#451519', b2='#6a1d1f', b3='#8f2a26', b4='#b8402e',
    a0='#5a2f12', a1='#8f4a14', a2='#d9801f', a3='#f5b53a', a4='#ffe08a',
    y0='#b88a1c', y1='#f0c030', bl0='#4a0c10', bl1='#7a1416', hi='#d8d0c0', rd='#ff3a2a', rd2='#ff8060').items()}
class Layer:
    def __init__(self, name): self.name = name; self.im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); self.p = self.im.load()
    def px(self, x, y, c):
        x, y = int(x), int(y)
        if 0 <= x < W and 0 <= y < H: self.p[x, y] = PAL[c] + (255,)
    def get(self, x, y): return self.p[x, y] if 0 <= x < W and 0 <= y < H else (0, 0, 0, 0)
    def rect(self, x0, y0, x1, y1, c):
        for y in range(int(y0), int(y1) + 1):
            for x in range(int(x0), int(x1) + 1): self.px(x, y, c)
    def hline(self, x0, x1, y, c):
        for x in range(int(x0), int(x1) + 1): self.px(x, y, c)
    def vline(self, x, y0, y1, c):
        for y in range(int(y0), int(y1) + 1): self.px(x, y, c)
    def line(self, x0, y0, x1, y1, c):
        n = int(max(abs(x1 - x0), abs(y1 - y0))) or 1
        for i in range(n + 1): self.px(round(x0 + (x1 - x0) * i / n), round(y0 + (y1 - y0) * i / n), c)
    def dither(self, x0, y0, x1, y1, c, phase=0):
        for y in range(int(y0), int(y1) + 1):
            for x in range(int(x0), int(x1) + 1):
                if (x + y + phase) % 2 == 0: self.px(x, y, c)
    def beam(self, x0, y0, x1, y1, c):               # lit steel bar: light edge up-left, dark edge down-right, ink outline
        pass
def steel(L, x0, y0, x1, y1, ramp=('c0', 'c1', 'c2', 'c3', 'c4'), vertical=True):
    """A steel member with a deliberate highlight edge on the lit side."""
    L.rect(x0, y0, x1, y1, ramp[1])
    if vertical:
        L.vline(x0, y0, y1, 'k0'); L.vline(x1, y0, y1, 'k0'); L.vline(x0 + 1, y0, y1, ramp[3]); L.vline(x0 + 2, y0, y1, ramp[2]); L.vline(x1 - 1, y0, y1, ramp[0])
    else:
        L.hline(x0, x1, y0, 'k0'); L.hline(x0, x1, y1, 'k0'); L.hline(x0, x1, y0 + 1, ramp[3]); L.hline(x0, x1, y0 + 2, ramp[2]); L.hline(x0, x1, y1 - 1, ramp[0])
def rivet(L, x, y):
    L.px(x, y, 'c4'); L.px(x + 1, y, 'c2'); L.px(x, y + 1, 'c2'); L.px(x + 1, y + 1, 'k0')
def pipe(L, x0, y0, x1, y1, ramp=('r0', 'r1', 'r3', 'r4', 'r5'), vertical=False):
    """A rusted pipe: ink outline, dark body, bright strip along the lit side, joints every so often."""
    if vertical:
        L.rect(x0, y0, x1, y1, 'k0'); L.rect(x0 + 1, y0, x1 - 1, y1, ramp[1]); L.vline(x0 + 1, y0, y1, ramp[3]); L.vline(x0 + 2, y0, y1, ramp[4] if x1 - x0 > 5 else ramp[3])
        L.vline(x1 - 1, y0, y1, ramp[0])
        for y in range(y0 + 12, y1, 24): L.rect(x0 - 1, y, x1 + 1, y + 2, 'k0'); L.hline(x0, x1, y + 1, ramp[3]); L.px(x0, y + 1, ramp[4])
    else:
        L.rect(x0, y0, x1, y1, 'k0'); L.rect(x0, y0 + 1, x1, y1 - 1, ramp[1]); L.hline(x0, x1, y0 + 1, ramp[3]); L.hline(x0, x1, y0 + 2, ramp[4] if y1 - y0 > 5 else ramp[3])
        L.hline(x0, x1, y1 - 1, ramp[0])
        for x in range(x0 + 14, x1, 28): L.rect(x, y0 - 1, x + 2, y1 + 1, 'k0'); L.vline(x + 1, y0, y1, ramp[3]); L.px(x + 1, y0, ramp[4])
FONT = {'T': ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "..#.."], 'H': ["#...#", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
        'E': ["#####", "#....", "#....", "####.", "#....", "#....", "#####"], 'P': ["####.", "#...#", "#...#", "####.", "#....", "#....", "#...."],
        'I': ["###", ".#.", ".#.", ".#.", ".#.", ".#.", "###"]}
def text(L, s, x, y, c, shadow='k0'):
    cx = x
    for ch in s:
        g = FONT[ch]
        for yy, row in enumerate(g):
            for xx, v in enumerate(row):
                if v == '#': L.px(cx + xx + 1, y + yy + 1, shadow)
        for yy, row in enumerate(g):
            for xx, v in enumerate(row):
                if v == '#': L.px(cx + xx, y + yy, c)
        cx += len(g[0]) + 1
    return cx - x - 1
