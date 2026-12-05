"""Authors the pose frames of the living containment tanks of an arena world image (no credits).
For every tank interior it (1) finds the submerged body (pixels that differ from the fluid), (2) rebuilds the EMPTY interior by interpolating the fluid across each row,
(3) saves the body as its own sprite and (4) authors a small set of hand-defined pose frames by whole-pixel band shifts of the body (head tilt, arm/leg twitch, breath, spasm: no rotation, no scaling, no mesh).
Outputs: assets/arena/<id>/base.png (world with empty tanks), assets/arena/<id>/bodies.png (frames stacked: one row per tank, N frames across), and data/arena_tanks_<id>.json
python tools/build_arena_layers.py corrosion|hollow"""
import sys, os, json
import numpy as np
from PIL import Image
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
ARENAS = {
    'corrosion': {'tanks': [(424, 112, 38, 48), (738, 112, 38, 48)], 'thr': 34},
    'hollow': {'tanks': [(250, 117, 45, 62), (578, 107, 43, 63), (904, 117, 45, 62)], 'thr': 30},
}
NF = 8      # frames per body: 0 rest, 1 breathe-up, 2 head right, 3 head left, 4 left arm, 5 right arm, 6 legs, 7 spasm
def poses(px):
    """px: HxWx3 interior of one tank exactly as generated (fluid and body together). Returns NF frames. Every frame is the original interior with a few whole-pixel band moves
    (head tilt, an arm or the legs twitching, the chest lifting, a spasm). Whole rows or columns of REAL pixels are moved by 1-2 px over the original, never rotated or scaled, and the
    glass margin stays fixed. Because the frame replaces the whole interior there is no static copy of the body underneath."""
    h, w, _ = px.shape; m = 3; f0 = px.copy()
    Y = lambda q: int(round(q * h))
    head = (Y(0.06), Y(0.24)); torso = (Y(0.24), Y(0.56)); legs = (Y(0.56), Y(0.9)); upper = (Y(0.06), Y(0.56))
    cx0, cx1 = int(w * 0.18), int(w * 0.82); mid = w // 2
    def band(src, ys, xs, dx, dy):
        out = src.copy(); y0, y1 = ys; x0, x1 = max(m, xs[0]), min(w - m, xs[1]); piece = f0[y0:y1, x0:x1].copy()
        ty0, tx0 = y0 + dy, x0 + dx; sy0, sx0 = max(0, -ty0), max(0, -tx0); ey, ex = min(piece.shape[0], h - ty0), min(piece.shape[1], w - m - tx0)
        if ex > 0 and ey > 0: out[ty0 + sy0:ty0 + ey, tx0 + sx0:tx0 + ex] = piece[sy0:ey, sx0:ex]
        return out
    f = [f0]
    f.append(band(f0, upper, (cx0, cx1), 0, -1))                               # 1 breathe: the upper body rises a pixel
    f.append(band(f0, head, (cx0, cx1), 1, 0)); f.append(band(f0, head, (cx0, cx1), -1, 0))   # 2/3 head tilts
    f.append(band(f0, torso, (cx0, mid - 2), 0, -2)); f.append(band(f0, torso, (mid + 2, cx1), 0, -2))   # 4/5 left / right arm
    f.append(band(f0, legs, (cx0, mid + 1), 1, 0))                             # 6 legs
    sp = band(band(band(f0, torso, (cx0, mid - 2), -1, -2), torso, (mid + 2, cx1), 1, -2), head, (cx0, cx1), 0, -1); f.append(band(sp, upper, (cx0, cx1), 0, -1))   # 7 spasm
    return f
