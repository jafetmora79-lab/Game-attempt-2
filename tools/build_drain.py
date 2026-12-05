"""Drainage Works asset builder (zero PixelLab credits): python tools/build_drain.py
Cuts individual components out of the source sheets in assets/drain/source (hand-read boxes, 1:1 pixel coordinates), hardens the alpha, downsamples 0.5x so the
pixel density matches the existing game art (the airlock door comes out 84x73 against the Feeding Grounds door at 88x71), quantizes the palette, packs an atlas
(assets/drain/atlas.png + data/drain_atlas.js) and builds the three seamless parallax strips (deep, mid, foreground) with crossfaded seams.
"""
import json, os, sys
import numpy as np
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'assets', 'drain', 'source')
OUT = os.path.join(ROOT, 'assets', 'drain')
S1 = Image.open(os.path.join(SRC, 'sheet1_structure_platforms_pipes.png')).convert('RGBA')
S2 = Image.open(os.path.join(SRC, 'sheet2_machinery_doors_props.png')).convert('RGBA')
SC = 0.5

# name: (sheet, x0, y0, x1, y1)   boxes read by eye from the 1125x750 sheets
BOX = {
  # sheet 1: structure
  'wall_brick': (1, 12, 42, 118, 170), 'wall_moss': (1, 127, 42, 278, 170), 'wall_crack': (1, 289, 42, 392, 170), 'wall_panel': (1, 398, 42, 525, 176), 'wall_edge': (1, 533, 42, 600, 170),
  'column': (1, 612, 37, 665, 240), 'arch_a': (1, 674, 36, 858, 160), 'arch_b': (1, 866, 17, 1026, 176), 'colonnade': (1, 935, 135, 1030, 240), 'pillar': (1, 1032, 17, 1112, 240),
  'floor_a': (1, 12, 185, 88, 238), 'floor_b': (1, 96, 185, 168, 238), 'floor_moss': (1, 178, 185, 264, 242), 'grate_a': (1, 274, 185, 350, 238), 'grate_b': (1, 360, 185, 436, 238), 'floor_hazard': (1, 444, 185, 520, 238), 'floor_c': (1, 528, 185, 600, 238),
  'arch_bridge': (1, 735, 172, 858, 240), 'stone_block': (1, 876, 192, 924, 240),
  # sheet 1: platforms and access
  'catwalk_big': (1, 12, 305, 218, 448), 'catwalk_a': (1, 224, 308, 352, 392), 'catwalk_small1': (1, 362, 308, 416, 372), 'catwalk_small2': (1, 426, 308, 478, 376), 'catwalk_b': (1, 488, 308, 600, 382),
  'catwalk_grate': (1, 608, 308, 722, 384), 'catwalk_leg': (1, 730, 308, 806, 382), 'bench_a': (1, 207, 398, 330, 458), 'bracket': (1, 340, 398, 412, 458), 'bench_grate': (1, 424, 398, 586, 460),
  'truss_grate': (1, 598, 398, 768, 460), 'ladder': (1, 818, 288, 866, 458), 'ladder_cage': (1, 880, 284, 934, 458), 'stairs': (1, 946, 272, 1112, 458),
  # sheet 1: pipes
  'pipe_grey': (1, 12, 522, 136, 562), 'pipe_h': (1, 12, 576, 144, 616), 'pipe_tee_a': (1, 142, 522, 230, 628), 'pipe_elbow_a': (1, 234, 522, 300, 632), 'pipe_moss': (1, 310, 520, 462, 556),
  'pipe_elbow_big': (1, 468, 516, 540, 630), 'pipe_tee_b': (1, 298, 572, 388, 628), 'pipe_elbow_b': (1, 390, 568, 462, 630), 'pipe_j': (1, 524, 518, 608, 622), 'pipe_elbow_c': (1, 624, 514, 738, 618),
  'pipe_v': (1, 742, 510, 796, 622), 'pipe_elbow_d': (1, 802, 508, 866, 636), 'pipe_tee_drip': (1, 874, 514, 990, 618), 'pipe_c': (1, 1000, 508, 1112, 640), 'pipe_cross': (1, 12, 630, 122, 732),
  'pipe_tee_c': (1, 130, 640, 222, 738), 'pipe_v_small': (1, 238, 644, 278, 732), 'valve': (1, 288, 644, 342, 732), 'gauge': (1, 356, 648, 398, 732), 'outlet_fall': (1, 404, 646, 544, 738),
  'pipe_elbow_e': (1, 540, 634, 638, 730), 'drain_round': (1, 652, 630, 782, 738), 'grate_small': (1, 802, 650, 878, 730), 'pipe_short': (1, 890, 626, 926, 732), 'drain_arch': (1, 938, 622, 1086, 734),
  # sheet 2: machinery
  'pump': (2, 12, 40, 190, 218), 'generator': (2, 200, 90, 300, 218), 'tanks_twin': (2, 305, 45, 430, 218), 'boiler': (2, 440, 50, 655, 218), 'boiler_ladder': (2, 665, 35, 778, 218),
  'reactor': (2, 780, 15, 886, 218), 'panel_unit': (2, 912, 48, 1002, 96), 'console': (2, 903, 116, 1017, 218), 'gauge_cabinet': (2, 1030, 48, 1110, 218),
  # sheet 2: doors and access
  'door_security': (2, 12, 278, 132, 432), 'airlock': (2, 148, 285, 316, 432), 'door_c3': (2, 322, 295, 420, 426), 'door_plain': (2, 428, 295, 508, 426), 'gate_arch': (2, 514, 278, 645, 430),
  'floodgate': (2, 646, 270, 808, 430), 'outlet_big': (2, 808, 285, 930, 430), 'grate_round': (2, 930, 270, 1030, 368), 'grate_square': (2, 1036, 274, 1114, 354), 'hatch': (2, 972, 366, 1112, 432),
  # sheet 2: props
  'lamp_amber_a': (2, 22, 515, 60, 592), 'lamp_amber_b': (2, 84, 527, 124, 595), 'lamp_red': (2, 148, 502, 186, 588), 'lamp_strip': (2, 210, 504, 310, 550), 'lamp_cage': (2, 334, 510, 396, 550),
  'cables': (2, 422, 504, 552, 560), 'junction': (2, 558, 502, 642, 566), 'chain_a': (2, 684, 495, 700, 568), 'chain_b': (2, 728, 495, 744, 568), 'coil': (2, 750, 504, 826, 546),
  'drain_moss': (2, 836, 508, 952, 648), 'vent_grate': (2, 962, 502, 1110, 572), 'barrier': (2, 972, 578, 1108, 656),
  'crate_steel': (2, 18, 610, 110, 712), 'crate_wood': (2, 120, 615, 214, 710), 'barrel': (2, 232, 615, 292, 712), 'crate_big': (2, 300, 570, 394, 668), 'barrel_bio': (2, 408, 578, 478, 668),
  'crate_moss': (2, 486, 580, 546, 640), 'toolbox': (2, 552, 596, 620, 640), 'crate_tarp': (2, 636, 578, 742, 652), 'rubble': (2, 742, 568, 868, 652), 'rocks': (2, 628, 664, 792, 716),
  'sign_bio': (2, 808, 662, 870, 720), 'sign_warn': (2, 876, 666, 934, 718), 'sign_arrow': (2, 940, 670, 1012, 716), 'sign_c3': (2, 1026, 664, 1102, 716),
}


