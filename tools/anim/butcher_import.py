"""Cut the generated Butcher pose sheets (on magenta) into the game's sprite strips.
python tools/anim/butcher_import.py     (run from the repo root)
Every frame is colour-matched and reduced to the approved artwork's own palette, and given its near-black outline, so the dark look is the same as before.
Cells are 263x194 with the feet anchor at (128,180): 60 px taller than the old art so raised cleavers fit."""
import json
import numpy as np
from PIL import Image, ImageFilter

CW, OLD_H, PAD = 263, 134, 60
CH = OLD_H + PAD
OUT = 'assets/sprites/butcher/'
OUTLINE = (30, 12, 15)

approved = Image.new('RGBA', (CW, CH))
approved.paste(Image.open('assets/source/butcher_idle_approved.png').convert('RGBA').crop((0, 0, CW, OLD_H)), (0, PAD))
AA = np.array(approved)
INK = AA[AA[..., 3] > 0][:, :3].astype(float)
MEAN, STD = INK.mean(0), INK.std(0)
colours = sorted({tuple(int(v) for v in c) for c in INK})
PALETTE = Image.new('P', (1, 1))
PALETTE.putpalette([v for c in (colours + [colours[0]] * 256)[:256] for v in c])
BX0, BY0, BX1, BY1 = approved.getbbox()
GROUND = BY1 - 1


def cut(path):
    """frames of a sheet in reading order (4 rows; any number per row), background and drawn grid lines removed"""
    rgb = np.array(Image.open(path).convert('RGB')).astype(int)
    h, w, _ = rgb.shape
    ink = ~(np.minimum(rgb[..., 0], rgb[..., 2]) - rgb[..., 1] > 40)
    black = rgb.sum(-1) < 90
    for x in np.nonzero(black.mean(0) > 0.7)[0]:
        ink[:, max(0, x - 2):x + 3] = False
    for y in np.nonzero(black.mean(1) > 0.7)[0]:
        ink[max(0, y - 2):y + 3, :] = False
    seen = np.zeros((h, w), bool)
    rows = [[] for _ in range(4)]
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
            p = np.array(comp)
            rows[min(3, int(p[:, 0].mean() * 4 / h))].append(p)
    frames = []
    for row in rows:
        big = sorted((p for p in row if len(p) >= 3000), key=lambda p: p[:, 1].mean())
        for p in row:
            if len(p) < 3000:      # drips and chips belong to the nearest body
                i = int(np.argmin([abs(p[:, 1].mean() - b[:, 1].mean()) for b in big]))
                big[i] = np.concatenate([big[i], p])
        for p in big:
            (y0, x0), (y1, x1) = p.min(0), p.max(0)
            im = np.zeros((y1 - y0 + 1, x1 - x0 + 1, 4), np.uint8)
            im[p[:, 0] - y0, p[:, 1] - x0, :3] = rgb[p[:, 0], p[:, 1]]
            im[p[:, 0] - y0, p[:, 1] - x0, 3] = 255
            frames.append(Image.fromarray(im, 'RGBA'))
    return frames


def erode(mask):
    m = np.pad(mask, 1)
    return m[1:-1, 1:-1] & m[:-2, 1:-1] & m[2:, 1:-1] & m[1:-1, :-2] & m[1:-1, 2:]


def finish(im, scale, mean, std):
    a = np.array(im).astype(float)
    a[..., :3] = np.clip((a[..., :3] - mean) * (STD / std) + MEAN, 0, 255)
    a[..., 3] = np.where(erode(a[..., 3] > 0), 255, 0)      # the outermost source pixel is half magenta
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


def best_x(im, ref, start, reach=70):
    """x that lays this frame's torso and legs over the reference's (blades swing far; the body does not)"""
    r = np.array(ref).astype(int)
    mask = r[..., 3] > 0
    mask[:, :BX0 + 55], mask[:, BX1 - 55:] = False, False
    best = None
    for x in range(int(start) - reach, int(start) + reach + 1):
        c = np.array(place(im, x)).astype(int)
        d = np.abs(c[..., :3] - r[..., :3]).sum(-1)
        d[c[..., 3] == 0] = 220
        score = d[mask].mean()
        if best is None or score < best[0]:
            best = (score, x)
    return best[1]


