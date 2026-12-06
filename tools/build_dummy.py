"""Draws the training dummy (assets/sprites/dummy/*.png + assets/ui/portrait_dummy.png) in code: a stitched, blood-stained leather sack on a post, with a chained mace on one arm.
Facing RIGHT, one horizontal strip per animation, feet at ANCHOR. Numbers here must match data/dummy.js."""
import math, os
import numpy as np
from PIL import Image, ImageDraw

CW, CH = 128, 112
AX, AY = 56, 106
INK = (14, 9, 10, 255)
LEATHER, LEATHER_D, LEATHER_L = (122, 82, 54, 255), (84, 52, 36, 255), (158, 112, 74, 255)
WOOD, WOOD_D = (96, 64, 40, 255), (62, 40, 26, 255)
IRON, IRON_D, IRON_L = (92, 92, 100, 255), (52, 52, 60, 255), (146, 146, 156, 255)
BLOOD, BLOOD_D = (126, 16, 20, 255), (78, 6, 12, 255)
STITCH, RED = (216, 196, 150, 255), (176, 40, 34, 255)


def outline(im):
    a = np.array(im)
    solid = a[:, :, 3] > 0
    grown = solid.copy()
    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        grown |= np.roll(np.roll(solid, dy, 0), dx, 1)
    a[grown & ~solid] = INK
    return Image.fromarray(a, 'RGBA')


def layer():
    im = Image.new('RGBA', (CW, CH), (0, 0, 0, 0))
    return im, ImageDraw.Draw(im)


def base():
    im, d = layer()
    d.polygon([(AX - 24, AY - 1), (AX - 18, AY - 8), (AX + 18, AY - 8), (AX + 24, AY - 1)], fill=IRON_D)
    d.line([(AX - 17, AY - 8), (AX + 17, AY - 8)], fill=IRON_L)
    for x in (-18, -6, 6, 18):
        d.rectangle([AX + x - 1, AY - 5, AX + x, AY - 4], fill=IRON_L)
    d.rectangle([AX - 4, AY - 34, AX + 4, AY - 8], fill=WOOD)
    d.rectangle([AX + 1, AY - 34, AX + 4, AY - 8], fill=WOOD_D)
    d.rectangle([AX - 6, AY - 14, AX + 6, AY - 11], fill=IRON)
    return outline(im)


