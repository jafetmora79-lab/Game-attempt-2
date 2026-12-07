"""Cut the generated Ravager pose sheets (on green) into the game's sprite strips.
python tools/anim/ravager_import.py     (run from the repo root)
The standing frame IS the approved artwork; every generated frame is colour-matched, reduced to its palette and outlined like it.
The walk moves the four legs of that standing frame (the old rigged walk tore at the joints); the run uses the generated gallop poses.
Cells are 320x190 with the feet anchor at (160,178): 40 px wider each side and 40 px taller than the approved art, for the lunges and the howl."""
import numpy as np
from PIL import Image, ImageFilter

CW, CH = 320, 190
PADX, PADY = 40, 40
OUT = 'assets/sprites/ravager/'

approved = Image.new('RGBA', (CW, CH))
approved.paste(Image.open('assets/source/ravager_idle_approved.png').convert('RGBA').crop((0, 0, 240, 150)), (PADX, PADY))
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
    mask[:, :BX0 + 30], mask[:, BX0 + 120:] = False, False      # hips and ribs: the tail curls and the head strikes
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
    raw = cut('assets/source/ravager_sheet_%s.png' % name)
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


# WALK: the four legs of the standing frame stride in diagonal pairs. Masks are in cell pixels; each leg swings below its hip row.
def legs():
    yy, xx = np.mgrid[0:CH, 0:CW]
    x, y = xx - PADX, yy - PADY
    front_split = np.minimum(150 + (y - 96), 172)
    return (  # mask, hip row, stride phase, near side
        ((x >= 36) & (x < 97) & (y >= 96), 96 + PADY, 0.0, True),                      # near hind
        ((x >= 97) & (x < 133) & (y >= 103), 103 + PADY, 0.5, False),                  # far hind
        ((x >= 133) & (x < front_split) & (y >= 100), 100 + PADY, 0.5, True),          # near fore
        ((x >= front_split) & (x >= 133) & (y >= 98), 98 + PADY, 0.0, False))          # far fore


def despeck(im, size=12):
    """drop the loose outline pixels a moving leg leaves behind"""
    a = np.array(im)
    ink = a[..., 3] > 0
    seen = np.zeros_like(ink)
    for y0, x0 in zip(*np.nonzero(ink)):
        if seen[y0, x0]:
            continue
        seen[y0, x0] = True
        stack, comp = [(y0, x0)], []
        while stack:
            y, x = stack.pop()
            comp.append((y, x))
            for ny, nx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                if 0 <= ny < CH and 0 <= nx < CW and ink[ny, nx] and not seen[ny, nx]:
                    seen[ny, nx] = True
                    stack.append((ny, nx))
        if len(comp) < size:
            for y, x in comp:
                a[y, x] = 0
    return Image.fromarray(a, 'RGBA')


def gait(base, n=12, stride=14, lift=9, duty=0.6):
    a = np.array(base)
    body = a.copy()
    parts = []
    for mask, hip, phase, near in legs():
        layer = np.where((mask | (np.roll(mask, -4, 0)))[..., None], a, 0)      # a 4 px overlap hides the hinge
        body[mask] = 0
        parts.append((layer, hip, phase, near))
    out = []
    for i in range(n):
        bob = (0, 1, 2, 1, 0, 0)[i % 6]
        frame = Image.new('RGBA', (CW, CH))
        for want in (False, None, True):
            if want is None:
                frame.alpha_composite(Image.fromarray(body, 'RGBA').crop((0, 0, CW, CH - bob)), (0, bob))
                continue
            for layer, hip, phase, near in parts:
                if near != want:
                    continue
                p = (i / n + phase) % 1
                if p < duty:
                    dx, up = stride - 2 * stride * p / duty, 0
                else:
                    s = (p - duty) / (1 - duty)
                    dx, up = -stride + 2 * stride * s, lift * np.sin(np.pi * s)
                dst = np.zeros_like(a)
                for yy in range(hip - 4, CH):
                    t = min(1, max(0, (yy - hip) / (GROUND - hip)))
                    ny = min(CH - 1, yy - int(round(up * t)) + int(round(bob * (1 - t))))
                    row = np.roll(layer[yy], int(round(dx * t)), axis=0)
                    m = row[:, 3] > 0
                    dst[ny][m] = row[m]
                frame.alpha_composite(Image.fromarray(dst, 'RGBA'))
        out.append(despeck(frame))
    return out


