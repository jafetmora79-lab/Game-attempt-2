"""Juggernaut and Nightmare animations, rebuilt from the WHOLE standing frame. Replaces the cut-out rig (tools/lineage_rig.py), which left feet floating
and slits through limbs. Nothing is ever cut: each frame bends the whole sprite with one smooth field, so no part can come away.
python tools/anim/branch_moves.py     (run from the repo root, AFTER branch_recolour.py)
Frame counts, timing and hit windows are untouched (data/lineage_forms.js). Idle, victory and all of Nightmare III were already intact and are left alone.
The forms face LEFT, so "forward" is -x."""
import json
import subprocess
import numpy as np
from PIL import Image

SKIP = {'nm3'}


def forms():
    code = "global.window=global;global.BTK={creatures:{}};require('./data/lineage_forms.js');console.log(JSON.stringify(BTK.lineageForms))"
    return json.loads(subprocess.check_output(['node', '-e', code]))


def smooth(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


class Body:
    def __init__(self, f):
        self.f = f
        self.cw, self.ch = f['cell']
        self.stand = np.array(Image.open(f['dir'] + 'idle.png').convert('RGBA').crop((0, 0, self.cw, self.ch)))
        ys, xs = np.nonzero(self.stand[..., 3])
        self.x0, self.x1, self.y0, self.y1 = xs.min(), xs.max() + 1, ys.min(), ys.max()
        self.w, self.h = self.x1 - self.x0, self.y1 + 1 - self.y0
        self.yy, self.xx = np.mgrid[0:self.ch, 0:self.cw].astype(float)

    def pose(self, step=0, lean=0, sink=0, reach=0, raise_=0, hop=0, flat=0, tuck=0, gait=None, wing=0):
        """step: the whole body forward. lean: the top forward over planted feet. sink: the top down (negative = stretch).
        reach / raise_: the front limbs forward / up. hop: all of it up. flat: 0..1 collapse. tuck: feet drawn up. wing: wing beat."""
        xx, yy = self.xx, self.yy
        height = np.clip((self.y1 - yy) / (self.h * 0.7), 0, 1)      # 0 on the ground, 1 for the upper body
        upper = smooth(height * 1.4)
        front = smooth((self.x0 + self.w * 0.55 - xx) / (self.w * 0.5))      # 1 at the front edge, 0 from mid body back
        dx = -(step + lean * upper + reach * front)
        dy = sink * upper - raise_ * front * smooth(height * 2.2) - hop - tuck * (1 - upper)
        if gait is not None:
            low = 1 - smooth(height * 1.8)
            phase = 2 * np.pi * (gait + (xx - self.x0) / (self.w * 0.7))
            amp = min(4.0, self.w * 0.035)
            dx = dx + amp * np.sin(phase) * low
            dy = dy - amp * np.clip(np.cos(phase), 0, 1) * low
        if wing:
            side = smooth((np.abs(xx - (self.x0 + self.x1) / 2) - self.w * 0.12) / (self.w * 0.38))
            dy = dy - wing * side * smooth((height - 0.25) * 2)
        sx, sy = xx - dx, yy - dy
        if flat:
            sy = self.y1 - (self.y1 - sy) / (1 - flat)
            mid = (self.x0 + self.x1) / 2
            sx = mid + (sx - mid) / (1 + flat * 0.12)
        ix, iy = np.round(sx).astype(int), np.round(sy).astype(int)
        inside = (ix >= 0) & (ix < self.cw) & (iy >= 0) & (iy < self.ch)
        out = np.zeros_like(self.stand)
        out[inside] = self.stand[iy[inside], ix[inside]]
        return out


def mix(a, b, t):
    return {k: a.get(k, 0) + (b.get(k, 0) - a.get(k, 0)) * t for k in set(a) | set(b)}


def move_keys(n, active, wind, hit, follow=0.75):
    """stand -> ease into the wind-up -> the strike on the active frames -> ease home. First and last frame are the standing frame"""
    first, last = active
    keys = []
    for i in range(n):
        if i == 0 or i == n - 1:
            keys.append({})
        elif i < first:
            k = mix({}, wind, smooth(i / max(1, first - 1)))
            if i == first - 1 and first > 2:
                k = mix(wind, hit, 0.25)      # on its way
            keys.append(k)
        elif i <= last:
            keys.append(dict(hit) if i == first else mix(hit, {}, 0.08))
        else:
            keys.append(mix({}, hit, follow * (1 - (i - last) / (n - 1 - last))))
    return keys


def animations(b):
    f = b.f
    w, h = b.w, b.h
    jug = f['id'].startswith('jug')
    top, margin = b.y0, b.x0
    F = min(margin - 1, max(6, w * 0.08))      # furthest the front may travel without leaving the cell
    D = h * 0.14                                # a full crouch
    U = min(top - 1, h * 0.09)                  # furthest anything may rise
    heavy = 1.0 if jug else 0.7
    out = {}
    for name, m in f['moves'].items():
        n = len(m['seq'])
        title = m.get('name', '')
        if name == 'attack':
            keys = move_keys(n, m['active'], dict(lean=-F * 0.5, sink=D * 0.25, raise_=U * 0.6), dict(step=F * 0.3, lean=F * 0.3, reach=F * 0.4))
        elif name == 'high':
            keys = move_keys(n, m['active'], dict(sink=D * 0.7, lean=-F * 0.25), dict(raise_=U, reach=F * 0.3, lean=F * 0.3, sink=-U * 0.3))
        elif name == 'low':
            keys = move_keys(n, m['active'], dict(sink=D, lean=-F * 0.35), dict(sink=D * 0.9, step=F * 0.25, reach=F * 0.7))
        elif title == 'CARAPACE GUARD' or title == 'LIVING FORTRESS':
            keys = move_keys(n, m['active'], dict(sink=D * 1.1, lean=-F * 0.5), dict(step=F * 0.5, lean=F * 0.45, sink=D * 0.2))
        elif title == 'SEISMIC SLAM':
            keys = move_keys(n, m['active'], dict(raise_=U, sink=-U * 0.5, lean=-F * 0.4), dict(sink=D * 1.2, step=F * 0.25, reach=F * 0.4))
        elif title == 'BONE BREAKER':
            keys = move_keys(n, m['active'], dict(lean=-F * 0.8, sink=D * 0.5, raise_=U * 0.7), dict(step=F * 0.45, lean=F * 0.3, reach=F * 0.25))
        elif title == 'PREDATORY DASH':
            keys = move_keys(n, m['active'], dict(sink=D, lean=-F * 0.4), dict(step=F * 0.3, lean=F * 0.5, reach=F * 0.2, sink=D * 0.3))
        elif title == 'AERIAL REND':
            keys = move_keys(n, m['active'], dict(sink=D, lean=-F * 0.3), dict(hop=U * 0.6, reach=F * 0.6, lean=F * 0.3, tuck=U * 0.4))
        elif title == 'PHANTOM STRIKE':
            keys = move_keys(n, m['active'], dict(sink=D * 0.8, lean=-F * 0.5), dict(step=F * 0.4, lean=F * 0.4, reach=F * 0.2))
        elif title == 'APEX PREDATOR':
            keys = move_keys(n, m['active'], dict(sink=D * 0.8, lean=-F * 0.5, wing=U), dict(step=F * 0.5, lean=F * 0.4, reach=F * 0.4, wing=-U * 0.5))
            for i in range(m['active'][0] + 1, m['active'][1] + 1, 2):
                keys[i] = dict(step=F * 0.2, raise_=U, wing=U * 0.8)      # draws back between the repeated strikes
        else:
            raise SystemExit('no motion for ' + title)
        out[m['anim']] = keys
    count = {k: v['frames'] for k, v in f['anims'].items()}
    out['walk'] = [dict(gait=i / count['walk'], sink=(0, 1, 1.5, 1)[i % 4] * heavy, wing=(U * 0.7 * np.sin(2 * np.pi * i / count['walk']) if f['id'] == 'nm6' else 0)) for i in range(count['walk'])]
    out['crouch'] = [dict(sink=D * 0.45), dict(sink=D * 0.85), dict(sink=D)]
    out['block'] = [dict(lean=-F * 0.3, sink=D * 0.3), dict(lean=-F * 0.45, sink=D * 0.55, raise_=U * 0.5), dict(lean=-F * 0.45, sink=D * 0.55, raise_=U * 0.5)]
    out['lowblock'] = [dict(sink=D * 0.8), dict(sink=D * 1.2, lean=-F * 0.35), dict(sink=D * 1.2, lean=-F * 0.35)]
    air = dict(tuck=min(U, 5), sink=-U * 0.3, wing=(U * 0.8 if f['id'] == 'nm6' else 0))
    out['jump'] = [dict(sink=D * 0.8), mix(air, {}, 0.4), air, mix(air, dict(wing=-U * 0.5 if f['id'] == 'nm6' else 0), 0.5), dict(sink=D * 0.6)]
    out['hit'] = [dict(lean=-F * 0.6, sink=D * 0.2), dict(lean=-F * 0.85, sink=D * 0.35, raise_=U * 0.5), dict(lean=-F * 0.4, sink=D * 0.2), {}]
    out['guardbreak'] = [dict(lean=-F * 0.7, raise_=U), dict(lean=-F * 0.5, sink=D * 0.8), dict(lean=-F * 0.35, sink=D), dict(sink=D * 0.5)]
    out['ko'] = [dict(lean=-F * 0.7, raise_=U * 0.6), dict(lean=-F * 0.4, sink=D * 0.7), dict(sink=D, flat=0.12), dict(sink=D, flat=0.26), dict(sink=D, flat=0.36), dict(sink=D, flat=0.4)]
    return out


def main():
    for fid, f in forms().items():
        if fid in SKIP:
            continue
        b = Body(f)
        for name, keys in animations(b).items():
            assert len(keys) == f['anims'][name]['frames'], (fid, name, len(keys), f['anims'][name]['frames'])
            path = f['dir'] + name + '.png'
            old = np.array(Image.open(path).convert('RGBA'))
            frames = []
            for i, k in enumerate(keys):
                vanished = not old[:, i * b.cw:(i + 1) * b.cw, 3].any()      # Phantom Strike disappears on purpose
                frames.append(np.zeros_like(b.stand) if vanished else b.pose(**k))
            Image.fromarray(np.concatenate(frames, axis=1), 'RGBA').save(path, optimize=True)
        print(fid, 'done')


if __name__ == '__main__':
    main()
