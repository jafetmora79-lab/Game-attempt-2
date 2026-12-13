# Cuts the owner's lettering sheets into the atlases the title and the match finishers draw with:
#   python tools/build_blood_font.py  ->  assets/ui/blood_title.png (silver), blood_gold.png, blood_crimson.png, data/blood_font.js
import json, os, numpy as np
from PIL import Image, ImageFilter

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
# cut() takes sheet px per game px: 3.5 for the finishers (one painted "pixel" of the sheet is 7, so it lands on 2 game px)
PAD = 10
ROWS = ['ABCDEFGHIJKLM', 'NOPQRSTUVWXYZ', '0123456789']
OUTLINE = (16, 6, 8, 255)
GOLD = [(30, (52, 32, 10)), (70, (118, 84, 34)), (105, (170, 128, 54)), (140, (204, 164, 82)), (185, (232, 204, 134)), (230, (255, 242, 204))]

def sheet(name, silver):
    img = Image.open(os.path.join(ROOT, 'assets/source', name)).convert('RGB')
    a = np.array(img).astype(int)
    R_, G_, B_ = a[:, :, 0], a[:, :, 1], a[:, :, 2]
    redface = (R_ > 68) & (R_ - G_ > 28)
    if not silver:
        return img, a, redface, (R_ > 95) & (R_ - G_ > 25), [(55, 205), (212, 362), (372, 515)]
    lum = 0.35 * R_ + 0.55 * G_ + 0.1 * B_
    metal = (lum > 100) & (np.abs(R_ - B_) < 70)        # the steel; the red feet and painted sides come with redface
    return img, a, metal | redface, metal | ((R_ > 95) & (R_ - G_ > 25)), [(100, 258), (258, 400), (402, 535)]

def cut(scale, name, silver=False):
    img, a, face, strong, bands = sheet(name, silver)
    glyphs = {}
    for chars, (y0, y1) in zip(ROWS, bands):
        bright = strong[y0:y1, 90:1700]
        col, runs, i = bright.any(axis=0), [], 0
        while i < len(col):
            if col[i]:
                j = i
                while j < len(col) and col[j]: j += 1
                runs.append((i + 90, j + 90)); i = j
            else: i += 1
        runs = [q for q in runs if not silver or (q[0] >= 105 and q[1] <= 1660)]     # the sheet's frame is not a letter
        assert len(runs) == len(chars), (chars, len(runs))
        ys = np.where(np.concatenate([strong[y0:y1, q[0]:q[1]] for q in runs], axis=1).any(axis=1))[0]      # letters only, not the frame
        top, bot = y0 + ys[0], y0 + ys[-1] + 13      # 12 rows of the painted side below the face
        for ch, (x0, x1) in zip(chars, runs):
            box = (x0 - PAD, top - PAD, x1 + PAD, bot + PAD)
            m = Image.fromarray(((face[box[1]:box[3], box[0]:box[2]] & (np.arange(box[1], box[3])[:, None] < (y1 if silver else 10 ** 6))) * 255).astype('uint8')).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.MinFilter(3))
            g = Image.new('RGBA', m.size, (0, 0, 0, 0))
            g.paste(Image.new('RGBA', m.size, OUTLINE), (0, 0), m.filter(ImageFilter.MaxFilter(15)))
            g.paste(img.crop(box).convert('RGBA'), (0, 0), m)
            small = g.convert('RGBa').resize((round(g.width / scale), round(g.height / scale)), Image.BOX).convert('RGBA')
            s = np.array(small); s[:, :, 3] = np.where(s[:, :, 3] > 110, 255, 0); s[s[:, :, 3] == 0] = 0
            glyphs[ch] = (s, round((x1 - x0 + 12) / scale))

    H = max(g.shape[0] for g, _ in glyphs.values())
    atlas = np.zeros((H, sum(g.shape[1] + 1 for g, _ in glyphs.values()), 4), 'uint8')
    meta, x = {}, 0
    for ch, (g, adv) in glyphs.items():
        atlas[:g.shape[0], x:x + g.shape[1]] = g; meta[ch] = [x, g.shape[1], adv]; x += g.shape[1] + 1

    return atlas, {'h': H, 'space': round(46 / scale), 'glyphs': meta}

atlas, big = cut(3.5, 'blood_font_sheet.webp')
# the title: the owner's silver sheet, smaller so it sits inside the monitor on the start screen
small_atlas, title = cut(4.4, 'blood_font_silver.webp', True)

gold = atlas.copy()
r, gg, b = atlas[:, :, 0].astype(float), atlas[:, :, 1].astype(float), atlas[:, :, 2].astype(float)
lum = 0.35 * r + 0.55 * gg + 0.1 * b
ink = (atlas[:, :, 3] > 0) & (r > 60)        # the metal, not the dark outline
for c in range(3):
    gold[:, :, c] = np.where(ink, np.interp(lum, [p for p, _ in GOLD], [q[c] for _, q in GOLD]), atlas[:, :, c]).astype('uint8')

# NATURAL SELECTION: the same letters with bright steel on top running into crimson, keeping the painted shading
rows_ink = np.where(ink.any(axis=1))[0]; top, bot = rows_ink[0], rows_ink[-1]
STOPS = [(0.0, (255, 253, 248)), (0.3, (232, 228, 228)), (0.46, (196, 170, 174)), (0.56, (190, 40, 58)), (0.8, (160, 18, 38)), (1.0, (104, 8, 24))]
crimson = atlas.copy()
for y in range(atlas.shape[0]):
    row = ink[y]
    if not row.any(): continue
    k = np.clip(lum[y] / np.median(lum[y][row]), 0.62, 1.22)
    u = (y - top) / max(1, bot - top)
    for c in range(3):
        v = np.interp(u, [p for p, _ in STOPS], [q[c] for _, q in STOPS])
        crimson[y, :, c] = np.where(row, np.clip(v * k, 0, 255), atlas[y, :, c]).astype('uint8')
Image.fromarray(crimson).save(os.path.join(ROOT, 'assets/ui/blood_crimson.png'))
Image.fromarray(gold).save(os.path.join(ROOT, 'assets/ui/blood_gold.png'))
Image.fromarray(small_atlas).save(os.path.join(ROOT, 'assets/ui/blood_title.png'))
open(os.path.join(ROOT, 'data/blood_font.js'), 'w', newline='\n').write(
    '// written by tools/build_blood_font.py: each letter is [x in the atlas, width, advance]\n'
    'window.BTK = window.BTK || {}; BTK.bloodMeta = ' + json.dumps({'big': big, 'title': title}, separators=(',', ':')) + ';\n')
for m in (big, title): print(m['h'], len(m['glyphs']))