STAND = approved
A = load('attack', 14, [(0, 0), (10, 13)])
H = load('high', 12, [(0, 0), (8, 11)])
L = load('low', 12, [(0, 0), (8, 11)])
P = load('pursuit', 16, [(0, 0), (12, 15)], feet={3, 9}, centred={11})
J = load('pounce', 12, [(0, 0)], centred={3, 4, 5, 6})
R = load('react', 12, [(0, 0), (8, 11)], feet={2, 9})
K = load('ko', 12, [(0, 0), (8, 8)], feet={10, 11}, centred={6, 7})

# every move leaves from and returns to the very same standing frame
attack = [STAND, A[1], A[2], A[3], A[7],                  # 0-4 coil
          A[5], A[8],                                     # 5 the bite lands, 6 full stretch
          lunge(A[6], 10), lunge(A[9], 6), A[3], A[10], STAND]
high = [STAND, H[1], H[2], H[3], H[4], H[5], lunge(H[6], 8), lunge(H[7], 6), H[8], H[9], H[10], STAND]      # 6-7 the rake
low = [STAND, L[2], L[3], L[4], L[4], L[5], lunge(L[6], 8), L[7], L[3], L[2], sink(STAND, 5), STAND]        # 6-7 the swipe
pursuit = [P[1], P[2], P[3], P[4], P[5], P[6], P[7], P[4], A[5], P[9], P[10], P[11], P[12], P[14]]          # 4 and 6 strike, 11 the pounce, 13 spent
pounce = [STAND, J[1], J[2], lunge(J[2], -5), J[3], J[4], J[5], J[6], J[7], J[8], J[9], STAND]

strip('attack', attack)
strip('high', high)
strip('low', low)
strip('special1', pursuit)
strip('special2', pounce)
strip('counter', [attack[i] for i in (0, 2, 4, 5, 6, 7, 9, 11)])
strip('idle', [sink(STAND, d) for d in (0, 0, 0, 1, 1, 2, 2, 2, 1, 1, 0, 0)])
walk = gait(STAND)
strip('walk', walk)
strip('retreat', walk[::-1])
strip('run', [J[1], J[3], J[5], J[6], P[4], P[6]])
strip('block', [lunge(STAND, -4), R[4], R[4], R[4], R[4], R[4]])
strip('lowblock', [R[6], R[5], R[5], R[5], R[5], R[5]])
strip('crouch', [sink(STAND, 6), R[6], R[6], R[6]])
strip('dashprep', [STAND, sink(STAND, 4), J[1], J[2], lunge(J[2], -4), lunge(J[2], -5)])
strip('jump', [sink(STAND, 9), R[7], R[8], R[8], R[8], J[6], J[7], sink(STAND, 6)])
strip('landing', [R[6], R[6], sink(STAND, 9), sink(STAND, 6), sink(STAND, 3), STAND])
strip('hit', [R[1], R[1], lunge(STAND, -4), STAND])
strip('heavyhit', [R[1], R[2], R[2], lunge(R[1], -6), lunge(STAND, -3), STAND])
strip('exhaustion', [sink(P[14], d) for d in (0, 1, 2, 3, 3, 2, 1, 0)])
strip('guardbreak', [R[2], R[9], R[9], R[10], R[10], sink(STAND, 7)])
strip('intro', [STAND, P[1], P[2], P[3], K[10], K[10], K[11], K[10], P[2], STAND])
strip('victory', [K[8], K[9], K[10], K[10], K[11], K[11], K[10], K[10], K[9], K[8]])
strip('ko', [R[1], K[1], K[2], K[3], K[4], K[5], K[6], K[7], K[7], K[7]])
print('done')
