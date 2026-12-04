"""Generic pose library for custom PixelLab rigs (all six monsters). Poses are authored in sprite units (u = sprite width / canvas width, v = sprite height / canvas height)
so one description animates every form. Mobile appendages = legs, tentacles, claws, tendrils (they act); rigid parts = spikes, horns, eyes, crest, shell, plates (follow the body, so no antennae flailing)."""
import math, sys, json
sys.path.insert(0, 'tools')
from pl_skel import *
MOBILE = ('leg', 'tentacle', 'tendril', 'claw', 'arm', 'limb', 'tail', 'foot', 'curl')
RIGIDP = ('spike', 'horn', 'eye', 'crest', 'crown', 'stalk', 'head', 'body', 'chest', 'shell', 'plate', 'jaw', 'mouth', 'back', 'dorsal')
MOBP = MOBILE + ('hip', 'knee', 'tip', 'far_', 'near_', 'mid', 'base')
def is_mob(nm): nm = nm.lower(); return not any(r in nm for r in RIGIDP) and any(m in nm for m in MOBP)
def info(n):
    rig, base = load_rig(n); cv = canvas(n); al = cv.getchannel('A').getbbox(); sw, sh = (al[2] - al[0]) / cv.width, (al[3] - al[1]) / cv.height
    kids = {}; par = {}
    for j in rig: par[j['name']] = j['parent']; kids.setdefault(j['parent'], []).append(j['name'])
    root = [j['name'] for j in rig if j['parent'] is None][0]
    def desc(n0): return [n0] + [d for c in kids.get(n0, []) for d in desc(c)]
    groups = []; used = set()
    for j in rig:
        nm = j['name']
        if is_mob(nm) and nm not in used and not (par[nm] and is_mob(par[nm])):
            g = [d for d in desc(nm) if is_mob(d)]; groups.append(g); used.update(g)
    rigid = [j['name'] for j in rig if j['name'] not in used and j['name'] != root]
    return dict(rig=rig, base=base, u=sw, v=sh, root=root, groups=groups, rigid=rigid, cv=cv, par=par)
def classify(I):
    b = I['base']; bx = b[I['root']]['x']; fr = []; rr = []
    for g in I['groups']:
        tip = b[g[-1]]; (fr if tip['x'] < bx - 0.01 * 1 else rr).append(g)
    key = lambda g: I['base'][g[-1]]['y']; fr.sort(key=key); rr.sort(key=key)
    return fr, rr          # front legs (toward the facing direction), rear legs; each sorted top -> bottom by foot height
def pose(I, body=(0, 0), moves=None, squash=0.0, mid=0.55, lift=0.0):
    """moves: {group_index_tuple: (dx, dy)} in sprite units applied to the group's tip; joints along the chain share by length fraction"""
    b, u, v = I['base'], I['u'], I['v']; out = {}; rootp = b[I['root']]; moves = moves or {}
    for n, k in b.items():
        out[n] = dict(k, x=k['x'] + body[0] * u, y=k['y'] + body[1] * v + squash * (k['y'] - rootp['y']))
    for g, mv in moves.items():
        dx, dy = mv[0], mv[1]; lf = mv[2] if len(mv) > 2 else lift
        gi = I['groups'][g] if isinstance(g, int) else g; r0 = b[gi[0]]; tip = b[gi[-1]]; L = math.hypot(tip['x'] - r0['x'], tip['y'] - r0['y']) or 1
        for n in gi[1:]:
            f = min(1, math.hypot(b[n]['x'] - r0['x'], b[n]['y'] - r0['y']) / L); f = f ** 0.8
            out[n]['x'] += dx * u * f; out[n]['y'] += dy * v * f - lf * v * math.sin(f * math.pi)
    for n in out: out[n]['x'] = round(out[n]['x'], 4); out[n]['y'] = round(out[n]['y'], 4)
    return out
