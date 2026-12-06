"""Cuts the ChatGPT wall kit (assets/source/chatgpt/wallkit_v1.png, 8x8 grid on magenta) into atlas-ready pieces: tools/build_exped_art.py imports cut().
The sheet is ~4.9 px per art pixel; it is reduced to 256x256 (one art pixel = one pixel) with magenta excluded from the average, so there is no pink fringe."""
import numpy as np
from PIL import Image
S = 'assets/source/chatgpt/wallkit_v1.png'
def sheet(S=S, N=256, per=8):
    a = np.array(Image.open(S).convert('RGB')).astype(float)
    mag = (a[:, :, 0] > 190) & (a[:, :, 1] < 90) & (a[:, :, 2] > 190)
    w = (~mag).astype(float); n = a.shape[0]; f = n / float(N)
    out = np.zeros((N, N, 4), np.uint8)
    for y in range(N):
        y0, y1 = int(y * f), max(int(y * f) + 1, int((y + 1) * f))
        for x in range(N):
            x0, x1 = int(x * f), max(int(x * f) + 1, int((x + 1) * f)); ww = w[y0:y1, x0:x1]; s = ww.sum()
            if s / ww.size >= 0.5: out[y, x, :3] = (a[y0:y1, x0:x1] * ww[:, :, None]).sum((0, 1)) / s; out[y, x, 3] = 255
    pink = (out[:, :, 3] > 0) & (out[:, :, 0].astype(int) - out[:, :, 1] > 40) & (out[:, :, 2].astype(int) - out[:, :, 1] > 40) & (out[:, :, 0] > 45)   # leftover magenta blend on the edge -> outline colour
    out[pink, :3] = (14, 11, 12)
    im = Image.fromarray(out, 'RGBA'); im.comp = pieces(S, N, per); im.N = N; im.per = per; return im
def pieces(S, N, per):
    """each drawn piece is found as a connected blob of non-magenta pixels at full resolution (a rigid grid chopped the pieces that spill over their cell); returns {(row, col): RGBA crop at art-pixel scale}.
    Cells whose blob merges with a neighbour (no gutter) or is missing fall back to the grid cell."""
    from scipy import ndimage
    a = np.array(Image.open(S).convert('RGB')).astype(float); n = a.shape[0]; f = n / float(N); cs = n / float(per)
    mag = (a[:, :, 0] > 190) & (a[:, :, 1] < 90) & (a[:, :, 2] > 190); al = ~mag
    lab, k = ndimage.label(al); res = {}; area = ndimage.sum(al, lab, range(1, k + 1))
    for i, sl in enumerate(ndimage.find_objects(lab)):
        if area[i] < (cs * 0.3) ** 2: continue
        h, w = sl[0].stop - sl[0].start, sl[1].stop - sl[1].start
        if w > cs * 1.3 or h > cs * 1.3: continue                       # merged blob: leave to the grid fallback
        key = (int((sl[0].start + h / 2) / cs), int((sl[1].start + w / 2) / cs))
        m = (lab[sl] == i + 1); rgb = a[sl]; oh, ow = max(1, round(h / f)), max(1, round(w / f)); out = np.zeros((oh, ow, 4), np.uint8)
        for y in range(oh):
            for x in range(ow):
                y0, y1 = int(y * f), max(int(y * f) + 1, int((y + 1) * f)); x0, x1 = int(x * f), max(int(x * f) + 1, int((x + 1) * f)); ww = m[y0:y1, x0:x1].astype(float); s = ww.sum()
                if s / ww.size >= 0.5: out[y, x, :3] = (rgb[y0:y1, x0:x1] * ww[:, :, None]).sum((0, 1)) / s; out[y, x, 3] = 255
        pink = (out[:, :, 3] > 0) & (out[:, :, 0].astype(int) - out[:, :, 1] > 40) & (out[:, :, 2].astype(int) - out[:, :, 1] > 40) & (out[:, :, 0] > 45); out[pink, :3] = (14, 11, 12)
        res[key] = Image.fromarray(out, 'RGBA')
    return res
