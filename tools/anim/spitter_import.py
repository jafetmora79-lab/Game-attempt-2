"""Cut the four generated Spitter pose sheets (4x4 on magenta) into the game's sprite strips.
python tools/anim/spitter_import.py     (run from the repo root)
Cells are 220x188 with the feet anchor at (100,154): 36 px taller than the old art so the rear-up fits.
Every move comes from these sheets and gets the same colour match, edge clean-up and outline, so no frame looks like a different creature."""
import numpy as np
from PIL import Image

CW, OLD_H, PAD = 220, 152, 36
CH = OLD_H + PAD
OUT = 'assets/sprites/spitter/'


def keyed(path):
    """the 16 cells of a sheet as RGBA crops, background removed, indexed [row][col]"""
    rgb = np.array(Image.open(path).convert('RGB')).astype(int)
    h, w, _ = rgb.shape
    ink = ~(np.minimum(rgb[..., 0], rgb[..., 2]) - rgb[..., 1] > 40)
    seen = np.zeros((h, w), bool)
    cells = [[[] for _ in range(4)] for _ in range(4)]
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
            cy, cx = np.mean(comp, axis=0)
            cells[int(cy * 4 / h)][int(cx * 4 / w)].extend(comp)
    out = []
    for row in cells:
        line = []
        for pts in row:
            assert pts, path + ': empty cell'
            p = np.array(pts)
            (y0, x0), (y1, x1) = p.min(0), p.max(0)
            im = np.zeros((y1 - y0 + 1, x1 - x0 + 1, 4), np.uint8)
            im[p[:, 0] - y0, p[:, 1] - x0, :3] = rgb[p[:, 0], p[:, 1]]
            im[p[:, 0] - y0, p[:, 1] - x0, 3] = 255
            line.append(Image.fromarray(im, 'RGBA'))
        out.append(line)
    return out


def ground_and_hind(im):
    """(lowest claw row, left edge of the hind foot); red pixels only, so acid drips do not count"""
    a = np.array(im).astype(int)
    red = (a[..., 3] > 0) & (a[..., 0] > 1.8 * a[..., 1]) & (a[..., 0] > 50)
    ys, xs = np.nonzero(red)
    g = ys.max()
    return g, xs[ys > g - 8].min()


idle = Image.new('RGBA', (CW, CH))      # the approved art only sets the size and where the feet stand
idle.paste(Image.open('assets/source/spitter_idle_approved.png').convert('RGBA').crop((0, 0, CW, OLD_H)), (0, PAD))
SIZE = 0.82      # the approved art stood too large beside the player; data/spitter.js boxes are scaled to match
IG, IX = ground_and_hind(idle)
IX = round(100 + (IX - 100) * SIZE)
IB = idle.getbbox()
STAND = {'a': [(0, 0), (0, 1), (1, 3), (3, 3)], 'b': [(0, 0), (0, 1), (2, 0), (3, 3)], 'c': [(3, 0), (2, 3), (2, 2), (0, 3)], 'd': [(0, 0), (0, 1), (1, 0), (1, 3)]}
SHEETS = {k: keyed('assets/source/spitter_sheet_%s.png' % k) for k in STAND}


def stats(key):
    px = np.concatenate([np.array(SHEETS[key][r][c])[np.array(SHEETS[key][r][c])[..., 3] > 0][:, :3] for r, c in STAND[key]]).astype(float)
    return px.mean(0), px.std(0), px


