"""Cut the generated Bastion pose sheets (on green) into the game's sprite strips.
python tools/anim/bastion_import.py     (run from the repo root)
The standing frame IS the approved artwork; every generated frame is colour-matched, reduced to its palette and outlined like it.
The walk is the artist's own four frames (assets/source/bastion_walk_original.png), resized to the standing height and graded to the same colours.
Cells are 280x190 with the feet anchor at (140,178): 20 px wider each side and 40 px taller than the approved art, for the rear-up and the horn thrust."""
import numpy as np
from PIL import Image, ImageFilter

CW, CH = 280, 190
PADX, PADY = 20, 40
OUT = 'assets/sprites/bastion/'

approved = Image.new('RGBA', (CW, CH))
approved.paste(Image.open('assets/source/bastion_idle_approved.png').convert('RGBA').crop((0, 0, 240, 150)), (PADX, PADY))
AA = np.array(approved)
INK = AA[AA[..., 3] > 0][:, :3].astype(float)
MEAN, STD = INK.mean(0), INK.std(0)
_pal = Image.fromarray(INK.astype(np.uint8)[None, :, :], 'RGB')
PALETTE = _pal.quantize(255, method=Image.MEDIANCUT, dither=Image.NONE)
OUTLINE = tuple(int(v) for v in INK[INK.sum(1) <= np.percentile(INK.sum(1), 8)].mean(0))
BX0, BY0, BX1, BY1 = approved.getbbox()
GROUND = BY1 - 1


def cut(path):
    """frames of a sheet in reading order, whatever grid the generator drew; background removed"""
    rgb = np.array(Image.open(path).convert('RGB')).astype(int)
    h, w, _ = rgb.shape
    ink = ~(rgb[..., 1] - np.maximum(rgb[..., 0], rgb[..., 2]) > 60)
    black = rgb.sum(-1) < 90
    for x in np.nonzero(black.mean(0) > 0.7)[0]:
        ink[:, max(0, x - 2):x + 3] = False
    for y in np.nonzero(black.mean(1) > 0.7)[0]:
        ink[max(0, y - 2):y + 3, :] = False
    seen = np.zeros((h, w), bool)
    comps = []
    for y0, x0 in zip(*np.nonzero(ink)):
        if seen[y0, x0]:
            continue
        seen[y0, x0] = True
        stack, comp = [(y0, x0)], []
        while stack:
            y, x = stack.pop()
            comp.append((y, x))
            for ny, nx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                if 0 <= ny < h and 0 <= nx < w and ink[ny, nx] and not seen[ny, nx]:
                    seen[ny, nx] = True
                    stack.append((ny, nx))
        if len(comp) >= 30:
            comps.append(np.array(comp))
    big = []
    for p in comps:
        if len(p) < 5000:
            continue
        y0, y1 = p[:, 0].min(), p[:, 0].max()
        if y1 - y0 > 320:      # two bodies that touch: split at the thinnest row between them
            counts = np.bincount(p[:, 0] - y0)
            a, b = len(counts) // 3, 2 * len(counts) // 3
            at = y0 + a + int(np.argmin(counts[a:b]))
            big += [p[p[:, 0] < at], p[p[:, 0] > at]]
        else:
            big.append(p)
    for p in comps:
        if len(p) < 5000:
            c = p.mean(0)
            i = int(np.argmin([np.hypot(*(c - b.mean(0))) for b in big]))
            big[i] = np.concatenate([big[i], p])
    big.sort(key=lambda p: p[:, 0].max())
    rows = []
    for p in big:      # a new row starts where the ground line jumps
        if not rows or p[:, 0].max() - rows[-1][-1][:, 0].max() > 90:
            rows.append([])
        rows[-1].append(p)
    frames = []
    for row in rows:
        for p in sorted(row, key=lambda p: p[:, 1].mean()):
            (y0, x0), (y1, x1) = p.min(0), p.max(0)
            im = np.zeros((y1 - y0 + 1, x1 - x0 + 1, 4), np.uint8)
            im[p[:, 0] - y0, p[:, 1] - x0, :3] = rgb[p[:, 0], p[:, 1]]
            im[p[:, 0] - y0, p[:, 1] - x0, 3] = 255
            frames.append(Image.fromarray(im, 'RGBA'))
    return frames


def erode(mask):
    m = np.pad(mask, 1)
    return m[1:-1, 1:-1] & m[:-2, 1:-1] & m[2:, 1:-1] & m[1:-1, :-2] & m[1:-1, 2:]


def finish(im, scale, mean, std, trim=True):
    a = np.array(im).astype(float)
    a[..., :3] = np.clip((a[..., :3] - mean) * (STD / std) + MEAN, 0, 255)
    if trim:
        a[..., 3] = np.where(erode(a[..., 3] > 0), 255, 0)      # the outermost source pixel is half green
    a[a[..., 3] == 0, :3] = OUTLINE
    s = Image.fromarray(a.astype(np.uint8), 'RGBA').resize((round(im.width * scale), round(im.height * scale)), Image.LANCZOS)
    alpha = np.array(s.getchannel('A')) > 127
    rgb = s.convert('RGB').filter(ImageFilter.UnsharpMask(radius=0.8, percent=90, threshold=0))
    out = np.array(rgb.quantize(palette=PALETTE, dither=Image.NONE).convert('RGBA'))
    out[..., 3] = np.where(alpha, 255, 0)
    out[alpha & ~erode(alpha), :3] = OUTLINE
    out = Image.fromarray(out, 'RGBA')
    return out.crop(out.getbbox())