def cell(sh, c, r, trim=True):
    if hasattr(sh, 'comp') and (r, c) in sh.comp: return sh.comp[(r, c)]
    im = sh.crop((c * 32, r * 32, c * 32 + 32, r * 32 + 32)); bb = im.getchannel('A').getbbox(); return im.crop(bb) if (bb and trim) else im
def nn(im, w, h): return im.resize((w, h), Image.NEAREST)
def solid(im):
    a = np.array(im); al = a[:, :, 3] > 0
    while not al.all():
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            sh = np.roll(np.roll(a, dy, 0), dx, 1); sa = np.roll(np.roll(al, dy, 0), dx, 1); m = (~al) & sa; a[m] = sh[m]; al = al | m
    a[:, :, 3] = 255; return Image.fromarray(a, 'RGBA')
def warm(im):
    # the kit is drawn in a violet-grey: pull the greys toward the warm grey-brown of the floors (accent colours - gold, red, cyan, green - are left alone)
    a = np.array(im).astype(float); mx = a[:, :, :3].max(2); mn = a[:, :, :3].min(2); grey = (mx - mn) < 48
    a[grey, 2] *= 0.86; a[grey, 0] *= 0.97; a[grey, 1] *= 1.1
    a[:, :, :3] = np.clip(a[:, :, :3], 0, 255); return Image.fromarray(a.astype(np.uint8), 'RGBA')
def cut():
    sh = sheet(); items = {}
    for i in range(4):                                   # faces: drop the outline on top / left / right (it only exists where wall meets floor), keep the base outline, stretch to a 32 px tile
        f = cell(sh, i, 0); items['kf%d' % i] = warm(solid(nn(f.crop((1, 1, f.width - 1, f.height)), 32, 32)))
    for i in range(4):                                   # top slabs: interior only (no outline), stretched to 32 px swatches
        s = cell(sh, i, 1); items['ks%d' % i] = warm(solid(nn(s.crop((1, 1 + round(s.height * 9 / 32), s.width - 1, s.height - 1)), 32, 32)))
    for i in range(4, 8):
        s = cell(sh, i, 1); items['ksH%d' % (i - 4)] = warm(solid(nn(s.crop((1, 1 + round(s.height * 9 / 32), s.width - 1, s.height - 1)), 32, 32)))
    for k, c in (('wLamp', 1), ('wManifold', 4), ('wHatch', 6)): items[k] = warm(cell(sh, c, 7))
    s2 = sheet('assets/source/chatgpt/wallkit_v2.png')      # second sheet: bigger fixtures with mounting plates
    for k, c in (('wCabinet', 0), ('wGrille', 1), ('wMonitor', 2), ('wCables', 5), ('wHole', 6), ('wHatch', 7)): items[k] = warm(cell(s2, c, 7))
    return items
if __name__ == '__main__':
    its = cut(); W = 8 * 36; sheet_ = Image.new('RGBA', (W, 5 * 36), (60, 40, 60, 255)); x = y = 0
    for k, im in its.items():
        if x + im.width > W: x = 0; y += 36
        sheet_.alpha_composite(im, (x, y)); x += 36
    sheet_.resize((sheet_.width * 4, sheet_.height * 4), Image.NEAREST).save('docs/expedition/art/_chatgpt_cut_preview.png'); print({k: v.size for k, v in its.items()})

