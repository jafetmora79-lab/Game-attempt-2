"""Builds the expedition robot sprite sheet from the approved 8-direction PixelLab sources (no API calls).
Driving frames: the tracks are animated programmatically (moving light/dark link bands inside hand-marked track polygons, dark-brown pixels only), so the
chassis, armour, scanner, claw and specimen tank stay pixel-identical in every frame and direction. Frame 0 = idle (original sprite), frames 1-4 = the driving cycle.
Every frame is placed on the same canvas so that the CENTRE OF THE TRACK FOOTPRINT (union of the track polygons) is the same canvas pixel: the sprite never shifts when turning.
Output: assets/expedition/robot.png + data/expedition_robot.js (BTK.EXPEDITION_ROBOT {w,h,ax,ay,frames,dirs:{name:row}}); preview GIF in docs/expedition/art/."""
import json, math
from PIL import Image, ImageDraw
S = 'assets/source/pixellab/exped/robot_dir/'
DIRS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west']
HEAD = {'north': (0, -1), 'north-east': (2, -1), 'east': (1, 0), 'south-east': (2, 1), 'south': (0, 1), 'south-west': (-2, 1), 'west': (-1, 0), 'north-west': (-2, -1)}
# track polygons in the 128 px source space (see docs: read off 5x crops of each direction)
TRK = {
 'north': [[(20, 74), (46, 72), (54, 100), (40, 110), (24, 100)], [(84, 74), (104, 74), (106, 96), (92, 102), (84, 92)]],
 'north-east': [[(58, 100), (75, 92), (100, 92), (104, 104), (92, 112), (66, 112)], [(22, 86), (40, 84), (58, 92), (58, 100), (40, 98), (24, 94)]],
 'east': [[(38, 92), (60, 88), (92, 90), (96, 100), (90, 110), (46, 110), (36, 102)]],
 'south-east': [[(26, 84), (48, 80), (74, 100), (70, 110), (40, 108), (26, 98)], [(70, 96), (94, 86), (104, 96), (98, 108), (78, 110)]],
 'south': [[(26, 76), (46, 76), (46, 104), (30, 104)], [(82, 76), (102, 76), (100, 104), (84, 104)]],
 'south-west': [[(60, 100), (78, 90), (100, 86), (106, 96), (98, 108), (70, 112)]],
 'west': [[(40, 92), (60, 88), (90, 90), (96, 100), (88, 110), (48, 110), (38, 102)]],
 'north-west': [[(26, 88), (48, 80), (80, 98), (78, 110), (44, 108), (26, 98)], [(80, 92), (100, 84), (108, 92), (104, 104), (88, 104)]]}
PERIOD = 8; AMP = 0.42
def mask_of(d, size):
    m = Image.new('L', size, 0); dr = ImageDraw.Draw(m)
    for poly in TRK[d]: dr.polygon(poly, fill=255)
    return m
def tread_pixel(p):  # dark brown tread/metal only: never yellow armour, green tank/wires, cyan lights, claw grey
    r, g, b, a = p; return a > 200 and max(r, g, b) <= 120 and r >= g and r >= b - 6 and (r - b) >= -4
def drive_frame(im, d, phase):
    out = im.copy(); px = out.load(); src = im.load(); m = mask_of(d, im.size).load(); hx, hy = HEAD[d]; hl = math.hypot(hx, hy); hx, hy = hx / hl, hy / hl
    for y in range(im.height):
        for x in range(im.width):
            if m[x, y] and tread_pixel(src[x, y]):
                t = ((x * hx + y * hy) + 2 * phase) % PERIOD; f = 1 + AMP if t < 2 else 1 - AMP if 4 <= t < 6 else 1.0
                r, g, b, a = src[x, y]; px[x, y] = (min(255, int(r * f)), min(255, int(g * f)), min(255, int(b * f)), a)
    return out
def footprint_centre(d):
    pts = [p for poly in TRK[d] for p in poly]; # centre of the union of the track polygons (area weighted)
    big = Image.new('L', (128, 128), 0); dr = ImageDraw.Draw(big)
    for poly in TRK[d]: dr.polygon(poly, fill=255)
    px = big.load(); sx = sy = n = 0
    for y in range(128):
        for x in range(128):
            if px[x, y]: sx += x; sy += y; n += 1
    return sx / n, sy / n