MEAN, STD, REF_PX = stats('d')
PALETTE = Image.fromarray(REF_PX[: len(REF_PX) // 256 * 256].reshape(-1, 256, 3).astype(np.uint8), 'RGB').quantize(colors=128, method=Image.MEDIANCUT)


def graded(key):
    """the sheet's colours moved onto sheet d's (measured on the standing poses), applied to all 16 cells"""
    m, s, _ = stats(key)

    def one(im):
        a = np.array(im).astype(float)
        a[..., :3] = np.clip((a[..., :3] - m) * (STD / s) + MEAN, 0, 255)
        return Image.fromarray(a.astype(np.uint8), 'RGBA')
    return [[one(c) for c in row] for row in SHEETS[key]]


def erode(mask):
    m = np.pad(mask, 1)
    return m[1:-1, 1:-1] & m[:-2, 1:-1] & m[2:, 1:-1] & m[1:-1, :-2] & m[1:-1, 2:]


def outline(im):
    a = np.array(im)
    ink = a[..., 3] > 0
    rim = ink & ~erode(ink)
    a[rim, :3] = (a[rim, :3] * 0.45).astype(np.uint8)
    return Image.fromarray(a, 'RGBA')


def shrink(im, scale):
    a = np.array(im)
    a[..., 3] = np.where(erode(a[..., 3] > 0), 255, 0)      # the outermost source pixel is half magenta
    im = Image.fromarray(a, 'RGBA')
    s = im.resize((round(im.width * scale), round(im.height * scale)), Image.LANCZOS)
    alpha = s.getchannel('A').point(lambda v: 255 if v > 127 else 0)
    out = s.convert('RGB').quantize(palette=PALETTE, dither=Image.NONE).convert('RGBA')
    out.putalpha(alpha)
    return outline(out)


def place(im, x, name):
    g, _ = ground_and_hind(im)
    cell = Image.new('RGBA', (CW, CH))
    cell.paste(im, (int(x), int(IG - g)), im)
    lost = int((np.array(im)[..., 3] > 0).sum() - (np.array(cell)[..., 3] > 0).sum())
    if lost > 20:
        print(name, 'clipped', lost, 'px')
    return cell


def body_shift(cell, ref):
    """horizontal shift that best lays this frame's rear body over the reference frame's (the head and legs move; the back does not)"""
    a, r = np.array(cell).astype(int), np.array(ref).astype(int)
    ys, xs = np.nonzero(r[..., 3])
    x1, y1 = xs.min() + int((xs.max() - xs.min()) * 0.55), ys.min() + int((ys.max() - ys.min()) * 0.65)
    mask = r[..., 3] > 0
    mask[y1:], mask[:, x1:] = False, False
    best = None
    for dx in range(-24, 25):
        s = np.roll(a, dx, axis=1)
        d = np.abs(s[..., :3] - r[..., :3]).sum(-1)
        d[s[..., 3] == 0] = 300
        score = d[mask].mean()
        if best is None or score < best[0]:
            best = (score, dx)
    return best[1]


def load(key, by_feet=()):
    """16 game cells of one sheet. STAND = cells in the normal stance (they set the scale); `by_feet` = cells aligned on the hind foot (rearing poses)"""
    raw, standing, path = graded(key), STAND[key], 'sheet ' + key
    scale = SIZE * (IB[2] - IB[0]) / np.median([raw[r][c].width for r, c in standing])
    r0, c0 = standing[0]
    base = shrink(raw[r0][c0], scale)
    ref = place(base, IX - ground_and_hind(base)[1], path)
    out = {}
    for r in range(4):
        for c in range(4):
            im = shrink(raw[r][c], scale)
            tag = '%s [%d,%d]' % (path, r, c)
            x = IX - ground_and_hind(im)[1]
            cell = place(im, x, tag)
            if (r, c) not in by_feet:
                cell = place(im, x + body_shift(cell, ref), tag)
            out[(r, c)] = cell
    return out


def strip(name, frames):
    im = Image.new('RGBA', (CW * len(frames), CH))
    for i, f in enumerate(frames):
        im.paste(f, (i * CW, 0))
    im.save(OUT + name + '.png', optimize=True)


# IDLE: generated breathing frames drift in size and never loop cleanly, so the idle breathes ONE standing frame: feet planted, the upper body sinks 2 px and returns.
BREATH = (0, 0, 0, 1, 1, 2, 2, 2, 1, 1, 0, 0)


def breathe(base, full, still, steps=BREATH):
    """rows above `full` move down by the breath, rows below `still` never move; compressing between them leaves no gaps"""
    a = np.array(base)
    out = []
    for dy in steps:
        f = np.zeros_like(a)
        for y in range(CH):
            t = min(1, max(0, (still - y) / (still - full)))
            ny = min(CH - 1, y + int(round(dy * t)))
            m = a[y, :, 3] > 0
            f[ny][m] = a[y][m]
        out.append(Image.fromarray(f, 'RGBA'))
    return out


A = load('a')
B = load('b', by_feet={(2, 3), (3, 1)})
C = load('c', by_feet={(1, 3)})
D = load('d')

# WALK: the generated walk poses folded paws into the body, so the walk moves the four legs of the standing frame instead (all four always visible, 12 frames).
# leg = (left edge, right edge as a function of the row, belly row where it hangs from, stride phase)
LEGS = {'hind':       (lambda y: 20, lambda y: 50, 128, 0.00),
        'front':      (lambda y: 84, lambda y: 109 + 0.7 * (y - 140), 132, 0.25),
        'far_hind':   (lambda y: 54, lambda y: 82, 131, 0.50),
        'far_front':  (lambda y: 110 + 0.7 * (y - 140), lambda y: 131 + (y - 132), 133, 0.75)}


def gait(base, n=12, stride=11, lift=6, duty=0.7):
    a = np.array(base)
    body, layers = a.copy(), {}
    for name, (x0, x1, hip, _) in LEGS.items():
        layer = np.zeros_like(a)
        for y in range(hip - 4, CH):
            l, r = max(0, int(x0(y))), min(CW, int(x1(y)))
            layer[y, l:r] = a[y, l:r]
            if y >= hip:
                body[y, l:r] = 0
        layers[name] = layer
    out = []
    for i in range(n):
        frame = Image.new('RGBA', (CW, CH))
        bob = 1 if i % 3 == 1 else 0
        for name in ('far_hind', 'far_front', None, 'hind', 'front'):
            if name is None:
                b = Image.fromarray(body, 'RGBA')
                frame.paste(b, (0, bob), b)
                continue
            _, _, hip, phase = LEGS[name]
            p = (i / n + phase) % 1
            if p < duty:                        # planted: the paw slides back under the body
                dx, up = stride - 2 * stride * p / duty, 0
            else:                               # swinging forward, off the ground
                s = (p - duty) / (1 - duty)
                dx, up = -stride + 2 * stride * s, lift * np.sin(np.pi * s)
            src, dst = layers[name], np.zeros_like(a)
            for y in range(hip - 4, IG + 1):
                t = min(1, max(0, (y - hip) / (IG - hip)))
                ny = y - int(round(up * t)) + (bob if y < hip else 0)
                row = np.roll(src[y], int(round(dx * t)), axis=0)
                m = row[:, 3] > 0
                dst[ny][m] = row[m]
            leg = Image.fromarray(dst, 'RGBA')
            frame.alpha_composite(leg)
        out.append(frame)
    return out


eight = lambda S, top: [S[(top + i // 4, i % 4)] for i in range(8)]
stand = eight(D, 0)
walk = gait(stand[0])
barrage = eight(B, 2)
k = lambda r, c: C[(r, c)]

strip('attack', [stand[0]] + eight(A, 0)[1:7] + [stand[0]])      # moves leave from and return to the very same standing frame
strip('high', [stand[0]] + eight(A, 2)[1:7] + [stand[0]])
strip('special1', [barrage[i] for i in (0, 1, 2, 2, 3, 4, 5, 6, 7, 7)])      # slots 5, 6, 7 release the forward, upward and low globs
strip('idle', breathe(stand[0], 128, 142, (0, 0, 1, 2, 2, 2, 1, 0)))
strip('victory', [stand[0], A[(2, 3)], B[(2, 3)], B[(2, 3)], A[(2, 3)], stand[0]])
strip('walk', walk)
strip('retreat', [walk[0]] + walk[:0:-1])
strip('hit', [k(2, 1), k(2, 1), k(2, 2), k(2, 3)])
strip('guardbreak', [k(2, 1), k(0, 0), k(0, 1), k(2, 2)])
strip('ko', [k(0, 0), k(2, 1), k(0, 3), k(1, 0), k(1, 1), k(1, 2), k(1, 3), k(1, 3)])
strip('block', [k(3, 0), k(3, 1), k(3, 1), k(3, 1)])
strip('lowblock', [k(3, 3), k(1, 1), k(1, 2), k(1, 2)])
strip('crouch', [k(3, 3), k(1, 1), k(1, 1), k(1, 1)])
print('done')
