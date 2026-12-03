"""Cleans Pixel Lab / reference frames and packs one horizontal strip per animation.
Hard alpha only, specks removed (never colours), feet anchored, nearest-neighbour only. Squash states drop whole pixel rows."""
import os, numpy as np
from PIL import Image
from scipy import ndimage as ndi
OLD = 'assets/source/specimen007_original/'
def ld(p): return Image.open(p).convert('RGBA')
MINSZ = [12]
def clean(im):
    a = np.asarray(im).copy(); a[:, :, 3] = np.where(a[:, :, 3] >= 128, 255, 0)
    lab, n = ndi.label(a[:, :, 3] > 0, structure=np.ones((3, 3)))
    if n > 1:
        sz = ndi.sum(a[:, :, 3] > 0, lab, range(1, n + 1))
        for i, s in enumerate(sz, 1):
            if s < MINSZ[0]: a[lab == i] = 0
    a[a[:, :, 3] == 0] = 0
    return Image.fromarray(a, 'RGBA')
def purge_red(im):
    """remove saturated-red stray blobs low on the Leech (its eyes are all in the top half) - generator artifact"""
    a = np.asarray(im).copy(); x0, y0, x1, y1 = im.getchannel('A').getbbox(); lim = y0 + int((y1 - y0) * 0.62)
    m = (a[:, :, 0] > 170) & (a[:, :, 1] < 90) & (a[:, :, 2] < 90) & (a[:, :, 3] > 0); m[:lim] = False
    m = ndi.binary_dilation(m, iterations=1) & (a[:, :, 3] > 0) & (a[:, :, 0] > 120) & (a[:, :, 1] < 110); m[:lim] = False
    a[m] = 0; return Image.fromarray(a, 'RGBA')
def bbox(im): return im.getchannel('A').getbbox()
def rowdrop(im, k, top=.25, bot=.25):
    """squash by removing k whole pixel rows from the body (feet stay planted)"""
    if k <= 0: return im
    x0, y0, x1, y1 = bbox(im); h = y1 - y0
    r0, r1 = y0 + int(h * top), y1 - int(h * bot)
    drop = set(np.linspace(r0, r1 - 1, k).astype(int))
    keep = [y for y in range(im.height) if y not in drop]
    out = Image.new('RGBA', im.size, (0, 0, 0, 0))
    a = np.asarray(im)[keep]; out.paste(Image.fromarray(a, 'RGBA'), (0, im.height - len(keep)))
    return out
def build(creature, cell, anims, src, minsz=12):
    MINSZ[0] = minsz
    os.makedirs(f'assets/sprites/{creature}', exist_ok=True)
    idle0 = clean(src('idle', 0)); ib = bbox(idle0)
    ax, ay = (ib[0] + ib[2]) // 2, ib[3]       # feet anchor of idle frame 0 (centre, bottom)
    meta = {}
    for name, spec in anims.items():
        frames = []
        for s in spec:
            kind, key, idx, k = s
            im = clean(src(key, idx)); ref = clean(src(key, 0))
            rb = bbox(ref); dx = ax - (rb[0] + rb[2]) // 2; dy = ay - rb[3]
            cv = Image.new('RGBA', cell, (0, 0, 0, 0)); cv.paste(im, (dx, dy), im)
            frames.append(clean(rowdrop(purge_red(cv) if creature == 'leech' else cv, k)))
        W = Image.new('RGBA', (cell[0] * len(frames), cell[1]), (0, 0, 0, 0))
        for i, f in enumerate(frames): W.paste(f, (i * cell[0], 0))
        W.save(f'assets/sprites/{creature}/{name}.png'); meta[name] = len(frames)
    print(creature, 'anchor', (ax, ay), 'cell', cell, meta)
    return (ax, ay), meta
def F(key, *idx, k=0): return [('f', key, i, k) for i in idx]
# ---- The Leech (faces right) ----
L = {
 'idle': F('idle_loop', *range(8)), 'walk': F('walk_loop', *range(8)),
 'crouch': F('idle_loop', 0, k=3) + F('idle_loop', 0, k=6) + F('idle_loop', 0, k=9),
 'jump': F('idle_loop', 0, k=8) + F('walk_loop', 3, 4, 4, 3) + F('idle_loop', 0, k=7),
 'attack': F('lunge_loop', 0, 1, 2, 3, 2, 1, 0), 'high': F('lunge_loop', 0, 1, 2, 3, 2, 1, 0),
 'low': F('low_loop', *range(9)), 'special1': F('lunge_loop', 0, 1, 2, 3, 2, 1, 0),
 'block': F('block_loop', 1, 2, 3, 3), 'lowblock': F('block_loop', 1, 2, 3, 3, k=8),
 'hit': F('hit_loop', 1, 2, 3, 4, 5), 'guardbreak': F('hit_loop', 1, k=3) + F('hit_loop', 2, k=7) + F('hit_loop', 3, k=7) + F('hit_loop', 4, k=3),
 'ko': F('ko', *range(9)), 'victory': F('idle_loop', *range(8)),
}
def leech_src2(key, i):
    return ld(f'assets/source/pixellab/leech/{"idle_loop" if key=="idle" else key}_{i}.png')
