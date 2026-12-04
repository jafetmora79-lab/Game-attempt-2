"""Builds the interface art (native pixels, hard edges, arena palette): bitmap fonts, bar frames, portrait frames, timer box,
ability icons, 9-slice panels and buttons. Run: python tools/build_ui.py  ->  assets/ui/*.png + data/ui_meta.js"""
import json, os, sys
from PIL import Image, ImageDraw, ImageFont
sys.path.insert(0, os.path.dirname(__file__) + '/arena')
from pit import PAL
O = 'assets/ui/'; os.makedirs(O, exist_ok=True)
def C(k, a=255): return PAL[k] + (a,)
def save(im, n): im.save(O + n)
# ---------------- bitmap fonts: PixelOperator rendered without anti-aliasing, white on transparent ----------------
meta = {}
def font_atlas(ttf, size, name, bold=False):
    """glyphs are trimmed to their ink so spacing is a uniform 1px; bold doubles the stroke horizontally (readable at small sizes)"""
    f = ImageFont.truetype(ttf, size); chars = [chr(c) for c in range(32, 127)]; h = size + 3; glyphs = []
    for ch in chars:
        wmax = int(round(f.getlength(ch))) + 3; m = Image.new('1', (wmax, h), 0); ImageDraw.Draw(m).text((0, 0), ch, font=f, fill=1)
        cols = [x for x in range(wmax) if any(m.getpixel((x, y)) for y in range(h))]
        if not cols: glyphs.append((None, 2 if ch == ' ' else 1)); continue
        x0, x1 = min(cols), max(cols); g = Image.new('RGBA', (x1 - x0 + 1 + (1 if bold else 0), h), (0, 0, 0, 0))
        for y in range(h):
            for x in range(x0, x1 + 1):
                if m.getpixel((x, y)):
                    g.putpixel((x - x0, y), (255, 255, 255, 255))
                    if bold: g.putpixel((x - x0 + 1, y), (255, 255, 255, 255))
        glyphs.append((g, g.width))
    W = sum(gw + 1 for _, gw in glyphs); im = Image.new('RGBA', (W, h), (0, 0, 0, 0)); x = 0; xs = []
    for g, gw in glyphs:
        if g is not None: im.alpha_composite(g, (x, 0))
        xs.append((x, gw)); x += gw + 1
    save(im, name + '.png'); meta[name] = {'h': h, 'glyphs': xs}
font_atlas('fonts/PixelOperator8.ttf', 8, 'font_small', False)
font_atlas('fonts/PixelOperator-Bold.ttf', 16, 'font_big', False)
# ---------------- frames ----------------
def bevel_frame(w, h, hole, ink='k0', hi='c4', mid='c2', lo='c1'):
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rectangle([0, 0, w - 1, h - 1], fill=C(ink)); d.rectangle([1, 1, w - 2, h - 2], fill=C(mid))
    d.line([(1, 1), (w - 2, 1)], fill=C(hi)); d.line([(1, 1), (1, h - 2)], fill=C(hi)); d.line([(2, h - 2), (w - 2, h - 2)], fill=C(lo)); d.line([(w - 2, 2), (w - 2, h - 2)], fill=C(lo))
    x0, y0, x1, y1 = hole
    for y in range(y0 - 1, y1 + 2):
        for x in range(x0 - 1, x1 + 2): im.putpixel((x, y), C('k0'))
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1): im.putpixel((x, y), (0, 0, 0, 0))
    return im
def rivets(im, pts, c='c4'):
    for x, y in pts: im.putpixel((x, y), C(c)); im.putpixel((x + 1, y + 1), C('k0')) if x + 1 < im.width and y + 1 < im.height else None