# ---------------------------------------------------------------- v3 sheet: 16 full wall cells by floor-side mask (N,E,S,W). Mask list in sheet order:
MASKS = ['0000', '1000', '0100', '0010', '0001', '1100', '0110', '0011', '1001', '1010', '0101', '1110', '0111', '1011', '1101', '1111']
def cut_cells(band=4):
    """32x32 tiles: the outline stays on the floor sides; on the wall sides the border/bevel (it would draw a grid between neighbours) is replaced by the plate texture next to it"""
    sh = sheet('assets/source/chatgpt/wallkit_v3.png', 128, 4); out = {}
    for k, m in enumerate(MASKS):
        c, r = k % 4, k // 4; im = cell(sh, c, r)
        im = warm(solid(nn(im, 32, 32))); a = np.array(im)
        # a wall side has no outline: overwrite the outer band with the plate colour just inside it
        if m[0] == '0': a[:band, :] = a[band:band + 1, :]
        if m[2] == '0': a[32 - band:, :] = a[32 - band - 1:32 - band, :]
        if m[3] == '0': a[:, :band] = a[:, band:band + 1]
        if m[1] == '0': a[:, 32 - band:] = a[:, 32 - band - 1:32 - band]
        O = (12, 9, 11, 255)                                  # one 3 px outline width on every floor side
        if m[0] == '1': a[:3, :] = O
        if m[2] == '1': a[29:, :] = O
        if m[3] == '1': a[:, :3] = O
        if m[1] == '1': a[:, 29:] = O
        out['kc%d' % k] = Image.fromarray(a, 'RGBA')
    return out

# ---------------------------------------------------------------- v4 sheet (kit + example room in one image): 8 rows x 8 pieces, pieces are one tile (~92 px) apart
V4 = 'assets/source/chatgpt/wallkit_v4_sheet.png'; V4F = 92 / 32.0
def sheet4(path=V4):
    from scipy import ndimage
    a = np.array(Image.open(path).convert('RGB')).astype(float); mag = (a[:, :, 0] > 190) & (a[:, :, 1] < 90) & (a[:, :, 2] > 190); al = ~mag
    lab, k = ndimage.label(al); area = ndimage.sum(al, lab, range(1, k + 1)); blobs = []
    for i, sl in enumerate(ndimage.find_objects(lab)):
        if area[i] < 1500: continue
        y0, y1, x0, x1 = sl[0].start, sl[0].stop, sl[1].start, sl[1].stop; m = lab[sl] == i + 1
        if x1 - x0 > 200:                                                         # 4 touching faces / slabs in one blob: split in equal quarters
            w = (x1 - x0) / 4.0
            for j in range(4): blobs.append(((y0 + y1) / 2, x0 + j * w, (y0, y1, int(x0 + j * w), int(x0 + (j + 1) * w), m[:, int(j * w):int((j + 1) * w)])))
        else: blobs.append(((y0 + y1) / 2, x0, (y0, y1, x0, x1, m)))
    bands = [0, 130, 250, 380, 510, 640, 730, 820, 2000]; rows = [[] for _ in range(8)]
    for cy, cx, b in blobs:
        for r in range(8):
            if bands[r] <= cy < bands[r + 1]: rows[r].append((cx, b))
    res = {}
    for r, row in enumerate(rows):
        for c, (cx, (y0, y1, x0, x1, m)) in enumerate(sorted(row, key=lambda t: t[0])):
            rgb = a[y0:y1, x0:x1]; h, w = y1 - y0, x1 - x0; oh, ow = max(1, round(h / V4F)), max(1, round(w / V4F)); out = np.zeros((oh, ow, 4), np.uint8)
            for y in range(oh):
                for x in range(ow):
                    ya, yb = int(y * V4F), max(int(y * V4F) + 1, int((y + 1) * V4F)); xa, xb = int(x * V4F), max(int(x * V4F) + 1, int((x + 1) * V4F)); ww = m[ya:yb, xa:xb].astype(float); s = ww.sum()
                    if ww.size and s / ww.size >= 0.5: out[y, x, :3] = (rgb[ya:yb, xa:xb] * ww[:, :, None]).sum((0, 1)) / s; out[y, x, 3] = 255
            pink = (out[:, :, 3] > 0) & (out[:, :, 0].astype(int) - out[:, :, 1] > 40) & (out[:, :, 2].astype(int) - out[:, :, 1] > 40) & (out[:, :, 0] > 45); out[pink, :3] = (14, 11, 12)
            res[(r, c)] = Image.fromarray(out, 'RGBA')
    return res
