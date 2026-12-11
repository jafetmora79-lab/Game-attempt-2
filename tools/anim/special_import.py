"""The owner's generated special-attack sheets (assets/source/special_*) -> game sprites.

For every job it writes into assets/sprites/<form>/
  <anim>.png        the gameplay frames (same cell, anchor and step count as before: data/forms.js and every rule stay untouched)
  <anim>_cast.png   6 wind-up frames for the special moment (src/specialfx.js)
and, when the sheet has an effects row, fx_<name>.png (cells of 112 x 112).
Run from the repo root: python tools/anim/special_import.py [job ...]
"""
import bisect
import numpy, os, shutil, sys
from PIL import Image

# steps = the sheet frame (1..12) behind each gameplay step; None = the exact idle frame. reach = how far ahead of the anchor the art should end on that step.
BITE = [2, 3, 4, 5, 7, 8, 9, 10, 11, None]
JOBS = {
    'bite3': dict(src='special_ravenous_stage3.png', grid=(4, 4), form='stage3', cell=(199, 132), anchor=(113, 113), anim='special1', steps=BITE,
                  reach={3: 30, 4: 66, 5: 86, 6: 84, 7: 70, 8: 52}, ground=(0, 6, 16), by_width=True, fx=('bite', (76, 92, 104, 108))),
    'bite4': dict(src='special_ravenous_stage4.webp', grid=(4, 3), form='stage4', cell=(204, 116), anchor=(115, 97), anim='special1', steps=BITE,
                  reach={4: 68, 5: 87, 6: 87, 7: 76, 8: 61}),
    'bite5': dict(src='special_ravenous_stage5.webp', grid=(4, 3), form='stage5', cell=(239, 139), anchor=(121, 119), anim='special1', steps=BITE,
                  reach={4: 68, 5: 86, 6: 86, 7: 74, 8: 62}),
    'lash5': dict(src='special_lash_stage5.webp', grid=(3, 5), form='stage5', cell=(239, 139), anchor=(121, 119), anim='special2',
                  steps=[2, 4, 6, 7, 8, 9, 10, 11, None], whip={3: 116, 4: 119, 5: 108, 6: 96}, fx=('lash', (104, 110, 104))),
    'bite6': dict(src='special_ravenous_stage6.webp', grid=(4, 3), form='specimen007', cell=(263, 145), anchor=(131, 126), anim='special1', steps=BITE,
                  reach={4: 79, 5: 86, 6: 86, 7: 81, 8: 77}),
    # Specimen 007's TENDRIL STORM: no new body art, it rears and roars with the bite sheet's frames, planted
    'roar6': dict(src='special_ravenous_stage6.webp', grid=(4, 3), form='specimen007', cell=(263, 145), anchor=(131, 126), anim='special2',
                  steps=[3, 4, 5, 6, 6, 6, 5, 3, None], plant=True),
    # Juggernaut line. planted = placed by its feet (it lunges only where reach says so); warm = the effects' pink edges are turned crimson
    'guard3': dict(src='special_guard_jug3.webp', grid=(4, 4), form='jug3', cell=(120, 85), anchor=(60, 81), anim='special1', steps=BITE, planted=True,
                   reach={4: 56, 5: 59, 6: 60, 7: 59, 8: 53}, fx=('guard', (104, 108, 108, 110)), warm=True, stands=(0, 1)),
    'guard4': dict(src='special_guard_jug4.webp', grid=(4, 3), form='jug4', cell=(126, 80), anchor=(63, 76), anim='special1', steps=BITE, planted=True,
                   reach={4: 59, 5: 62, 6: 63, 7: 62, 8: 56}),
    'slam4': dict(src='special_slam_jug4.webp', grid=(4, 4), form='jug4', cell=(126, 80), anchor=(63, 76), anim='special2', steps=BITE, planted=True,
                  reach={}, fx=('slam', (108, 112, 108, 112)), warm=True, stands=(0, 1, 2, 3)),
    'slam5': dict(src='special_slam_jug5.webp', grid=(4, 3), form='jug5', cell=(136, 80), anchor=(68, 76), anim='special1', steps=BITE, planted=True, reach={}),
    'breaker5': dict(src='special_breaker_jug5.webp', grid=(4, 4), form='jug5', cell=(136, 80), anchor=(68, 76), anim='special2', planted=True,
                     steps=[2, 3, 5, 6, 8, 9, 10, 10, 11, 12, None], reach={4: 62, 5: 66, 6: 66, 7: 64}, fx=('breaker', (104, 110, 104, 108)), warm=True, stands=(1,)),
    # the final form rears far above its idle: lift = extra rows on top of its special strips (data/lineage_forms.js gives these anims the same taller cell)
    'breaker6': dict(src='special_breaker_jug6.webp', grid=(4, 3), form='jug6', cell=(211, 147), anchor=(105, 137), anim='special1', planted=True, lift=40,
                     steps=[3, 4, 5, 6, 7, 9, 10, 10, 11, 12, None], reach={4: 96, 5: 100, 6: 100, 7: 96}),
    # LIVING FORTRESS: no new body art, it rears and comes down with BONE BREAKER's frames
    'fortress6': dict(src='special_breaker_jug6.webp', grid=(4, 3), form='jug6', cell=(211, 147), anchor=(105, 137), anim='special2', planted=True, lift=40,
                      steps=[2, 3, 4, 5, 6, 6, 7, 9, 10, 12, None], reach={7: 98, 8: 98}),
    # Nightmare line. centred = placed by its middle (a pouncing spider has no fixed feet); a step of 0 = an empty frame (PHANTOM STRIKE vanishes)
    'dash3': dict(src='special_dash_nm3.png', grid=(4, 4), form='nm3', cell=(117, 88), anchor=(58, 84), anim='special1', planted=True, centred=True,
                  steps=[3, 5, 6, 8, 9, 10, 11, 12, None], reach={3: 58, 4: 58, 5: 58, 6: 57}, fx=('dash', (110, 108, 104, 100)), warm=True),
    'dash4': dict(src='special_dash_nm4.png', grid=(4, 3), form='nm4', cell=(136, 79), anchor=(68, 75), anim='special1', planted=True, centred=True,
                  steps=[3, 5, 6, 8, 9, 10, 11, 12, None], reach={3: 65, 4: 66, 5: 65, 6: 61}),
    'rend5': dict(src='special_rend_nm5.png', grid=(4, 3), form='nm5', cell=(143, 92), anchor=(71, 88), anim='special1', planted=True, centred=True, lift=20, flat=True,
                  steps=[3, 5, 6, 7, 9, 10, 10, 11, None], reach={3: 68, 4: 68, 5: 67, 6: 64}),
    'phantom5': dict(src='special_phantom_nm5.png', grid=(4, 4), form='nm5', cell=(143, 72), anchor=(71, 68), anim='special2', planted=True, centred=True,
                     steps=[3, 5, 0, 0, 0, 9, 10, 11, None], reach={5: 68, 6: 64}, fx=('phantom', (108, 104, 112, 108)), warm=True),
    'phantom6': dict(src='special_phantom_nm6.png', grid=(3, 4), form='nm6', cell=(275, 143), anchor=(137, 125), anim='special1', planted=True, centred=True,
                     steps=[3, 5, 0, 0, 0, 9, 10, 11, None], reach={5: 112, 6: 106}),
    'rend4': dict(src='special_rend_nm4.png', grid=(4, 4), form='nm4', cell=(136, 95), anchor=(68, 91), anim='special2', planted=True, centred=True, lift=16, flat=True,
                  steps=[3, 5, 6, 7, 9, 10, 10, 11, None], reach={3: 65, 4: 65, 5: 64, 6: 62}, fx=('rend', (108, 108, 108, 108)), warm=True),
    # APEX PREDATOR: no new body art, a flurry made of PHANTOM STRIKE's frames
    'apex6': dict(src='special_phantom_nm6.png', grid=(3, 4), form='nm6', cell=(275, 143), anchor=(137, 125), anim='special2', planted=True, centred=True,
                  steps=[3, 5, 6, 8, 9, 10, 9, 10, 11, None], reach={3: 110, 4: 112, 5: 112, 6: 112, 7: 108}),
    # Champions face RIGHT: right=True mirrors every sheet cell, works as for a left-facing form and mirrors the strips back (effects stay mirrored, pointing left like all others)
    'leech': dict(src='special_lunge_leech.png', grid=(4, 4), form='leech', cell=(200, 104), anchor=(82, 96), anim='special1', planted=True, centred=True, right=True,
                  steps=[2, 5, 8, 9, 10, 11, None], reach={3: 76, 4: 79, 5: 70}, fx=('lunge', (96, 108, 112, 108)), stands=(3,)),
    'spitter': dict(src='special_barrage_spitter.png', grid=(4, 4), form='spitter', cell=(220, 188), anchor=(100, 154), anim='special1', planted=True, right=True,
                    steps=[None, 2, 3, 4, 5, 6, 8, 9, 10, None], reach={}, fx=('barrage', (110, 108, 108, 108)), glow=True, stands=(1, 2)),
    'butcher': dict(src='special_charge_butcher.png', grid=(4, 4), form='butcher', cell=(263, 194), anchor=(128, 180), anim='special1', planted=True, centred=True, right=True,
                    steps=[None, 2, 5, 7, 9, 9, 10, 10, 10, 11, 11, None], reach={4: 80, 5: 100, 6: 102, 7: 103, 8: 100, 9: 96}, fx=('charge', (112, 108, 108, 110)), stands=(1, 3)),
    'vesper1': dict(src='special_dive_vesper.webp', grid=(4, 4), form='vesper', cell=(190, 146), anchor=(84, 133), anim='special1', planted=True, centred=True, right=True,
                    steps=[None, 5, 6, 6, 7, 7, 8, 9, None], reach={6: 98}, fx=('dive', (108, 112, 108, 108)), stands=(2,)),
    'vesper2': dict(src='special_glide_vesper.webp', grid=(4, 4), form='vesper', cell=(190, 146), anchor=(84, 133), anim='special2', planted=True, centred=True, right=True,
                    steps=[None, 3, 6, 7, 8, 9, 10, None], reach={}, fx=('glide', (108, 108, 108, 108)), stands=(3,)),
    'bastion1': dict(src='special_crush_bastion.webp', grid=(4, 4), form='bastion', cell=(280, 190), anchor=(140, 178), anim='special1', planted=True, centred=True, right=True,
                     steps=[None, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, None], reach={6: 200, 7: 200}, fx=('crush', (108, 108, 108, 108)), stands=(0, 1, 2, 3)),
    'bastion2': dict(src='special_fcharge_bastion.webp', grid=(4, 4), form='bastion', cell=(280, 190), anchor=(140, 178), anim='special2', planted=True, centred=True, right=True,
                     steps=[None, 2, 3, 5, 6, 7, 8, 9, 10, 11, 11, None], reach={5: 100, 6: 102, 7: 100}, fx=('ram', (108, 108, 108, 108)), stands=(0, 1)),
    'ravager1': dict(src='special_pursuit_ravager.webp', grid=(4, 4), form='ravager', cell=(320, 190), anchor=(160, 178), anim='special1', planted=True, centred=True, right=True,
                     steps=[None, 3, 5, 6, 7, 8, 9, 8, 9, 8, 9, 7, 10, None], reach={4: 122, 5: 124, 6: 124, 7: 122, 8: 124, 9: 122, 10: 124, 11: 122}, fx=('pursuit', (108, 108, 108, 108))),
    'ravager2': dict(src='special_pounce_ravager.webp', grid=(4, 4), form='ravager', cell=(320, 190), anchor=(160, 178), anim='special2', planted=True, centred=True, right=True,
                     steps=[None, 2, 3, 5, 6, 7, 8, 7, 9, 10, 11, None], reach={5: 118, 6: 120, 7: 118}, fx=('pounce', (108, 108, 108, 108)), stands=(3,)),
    'myc1': dict(src='special_overload_myceliarch.webp', grid=(4, 4), form='myceliarch', cell=(260, 150), anchor=(130, 138), anim='special1', planted=True, centred=True, right=True,
                 steps=[None, 2, 3, 5, 6, 7, 8, 9, 9, 10, 10, 11, 11, None], reach={}, fx=('overload', (108, 108, 108, 108)), stands=(3,)),
    'myc2': dict(src='special_discharge_myceliarch.webp', grid=(4, 4), form='myceliarch', cell=(260, 150), anchor=(130, 138), anim='special2', planted=True, centred=True, right=True,
                 steps=[None, 3, 5, 6, 7, 8, 9, None], reach={}, fx=('discharge', (108, 108, 108, 108)), stands=(1, 2)),
    'sov1': dict(src='special_extinct_sovereign.webp', grid=(4, 4), form='sovereign', cell=(170, 150), anchor=(85, 142), anim='special1', planted=True, centred=True, right=True,
                 steps=[None, 6, 8, 9, 8, None], reach={}, fx=('extinct', (108, 108, 108, 108)), stands=(1, 2)),
    'sov2': dict(src='special_core_sovereign.webp', grid=(4, 4), form='sovereign', cell=(170, 150), anchor=(85, 142), anim='special2', planted=True, centred=True, right=True,
                 steps=[None, 3, 5, 6, 7, 10], reach={}, fx=('core', (108, 108, 108, 108)), stands=(2,)),
}