def body(drop=0, split=False):
    """torso + head, drawn upright; drop lowers it down the post"""
    im, d = layer()
    y = lambda v: AY + v + drop
    d.polygon([(AX - 14, y(-72)), (AX + 13, y(-72)), (AX + 18, y(-60)), (AX + 16, y(-40)), (AX + 11, y(-28)), (AX - 12, y(-28)), (AX - 17, y(-42)), (AX - 18, y(-60))], fill=LEATHER)
    d.polygon([(AX + 6, y(-70)), (AX + 18, y(-60)), (AX + 16, y(-40)), (AX + 11, y(-29)), (AX + 3, y(-29)), (AX + 9, y(-48))], fill=LEATHER_D)
    d.line([(AX - 13, y(-70)), (AX - 16, y(-60)), (AX - 15, y(-45))], fill=LEATHER_L, width=2)
    for r, c in ((10, STITCH), (7, RED), (4, STITCH), (1, RED)):
        d.ellipse([AX + 1 - r, y(-52) - r, AX + 1 + r, y(-52) + r], fill=c)
    for v in range(-70, -30, 5):                                    # seam
        d.line([(AX - 10, y(v)), (AX - 7, y(v + 2))], fill=STITCH)
    d.line([(AX - 8, y(-71)), (AX - 9, y(-29))], fill=LEATHER_D)
    d.rectangle([AX - 14, y(-40), AX - 7, y(-34)], fill=LEATHER_L)  # patch
    d.point([(AX - 13, y(-39)), (AX - 8, y(-39)), (AX - 13, y(-35)), (AX - 8, y(-35))], fill=INK)
    d.rectangle([AX - 17, y(-33), AX + 15, y(-31)], fill=IRON_D)    # belt
    d.rectangle([AX - 4, y(-34), AX + 1, y(-30)], fill=IRON_L)
    d.rectangle([AX - 5, y(-76), AX + 4, y(-71)], fill=STITCH)      # rope neck
    d.line([(AX - 5, y(-74)), (AX + 4, y(-73))], fill=WOOD)
    d.ellipse([AX - 11, y(-96), AX + 11, y(-75)], fill=LEATHER)
    d.chord([AX - 11, y(-96), AX + 11, y(-75)], -60, 80, fill=LEATHER_D)
    for ex in (-3, 5):                                              # stitched X eyes
        d.line([(AX + ex - 2, y(-89)), (AX + ex + 2, y(-85))], fill=INK)
        d.line([(AX + ex + 2, y(-89)), (AX + ex - 2, y(-85))], fill=INK)
    d.line([(AX - 4, y(-81)), (AX + 7, y(-81))], fill=INK)
    for x in (-2, 1, 4):
        d.line([(AX + x, y(-83)), (AX + x, y(-79))], fill=INK)
    for bx, by, r in ((9, -64, 3), (-9, -55, 2), (13, -45, 2), (4, -91, 2), (-6, -31, 2)):
        d.ellipse([AX + bx - r, y(by) - r, AX + bx + r, y(by) + r], fill=BLOOD)
        d.line([(AX + bx, y(by)), (AX + bx, y(by) + r * 3)], fill=BLOOD_D)
    if split:                                                       # burst seam, straw and gore spilling
        d.polygon([(AX - 2, y(-62)), (AX + 6, y(-50)), (AX + 1, y(-38)), (AX - 5, y(-50))], fill=BLOOD_D)
        for sx, sy in ((-3, -46), (2, -42), (5, -50), (-1, -36), (7, -40)):
            d.line([(AX, y(-50)), (AX + sx * 2, y(sy))], fill=(190, 160, 90, 255))
    return outline(im)


def arm(shoulder, hand, drop=0, mace=True):
    """a wooden arm from the shoulder to the hand, with a chained spiked weight (or a plank pad)"""
    im, d = layer()
    sx, sy = AX + shoulder[0], AY + shoulder[1] + drop
    hx, hy = AX + hand[0], AY + hand[1] + drop
    d.line([(sx, sy), (hx, hy)], fill=WOOD, width=5)
    d.line([(sx, sy + 2), (hx, hy + 2)], fill=WOOD_D, width=1)
    d.rectangle([sx - 3, sy - 3, sx + 3, sy + 3], fill=IRON)
    if mace:
        d.ellipse([hx - 6, hy - 6, hx + 6, hy + 6], fill=IRON_D)
        d.ellipse([hx - 4, hy - 5, hx + 1, hy], fill=IRON_L)
        for a in range(0, 360, 60):
            c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
            d.line([(hx + 5 * c, hy + 5 * s), (hx + 10 * c, hy + 10 * s)], fill=IRON, width=2)
        d.point([(hx + 3, hy + 3), (hx + 4, hy + 2), (hx + 2, hy + 5)], fill=BLOOD)
    else:
        d.rectangle([hx - 4, hy - 7, hx + 4, hy + 7], fill=LEATHER_D)
        d.line([(hx - 2, hy - 5), (hx - 2, hy + 5)], fill=LEATHER_L)
    return outline(im)


def shear(im, lean, pivot=AY - 30):
    """push the top sideways by `lean` px (whole-pixel row shifts, nothing is blurred)"""
    if not lean:
        return im
    a = np.array(im)
    out = np.zeros_like(a)
    for y in range(CH):
        k = int(round(lean * max(0, pivot - y) / 60.0))
        out[y] = np.roll(a[y], k, 0)
    return Image.fromarray(out, 'RGBA')