def fit_scale(raw, guess, mean, std, ref):
    """the size at which this sheet's standing frame lies best over the one true standing frame"""
    best = None
    mid = lambda im: (BX0 + BX1) / 2 - im.width / 2
    r = np.array(ref).astype(int)
    mask = r[..., 3] > 0
    mask[:, :BX0 + 55], mask[:, BX1 - 55:] = False, False
    for k in np.arange(0.90, 1.101, 0.01):
        im = finish(raw, guess * k, mean, std)
        c = np.array(place(im, best_x(im, ref, mid(im), 25))).astype(int)
        d = np.abs(c[..., :3] - r[..., :3]).sum(-1)
        d[(c[..., 3] == 0) != (r[..., 3] == 0)] = 220
        score = d[mask | ((c[..., 3] > 0) & (np.arange(CW) > BX0 + 55) & (np.arange(CW) < BX1 - 55))].mean()
        if best is None or score < best[0]:
            best = (score, guess * k)
    return best[1]


def load(name, count, standing, centred=(), true=None):
    """game cells of one sheet. `standing` = frames in the ready stance (they set scale and colour); `centred` = frames laid flat, centred instead of matched"""
    raw = cut('assets/source/butcher_sheet_%s.png' % name)
    assert len(raw) == count, (name, len(raw))
    px = np.concatenate([np.array(raw[i])[np.array(raw[i])[..., 3] > 0][:, :3] for i in standing]).astype(float)
    mean, std = px.mean(0), px.std(0)
    if name == 'ko':
        scale = (BY1 - BY0) / raw[standing[0]].height
    else:
        scale = np.mean([((BX1 - BX0) / raw[i].width + (BY1 - BY0) / raw[i].height) / 2 for i in standing])
        if true is not None:
            scale = float(np.median([fit_scale(raw[i], scale, mean, std, true) for i in standing]))
            print(name, 'scale', round(scale, 3))
    small = [finish(f, scale, mean, std) for f in raw]
    mid = lambda im: (BX0 + BX1) / 2 - im.width / 2
    ref = true if true is not None else place(small[standing[0]], best_x(small[standing[0]], approved, mid(small[standing[0]])))
    cells = []
    for i, im in enumerate(small):
        cell = place(im, mid(im) if i in centred else best_x(im, ref, mid(im)))
        lost = int((np.array(im)[..., 3] > 0).sum() - (np.array(cell)[..., 3] > 0).sum())
        if lost > 40:
            print(name, i, 'clipped', lost, 'px')
        cells.append(cell)
    return cells


def strip(name, frames):
    im = Image.new('RGBA', (CW * len(frames), CH))
    for i, f in enumerate(frames):
        im.paste(f, (i * CW, 0))
    im.save(OUT + name + '.png', optimize=True)


# WALK: the legs of the standing frame stride in turn (generated walk cycles lose limbs). leg = (left, right, hip row, stride phase)
LEGS = ((70, 112, 150, 0.0), (118, 164, 154, 0.5))


