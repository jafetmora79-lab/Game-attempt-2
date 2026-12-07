"""Six evolutionary forms: cleans the existing Pixel Lab idle/walk/evolution frames, builds per-form sheets, original-vs-corrected comparison sheets,
collision profiles and the form manifests (data/forms.js). Also stabilises the walk loops of Specimen 007 and The Leech.
Frames Stage I-V have no attack/hit/ko art yet: those states are built from the real walk/idle frames plus pixel-row squash and are flagged temp:true."""
import os, sys, json
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_sprites as bs
SRC = 'assets/source/monster_stages/'
ANCH = (73, 106)                    # shared canvas anchor of every Pixel Lab stage frame (centre, feet)
def ld(name): return Image.open(SRC + name).convert('RGBA')
def arr(im): return np.asarray(im).copy()
def despeckle(frames, loop=True):
    """removes single-frame colour flicker: a pixel that differs from the frame before AND is equal in the frames either side is a generator re-draw, not motion"""
    F = [arr(f) for f in frames]; n = len(F)
    for _ in range(2):
        out = [f.copy() for f in F]
        for i in range(n):
            if not loop and i in (0, n - 1): continue
            p, q = F[i - 1], F[(i + 1) % n]
            m = np.all(p == q, axis=2) & np.any(F[i] != p, axis=2); out[i][m] = p[m]
        F = out
    return [Image.fromarray(f, 'RGBA') for f in F]
def plant(frames, target):
    """walk cycle: some part of the body is always on the ground, so every frame's lowest pixel sits on the shared ground line"""
    out = []
    for f in frames:
        a = arr(f); ys = np.where(a[:, :, 3].any(1))[0]; dy = int(np.clip(target - ys.max(), -3, 3))
        if dy: a = np.roll(a, dy, axis=0); (a[:dy] if dy > 0 else a[dy:]).fill(0)
        out.append(Image.fromarray(a, 'RGBA'))
    return out
def save_sheet(path, frames, cell):
    W = Image.new('RGBA', (cell[0] * len(frames), cell[1]), (0, 0, 0, 0))
    for i, f in enumerate(frames): W.paste(f, (i * cell[0], 0))
    os.makedirs(os.path.dirname(path), exist_ok=True); W.save(path)
def crop(im, box): return im.crop(box)
NAMES = {1: 'SPECIMEN', 2: 'ADAPTATION', 3: 'MUTATION', 4: 'FORTIFICATION', 5: 'EVOLUTION', 6: 'ABERRATION'}
STATS = {1: dict(hp=30, stamina=60, speed=0.95, backSpeed=0.8, jumpV=5.4), 2: dict(hp=60, stamina=80, speed=1.25, backSpeed=1.0, jumpV=6.4),
         3: dict(hp=80, stamina=90, speed=1.35, backSpeed=1.1, jumpV=6.8), 4: dict(hp=105, stamina=95, speed=1.3, backSpeed=1.05, jumpV=6.6),
         5: dict(hp=125, stamina=100, speed=1.45, backSpeed=1.2, jumpV=7.2)}
DMG = {1: (2, 0, 0), 2: (4, 6, 5), 3: (5, 7, 6), 4: (6, 8, 7), 5: (7, 9, 8)}
def build_stage(n):
    idle = [ld(f'idle{n}_{i}.png') for i in range(9)]; walk = [ld(f'walk{n}_{i}.png') for i in range(9)]
    boxes = [bs.bbox(bs.clean(f)) for f in idle + walk]; x0 = min(b[0] for b in boxes) - 6; y0 = min(b[1] for b in boxes) - 5
    x1 = max(b[2] for b in boxes) + 6; y1 = ANCH[1] + 3; cell = (x1 - x0, y1 - y0); win = (x0, y0, x1, y1); ax, ay = ANCH[0] - x0, ANCH[1] - y0
    cl = lambda fs: [bs.clean(crop(f, win)) for f in fs]
    I, Wk = cl(idle), cl(walk); i0b = bs.bbox(I[0]); bw, bh = i0b[2] - i0b[0], i0b[3] - i0b[1]
    sheets = {}; h = bh
    rd = lambda im, fr: bs.rowdrop(im, max(1, round(fr * h)))
    sheets['idle'] = bs.breathe(I[0], 16, max(1.5, 0.045 * h), 0.9 if n >= 3 else 0.0, ay - 1)
    sheets['victory'] = bs.breathe(I[0], 16, max(2.2, 0.075 * h), 1.4 if n >= 3 else 0.0, ay - 1)
    wk = plant(despeckle(Wk[:8], True), i0b[3] - 1); sheets['walk'] = wk
    sheets['attack'] = [I[0], Wk[1], Wk[3], Wk[5], Wk[3], Wk[1]]
    sheets['low'] = [rd(I[0], .10), rd(Wk[3], .18), rd(Wk[5], .18), rd(Wk[3], .18)]
    sheets['crouch'] = [rd(I[0], .10), rd(I[0], .20), rd(I[0], .30)]
    sheets['jump'] = [rd(I[0], .08), Wk[3], Wk[3], Wk[3], rd(I[0], .10)]
    sheets['block'] = [rd(I[0], .08), rd(I[0], .14), rd(I[0], .14)]; sheets['lowblock'] = [rd(I[0], .20), rd(I[0], .30), rd(I[0], .30)]
    sheets['hit'] = [rd(I[0], .05), rd(I[0], .10), rd(I[0], .08), I[0]]
    sheets['guardbreak'] = [rd(I[0], .10), rd(I[0], .20), rd(I[0], .20), rd(I[0], .10)]
    sheets['ko'] = [rd(I[0], .08), rd(I[0], .18), rd(I[0], .30), rd(I[0], .40), rd(I[0], .45), rd(I[0], .45)]
    if n >= 3: sheets['special1'] = sheets['attack']
    if n >= 5: sheets['special2'] = sheets['attack']
    d = f'assets/sprites/stage{n}/'
    for k, fr in sheets.items(): save_sheet(d + k + '.png', fr, cell)
    # originals: the unprocessed generator frames in the same cell, same anchor (for the dev-room comparison)
    od = f'assets/sprites_orig/stage{n}/'; save_sheet(od + 'idle.png', [crop(f, win) for f in idle], cell); save_sheet(od + 'walk.png', [crop(f, win) for f in walk], cell)
    # evolution sheets keep the full canvas (they morph between sizes)
    return dict(n=n, cell=cell, anchor=(ax, ay), bw=bw, bh=bh, cx=(i0b[0] + i0b[2]) / 2 - ax, sheets={k: len(v) for k, v in sheets.items()})
