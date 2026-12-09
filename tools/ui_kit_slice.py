#!/usr/bin/env python3
"""Cuts the generated UI kit sheets (assets/source/ui_kit/*.webp, flat magenta background) into the game's UI textures.
   Strict matting: magenta is removed, the rim is eroded and recoloured so no pink halo survives, alpha is hard (pixel art).
   Run:  python3 tools/ui_kit_slice.py     Writes assets/ui/{panel,button*,icons_kit}.png and assets/ui/icons_kit.json"""
import json, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); SRC = ROOT + '/assets/source/ui_kit/'; OUT = ROOT + '/assets/ui/'
OUTLINE = np.array([30, 18, 20])

def load(name):
    a = np.array(Image.open(SRC + name).convert('RGB')).astype(int); r, g, b = a[..., 0], a[..., 1], a[..., 2]
    bg = (r > 130) & (b > 130) & (r - g > 60) & (b - g > 60)
    lab, n = ndi.label(ndi.binary_dilation(~bg, iterations=5)); return a, bg, ndi.find_objects(lab)

def cut(a, bg, box, scale, size=None, alpha_min=110, safe=False):
    x0, y0, x1, y1 = box; pad = 3
    sub = np.pad(a[y0:y1, x0:x1].copy(), ((pad, pad), (pad, pad), (0, 0)), mode='edge'); m = np.pad(bg[y0:y1, x0:x1], pad, constant_values=True)
    er = ndi.binary_erosion(~m, iterations=3 if safe else 2)
    near = ndi.binary_dilation(~er, iterations=7) & er; tint = (sub[..., 0] - sub[..., 1] > 25) & (sub[..., 2] - sub[..., 1] > 20)
    if not safe: sub[near & tint] = OUTLINE
    rim = ndi.binary_dilation(~er, iterations=4) & er
    if not safe: sub[..., 2] = np.where(rim, np.minimum(sub[..., 2], np.maximum(sub[..., 1] + 10, sub[..., 0] * 0.55)), sub[..., 2])
    rgba = np.dstack([np.clip(sub, 0, 255), er * 255]).astype(np.uint8); c = Image.fromarray(rgba, 'RGBA')
    w, h = size if size else (max(1, round(c.width * scale)), max(1, round(c.height * scale)))
    arr = np.array(c).astype(np.float32); pm = arr.copy(); pm[..., :3] *= arr[..., 3:] / 255
    ch = [np.array(Image.fromarray(pm[..., i], 'F').resize((w, h), Image.BOX)) for i in range(4)]
    o = np.dstack(ch); al = o[..., 3:] / 255; o[..., :3] = np.where(al > 0.05, o[..., :3] / np.maximum(al, 0.05), 0); o[..., 3] = np.where(o[..., 3] < alpha_min, 0, 255)
    return Image.fromarray(np.clip(o, 0, 255).astype(np.uint8), 'RGBA')

def bbox(o): y, x = o; return (x.start, y.start, x.stop, y.stop)
def trim(im):
    bb = im.getbbox(); return im.crop(bb) if bb else im