def place(im, x):
    cell = Image.new('RGBA', (CW, CH))
    cell.paste(im, (int(x), GROUND + 1 - im.height), im)
    return cell


def best_x(im, ref, start, reach=45, feet=False):
    """x that lays this frame's rear half over the reference's (the head and horns swing; the haunches do not)"""
    r = np.array(ref).astype(int)
    mask = r[..., 3] > 0
    mask[:, :BX0], mask[:, BX0 + 100:] = False, False
    if feet:
        mask[:GROUND - 32] = False
    best = None
    for x in range(int(start) - reach, int(start) + reach + 1):
        c = np.array(place(im, x)).astype(int)
        d = np.abs(c[..., :3] - r[..., :3]).sum(-1)
        d[c[..., 3] == 0] = 220
        score = d[mask].mean()
        if best is None or score < best[0]:
            best = (score, x)
    return best[1]


def mid(im):
    return (BX0 + BX1) / 2 - im.width / 2


def fit_scale(raw, guess, mean, std):
    """the size at which this sheet's standing frame lies best over the approved one"""
    r = np.array(approved).astype(int)
    best = None
    for k in np.arange(0.93, 1.071, 0.01):
        im = finish(raw, guess * k, mean, std)
        c = np.array(place(im, best_x(im, approved, mid(im), 20))).astype(int)
        d = np.abs(c[..., :3] - r[..., :3]).sum(-1)
        d[(c[..., 3] == 0) != (r[..., 3] == 0)] = 220
        score = d[(c[..., 3] > 0) | (r[..., 3] > 0)].mean()
        if best is None or score < best[0]:
            best = (score, guess * k)
    return best[1]


def load(name, count, groups, feet=(), centred=()):
    """game cells of one sheet. `groups` = [(first frame, standing frame)]: the generator drifts in size between rows, so each run of rows takes its scale from its own standing pose"""
    raw = cut('assets/source/bastion_sheet_%s.png' % name)
    assert len(raw) == count, (name, len(raw))
    settings = []
    for first, standing in groups:
        px = np.array(raw[standing])
        px = px[px[..., 3] > 0][:, :3].astype(float)
        mean, std = px.mean(0), px.std(0)
        guess = ((BX1 - BX0) / raw[standing].width + (BY1 - BY0) / raw[standing].height) / 2
        scale = fit_scale(raw[standing], guess, mean, std)
        print(name, 'from', first, 'scale', round(scale, 3))
        settings.append((first, scale, mean, std))
    cells = []
    for i, f in enumerate(raw):
        _, scale, mean, std = [s for s in settings if s[0] <= i][-1]
        im = finish(f, scale, mean, std)
        cell = place(im, mid(im) if i in centred else best_x(im, approved, mid(im), feet=i in feet))
        lost = int((np.array(im)[..., 3] > 0).sum() - (np.array(cell)[..., 3] > 0).sum())
        if lost > 40:
            print(name, i, 'clipped', lost, 'px')
        cells.append(cell)
    return cells


def sink(base, dy):
    """the upper body drops dy px onto planted feet (crouch, breath, brace)"""
    a = np.array(base)
    full, still = GROUND - 42, GROUND - 14
    f = np.zeros_like(a)
    for y in range(CH):
        t = min(1, max(0, (still - y) / (still - full)))
        ny = min(CH - 1, y + int(round(dy * t)))
        m = a[y, :, 3] > 0
        f[ny][m] = a[y][m]
    return Image.fromarray(f, 'RGBA')


def lunge(base, dx):
    """the body drives forward (dx > 0) or loads back (dx < 0): two thirds leans over the planted feet, one third is a step"""
    a = np.array(base)
    full, still = GROUND - 40, GROUND - 6
    f = np.zeros_like(a)
    step = int(round(dx * 0.35))
    for y in range(CH):
        t = min(1, max(0, (still - y) / (still - full)))
        n = step + int(round(dx * 0.65 * t))
        f[y] = np.roll(a[y], n, axis=0)
    return Image.fromarray(f, 'RGBA')


def strip(name, frames):
    im = Image.new('RGBA', (CW * len(frames), CH))
    for i, f in enumerate(frames):
        im.paste(f, (i * CW, 0))
    im.save(OUT + name + '.png', optimize=True)