def evolutions():
    # OLD ART: the game's strips now come from tools/build_evolve_strips.py; run that again after this script
    for a in range(1, 6):
        fr = [bs.clean(ld(f'evolve{a}_{a + 1}_{i}.png')) for i in range(13)]; fr = despeckle(fr, False)
        save_sheet(f'assets/sprites/evolve{a}_{a + 1}.png', fr, (148, 112))
def fix_existing():
    """stabilise the walk loops of the two finished fighters (flicker + ground line); keep the originals for comparison"""
    for cr, cell, ay in (('specimen007', (160, 120), 105), ('leech', (140, 90), 77)):
        p = f'assets/sprites/{cr}/walk.png'; sh = Image.open(p).convert('RGBA'); n = sh.width // cell[0]
        fr = [sh.crop((i * cell[0], 0, (i + 1) * cell[0], cell[1])) for i in range(n)]
        if not os.path.exists(f'assets/sprites_orig/{cr}/walk.png'): save_sheet(f'assets/sprites_orig/{cr}/walk.png', fr, cell)
        save_sheet(p, plant(despeckle(fr, True), ay), cell)
    # originals of the idles: the raw generator frames, 9 per loop
    for cr, cell, pre, ax_ay in (('specimen007', (160, 120), 'assets/source/specimen007_original/idle6_%d.png', None), ('leech', (140, 90), 'assets/source/pixellab/leech/idle_loop_%d.png', None)):
        fr = [Image.open(pre % i).convert('RGBA') for i in range(9)]; ref = bs.bbox(bs.clean(fr[0]))
        ref_corr = bs.bbox(Image.open(f'assets/sprites/{cr}/walk.png').convert('RGBA').crop((0, 0, cell[0], cell[1])))
        out = []
        for f in fr:
            cv = Image.new('RGBA', cell, (0, 0, 0, 0)); dx = (ref_corr[0] + ref_corr[2]) // 2 - (ref[0] + ref[2]) // 2; dy = ref_corr[3] - ref[3]; cv.paste(f, (dx, dy), f); out.append(cv)
        save_sheet(f'assets/sprites_orig/{cr}/idle.png', out, cell)
def profile(m):
    bw, bh = m['bw'], m['bh']; f = lambda v: int(round(v))
    mk = lambda x, y, w, h: dict(x=f(x), y=f(y), w=max(2, f(w)), h=max(2, f(h)))
    push_w = max(10, 0.40 * bw)
    return dict(push=dict(stand=dict(x=f(-push_w / 2), w=f(push_w), h=f(0.62 * bh)), crouch=dict(x=f(-push_w / 2), w=f(push_w), h=f(0.42 * bh))),
                hurt=dict(stand=[mk(-.28 * bw, -.80 * bh, .56 * bw, .80 * bh), mk(.05 * bw, -.95 * bh, .34 * bw, .50 * bh)],
                          crouch=[mk(-.28 * bw, -.55 * bh, .56 * bw, .55 * bh), mk(.05 * bw, -.62 * bh, .34 * bw, .38 * bh)]))