def mask_magenta(im):
    out = im.convert('RGBA'); p = out.load()
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, _ = p[x, y]
            if r > 150 and b > 150 and g < 110 and abs(r - b) < 90:
                p[x, y] = (0, 0, 0, 0)
    return out


def blobs(im, cols, rows):
    """connected pieces of ink, gathered per sheet cell"""
    a = im.split()[3].load(); w, h = im.size; seen = bytearray(w * h); cells = {}
    for y0 in range(h):
        for x0 in range(w):
            if not a[x0, y0] or seen[y0 * w + x0]:
                continue
            stack = [(x0, y0)]; seen[y0 * w + x0] = 1; pts = []
            while stack:
                x, y = stack.pop(); pts.append((x, y))
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (1, -1), (-1, 1), (-1, -1)):
                    u, v = x + dx, y + dy
                    if 0 <= u < w and 0 <= v < h and a[u, v] and not seen[v * w + u]:
                        seen[v * w + u] = 1; stack.append((u, v))
            if len(pts) < 12:
                continue
            cx = sum(q[0] for q in pts) / len(pts); cy = sum(q[1] for q in pts) / len(pts)
            cells.setdefault((min(rows - 1, int(cy * rows // h)), min(cols - 1, int(cx * cols // w))), []).extend(pts)
    return cells


def shrink(im, k):
    """area average on premultiplied colour, hard alpha"""
    w, h = max(1, round(im.width * k)), max(1, round(im.height * k))
    small = im.convert('RGBa').resize((w, h), Image.BOX).convert('RGBA'); p = small.load()
    for y in range(h):
        for x in range(w):
            r, g, b, a = p[x, y]
            p[x, y] = (r, g, b, 255) if a >= 120 else (0, 0, 0, 0)
    return small


def ink(im):
    return [c[:3] for c in im.getdata() if c[3] > 200]


def tone_table(src, ref):
    """the sheet's standing frame against the idle, channel by channel, quantile by quantile"""
    a, b, tables = ink(src), ink(ref), []
    for ch in range(3):
        x, y = sorted(c[ch] for c in a), sorted(c[ch] for c in b)
        tables.append([y[min(len(y) - 1, int((bisect.bisect_left(x, v) + bisect.bisect_right(x, v)) / 2.0 / len(x) * len(y)))] for v in range(256)])
    return tables


def run(name):
    j = JOBS[name]
    out_dir = 'assets/sprites/%s/' % j['form']
    (CW, CH), (AX, AY), (cols, rows), anim = j['cell'], j['anchor'], j['grid'], j['anim']
    sheet = Image.open('assets/source/' + j['src']).convert('RGB')
    right = j.get('right')
    if right:
        AX = CW - AX
        for r in range(rows):
            for c in range(cols):
                box = (round(c * sheet.width / cols), round(r * sheet.height / rows), round((c + 1) * sheet.width / cols), round((r + 1) * sheet.height / rows))
                sheet.paste(sheet.crop(box).transpose(Image.FLIP_LEFT_RIGHT), box[:2])
    art = mask_magenta(sheet)
    cells = blobs(art, cols, rows)
    COL, ROW = sheet.width / float(cols), sheet.height / float(rows)

    def piece(key):
        pts = cells[key]; xs = [p[0] for p in pts]; ys = [p[1] for p in pts]
        box = (min(xs), min(ys), max(xs) + 1, max(ys) + 1)
        out = Image.new('RGBA', (box[2] - box[0], box[3] - box[1])); s = art.load(); d = out.load()
        for x, y in pts:
            d[x - box[0], y - box[1]] = s[x, y]
        return out, box

    old = 'assets/source/%s_%s_before.png' % (j['form'], anim)
    if not os.path.exists(old):
        shutil.copy(out_dir + anim + '.png', old)
    lift = j.get('lift', 0)
    stand = Image.new('RGBA', (CW, CH))
    stand.alpha_composite(Image.open(out_dir + 'idle.png').convert('RGBA').crop((0, 0, CW, CH - lift)), (0, lift))
    if right:
        stand = stand.transpose(Image.FLIP_LEFT_RIGHT)
    palette = []
    for path in (out_dir + 'idle.png', old):
        for n, c in Image.open(path).convert('RGBA').getcolors(1 << 20):
            if c[3] > 200 and c[:3] not in palette:
                palette.append(c[:3])
    palette += [(74, 6, 14), (112, 10, 22), (150, 18, 32), (188, 34, 46), (232, 214, 176), (205, 172, 126)]
    cache = {}
    PAL = numpy.array(palette, dtype='int64')

    def nearest(c):
        if c not in cache:
            r, g, b = c
            d = 2 * (PAL[:, 0] - r) ** 2 + 4 * (PAL[:, 1] - g) ** 2 + 3 * (PAL[:, 2] - b) ** 2
            cache[c] = palette[int(d.argmin())]
        return cache[c]

    first, fbox = piece((0, 0))
    idle = stand.getbbox()
    if j.get('by_width'):
        K = (idle[2] - idle[0]) / float(first.width)
    else:
        K = (((idle[2] - idle[0]) * (idle[3] - idle[1])) / float(first.width * first.height)) ** 0.5
    lut = tone_table(shrink(first, K), stand)

    def finish(im):
        p = im.load(); w, h = im.size
        for y in range(h):
            for x in range(w):
                if p[x, y][3]:
                    r, g, b = p[x, y][:3]
                    if j.get('glow') and r > 170 and g > 110 and g > r * 0.6 and (b < 120 or g - b > 45):      # a lit sac keeps the sheet's yellow
                        p[x, y] = (r // 12 * 12, g // 12 * 12, b // 12 * 12, 255); continue
                    p[x, y] = nearest((lut[0][r], lut[1][g], lut[2][b])) + (255,)
        edge = [(x, y) for y in range(h) for x in range(w)      # a dark one-pixel outline wherever the downscale lost it
                if p[x, y][3] and sum(p[x, y][:3]) > 150 and any(not (0 <= x + dx < w and 0 <= y + dy < h) or not p[x + dx, y + dy][3] for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))]
        for x, y in edge:
            r, g, b, a = p[x, y]
            p[x, y] = nearest((r // 3, g // 3, b // 3)) + (255,)
        return im

    # where each frame stands: bites travel (placed by their sheet column), the lash stays planted (placed by its feet)
    centre = (idle[0] + idle[2]) / 2.0 - AX
    anchor_in_cell = fbox[0] + (AX - idle[0]) / K if j.get('by_width') else (fbox[0] + fbox[2]) / 2.0 - centre / K
    body_frames = [(r, c) for r, c in cells if r < (3 if cols == 4 else 4)]
    ground = {}
    for r, c in body_frames:
        ground[r] = max(ground.get(r, 0), piece((r, c))[1][3])
    if 'ground' in j:
        ground = {r: fbox[3] + r * ROW - d for r, d in enumerate(j['ground'])}

    def feet(box, key):
        low = box[3] - (box[3] - box[1]) * 0.12
        xs = [x for x, y in cells[key] if y >= low]
        return (min(xs) + max(xs)) / 2.0

    feet_game = idle[0] + (feet(fbox, (0, 0)) - fbox[0]) * K

    def body(n, step=None):
        """sheet frame n (1..12) in a game cell"""
        row, col = (n - 1) // cols, (n - 1) % cols
        im, box = piece((row, col))
        rise = 0 if j.get('flat') else max(0, round((ground[row] - box[3]) * K))
        # a rearing pose taller than the cell is drawn a few percent smaller, so the feet stay on the ground
        fit = K if j.get('by_width') else min(K, (idle[3] - rise) / float(im.height))
        small = finish(shrink(im, fit))
        if j.get('planted', anim == 'special2'):
            x = round(feet_game - (feet(box, (row, col)) - box[0]) * K)
            if j.get('centred'):
                x = round((idle[0] + idle[2]) / 2.0 - small.width / 2.0)
            target = j.get('whip', {}).get(step)
            if target:      # the whip alone is lengthened or shortened so that it ends where the move can really hit
                a = im.split()[3]
                tall = [i for i in range(im.width) if sum(1 for v in a.crop((i, 0, i + 1, im.height)).getdata() if v) > im.height * 0.42]
                split = max(1, round(tall[0] * K))
                length = (x + split) - (AX - target)
                joined = Image.new('RGBA', (length + small.width - split, small.height))
                joined.alpha_composite(small.crop((0, 0, split, small.height)).resize((length, small.height), Image.NEAREST), (0, 0))
                joined.alpha_composite(small.crop((split, 0, small.width, small.height)), (length, 0))
                x, small = AX - target, joined
            if step in j.get('reach', {}):
                x = AX - j['reach'][step]
        else:
            x = AX + round((box[0] - col * COL - anchor_in_cell) * K)
            if step in j['reach']:
                x = AX - j['reach'][step]
        y = (AY + 1 if j.get('by_width') else idle[3]) - small.height - rise      # feet on the ground line
        if x < 0 or x + small.width > CW or y < 0:
            print('  %s frame %d is clipped: x %d..%d of %d, y %d' % (name, n, x, x + small.width, CW, y))
        cell = Image.new('RGBA', (CW, CH))
        cell.alpha_composite(small, (max(0, min(CW - small.width, x)), max(0, min(CH - small.height, y))))
        return cell

    def strip(frames, path):
        out = Image.new('RGBA', (CW * len(frames), CH))
        for i, c in enumerate(frames):
            out.alpha_composite(c.transpose(Image.FLIP_LEFT_RIGHT) if right else c, (i * CW, 0))
        out.save(path)

    # every move ends, and every wind-up begins, on the exact idle frame
    strip([stand if n is None else Image.new('RGBA', (CW, CH)) if n == 0 else body(n, i) for i, n in enumerate(j['steps'])], out_dir + anim + '.png')
    strip([stand] + [body(n) for n in (2, 3, 4, 5, 6)], out_dir + anim + '_cast.png')

    if 'fx' in j:      # effects keep their own bright colours
        fx_name, sizes = j['fx']
        out = Image.new('RGBA', (112 * len(sizes), 112))
        for i, size in enumerate(sizes):
            im, _ = piece((rows - 1, i))
            small = shrink(im, size / float(max(im.size)))
            rgb = small.convert('RGB').quantize(24, method=Image.MEDIANCUT).convert('RGB')
            small = Image.merge('RGBA', (*rgb.split(), small.split()[3]))
            if j.get('warm'):
                small.putdata([(r, g, min(b, g + 24), a) for r, g, b, a in small.getdata()])
            out.alpha_composite(small, (i * 112 + (112 - small.width) // 2, 108 - small.height if i in j.get('stands', ()) else (112 - small.height) // 2))      # stands = it rests on the ground (bottom at 108)
        out.save(out_dir + 'fx_%s.png' % fx_name)
    print(name, 'scale %.3f' % K)


# the final forms' effects sheets: where the three columns and the two rows of effects sit, and the face picture
SHEETS = {
    'storm': dict(src='special_storm_stage6.webp', form='specimen007', cols=None, rows=((0, 297), (297, 592)), face=(16, 599, 16, 879)),
    'fortress': dict(src='special_fortress_jug6.webp', form='jug6', cols=(0, 480, 955, 1448), rows=((0, 345), (345, 690)), face=(16, 729, 22, 1068), warm=True),
    'apex': dict(src='special_apex_nm6.png', form='nm6', cols=(0, 520, 1018, 1536), rows=((0, 315), (315, 630)), face=(12, 645, 12, 1010), warm=True),
}


def effects(name):
    """an effects sheet: six effects (cells of 192 x 128) and the full-width face cut-in"""
    j = SHEETS[name]
    art = mask_magenta(Image.open('assets/source/' + j['src']).convert('RGB'))
    cols = j['cols'] or [round(i * art.width / 3.0) for i in range(4)]

    def flat(im, colours):
        rgb = im.convert('RGB').quantize(colours, method=Image.MEDIANCUT).convert('RGB')
        out = Image.merge('RGBA', (*rgb.split(), im.split()[3]))
        if j.get('warm'):
            out.putdata([(r, g, min(b, g + 24), a) for r, g, b, a in out.getdata()])
        return out

    out = Image.new('RGBA', (192 * 6, 128))
    sizes = [(182, 120), (160, 124), (176, 124), (170, 124), (170, 124), (186, 110)]      # strike, from above, eruption, X slash, shards, shockwave
    for i, (mw, mh) in enumerate(sizes):
        c, (top, bottom) = i % 3, j['rows'][i // 3]
        part = art.crop((cols[c], top, cols[c + 1], bottom))
        part = part.crop(part.getbbox())
        small = flat(shrink(part, min(mw / float(part.width), mh / float(part.height))), 32)
        out.alpha_composite(small, (i * 192 + (192 - small.width) // 2, (128 - small.height) // 2))
    out.save('assets/sprites/%s/fx_storm.png' % j['form'])
    left, top, right, bottom = j['face']
    face = art.crop((left, top, art.width - right, bottom))
    flat(shrink(face, 480.0 / face.width), 48).save('assets/sprites/%s/cutin.png' % j['form'])
    print(name, 'effects')


if __name__ == '__main__':
    for job in (sys.argv[1:] or list(JOBS) + list(SHEETS)):
        effects(job) if job in SHEETS else run(job)
