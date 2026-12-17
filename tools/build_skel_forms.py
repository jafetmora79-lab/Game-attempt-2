"""Builds the Stage I-V sprite sheets + data/forms.js entries from the PixelLab side-view skeleton frames (assets/source/pixellab/form<n>s/).
 python tools/build_skel_forms.py <form> [<form> ...]
Per form: cleans and plants every frame, sizes one shared cell around all of them (anchor = feet centre), writes assets/sprites/stage<n>/<anim>.png,
then rewrites that form's anims and moves (seq, ticks, active frames, hitbox measured from the visible limb pixels). Everything else in forms.js is kept."""
import sys, os, glob, json
import numpy as np
from PIL import Image
sys.path.insert(0, 'tools')
import build_sprites as bs
from build_forms import despeckle
LOOPS = ('idle', 'walk', 'victory')
def frames_of(n, name):
    fs = sorted(glob.glob(f'assets/source/pixellab/form{n}s/{name}_[0-9]*.png'), key=lambda p: int(p.rsplit('_', 1)[1][:-4]))
    if not fs: return None, None
    M = json.load(open(f'assets/source/pixellab/form{n}s/{name}.json')); return [bs.clean(Image.open(f).convert('RGBA')) for f in fs], M
def fix_bad(fr, name):
    """PixelLab sometimes dissolves a frame (fast pose change): too few pixels or a shattered silhouette. Replace it with the nearest good frame."""
    import scipy.ndimage as ndi
    cnt = [int((np.asarray(f)[:, :, 3] > 0).sum()) for f in fr]; med = sorted(cnt)[len(cnt) // 2]; bad = []
    for i, f in enumerate(fr):
        m = np.asarray(f)[:, :, 3] > 0; lab, k = ndi.label(ndi.binary_dilation(m, iterations=1)); big = sum(1 for j in range(1, k + 1) if (lab == j).sum() >= 12)
        if cnt[i] < 0.78 * med or big > 3: bad.append(i)
    out = list(fr)
    for i in bad:
        for d in range(1, len(fr)):
            j = i - d if i - d >= 0 and (i - d) not in bad else i + d if i + d < len(fr) and (i + d) not in bad else None
            if j is not None: out[i] = fr[j]; break
    if bad: print('  fixed bad frames in', name, bad)
    return out
def plant(fr, fy, skip=()):
    out = []
    for i, f in enumerate(fr):
        a = np.asarray(f).copy(); ys = np.where(a[:, :, 3].any(1))[0]
        if i not in skip and len(ys):
            dy = int(np.clip(fy - ys.max(), -6, 6))
            if dy: a = np.roll(a, dy, axis=0); (a[:dy] if dy > 0 else a[dy:]).fill(0)
        out.append(Image.fromarray(a, 'RGBA'))
    return out
def build(n):
    names = [os.path.basename(p)[:-5] for p in glob.glob(f'assets/source/pixellab/form{n}s/*.json')]; A = {}
    for nm in names:
        fr, M = frames_of(n, nm)
        if fr is None: continue
        fr = fix_bad(fr, nm)
        if nm in LOOPS: fr = despeckle(fr, True)
        fr = plant(fr, M['fy'], skip=(2, 3, 4, 5) if nm == 'jump' else ()); A[nm] = (fr, M)
    ext = [0, 0, 0, 0]; first = True
    for nm, (fr, M) in A.items():
        axw = M['ox'] + M['cw'] // 2
        for f in fr:
            b = f.getchannel('A').getbbox()
            if not b: continue
            r = (b[0] - axw, b[1] - M['fy'], b[2] - axw, b[3] - M['fy'])        # left, top, right, bottom relative to the feet anchor
            ext = list(r) if first else [min(ext[0], r[0]), min(ext[1], r[1]), max(ext[2], r[2]), max(ext[3], r[3])]; first = False
    ax, ay = -ext[0] + 3, -ext[1] + 3; cw, ch = ax + ext[2] + 4, ay + max(ext[3], 0) + 3; sheets = {}
    for nm, (fr, M) in A.items():
        axw = M['ox'] + M['cw'] // 2; sh = Image.new('RGBA', (cw * len(fr), ch)); cells = []
        for i, f in enumerate(fr):
            c = Image.new('RGBA', (cw, ch)); c.paste(f, (ax - axw, ay - M['fy'])); sh.paste(c, (i * cw, 0)); cells.append(c)
        os.makedirs(f'assets/sprites/stage{n}', exist_ok=True); sh.save(f'assets/sprites/stage{n}/{nm}.png'); sheets[nm] = cells
    return dict(cell=[cw, ch], anchor=[ax, ay], sheets=sheets)
def reach(cells, seqidx, front0, ax, ay):
    """forward extent (px past the anchor toward the facing side) and the vertical band of the LEADING pixels (the striking tip, not the body) in the active frames"""
    pts = []
    for i in seqidx:
        a = np.asarray(cells[i])[:, :, 3] > 0; ys, xs = np.where(a); pts.append((ax - xs, ys))
    rmax = max(int(fw.max()) for fw, _ in pts); lead = rmax - max(5, int(0.12 * rmax)); y0, y1 = 999, -999
    for fw, ys in pts:
        sel = fw >= lead
        if sel.any(): y0 = min(y0, int(ys[sel].min())); y1 = max(y1, int(ys[sel].max()))
    mid = (y0 + y1) / 2 - ay; h = max(22, y1 - y0 + 7)
    return rmax, int(mid - h / 2), int(mid + h / 2)
MOVE_SEQ = {'attack': ([0, 1, 2, 3, 4, 5, 6, 7], [3, 3, 2, 2, 3, 3, 3, 3], [2, 3], [0, 0.3, 1.4, 1.8, 0.8, 0, 0, 0]),
            'high': ([0, 1, 2, 3, 4, 5, 6, 7], [3, 3, 3, 3, 3, 3, 3, 3], [2, 4], [0, 0.2, 0.8, 1.0, 0.5, 0, 0, 0]),
            'low': ([0, 1, 2, 3, 4, 5, 6, 7], [3, 3, 2, 2, 3, 3, 3, 3], [2, 3], [0, 0.2, 0.9, 1.0, 0.4, 0, 0, 0]),
            'special1': (list(range(10)), [4, 4, 3, 2, 2, 3, 3, 4, 4, 5], [4, 6], [0, 0, 0, 1.2, 2.2, 2.2, 1.0, 0, 0, 0]),
            'special2': (list(range(9)), [3, 3, 3, 2, 2, 2, 3, 4, 4], [3, 5], None)}
def update(path='data/forms.js', forms=()):
    s = open(path).read(); head = s[:s.index('BTK.stageForms')]; d = json.loads(s[s.index('{', s.index('stageForms')):s.rindex('}')])  # noqa
    return head, d

def remeasure(n, only=('high',)):
    """boxes-only pass: re-measure the named moves' hitboxes from the sheets already on disk (no sprite rebuild; timing, damage, hurtboxes untouched).
    Needed because the box is read from the STRIKING LIMB's leading pixels - a frame set that drifts from the art leaves a box floating over empty space (V301: stage3 high)."""
    s = open('data/forms.js').read(); head = s[:s.index('BTK.stageForms')]; D = json.loads(s[s.index('{', s.index('stageForms')):s.rindex('}') + 1]); f = D[str(n)]
    cw, ch = f['cell']; ax, ay = f['anchor']
    def cells(nm):
        im = Image.open(f'assets/sprites/stage{n}/{nm}.png').convert('RGBA'); return [im.crop((i * cw, 0, (i + 1) * cw, ch)) for i in range(im.width // cw)]
    idle0 = np.asarray(cells('idle')[0])[:, :, 3] > 0; front0 = int(ax - np.where(idle0)[1].min())
    for mk in only:
        mv = f['moves'][mk]; sh = cells(mv['anim']); seq = mv['seq']; a = mv['active']
        r, y0, y1 = reach(sh, [seq[i] for i in range(a[0], a[1] + 1)], front0, ax, ay)
        x0 = max(3, int(front0 * 0.25)); mv['box'] = dict(x=x0, y=int(y0), w=max(8, r - x0 + 2), h=max(8, int(y1 - y0))); print(n, mk, mv['box'])
    open('data/forms.js', 'w').write(head + 'BTK.stageForms = ' + json.dumps(D, indent=1) + ';\n')
if __name__ == '__main__':
    if sys.argv[1] == '--boxes':
        for n in map(int, sys.argv[2:]): remeasure(n)
        sys.exit(0)
    s = open('data/forms.js').read(); head = s[:s.index('BTK.stageForms')]; tail_i = s.rindex('}'); D = json.loads(s[s.index('{', s.index('stageForms')):tail_i + 1])
    for n in map(int, sys.argv[1:]):
        R = build(n); f = D[str(n)]; sh = R['sheets']; f['cell'] = R['cell']; f['anchor'] = R['anchor']; ax, ay = R['anchor']
        idle0 = np.asarray(sh['idle'][0])[:, :, 3] > 0; xs = np.where(idle0)[1]; front0 = int(ax - xs.min())
        st = f['stats']; air = 2 * st['jumpV'] / st['gravity']; an = {}
        for nm, cells in sh.items():
            k = len(cells); an[nm] = {'frames': k}
            if nm in ('idle', 'victory'): an[nm].update(ticks=5, loop=True)
            elif nm == 'walk': an[nm].update(ticks=max(2, round(36 / k)), loop=True)
            elif nm in ('crouch', 'block', 'lowblock', 'hit'): an[nm]['ticks'] = 3
            elif nm == 'jump': an[nm]['ticks'] = max(2, round(air / k))
            elif nm == 'guardbreak': an[nm]['ticks'] = 6
            elif nm == 'ko': an[nm]['ticks'] = 7
        order = ['idle', 'victory', 'walk', 'attack', 'high', 'low', 'crouch', 'jump', 'block', 'lowblock', 'hit', 'guardbreak', 'ko', 'special1', 'special2']
        f['anims'] = {k: an[k] for k in order if k in an}
        for mk, mv in f['moves'].items():
            anim = mk if mk in sh else 'attack'; seq, ticks, active, vx = MOVE_SEQ[mk]; seq = seq[:len(sh[anim])]; ticks = ticks[:len(seq)]
            mv['anim'] = anim; mv['seq'] = seq; mv['ticks'] = ticks; mv['active'] = active; mv.pop('lift', None); mv.pop('vx', None)
            if vx: mv['vx'] = vx[:len(seq)]
            r, y0, y1 = reach(sh[anim], [seq[i] for i in range(active[0], active[1] + 1)], front0, ax, ay)
            x0 = max(3, int(front0 * 0.25)); mv['box'] = dict(x=x0, y=int(y0), w=max(8, r - x0 + 2), h=max(8, int(y1 - y0))); mv['temp'] = False
        f['temp'] = False; f['body'] = f.get('body'); print(n, 'cell', R['cell'], 'anchor', R['anchor'], 'front0', front0, {k: v['box'] for k, v in f['moves'].items()})
    open('data/forms.js', 'w').write(head + 'BTK.stageForms = ' + json.dumps(D, indent=1) + ';\n')
