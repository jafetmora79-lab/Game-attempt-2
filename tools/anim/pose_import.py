"""The owner's generated DEFEAT + BLOCK sheets (3 x 3: six defeat frames, then three block frames) -> assets/sprites/<form>/ko.png and block.png.
Cell, anchor and frame counts stay as they were: the game's defeat strip is 20 steps in a roomier cell (data/ending_cells.js), so the six frames are held
for several steps each and the last one stays. Run from the repo root: python tools/anim/pose_import.py [form ...]"""
import os, shutil, sys
from PIL import Image
from special_import import mask_magenta, blobs, shrink, tone_table

JOBS = {'jug5': dict(src='poses_ko_block_jug5.png', cell=(136, 80), anchor=(68, 76), ko_cell=(176, 108), ko_anchor=(88, 104)),
        'jug6': dict(src='poses_ko_block_jug6.png', cell=(211, 107), anchor=(105, 97), ko_cell=(251, 135), ko_anchor=(125, 125))}
# which of the six defeat frames each of the 20 steps shows
FALL = [0, 0, 1, 1, 2, 2, 3, 3, 3, 4, 4, 4] + [5] * 8


def run(form):
    j = JOBS[form]; out_dir = 'assets/sprites/%s/' % form; (CW, CH), (AX, AY) = j['cell'], j['anchor']
    art = mask_magenta(Image.open('assets/source/' + j['src']).convert('RGB')); cells = blobs(art, 3, 3)
    stand = Image.open(out_dir + 'idle.png').convert('RGBA').crop((0, 0, CW, CH)); idle = stand.getbbox()

    def piece(n):
        pts = cells[(n // 3, n % 3)]; xs = [p[0] for p in pts]; ys = [p[1] for p in pts]
        box = (min(xs), min(ys), max(xs) + 1, max(ys) + 1)
        out = Image.new('RGBA', (box[2] - box[0], box[3] - box[1])); s = art.load(); d = out.load()
        for x, y in pts:
            d[x - box[0], y - box[1]] = s[x, y]
        return out

    # one scale for the whole sheet, from the first block frame (still almost standing)
    first = piece(6)
    K = (((idle[2] - idle[0]) * (idle[3] - idle[1])) / float(first.width * first.height)) ** 0.5
    lut = tone_table(shrink(first, K), stand)
    palette = list({c[:3] for _, c in stand.getcolors(1 << 20) if c[3] > 200} |
                   {c[:3] for _, c in Image.open(out_dir + 'idle.png').convert('RGBA').getcolors(1 << 20) if c[3] > 200})
    cache = {}

    def nearest(c):
        if c not in cache:
            r, g, b = c
            cache[c] = min(palette, key=lambda q: 2 * (r - q[0]) ** 2 + 4 * (g - q[1]) ** 2 + 3 * (b - q[2]) ** 2)
        return cache[c]

    def game(n, size, anchor):
        W, H = size; ground = anchor[1] + idle[3] - AY; im = piece(n)
        small = shrink(im, min(K, ground / float(im.height), W / float(im.width)))
        p = small.load()
        for y in range(small.height):
            for x in range(small.width):
                if p[x, y][3]:
                    r, g, b = p[x, y][:3]
                    p[x, y] = nearest((lut[0][r], lut[1][g], lut[2][b])) + (255,)
        cell = Image.new('RGBA', size)      # centred on the idle's middle, feet on the idle's ground line
        x = round(anchor[0] - AX + (idle[0] + idle[2]) / 2.0 - small.width / 2.0)
        cell.alpha_composite(small, (max(0, min(W - small.width, x)), ground - small.height))
        return cell

    for anim, frames, size, anchor in (('ko', FALL, j['ko_cell'], j['ko_anchor']), ('block', [6, 7, 8], (CW, CH), (AX, AY))):
        old = 'assets/source/%s_%s_before.png' % (form, anim)
        if not os.path.exists(old):
            shutil.copy(out_dir + anim + '.png', old)
        assert Image.open(old).size == (size[0] * len(frames), size[1]), (form, anim, Image.open(old).size)
        out = Image.new('RGBA', (size[0] * len(frames), size[1]))
        made = {n: game(n, size, anchor) for n in set(frames)}
        for i, n in enumerate(frames):
            out.alpha_composite(made[n], (i * size[0], 0))
        out.save(out_dir + anim + '.png')
    print(form, 'scale %.3f' % K)


for form in (sys.argv[1:] or list(JOBS)):
    run(form)