def cut(name):
    sh, x0, y0, x1, y1 = BOX[name]
    im = (S1 if sh == 1 else S2).crop((x0, y0, x1, y1))
    a = np.array(im)
    a[..., 3] = np.where(a[..., 3] > 170, 255, 0).astype(np.uint8)          # kill the soft glow halos around the sprites
    ys, xs = np.where(a[..., 3] > 0)
    if len(xs) == 0:
        raise SystemExit('empty cut: ' + name)
    im = Image.fromarray(a).crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
    w, h = max(1, round(im.width * SC)), max(1, round(im.height * SC))
    prem = np.array(im).astype(np.float32); prem[..., :3] *= (prem[..., 3:4] / 255.0)
    small = Image.fromarray(prem.astype(np.uint8), 'RGBA').resize((w, h), Image.BOX); s = np.array(small).astype(np.float32)
    al = s[..., 3]; rgb = np.where(al[..., None] > 0, s[..., :3] / np.maximum(al[..., None], 1) * 255.0, 0).clip(0, 255)
    al = np.where(al > 120, 255, 0).astype(np.uint8)
    out = np.dstack([rgb.astype(np.uint8), al]); img = Image.fromarray(out, 'RGBA')
    q = img.convert('RGB').quantize(colors=40, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGB')     # one limited palette: reads as pixel art
    qa = np.array(q); qa = np.dstack([qa, al]); return Image.fromarray(qa, 'RGBA')


def pack(cuts):
    order = sorted(cuts, key=lambda n: -cuts[n].height); W = 1024; x = y = rowh = 0; rects = {}
    for n in order:
        im = cuts[n]
        if x + im.width + 1 > W: x = 0; y += rowh + 1; rowh = 0
        rects[n] = [x, y, im.width, im.height]; x += im.width + 1; rowh = max(rowh, im.height)
    H = y + rowh + 1; atlas = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    for n, r in rects.items(): atlas.alpha_composite(cuts[n], (r[0], r[1]))
    return atlas, rects


def seamless(img, blend):
    """make a horizontally tileable strip: the last `blend` columns fade into the first ones (no visible join when the strip repeats)"""
    a = np.array(img.convert('RGBA')).astype(np.float32); h, w, _ = a.shape; keep = w - blend; out = a[:, :keep].copy()
    t = np.linspace(0, 1, blend)[None, :, None]
    out[:, :blend] = a[:, keep:] * (1 - t) + a[:, :blend] * t          # at the seam the strip ends on the faded-in start
    return Image.fromarray(out.astype(np.uint8), 'RGBA')


def deep():
    im = Image.open(os.path.join(SRC, 'deep_background.png')).convert('RGB'); H = 270; w = round(im.width * H / im.height)
    im = im.resize((w, H), Image.LANCZOS).quantize(colors=56, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGB')
    return seamless(im, 90).convert('RGB')


def fg():
    """foreground silhouettes: black on white source -> alpha by darkness; sparse pieces placed on a 1400x270 transparent strip (top hangers and bottom rubble only)"""
    im = Image.open(os.path.join(SRC, 'foreground_silhouettes.png')).convert('RGB'); a = np.array(im).astype(np.float32); lum = a.mean(axis=2)
    alpha = np.clip((170 - lum) / 70.0, 0, 1) * 255
    moss = (a[..., 1] > a[..., 0] + 6) & (lum < 140)
    col = np.where(moss[..., None], np.array([22, 32, 14]), np.array([5, 11, 10])).astype(np.uint8)
    full = Image.fromarray(np.dstack([col, alpha.astype(np.uint8)]), 'RGBA')
    def piece(box, scale=0.5):
        p = full.crop(box); return p.resize((max(1, round(p.width * scale)), max(1, round(p.height * scale))), Image.BOX)
    W, H = 1400, 270; strip = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    top_a = piece((0, 0, 560, 560)); top_b = piece((420, 0, 1260, 400)); top_c = piece((1040, 0, 1536, 520))
    strip.alpha_composite(top_a.crop((0, 0, top_a.width, 46)), (30, 0)); strip.alpha_composite(top_b.crop((0, 0, top_b.width, 42)), (350, 0)); strip.alpha_composite(top_c.crop((0, 0, top_c.width, 46)), (790, 0))
    strip.alpha_composite(top_b.crop((0, 0, top_b.width, 40)), (960, 0))
    bl = piece((0, 740, 340, 1024)); br = piece((840, 780, 1536, 1024)); bl = bl.crop((0, bl.height - 34, bl.width, bl.height)); br = br.crop((0, br.height - 30, br.width, br.height)); strip.alpha_composite(bl, (60, H - bl.height)); strip.alpha_composite(br, (700, H - br.height)); strip.alpha_composite(bl, (1150, H - bl.height))
    a2 = np.array(strip); a2[..., 3] = np.where(a2[..., 3] > 110, 255, 0); strip = Image.fromarray(a2.astype(np.uint8), 'RGBA')
    return strip


def mid(cuts):
    """middle parallax layer (0.40): dark teal silhouettes of arches, pillars, a far catwalk and pipe runs, built from the atlas so the period is exactly 480 px (always seamless)"""
    W, H = 480, 270; strip = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    def tint(im, k=0.26):
        a = np.array(im).astype(np.float32); a[..., :3] = a[..., :3] * k + np.array([8, 26, 28]) * (1 - k) * 0.9; return Image.fromarray(a.clip(0, 255).astype(np.uint8), 'RGBA')
    def put(n, x, y, sx=1.0, sy=1.0):
        im = cuts[n]; im = im.resize((round(im.width * sx), round(im.height * sy)), Image.NEAREST); strip.alpha_composite(tint(im), (x % W, y))
        if (x % W) + im.width > W: strip.alpha_composite(tint(im), ((x % W) - W, y))
    for x in (30, 270): put('column', x, 90, 1.3, 1.5); put('pillar', x + 120, 70, 1.2, 1.4)
    for x in (-20, 220): put('arch_a', x, 40, 1.8, 1.6)
    put('catwalk_big', 150, 120, 1.5, 1.0); put('catwalk_b', 390, 140, 1.3, 1.0); put('bench_grate', 60, 150, 1.4, 1.0)
    for x, y in ((20, 24), (200, 18), (350, 30)): put('pipe_h', x, y, 2.4, 1.0)
    put('pipe_v', 160, 30, 1.0, 1.8); put('pipe_v', 420, 30, 1.0, 1.4); put('boiler', 290, 150, 1.2, 1.2)
    a = np.array(strip); a[..., 3] = np.where(a[..., 3] > 0, 255, 0); return Image.fromarray(a.astype(np.uint8), 'RGBA')


if __name__ == '__main__':
    cuts = {n: cut(n) for n in BOX}
    atlas, rects = pack(cuts)
    atlas.save(os.path.join(OUT, 'atlas.png'), optimize=True)
    with open(os.path.join(ROOT, 'data', 'drain_atlas.js'), 'w') as f:
        f.write('/* generated by tools/build_drain.py */\nwindow.BTK = window.BTK || {};\nBTK.drainAtlas = ' + json.dumps({'size': list(atlas.size), 'names': rects}) + ';\nBTK.drainAtlas.rects = { terrain: BTK.drainAtlas.names, props: BTK.drainAtlas.names };   // the engine looks sprites up by kind; here every kind is one name-keyed table\n')
    deep().save(os.path.join(OUT, 'layer_deep.png'), optimize=True)
    fg().save(os.path.join(OUT, 'layer_fg.png'), optimize=True)
    mid(cuts).save(os.path.join(OUT, 'layer_mid.png'), optimize=True)
    print('atlas', atlas.size, len(rects), 'sprites')
    # seam check: mean absolute colour difference between a strip's last and first pixel column (a visible join would be large next to ordinary column-to-column change)
    for n in ('layer_deep', 'layer_mid', 'layer_fg'):
        a = np.array(Image.open(os.path.join(OUT, n + '.png')).convert('RGBA')).astype(float); w = a.shape[1]
        seam = np.abs(a[:, 0] - a[:, -1]).mean(); typ = np.abs(a[:, 1:] - a[:, :-1]).mean()
        print(f'seam {n}: join diff {seam:.2f} vs typical column step {typ:.2f} width {w}')
    if len(sys.argv) > 1:
        # contact sheet for review
        from PIL import ImageDraw
        names = sorted(rects); cols = 8; cw, ch = 150, 130; rows = (len(names) + cols - 1) // cols; sheet = Image.new('RGBA', (cols * cw, rows * ch), (46, 56, 52, 255)); d = ImageDraw.Draw(sheet)
        for i, n in enumerate(names):
            r = rects[n]; im = atlas.crop((r[0], r[1], r[0] + r[2], r[1] + r[3])); sc = min(1.0, (cw - 8) / r[2], (ch - 24) / r[3]); sc = max(sc, 0.2)
            im = im.resize((max(1, int(r[2] * sc)), max(1, int(r[3] * sc))), Image.NEAREST); cx, cy = (i % cols) * cw, (i // cols) * ch; sheet.alpha_composite(im, (cx + 4, cy + 18)); d.text((cx + 3, cy + 2), f'{n} {r[2]}x{r[3]}', fill=(255, 255, 120, 255))
        sheet.convert('RGB').save(sys.argv[1]); print('sheet', sys.argv[1])
