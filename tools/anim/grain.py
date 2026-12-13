"""Give the cleaner generated frames the standing art's speckle. The grain is the standing frame's own fine detail
(what differs from a soft blur), copied at the same spot on the body where the material matches, so it does not flicker.
Run once, straight after an importer (it works on the sheets in place)."""
from PIL import Image

LUM = lambda p: 0.3 * p[0] + 0.59 * p[1] + 0.11 * p[2]

def read(im):
    px = im.load(); W, H = im.size
    ink = {(x, y): LUM(px[x, y]) for y in range(H) for x in range(W) if px[x, y][3] > 127}
    near = lambda x, y: [(x + i, y + j) for i in (-1, 0, 1) for j in (-1, 0, 1)]
    inner = {p for p in ink if all(q in ink for q in ((p[0] - 1, p[1]), (p[0] + 1, p[1]), (p[0], p[1] - 1), (p[0], p[1] + 1)))}
    detail = {}
    for p in inner:
        v = [(ink[q], 4 if q == p else (2 if q[0] == p[0] or q[1] == p[1] else 1)) for q in near(*p) if q in inner]
        detail[p] = ink[p] - sum(a * w for a, w in v) / sum(w for _, w in v)
    return ink, detail

def rms(v):
    v = list(v); return (sum(a * a for a in v) / len(v)) ** 0.5

def apply(folder, cw, names, gain=1.0, soft=0.6):
    idle = Image.open(folder + 'idle.png').convert('RGBA'); idle = idle.crop((0, 0, cw, idle.height))
    ink, detail = read(idle); cols = sorted({p[:3] for p in idle.getdata() if p[3] > 127 and LUM(p) > 14})
    bone = lambda l: l > 95
    pools = {b: [detail[p] for p in sorted(detail) if bone(ink[p]) == b] for b in (False, True)}
    for name in names:
        sheet = Image.open(folder + name + '.png').convert('RGBA'); out = sheet.copy()
        for i in range(sheet.width // cw):
            f = sheet.crop((i * cw, 0, (i + 1) * cw, sheet.height)); fink, fdet = read(f); px = f.load()
            add = max(0.0, rms(detail.values()) ** 2 - (soft * rms(fdet.values())) ** 2) ** 0.5 / rms(detail.values())
            for (x, y), v in fdet.items():
                l = fink[(x, y)]
                if l < 14: continue
                b = bone(l); g = detail[(x, y)] if (x, y) in detail and bone(ink[(x, y)]) == b else pools[b][(x * 7919 + y * 104729) % len(pools[b])]
                r, gg, bb, a = px[x, y]; t = max(0.0, l + g * add * gain)
                want = tuple(min(255, c * t / max(l, 1)) for c in (r, gg, bb))
                best = min(cols, key=lambda c: (c[0] - want[0]) ** 2 * 2 + (c[1] - want[1]) ** 2 * 4 + (c[2] - want[2]) ** 2 * 3)
                if (best[0] - r) ** 2 * 2 + (best[1] - gg) ** 2 * 4 + (best[2] - bb) ** 2 * 3 > 9 * 45 ** 2: continue      # a glow the standing art does not have: keep it
                px[x, y] = best + (a,)
            out.paste(f, (i * cw, 0))
        out.save(folder + name + '.png')

def flecks(folder, cw, names, gain):
    """The Nightmare: its speckle is in colour (reddish flecks on pale bone), so copy each channel's fine detail, stronger."""
    idle = Image.open(folder + 'idle.png').convert('RGBA'); idle = idle.crop((0, 0, cw, idle.height))
    ink, _ = read(idle); ip = idle.load(); cols = sorted({p[:3] for p in idle.getdata() if p[3] > 127})
    dark = min(cols, key=sum)
    bone = lambda l: l > 70
    def detail(p):
        v = [ip[q] for q in ((p[0] - 1, p[1]), (p[0] + 1, p[1]), (p[0], p[1] - 1), (p[0], p[1] + 1)) if q in ink and ink[q] > 14]
        return tuple(ip[p][c] - (sum(x[c] for x in v) / len(v)) for c in range(3)) if v else (0, 0, 0)
    inner = [p for p in sorted(ink) if ink[p] > 14]
    d = {p: detail(p) for p in inner}
    pools = {b: [d[p] for p in inner if bone(ink[p]) == b] for b in (False, True)}
    for name in names:
        sheet = Image.open(folder + name + '.png').convert('RGBA'); px = sheet.load(); W, H = sheet.size
        solid = {(x, y) for y in range(H) for x in range(W) if px[x, y][3] > 127}
        for x, y in solid:
            if any(q not in solid for q in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1))): px[x, y] = dark + (255,); continue
            r, g, b, a = px[x, y]; l = LUM((r, g, b))
            if l < 14: continue
            fx = x % cw; k = bone(l)
            det = d[(fx, y)] if (fx, y) in d and bone(ink[(fx, y)]) == k else pools[k][(fx * 7919 + y * 104729) % len(pools[k])]
            want = tuple(max(0, min(255, c + det[i] * gain)) for i, c in enumerate((r, g, b)))
            px[x, y] = min(cols, key=lambda c: (c[0] - want[0]) ** 2 * 2 + (c[1] - want[1]) ** 2 * 4 + (c[2] - want[2]) ** 2 * 3) + (a,)
        sheet.save(folder + name + '.png')

SETS = [('assets/sprites/jug6/', 211, ['walk', 'retreat', 'crouch'])]
# defeat and crouch of the Devourer forms and the Sovereign (run once, on the committed art)
LATE = [('assets/sprites/stage3/', 199), ('assets/sprites/stage4/', 204), ('assets/sprites/stage5/', 239), ('assets/sprites/specimen007/', 263), ('assets/sprites/sovereign/', 170)]
import sys
if __name__ == '__main__' and 'late' in sys.argv:
    for f, cw in LATE: apply(f, cw, ['ko', 'crouch'], soft=0.8); print('grain', f)
    raise SystemExit
    for s in SETS: apply(*s); print('grain', s[0], s[2])
    for f, cw in (('assets/sprites/nm5/', 143), ('assets/sprites/nm6/', 275)): flecks(f, cw, ['crouch'], 0.9); print('flecks', f)