frames = {}; anchors = {}
for d in DIRS:
    im = Image.open(S + d + '.png').convert('RGBA'); frames[d] = [im] + [drive_frame(im, d, p) for p in range(4)]; anchors[d] = footprint_centre(d)
# symmetric views get a symmetric footprint centre (the polygons only mark the visible track, so their centroids are biased): front/back centred, SW = mirror of SE
anchors['north'] = (64.0, anchors['north'][1]); anchors['south'] = (64.0, anchors['south'][1]); anchors['south-west'] = (128 - anchors['south-east'][0], anchors['south-east'][1])
anchors['north-east'] = (128 - anchors['north-west'][0], anchors['north-west'][1]); anchors['east'] = (128 - anchors['west'][0], anchors['west'][1]); anchors['east'] = (anchors['east'][0], anchors['west'][1])
# one canvas for everything: size from the largest extent around the anchor (half-scale = 64 px art)
def half(im):  # box filter, then a hard alpha edge (no semi-transparent fringe)
    h = im.resize((im.width // 2, im.height // 2), Image.BOX); r, g, b, al = h.split(); return Image.merge('RGBA', (r, g, b, al.point(lambda v: 255 if v >= 110 else 0)))
ext = [0, 0, 0, 0]  # left, up, right, down relative to anchor at half scale
for d in DIRS:
    bb = half(frames[d][0]).getchannel('A').point(lambda a: 255 if a > 40 else 0).getbbox(); ax, ay = anchors[d][0] / 2, anchors[d][1] / 2
    ext = [max(ext[0], ax - bb[0]), max(ext[1], ay - bb[1]), max(ext[2], bb[2] - ax), max(ext[3], bb[3] - ay)]
AX, AY = math.ceil(ext[0]) + 1, math.ceil(ext[1]) + 1; CW, CH = AX + math.ceil(ext[2]) + 2, AY + math.ceil(ext[3]) + 2
sheet = Image.new('RGBA', (CW * 5, CH * 8))
for j, d in enumerate(DIRS):
    ax, ay = anchors[d][0] / 2, anchors[d][1] / 2
    for i, f in enumerate(frames[d]):
        cv = Image.new('RGBA', (CW, CH)); cv.alpha_composite(half(f), (int(round(AX - ax)), int(round(AY - ay)))); sheet.alpha_composite(cv, (i * CW, j * CH))
sheet.save('assets/expedition/robot.png')
open('data/expedition_robot.js', 'w').write('/* generated by tools/build_exped_robot.py */\nwindow.BTK = window.BTK || {};\nBTK.EXPEDITION_ROBOT = ' + json.dumps({'w': CW, 'h': CH, 'ax': AX, 'ay': AY, 'frames': 5, 'dirs': {d: j for j, d in enumerate(DIRS)}}) + ';\n')
# preview: 8 directions animating (gif, 3x) + a still contact sheet of the driving frames with the anchor marked
k = 3; gif = []
for p in range(4):
    cv = Image.new('RGBA', (4 * CW * k, 2 * CH * k), (44, 38, 44, 255))
    for j, d in enumerate(DIRS):
        cell = sheet.crop(((p + 1) * CW, j * CH, (p + 2) * CW, (j + 1) * CH)).resize((CW * k, CH * k), Image.NEAREST); cv.alpha_composite(cell, ((j % 4) * CW * k, (j // 4) * CH * k))
        ImageDraw.Draw(cv).rectangle([(j % 4) * CW * k + AX * k - 1, (j // 4) * CH * k + AY * k - 1, (j % 4) * CW * k + AX * k + 1, (j // 4) * CH * k + AY * k + 1], fill=(255, 60, 60, 255))
    gif.append(cv.convert('P', palette=Image.ADAPTIVE))
gif[0].save('docs/expedition/art/robot_drive.gif', save_all=True, append_images=gif[1:], duration=120, loop=0, disposal=2)
rows = Image.new('RGBA', (5 * CW * 2, 8 * CH * 2), (44, 38, 44, 255)); rows.alpha_composite(sheet.resize((5 * CW * 2, 8 * CH * 2), Image.NEAREST)); rows.save('docs/expedition/art/robot_sheet_preview.png')
print('canvas', CW, CH, 'anchor', AX, AY, {d: tuple(round(v / 2, 1) for v in anchors[d]) for d in DIRS})