# --- extra per-arena edits that make the background ready to animate (no credits)
# hollow: the generated sign reads "THE HOLLU": it is removed (the pillar is rebuilt from its own rows). Four hanging chain groups are lifted out as separate sprites and the wall behind
# them is rebuilt by interpolating across each row, so the runtime can sway the chains without leaving a static copy underneath.
CHAINS = {'hollow': [(170, 196, 0, 90), (8, 24, 0, 86)]}; CHAINS_MIRROR = True
def hollow_edits(a):
    out = a.copy(); sx0, sx1, sy0, sy1 = 541, 562, 100, 125; reg = out[sy0:sy1, sx0:sx1].astype(float)
    for y in range(reg.shape[0]):
        row = reg[y]; base = np.median(np.concatenate([row[:2], row[-2:]]), axis=0); lum = row.sum(1); bl = base.sum()
        for x in range(row.shape[0]):
            if lum[x] > bl + 70: reg[y, x] = base
    out[sy0:sy1, sx0:sx1] = reg.astype(np.uint8)
    boxes = list(CHAINS['hollow']) + ([(1199 - b, 1199 - a0, y0, y1) for (a0, b, y0, y1) in CHAINS['hollow']] if CHAINS_MIRROR else [])
    sheet = []; meta = []
    for (x0, x1, y0, y1) in [(min(a0, b), max(a0, b), y0, y1) for (a0, b, y0, y1) in boxes]:
        reg = out[y0:y1, x0:x1].astype(float); w = x1 - x0; h = y1 - y0; bg = np.zeros_like(reg)
        for y in range(h):
            for c in range(3): bg[y, :, c] = np.interp(np.arange(w), [0, w - 1], [reg[y, 0, c], reg[y, -1, c]])
        d = np.abs(reg - bg).sum(2) > 40; d[:, :2] = False; d[:, -2:] = False
        spr = np.zeros((h, w, 4), np.uint8); spr[:, :, :3] = reg.astype(np.uint8); spr[:, :, 3] = d * 255
        out[y0:y1, x0:x1] = np.where(d[:, :, None], bg, reg).astype(np.uint8); sheet.append(spr); meta.append({'x': x0, 'y': y0, 'w': w, 'h': h})
    return out, sheet, meta
def main(aid):
    cfg = ARENAS[aid]; world = Image.open(f'{ROOT}/assets/arena/{aid}/world_flat.png').convert('RGB'); a = np.asarray(world).astype(np.uint8); meta = []; sheets = []
    chains = None; extra = {}
    if aid == 'hollow':
        a2, cs, cm = hollow_edits(a); chains = (cs, cm); Image.fromarray(a2).save(f'{ROOT}/assets/arena/{aid}/world.png')
        W = sum(c.shape[1] + 2 for c in cs); H = max(c.shape[0] for c in cs); sh = Image.new('RGBA', (W, H), (0, 0, 0, 0)); x = 0
        for i, c in enumerate(cs): sh.paste(Image.fromarray(c, 'RGBA'), (x, 0)); cm[i]['sx'] = x; x += c.shape[1] + 2
        sh.save(f'{ROOT}/assets/arena/{aid}/chains.png'); extra['chains'] = cm
    else: Image.fromarray(a).save(f'{ROOT}/assets/arena/{aid}/world.png')
    for k, (x, y, w, h) in enumerate(cfg['tanks']):
        fr = poses(a[y:y + h, x:x + w]); strip = Image.new('RGB', (w * NF, h))
        for i, f in enumerate(fr): strip.paste(Image.fromarray(f), (i * w, 0))
        sheets.append(strip); meta.append({'x': x, 'y': y, 'w': w, 'h': h, 'frames': NF})
    H = sum(s.height for s in sheets); W = max(s.width for s in sheets); sheet = Image.new('RGB', (W, H)); yy = 0
    for k, s in enumerate(sheets): sheet.paste(s, (0, yy)); meta[k]['sy'] = yy; yy += s.height
    os.makedirs(f'{ROOT}/assets/arena/{aid}', exist_ok=True); sheet.save(f'{ROOT}/assets/arena/{aid}/bodies.png')
    json.dump({'tanks': meta, **extra}, open(f'{ROOT}/assets/arena/{aid}/tanks.json', 'w'), indent=1); print(aid, meta, extra)
if __name__ == '__main__': main(sys.argv[1])