def frame(lean=0, drop=0, hand=(30, -46), back=(-24, -60), guard=False, split=False, fall=0):
    top, _ = layer()
    top.alpha_composite(arm((-12, -64), back, drop, mace=False))
    top.alpha_composite(body(drop, split))
    if guard:
        top.alpha_composite(arm((10, -64), (22, hand[1]), drop, mace=False))
        top.alpha_composite(arm((4, -56), (20, hand[1] + 12), drop, mace=False))
    else:
        top.alpha_composite(arm((11, -62), hand, drop))
    top = shear(top, lean)
    if fall:
        top = top.rotate(fall, resample=Image.NEAREST, center=(AX - 4, AY - 12), translate=(int(34 * fall / 90), -int(4 * fall / 90)))
    im, _ = layer()
    im.alpha_composite(base())
    im.alpha_composite(top)
    return im


ANIMS = {
    'idle': [frame(0), frame(1, 0, (30, -45)), frame(2, 1, (31, -45)), frame(1, 0, (30, -46))],
    'walk': [frame(1)],
    'retreat': [frame(-1)],
    'crouch': [frame(0, 12, (30, -34), (-24, -50))],
    'jump': [frame(0, -4)],
    # mid swing: wind back, hold (the tell), strike, follow through
    'attack': [frame(-3, 0, (6, -88)), frame(-8, 0, (-14, -92)), frame(-8, 0, (-18, -88)), frame(10, 0, (50, -56)), frame(8, 2, (46, -38)), frame(2, 0, (32, -44))],
    # low swing: the sack sinks and the mace drops to ankle height
    'low': [frame(-2, 8, (4, -44)), frame(-6, 14, (-16, -34)), frame(-6, 16, (-18, -30)), frame(8, 18, (46, -30)), frame(8, 18, (54, -28)), frame(2, 8, (34, -36))],
    'block': [frame(-3, 0, (24, -66), guard=True), frame(-4, 0, (24, -66), guard=True)],
    'lowblock': [frame(-2, 13, (24, -52), guard=True), frame(-3, 14, (24, -52), guard=True)],
    'hit': [frame(-14, 2, (22, -30), (-34, -66)), frame(-10, 1, (24, -34), (-30, -62)), frame(6, 0, (32, -44)), frame(-2)],
    'guardbreak': [frame(-12, 3, (16, -26), (-30, -34)), frame(-10, 4, (18, -26), (-28, -34)), frame(-12, 3, (16, -26), (-30, -34)), frame(-8, 4, (18, -28), (-28, -36))],
    'ko': [frame(-10, 2, split=True), frame(-6, 4, split=True, fall=18), frame(0, 6, split=True, fall=40), frame(0, 8, split=True, fall=66), frame(0, 8, split=True, fall=84), frame(0, 9, split=True, fall=88)],
    'victory': [frame(0, 0, (14, -94)), frame(2, 0, (16, -92))],
}

if __name__ == '__main__':
    os.makedirs('assets/sprites/dummy', exist_ok=True)
    for name, frames in ANIMS.items():
        strip = Image.new('RGBA', (CW * len(frames), CH), (0, 0, 0, 0))
        for i, f in enumerate(frames):
            strip.paste(f, (i * CW, 0))
        strip.save('assets/sprites/dummy/%s.png' % name, optimize=True)
    ref = Image.open('assets/ui/portrait_leech.png')
    p = ANIMS['idle'][0].crop((AX - 20, AY - 100, AX + 20, AY - 60)).resize(ref.size, Image.NEAREST)
    bg = Image.new('RGBA', ref.size, (32, 18, 20, 255))
    bg.alpha_composite(p)
    bg.save('assets/ui/portrait_dummy.png')
    names = list(ANIMS)
    prev = Image.new('RGBA', (CW * 6, CH * len(names)), (60, 44, 52, 255))
    for r, n in enumerate(names):
        for i, f in enumerate(ANIMS[n]):
            prev.alpha_composite(f, (i * CW, r * CH))
    import sys
    if len(sys.argv) > 1:
        prev.resize((prev.width * 2, prev.height * 2), Image.NEAREST).save(sys.argv[1])
    print({n: len(v) for n, v in ANIMS.items()}, ref.size)