def walk_frames():
    """the artist's walk, as tall as the stance and in its colours"""
    sheet = Image.open('assets/source/bastion_walk_original.png').convert('RGBA')
    cells = [sheet.crop((i * 240, 0, i * 240 + 240, 150)) for i in range(4)]
    boxes = [c.getbbox() for c in cells]
    scale = (BY1 - BY0) / float(np.mean([b[3] - b[1] for b in boxes]))
    centre = float(np.mean([(b[0] + b[2]) / 2 for b in boxes]))
    out = []
    for c, b in zip(cells, boxes):
        px = np.array(c)
        px = px[px[..., 3] > 0][:, :3].astype(float)
        part = finish(c.crop(b), scale, px.mean(0), px.std(0), trim=False)
        cell = Image.new('RGBA', (CW, CH))
        x = (BX0 + BX1) / 2 + ((b[0] + b[2]) / 2 - centre) * scale - part.width / 2
        y = GROUND + 1 - part.height - round((138 - b[3]) * scale)
        cell.paste(part, (int(round(x)), int(y)), part)
        out.append(cell)
    print('walk scale', round(scale, 3))
    return out


STAND = approved
A = load('attack', 16, [(0, 0)])
H = load('high', 12, [(0, 0), (8, 11)], feet={3, 4, 5})
L = load('low', 12, [(0, 0)])
S = load('crush', 14, [(0, 0), (8, 13)], feet={2, 3, 4, 5, 6})
C = load('charge', 12, [(0, 0)])
R = load('react', 12, [(0, 0)])
K = load('ko', 12, [(0, 0)], centred={7})

# every move leaves from and returns to the very same standing frame
attack = [STAND, A[1], A[2], lunge(A[2], -6), lunge(A[3], -8), lunge(A[4], -2),       # 0-5 wind-up
          lunge(A[6], 13), lunge(A[7], 17),                                            # 6-7 the horn drives in and flicks up
          lunge(A[7], 10), lunge(A[8], 6), lunge(A[9], 3), STAND]
high = [STAND, H[1], H[2], H[3], H[4], lunge(H[5], 8),                                  # 0-5 rears back, jaws wide
        lunge(H[6], 20),                                                                # 6 snap
        lunge(H[7], 18), lunge(H[7], 14), lunge(H[8], 8), lunge(H[9], 3), STAND]
low = [STAND, L[4], sink(L[5], 5), lunge(sink(L[5], 7), -6), lunge(sink(L[8], 8), -9),  # 0-4 head down, load back
       lunge(sink(L[5], 8), 14), lunge(sink(L[7], 8), 20),                              # 5-6 the sweep
       lunge(sink(L[7], 6), 18), lunge(sink(L[8], 4), 10), lunge(L[9], 5), sink(STAND, 3), STAND]
crush = [STAND, S[1], S[2], S[4], S[5], S[6], S[7], S[9], S[10], S[8], S[11], STAND]    # 3-5 underside exposed, 6-7 the slam
charge = [STAND, sink(C[3], 4), lunge(sink(C[3], 7), -9), lunge(C[4], -5), C[5], C[6], C[7], C[8], C[10], C[11], sink(STAND, 3), STAND]

strip('attack', attack)
strip('high', high)
strip('low', low)
strip('special1', crush)
strip('special2', charge)
strip('counter', [attack[i] for i in (0, 3, 5, 6, 7, 8, 9, 11)])
strip('idle', [sink(STAND, d) for d in (0, 0, 0, 1, 1, 2, 2, 2, 1, 1, 0, 0)])
walk = walk_frames()
strip('walk', walk)
strip('retreat', walk[::-1])
tucked = R[5]
strip('block', [lunge(STAND, -3), sink(tucked, 3), sink(tucked, 6), sink(tucked, 6), sink(tucked, 6), sink(tucked, 6)])
strip('lowblock', [sink(tucked, 5), sink(tucked, 9), sink(tucked, 12), sink(tucked, 12), sink(tucked, 12), sink(tucked, 12)])
strip('crouch', [sink(STAND, d) for d in (4, 8, 11, 11)])
strip('dashprep', [STAND, sink(STAND, 3), lunge(sink(STAND, 6), -4), lunge(sink(STAND, 8), -7), lunge(sink(STAND, 9), -8), lunge(sink(STAND, 9), -8)])
strip('jump', [sink(STAND, 9), R[7], R[8], R[8], R[8], R[7], sink(STAND, 4), sink(STAND, 7)])
strip('landing', [sink(STAND, d) for d in (11, 12, 9, 6, 3, 0)])
strip('hit', [R[1], R[1], lunge(STAND, -4), STAND])
strip('heavyhit', [R[1], lunge(R[1], -10), lunge(R[1], -8), lunge(R[10], -6), lunge(STAND, -3), STAND])
strip('guardbreak', [R[1], R[10], R[10], R[10], sink(R[10], 4), sink(STAND, 7)])
strip('intro', [STAND, sink(STAND, 6), S[2], S[4], S[5], S[5], S[6], S[7], S[8], STAND])
strip('victory', [STAND, H[2], H[3], H[4], H[4], H[3], H[2], STAND])
strip('ko', [R[1], K[1], K[3], K[4], K[4], K[5], K[5], K[7], K[7], K[7]])
print('done')