# ---- frames: the large panel is the 9-slice (6 px border) used by every menu
a, bg, objs = load('kit_frames.webp'); big = max(objs, key=lambda o: (o[0].stop - o[0].start) * (o[1].stop - o[1].start))
cut(a, bg, bbox(big), 0.09).save(OUT + 'panel.png')
# ---- controls: buttons (row 1 secondary: normal, hover, pressed, disabled; row 2 primary) at 18 px tall; 9-slice with 6 px corners
a, bg, objs = load('kit_controls.webp'); bs = sorted([o for o in objs if 300 < (o[1].stop - o[1].start) < 400 and 80 < (o[0].stop - o[0].start) < 140], key=lambda o: (o[0].start // 100, o[1].start))
row1 = sorted([o for o in bs if o[0].start < 140], key=lambda o: o[1].start); row2 = sorted([o for o in bs if o[0].start >= 140], key=lambda o: o[1].start)
names1 = ['button', 'button_sel', 'button_dn', 'button_dis']; names2 = ['button_pri', 'button_prihov', 'button_pridn', 'button_pridis']
for nm, o in zip(names1, row1): trim(cut(a, bg, bbox(o), 0, size=(64, 18))).save(OUT + nm + '.png')
def tone(im, sat, val):      # the generated primary buttons glow far too hot at game size: pull saturation and brightness down
    h = im.convert('RGB').convert('HSV'); px = np.array(h).astype(float); px[..., 1] *= sat; px[..., 2] *= val
    out = Image.fromarray(np.clip(px, 0, 255).astype(np.uint8), 'HSV').convert('RGB'); out.putalpha(im.getchannel('A')); return out
for nm, o in zip(names2, row2): tone(trim(cut(a, bg, bbox(o), 0, size=(64, 18))), 0.86, 0.9).save(OUT + nm + '.png')
# ---- the BUY button sheet (4 states: normal, hover, pressed, disabled). The baked "BUY" text is painted out (labels are live text). Used by buttons drawn with the art flag (the analyzer prototype).
a, bg, objs = load('buttons_buy.webp'); bb4 = sorted([bbox(o) for o in objs], key=lambda b: b[0])
for (x0, y0, x1, y1) in bb4:
    w_ = x1 - x0
    for yy in range(y0 + 66, y0 + 176):
        l, r = a[yy, x0 + 100].astype(float), a[yy, x1 - 100].astype(float)
        for xx in range(x0 + 118, x1 - 118): t = (xx - (x0 + 100)) / (w_ - 200); a[yy, xx] = (l * (1 - t) + r * t).astype(int)
BW, BH = 44, 21
bn = [trim(cut(a, bg, b, 0, size=(BW, BH))) for b in bb4]
for nm, im in zip(['btn_buy', 'btn_buy_hov', 'btn_buy_dn', 'btn_buy_dis'], bn): im.save(OUT + nm + '.png')
# ---- title bar plate, tabs, bar frame and the close button
a, bg, objs = load('kit_frames.webp'); tb = [o for o in objs if 500 < (o[1].stop - o[1].start) < 600 and 90 < (o[0].stop - o[0].start) < 120][0]
a, bg, objs = load('titlebar_plate.webp'); pb = bbox(objs[0]); TW = round((pb[2] - pb[0]) * 20 / (pb[3] - pb[1]))
tbi = cut(a, bg, pb, 0, size=(TW, 20)).crop((0, 1, TW, 19))      # the generated header plate at native size: 18 rows, rails top and bottom, 9 flat interior rows
def tb_extend(im, rows, at=8):      # make the plate taller by repeating one flat interior row (the cap light just gets taller), so the bar fits text + a close button without any scaling
    px = np.array(im); return Image.fromarray(np.concatenate([px[:at + 1], np.repeat(px[at:at + 1], rows, axis=0), px[at + 1:]]), 'RGBA')
tbe = tb_extend(tbi, 4); TBH = tbe.height; capw = 16      # 22 px tall: 5 rail rows, 13 flat interior rows, 4 rail rows
capL = tbe.crop((0, 0, capw, TBH)); capR = capL.transpose(Image.FLIP_LEFT_RIGHT)
mid = tbe.crop((40, 0, 56, TBH)); tile = Image.new('RGBA', (32, TBH)); tile.paste(mid, (0, 0)); tile.paste(mid.transpose(Image.FLIP_LEFT_RIGHT), (16, 0))      # mirrored pair: wraps with no seam
capL.save(OUT + 'tb_l.png'); capR.save(OUT + 'tb_r.png'); tile.save(OUT + 'tb_m.png')
a, bg, objs = load('kit_controls.webp')
tabs = sorted([o for o in objs if 290 < (o[1].stop - o[1].start) < 340 and 85 < (o[0].stop - o[0].start) < 110 and 300 < o[0].start < 340], key=lambda o: o[1].start)
for nm, o in zip(['tab', 'tab_hov', 'tab_on'], tabs): trim(cut(a, bg, bbox(o), 0, size=(48, 15))).save(OUT + nm + '.png')
fr = [o for o in objs if 780 < (o[1].stop - o[1].start) < 840 and 85 < (o[0].stop - o[0].start) < 110][0]
trim(cut(a, bg, bbox(fr), 0, size=(120, 11))).save(OUT + 'bar_frame.png')
xs = [o for o in objs if 85 < (o[1].stop - o[1].start) < 100 and 85 < (o[0].stop - o[0].start) < 95 and o[0].start > 700]; xs = sorted(xs, key=lambda o: o[1].start)
trim(cut(a, bg, bbox(xs[-1]), 0, size=(14, 14))).save(OUT + 'btn_close.png')
# ---- icons: 32 px cells; the game scales them down when it draws
a, bg, objs = load('kit_icons.webp'); ic = [o for o in objs if (o[1].stop - o[1].start) * (o[0].stop - o[0].start) > 6000]
rows = [sorted([o for o in ic if lo <= o[0].start < hi], key=lambda o: o[1].start) for lo, hi in ((0, 350), (350, 640), (640, 9999))]
ORDER = [['biomass', 'muscle', 'bone', 'neural', 'rare', 'scrap'], ['heart', 'claws', 'shield', 'bolt', 'spore', 'flame', 'coin', 'lock', 'check', 'cross'], ['drone', 'battery', 'crate', 'hull', 'scanner', 'arm', 'coil', 'mail', 'warning', 'skull', 'star', 'dna']]
from PIL import ImageFilter, ImageEnhance
def bake(t, size, nm):
    t = t.resize((size, size), Image.LANCZOS) if t.width != size else t
    rgb = t.convert('RGB').filter(ImageFilter.UnsharpMask(radius=0.8, percent=140, threshold=2))
    if nm == 'neural':      # keep it a cool violet: no saturation boost, red pulled down so it never reads as pink
        px = np.array(rgb).astype(float); px[..., 0] *= 0.78; px[..., 2] *= 1.05; rgb = ImageEnhance.Brightness(Image.fromarray(np.clip(px, 0, 255).astype(np.uint8))).enhance(1.25)
    else: rgb = ImageEnhance.Color(ImageEnhance.Contrast(rgb).enhance(1.12)).enhance(1.12)
    al = np.array(t.getchannel('A')).astype(int); al = np.where(al < 120, 0, 255).astype(np.uint8); rgb.putalpha(Image.fromarray(al)); return rgb
cells = []; meta = {}
for r, names in zip(rows, ORDER):
    assert len(r) == len(names), (len(r), len(names))
    for nm, o in zip(names, r):
        x0, y0, x1, y1 = bbox(o); big = max(x1 - x0, y1 - y0); bgn = bg if nm != 'neural' else (a[..., 0] > 215) & (a[..., 2] > 215) & (a[..., 1] < 100)      # the purple brain is close to the magenta key: use a stricter key for it
        cells.append((nm, (a, bgn, (x0, y0, x1, y1), big)))
cols = 8; rowsn = (len(cells) + cols - 1) // cols
for size in (12, 16, 32):
    at = Image.new('RGBA', (cols * size, rowsn * size), (0, 0, 0, 0))
    for i, (nm, (aa, bb, box, big)) in enumerate(cells):
        t = cut(aa, bb, box, (size - 2) / big, alpha_min=90, safe=(nm == 'neural')); t = bake(t, t.width, nm) if size < 32 else t
        cx, cy = (i % cols) * size, (i // cols) * size; at.alpha_composite(t, (cx + (size - t.width) // 2, cy + (size - t.height) // 2)); meta[nm] = i
    at.save(OUT + ('icons_kit.png' if size == 32 else 'icons_kit%d.png' % size), optimize=True)
json.dump(meta, open(OUT + 'icons_kit.json', 'w'))
print('ok', len(meta))

# ---- terminal bezel for the pause menu: the generated handheld plate, outer black corners keyed out, scaled to 340 px wide (screen opening ~ 228 x 133)
im = Image.open(SRC + 'terminal_handheld.webp').convert('RGB'); ar = np.array(im).astype(int)
lab, _ = ndi.label(ar.sum(axis=2) < 30); outer = lab == lab[0, 0]
rgba = np.dstack([ar, np.where(outer, 0, 255)]).astype(np.float32); pm = rgba.copy(); pm[..., :3] *= pm[..., 3:] / 255
TWd = 340; THd = round(im.height * TWd / im.width)
ch = [np.array(Image.fromarray(pm[..., i], 'F').resize((TWd, THd), Image.BOX)) for i in range(4)]; o = np.dstack(ch); al = o[..., 3:] / 255
o[..., :3] = np.where(al > 0.05, o[..., :3] / np.maximum(al, 0.05), 0); o[..., 3] = np.where(o[..., 3] < 128, 0, 255)
Image.fromarray(np.clip(o, 0, 255).astype(np.uint8), 'RGBA').save(OUT + 'term_handheld.png'); print('term_handheld', TWd, THd, 'screen', round(272 * TWd / im.width), round(140 * TWd / im.width), round(1386 * TWd / im.width), round(790 * TWd / im.width))

# ---- computer terminal bezel (tab slots on top, big screen): scaled so the screen opening is ~ 348 x 167, then cropped to the lab area (480 x 247, drawn at y = 23 under the HUD)
im = Image.open(SRC + 'terminal_lab_tabs.webp').convert('RGB'); sc = 0.324; big = im.resize((round(im.width * sc), round(im.height * sc)), Image.BOX)
big.crop((32, 23, 512, 270)).save(OUT + 'term_lab.png')

# ---- title screen: the full-bleed workstation image (monitor + keyboard), scaled to the 480 x 270 canvas; the menu and logo live on its monitor
im = Image.open(SRC + 'title_workstation.webp').convert('RGB'); out = np.array(im.resize((480, 270), Image.BOX))
Image.fromarray(out, 'RGB').save(OUT + 'title_ws.png')
g = (out[..., 1] > out[..., 0]) & (out.astype(int).sum(axis=2) < 150); l2, _ = ndi.label(g); c = l2[135, 240]; ys, xs = np.where(l2 == c)
print('title_ws screen x', xs.min(), xs.max(), 'y', ys.min(), ys.max())
# ---- fight HUD kit (fight_hud.webp): fighter plates (portrait socket + health/stamina/bio channels), timer plate, ability slot, fill strips, round pips.
a, bg, objs = load('fight_hud.webp'); fb = sorted([bbox(o) for o in objs], key=lambda b: (b[1] // 200, b[0]))
big = [b for b in fb if b[2] - b[0] > 900]; timer = [b for b in fb if 400 < b[2] - b[0] < 500][0]; slot = [b for b in fb if 600 < b[2] - b[0] < 700][0]
strips = sorted([b for b in fb if 350 < b[2] - b[0] < 420], key=lambda b: b[1]); pips = sorted([b for b in fb if 100 < b[2] - b[0] < 160], key=lambda b: b[0])
CUT0, CUT1 = 98, 122      # the plain middle of a fighter plate (channels and rails are uniform there): 24 px come out, 212 -> 188 wide, the portrait socket is never scaled
def hud_plate(box, hp_x):      # the generated plate has a red health bar baked into its second channel: repaint just that channel's interior (hp_x = its x range in the 212 px plate) to the empty channel colour; the live fill is drawn on top
    im = cut(a, bg, box, 0, size=(212, 72)); px = np.array(im); x0, x1 = hp_x; reg = px[34:40, x0:x1, :3]
    px[34:40, x0:x1, :3] = np.where(reg.astype(int).sum(-1, keepdims=True) > 90, (34, 22, 22), reg)
    r2 = px[32:43, x0:x1, :3].astype(int); red = (r2[..., 0] > r2[..., 1] * 2) & (r2[..., 0] > 60); px[32:43, x0:x1, :3][red] = (34, 22, 22)      # leftover red glow on the channel's rims
    px = np.concatenate([px[:, :CUT0], px[:, CUT1:]], axis=1); return Image.fromarray(px, 'RGBA')
hud_plate(big[0], (66, 198)).save(OUT + 'hud_l.png'); hud_plate(big[1], (15, 147)).save(OUT + 'hud_r.png')
cut(a, bg, timer, 0, size=(50, 27)).save(OUT + 'hud_timer.png')
for nm, b, sz in zip(['hud_fill_hp', 'hud_fill_st', 'hud_fill_bio'], strips, [(108, 6), (62, 6), (62, 6)]):      # only the coloured core of each strip (no outline): it is drawn inside the plate's own channel
    x0, y0, x1, y1 = b; core = a[y0 + 12:y0 + 34, x0 + 14:x1 - 14].astype(np.uint8); Image.fromarray(core, 'RGB').resize(sz, Image.BOX).convert('RGBA').save(OUT + nm + '.png')
cut(a, bg, pips[0], 0, size=(10, 10)).save(OUT + 'hud_pip_on.png'); cut(a, bg, pips[1], 0, size=(10, 10)).save(OUT + 'hud_pip_off.png')