hp = bevel_frame(150, 14, (4, 4, 145, 9)); rivets(hp, [(1, 1)] * 0); save(hp, 'bar_hp.png')
sm = bevel_frame(110, 10, (3, 3, 106, 6)); save(sm, 'bar_small.png')
tm = bevel_frame(46, 30, (4, 4, 41, 25), mid='c1'); rivets(tm, [(2, 2), (42, 2), (2, 26), (42, 26)]); save(tm, 'timer.png')
pf = bevel_frame(40, 40, (4, 4, 35, 35)); rivets(pf, [(1, 1), (37, 1), (1, 37), (37, 37)]); save(pf, 'portrait_frame.png')
ic = bevel_frame(22, 22, (3, 3, 18, 18)); save(ic, 'icon_frame.png')
# 9-slice panel (24x24, 6px border) and buttons
def panel(w, h, edge='c4', fill='c0', ink='k0'):
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rectangle([0, 0, w - 1, h - 1], fill=C(ink)); d.rectangle([1, 1, w - 2, h - 2], fill=C('c2')); d.rectangle([2, 2, w - 3, h - 3], fill=C(ink)); d.rectangle([3, 3, w - 4, h - 4], fill=C(fill))
    d.line([(3, 3), (w - 4, 3)], fill=C('c1')); d.line([(1, 1), (w - 2, 1)], fill=C(edge)); d.line([(1, 1), (1, h - 2)], fill=C(edge))
    for x, y in ((4, 4), (w - 5, 4), (4, h - 5), (w - 5, h - 5)): im.putpixel((x, y), C('c3'))
    return im
save(panel(24, 24), 'panel.png'); save(panel(24, 24, edge='a3', fill='r1'), 'button_sel.png'); save(panel(24, 24, edge='c3', fill='c1'), 'button.png')
# ---------------- ability icons (16x16) ----------------
ICONS = {
 'bite': ['................', '..a...........a.', '..aa.........aa.', '..aaa.......aaa.', '..aaaa.....aaaa.', '...aaaaaaaaaaa..', '....aaaaaaaaa...', '................', '....aaaaaaaaa...', '...aaaaaaaaaaa..', '..aaaa.....aaaa.', '..aaa.......aaa.', '..aa.........aa.', '..a...........a.', '................', '................'],
 'lash': ['............aaa.', '...........aaaa.', '..........aaaa..', '.........aaaa...', '........aaa.....', '.......aaa......', '......aaa.......', '.....aaaa.......', '....aaaa........', '...aaa......aaa.', '..aaa......aaaa.', '..aaa.....aaaa..', '..aaaa..aaaaa...', '...aaaaaaaaa....', '....aaaaaa......', '................'],
 'lunge': ['................', '.......aa.......', '.......aaa......', 'aa.....aaaa.....', 'aaaaaaaaaaaa....', 'aaaaaaaaaaaaa...', 'aaaaaaaaaaaaaa..', 'aaaaaaaaaaaaa...', 'aaaaaaaaaaaa....', 'aa.....aaaa.....', '.......aaa......', '.......aa.......', '................', '................', '................', '................'],
}
def icon(rows, fill='a3', shade='a1'):
    m = [[ch == 'a' for ch in r] for r in rows]; im = Image.new('RGBA', (16, 16), (0, 0, 0, 0))
    for y in range(16):
        for x in range(16):
            if m[y][x]:
                low = (y + 1 < 16 and not m[y + 1][x]) or (x + 1 < 16 and not m[y][x + 1])
                im.putpixel((x, y), C(shade if low else fill))
    out = im.copy()
    for y in range(16):
        for x in range(16):
            if im.getpixel((x, y))[3] == 0 and any(0 <= x + dx < 16 and 0 <= y + dy < 16 and im.getpixel((x + dx, y + dy))[3] for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))): out.putpixel((x, y), C('k0'))
    return out
for n, r in ICONS.items(): save(icon(r), f'icon_{n}.png')
# ---------------- portraits: native crops of the fighters' own art in the frame ----------------
def portrait(src, box, name):
    im = Image.open(src).convert('RGBA').crop(box); bg = Image.new('RGBA', (32, 32), C('k1')); bg.alpha_composite(im, (0, 0)); save(bg, name)
portrait('assets/sprites/specimen007/base.png', (22, 18, 54, 50), 'portrait_specimen007.png')
portrait('assets/sprites/leech/base.png', (88, 4, 120, 36), 'portrait_leech.png')
json.dump(meta, open('work/ui_meta.json', 'w'))
open('data/ui_meta.js', 'w').write('window.BTK = window.BTK || {}; BTK.fontMeta = ' + json.dumps(meta) + ';\n') if os.path.isdir('data') else None
print('ui built', sorted(os.listdir(O)))