def moves_for(n, m):
    bw, bh = m['bw'], m['bh']; f = lambda v: int(round(v)); d = DMG[n]; reach = max(0.55 * bw, 22)
    mv = {}
    mv['attack'] = dict(anim='attack', level='mid', seq=[0, 1, 2, 3, 3, 4, 5, 0], ticks=[2, 2, 2, 2, 2, 3, 3, 3], active=[3, 4], vx=[0, 0.5, 1.2, 1.6, 1.0, 0, 0, 0],
                        box=dict(x=f(0.10 * bw), y=f(-0.72 * bh), w=f(reach - 0.10 * bw), h=f(0.46 * bh)), dmg=d[0], hitstun=14, blockstun=9, kb=2.0, hitstop=4, stamina=8, bio=5, sfx='bite', temp=True)
    if d[1]:
        mv['high'] = dict(anim='attack', level='high', seq=[0, 1, 2, 3, 3, 4, 5, 0], ticks=[3, 3, 3, 3, 3, 3, 3, 3], active=[3, 4], lift=[0, 2, 5, 8, 8, 5, 2, 0],
                          box=dict(x=f(0.08 * bw), y=f(-1.12 * bh), w=f(reach - 0.08 * bw), h=f(0.42 * bh)), dmg=d[1], hitstun=18, blockstun=12, kb=2.6, hitstop=6, stamina=12, bio=6, sfx='whip', temp=True)
        mv['low'] = dict(anim='low', level='low', seq=[0, 1, 2, 3, 2, 1, 0], ticks=[2, 3, 3, 3, 3, 3, 3], active=[2, 3], vx=[0, 0.4, 0.8, 0.8, 0, 0, 0],
                         box=dict(x=f(0.10 * bw), y=f(-0.26 * bh), w=f(reach * 1.05 - 0.10 * bw), h=f(0.26 * bh)), dmg=d[2], hitstun=16, blockstun=11, kb=2.4, hitstop=5, stamina=11, bio=5, sfx='whip', temp=True)
    if n >= 3:
        mv['special1'] = dict(anim='special1', name='RAVENOUS BITE', icon='assets/ui/icon_bite.png', level='mid', seq=[0, 0, 1, 2, 3, 3, 4, 5, 5, 0], ticks=[4, 4, 3, 3, 3, 3, 4, 4, 4, 5], active=[3, 5], vx=[0, 0, 0, 0.8, 1.8, 1.8, 0, 0, 0, 0],
                              box=dict(x=f(0.05 * bw), y=f(-0.85 * bh), w=f(reach * 1.1), h=f(0.65 * bh)), dmg=6 + n * 2, heal=5, hitstun=22, blockstun=15, kb=3.6, hitstop=8, stamina=12, bioCost=40, bio=0, guardDmg=6, sfx='chomp', temp=True)
    if n >= 5:
        mv['special2'] = dict(anim='special2', name='TENDRIL LASH', icon='assets/ui/icon_lash.png', level='mid', seq=[0, 1, 2, 3, 3, 3, 4, 5, 0], ticks=[3, 3, 3, 2, 2, 2, 3, 4, 4], active=[3, 5],
                              box=dict(x=f(0.30 * bw), y=f(-0.75 * bh), w=f(1.05 * bw), h=f(0.30 * bh)), dmg=12, hitstun=20, blockstun=13, kb=4.2, hitstop=8, stamina=14, bioCost=30, bio=0, sfx='whip', trail=True, temp=True)
    return mv
def anims_for(n, m):
    c = m['sheets']; a = {}
    for k, v in c.items():
        loop = k in ('idle', 'walk', 'victory'); t = {'idle': 4, 'victory': 4, 'walk': 4 if n < 3 else 5, 'crouch': 3, 'jump': 5, 'block': 3, 'lowblock': 3, 'hit': 4, 'guardbreak': 8, 'ko': 7}.get(k)
        e = dict(frames=v); 
        if t: e['ticks'] = t
        if loop: e['loop'] = True
        a[k] = e
    return a
def main():
    forms = {}
    for n in range(1, 6):
        m = build_stage(n); prof = profile(m); st = dict(STATS[n]); st.update(bio=100, bioStart=0, gravity=0.4, jumpCost=8, staminaRegen=0.13, blockDrain=0.14)
        forms[n] = dict(id=f'stage{n}', stage=n, name=f'STAGE {"I II III IV V VI".split()[n - 1]} - {NAMES[n]}', short=f'ST {"I II III IV V VI".split()[n - 1]}', dir=f'assets/sprites/stage{n}/', origDir=f'assets/sprites_orig/stage{n}/',
                        nativeFacing=-1, cell=list(m['cell']), anchor=list(m['anchor']), portrait=None, shadow=int(max(14, m['bw'] * 0.36)), bright=1.3, stats=st, col=prof,
                        anims=anims_for(n, m), moves=moves_for(n, m), body=dict(w=m['bw'], h=m['bh']), temp=True)
        print('stage', n, 'cell', m['cell'], 'anchor', m['anchor'], 'body', m['bw'], m['bh'])
    evolutions(); fix_existing()
    js = '/* generated by tools/build_forms.py - the six evolutionary forms (Stage VI is specimen007 in creatures.js) */\nwindow.BTK = window.BTK || {};\nBTK.stageForms = ' + json.dumps(forms, indent=1) + ';\n'
    open('data/forms.js', 'w').write(js)
if __name__ == '__main__': main()
