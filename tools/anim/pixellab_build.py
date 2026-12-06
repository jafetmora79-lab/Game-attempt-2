"""Assemble game sheets from PixelLab raw output (tools/anim/pixellab_batch.py): pick key frames per animation, re-anchor each frame to the feet row of the approved idle, erase invented growths above the body,
pad the cell to its game width and write assets/sprites/<dir>/<anim>.png (the rig sheets are kept as assets/source/<creature>_<anim>_rig.png). Then run tools/anim/polish.py on the results.
python tools/anim/pixellab_build.py leech|spitter"""
import sys, os, shutil, numpy as np
from PIL import Image
CR = {'leech': dict(cell=(168, 104), out=(200, 104), dir='leech', top=20, walk='walk'), 'spitter': dict(cell=(220, 152), out=(220, 152), dir='spitter', top=0, walk='w4')}
# game frame count and which raw frame feeds each game frame (raw frames 0..4; 0 is the idle start frame). Attacks: engine seq only uses the first key frames, so they are padded.
def M(cr):
    L = cr == 'leech'
    m = {'idle': (16 if L else 8, 'loop'), 'crouch': (3 if L else 4, [1, 2, 3] if L else [1, 2, 3, 4]), 'jump': (6, [1, 2, 3, 3, 4, 4]) if L else None,
         'attack': (7 if L else 8, [1, 2, 3, 4, 4, 3, 2] if L else [0, 1, 1, 2, 3, 4, 3, 2]), 'high': (7 if L else 8, [1, 2, 3, 4, 4, 3, 2] if L else [0, 1, 2, 2, 4, 3, 2, 1]),
         'low': (9, [1, 1, 2, 3, 4, 4, 4, 3, 2]) if L else None, 'special1': (7 if L else 10, [1, 2, 3, 4, 4, 3, 2] if L else [0, 1, 1, 2, 2, 3, 4, 3, 4, 2]),
         'block': (4, [1, 2, 3, 4]), 'lowblock': (4, [1, 2, 3, 4]), 'hit': (5 if L else 4, [1, 2, 3, 3, 4] if L else [1, 2, 3, 4]), 'guardbreak': (4, [1, 2, 3, 4]),
         'ko': (9 if L else 8, [1, 2, 3, 3, 4, 4, 4, 4, 4] if L else [1, 2, 2, 3, 3, 4, 4, 4]), 'victory': (16 if L else 6, 'loop') if L else (6, [1, 2, 3, 4, 3, 2])}
    return {k: v for k, v in m.items() if v}
def frames_of(raw, cw, ch): s = Image.open(raw).convert('RGBA'); return [s.crop((i * cw, 0, (i + 1) * cw, ch)) for i in range(s.width // cw)]
def build(cr):
    c = CR[cr]; cw, ch = c['cell']; ow, oh = c['out']; idle0 = Image.open(f'assets/source/{cr}_idle_approved.png').convert('RGBA').crop((0, 0, cw, ch)); feet = np.where(np.array(idle0)[..., 3] > 0)[0].max()
    for anim, (n, pick) in M(cr).items():
        raw = f'assets/source/pixellab/{cr}_{c["walk"] if False else anim}_raw.png'
        if not os.path.exists(raw): print('missing', raw); continue
        fr = frames_of(raw, cw, ch)
        if pick == 'loop': pick = [1, 2, 3, 4, 3, 2, 1, 0]; seq = [pick[i % len(pick)] for i in range(n)]
        else: seq = [min(p, len(fr) - 1) for p in pick]
        sheet = Image.new('RGBA', (ow * n, oh), (0, 0, 0, 0))
        for i, p in enumerate(seq):
            f = np.array(fr[p]);
            if c['top']: f[:c['top'], :, 3] = 0                                   # erase invented growths above the body (leech)
            im = Image.fromarray(f); a = f[..., 3] > 0
            if a.any() and anim not in ('ko', 'jump', 'victory'):                    # keep the feet on the anchor row
                dy = feet - np.where(a)[0].max(); im = im.transform(im.size, Image.AFFINE, (1, 0, 0, 0, 1, -dy), resample=Image.NEAREST)
            sheet.alpha_composite(im, (i * ow, 0))
        dst = f'assets/sprites/{c["dir"]}/{anim}.png'; rig = f'assets/source/{cr}_{anim}_rig.png'
        if os.path.exists(dst) and not os.path.exists(rig): shutil.copy(dst, rig)
        sheet.save(dst); print(cr, anim, n, 'frames ->', dst)
    # walk / retreat: 5 raw frames ping-ponged into 8; retreat = the same wave reversed
    wr = f'assets/source/pixellab/{cr}_{c["walk"] if cr == "spitter" else "w4s11"}_raw.png'
    if os.path.exists(wr):
        fr = frames_of(wr, cw, ch); order = [0, 1, 2, 3, 4, 3, 2, 1]
        for anim, seq in (('walk', order), ('retreat', order[::-1])):
            if anim == 'retreat' and cr == 'leech': pass
            sheet = Image.new('RGBA', (ow * 8, oh), (0, 0, 0, 0))
            for i, p in enumerate(seq):
                f = np.array(fr[p])
                if c['top']: f[:c['top'], :, 3] = 0
                sheet.alpha_composite(Image.fromarray(f), (i * ow, 0))
            dst = f'assets/sprites/{c["dir"]}/{anim}.png'; rig = f'assets/source/{cr}_{anim}_rig.png'
            if os.path.exists(dst) and not os.path.exists(rig): shutil.copy(dst, rig)
            sheet.save(dst); print(cr, anim, 8, 'frames ->', dst)
if __name__ == '__main__': build(sys.argv[1])