def gait(base, n=12, stride=12, lift=7, duty=0.6):
    a = np.array(base)
    body, layers = a.copy(), []
    for x0, x1, hip, _ in LEGS:
        layer = np.zeros_like(a)
        layer[hip - 4:, x0:x1] = a[hip - 4:, x0:x1]
        body[hip:, x0:x1] = 0
        layers.append(layer)
    out = []
    for i in range(n):
        bob = (0, 1, 2, 1, 0, 0)[i % 6]
        frame = Image.new('RGBA', (CW, CH))
        for j in (1, None, 0):                      # far leg, body, near leg
            if j is None:
                b = Image.fromarray(body, 'RGBA')
                frame.alpha_composite(b.crop((0, 0, CW, CH - bob)), (0, bob))
                continue
            _, _, hip, phase = LEGS[j]
            p = (i / n + phase) % 1
            if p < duty:
                dx, up = stride - 2 * stride * p / duty, 0
            else:
                s = (p - duty) / (1 - duty)
                dx, up = -stride + 2 * stride * s, lift * np.sin(np.pi * s)
            dst = np.zeros_like(a)
            for y in range(hip - 4, CH):
                t = min(1, max(0, (y - hip) / (GROUND - hip)))
                ny = min(CH - 1, y - int(round(up * t)) + (bob if y < hip else 0))
                row = np.roll(layers[j][y], int(round(dx * t)), axis=0)
                m = row[:, 3] > 0
                dst[ny][m] = row[m]
            frame.alpha_composite(Image.fromarray(dst, 'RGBA'))
        out.append(frame)
    return out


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


I = load('idle', 12, [0, 1, 11])
STAND = I[0]
A = load('attack', 12, [0, 11], true=STAND)
H = load('high', 12, [0, 11], true=STAND)
L = load('low', 16, [11, 12], true=STAND)
S = load('charge', 12, [0, 1], true=STAND)
R = load('react', 12, [0, 2], true=STAND)
K = load('ko', 14, [2], centred={8, 9})

# every move leaves from and returns to the very same standing frame
strip('attack', [STAND] + A[1:10] + [STAND, STAND])
strip('high', [STAND] + [H[i] for i in (1, 2, 3, 4, 5, 6, 7, 8, 9, 7)] + [STAND])      # slot 8 is the impact; the recovery lifts the blade only to chest height
sink2, sink4, sink7 = breathe(STAND, 150, 172, (2, 4, 7))      # going down, never up: the drawn first poses stood taller than the stance
strip('low', [STAND, sink4, sink7] + L[3:10] + [sink4, STAND])
strip('special1', [STAND] + [S[i] for i in (1, 2, 3, 4, 6, 7, 8, 9, 10, 11)] + [STAND])   # slots 4-7 are the dash and impact
strip('idle', breathe(STAND, 150, 172))
strip('walk', gait(STAND))
strip('jump', [R[i] for i in (6, 7, 8, 8, 7, 6)])
strip('hit', [R[1], R[1], sink2, STAND])
strip('block', [R[3], R[4], R[4], R[4]])
strip('lowblock', [R[11], R[5], R[5], R[5]])
strip('crouch', [R[6], R[11], R[11], R[11]])
strip('guardbreak', [R[1], R[10], R[10], K[1]])
strip('ko', K[:10])
strip('victory', [K[i] for i in (10, 11, 12, 11, 12, 13, 13, 10)])


# the blood effect throws from the cleaver tips: the outermost pixel on each side of every frame, px from the feet anchor
def tips(name):
    a = np.array(Image.open(OUT + name + '.png'))
    rows = {'R': [], 'L': []}
    for i in range(a.shape[1] // CW):
        ys, xs = np.nonzero(a[:, i * CW:(i + 1) * CW, 3])
        xs, ys = xs - 128, ys - 180
        far = xs.astype(float) ** 2 + (ys + 60.0) ** 2
        for side, m in (('R', xs >= 0), ('L', xs < 0)):
            k = np.nonzero(m)[0]
            j = k[int(np.argmax(far[k]))]
            rows[side].append([int(xs[j]), int(ys[j])])
    return rows


names = ('idle', 'walk', 'crouch', 'jump', 'attack', 'high', 'low', 'special1', 'block', 'lowblock', 'hit', 'guardbreak', 'victory')
with open('data/butcher_fx.js', 'w', newline='\n') as fx:
    fx.write('/* generated by tools/anim/butcher_import.py: cleaver tip per frame, px from the feet anchor */\nBTK.creatures.butcher.tips = ' + json.dumps({n: tips(n) for n in names}, separators=(',', ':')) + ';\n')
print('done')