# ---- Specimen 007 (faces left) ----
def spec_src(key, i):
    if key == 'idle': key = 'idle6'
    if key in ('idle6', 'walk6', 'attack6'): return ld(f'{OLD}{key}_{i}.png')
    return ld(f'assets/source/pixellab/specimen007/{key}_{i}.png')
S = {
 'idle': F('idle6', *range(8)), 'walk': F('walk6', *range(8)),
 'crouch': F('crouch_loop', 1) + F('crouch_loop', 2, k=6) + F('crouch_loop', 3, k=12) + F('crouch_loop', 3, k=16),
 'jump': F('jump_loop', 1, 2, 3, 4, 4, 5) + F('jump_loop', 6, k=7),
 'attack': F('attack6', *range(9)), 'high': F('high_loop', *range(9)), 'low': F('low_loop', *range(9)),
 'special1': F('attack6', *range(9)), 'special2': F('high_loop', *range(9)),
 'block': F('block_loop', *range(1, 5)), 'lowblock': F('block_loop', *range(1, 5), k=14),
 'hit': F('hit_loop', *range(1, 6)), 'guardbreak': F('hit_loop', 1, k=8) + F('hit_loop', 2, k=14) + F('hit_loop', 3, k=14) + F('hit_loop', 4, k=8),
 'ko': F('ko', *range(9)), 'victory': F('idle6', *range(8)),
}
if __name__ == '__main__':
    import json
    out = {}
    out['leech'] = build('leech', (140, 90), L, lambda k, i: leech_src2(k, i), 45)
    out['specimen007'] = build('specimen007', (160, 120), S, spec_src)
    json.dump({c: {'anchor': v[0], 'frames': v[1]} for c, v in out.items()}, open('work/sprite_meta.json', 'w'))

# ---------------------------------------------------------------------------------------------------------------
# Idle / victory loops are built from the clean idle frame instead of the generator frames: Pixel Lab re-draws the
# texture every frame (shimmer), lifts the whole body (feet slide) and its last frame does not close the loop.
# Here the body breathes by whole-pixel row stretch (feet planted, weight grows toward the top) with a 1px tendril sway;
# the cycle is a perfect sine so the loop seam is invisible.
def breathe(base, n, amp, sway, anchor_y):
    a = np.asarray(base); H, W = a.shape[:2]; ys = np.where(a[:, :, 3].any(1))[0]; top, bot = ys.min(), anchor_y
    out = []
    for i in range(n):
        p = 2 * np.pi * i / n; b = (1 - np.cos(p)) / 2
        fr = np.zeros_like(a)
        for y in range(H):
            w = min(1.0, max(0.0, (bot - y) / max(1, bot - top)))
            src = int(round(y + amp * b * w ** 1.3))                        # dest row y shows source row y+shift: the body grows upward
            if 0 <= src < H:
                dx = int(round(sway * np.sin(p + y * 0.09) * w ** 2)); row = a[src]
                fr[y] = np.roll(row, dx, axis=0) if dx else row
        out.append(Image.fromarray(fr, 'RGBA'))
    return out
def proc_idle(creature, cell, anchor_y, amp, sway, n=16, vamp=1.0):
    base = Image.open(f'assets/sprites/{creature}/idle.png').crop((0, 0, cell[0], cell[1]))
    for name, k in (('idle', 1.0), ('victory', 1.6)):
        fr = breathe(base, n, amp * k, sway * k, anchor_y); W = Image.new('RGBA', (cell[0] * n, cell[1]), (0, 0, 0, 0))
        for i, f in enumerate(fr): W.paste(f, (i * cell[0], 0))
        W.save(f'assets/sprites/{creature}/{name}.png')
    print(creature, 'procedural idle/victory', n, 'frames')
if __name__ == '__main__':
    proc_idle('leech', (140, 90), 78, 4.5, 0.0)
    proc_idle('specimen007', (160, 120), 106, 3.0, 1.2)
