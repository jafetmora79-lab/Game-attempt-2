"""Build the textured skinned mesh, armature, camera and material in Blender.

blender -b --factory-startup --python tools/blender_rig/build_rig.py     (from the repo root)
Writes <OUT>/specimen007.blend and <OUT>/rig_data.json.
"""
import heapq
import importlib
import json
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
A = importlib.import_module('anatomy_' + os.environ.get('MONSTER', '007'))

ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
OUT = os.path.join(ROOT, A.OUT)
ANCHOR_SRC = (A.ANCHOR[0] - A.PAD[0], A.ANCHOR[1] - A.PAD[1])


def to_bl(x, y, z=0.0):
    """source pixel coords -> Blender units (1 px = 1 BU, origin at the feet anchor, y up)."""
    return Vector((x - ANCHOR_SRC[0], ANCHOR_SRC[1] - y, z))


def smooth01(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


# ---------------------------------------------------------------- geometry helpers
def catmull(points, step=0.5):
    p = [np.array(v, float) for v in points]
    p = [2 * p[0] - p[1]] + p + [2 * p[-1] - p[-2]]
    out = []
    for i in range(1, len(p) - 2):
        p0, p1, p2, p3 = p[i - 1], p[i], p[i + 1], p[i + 2]
        n = max(2, int(np.linalg.norm(p2 - p1) / step))
        for k in range(n):
            t = k / n
            out.append(0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t
                              + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3))
    out.append(p[-2])
    return np.array(out)


def arclen(poly):
    return np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(poly, axis=0), axis=1))])


def resample(poly, n):
    s = arclen(poly)
    t = np.linspace(0, s[-1], n + 1)
    return np.stack([np.interp(t, s, poly[:, 0]), np.interp(t, s, poly[:, 1])], 1)


def project(poly, pt):
    """closest point on a polyline -> (distance, arc length along it)."""
    a, b = poly[:-1], poly[1:]
    ab = b - a
    t = np.clip(((pt - a) * ab).sum(1) / np.maximum((ab * ab).sum(1), 1e-9), 0, 1)
    d = np.linalg.norm(a + ab * t[:, None] - pt, axis=1)
    i = int(d.argmin())
    return float(d[i]), float(arclen(poly)[i] + t[i] * np.linalg.norm(ab[i]))


def in_poly(x, y, poly):
    inside = False
    for (x1, y1), (x2, y2) in zip(poly, poly[1:] + poly[:1]):
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            inside = not inside
    return inside


# ---------------------------------------------------------------- bones
def bone_table():
    bones = {n: dict(parent=p, head=list(h), tail=list(t)) for n, (p, h, t) in A.CORE.items()}
    chains = {}
    for name, (parent, n, depth, pts) in A.TENTACLES.items():
        spline = catmull(pts)
        joints = resample(spline, n)
        names = []
        for i in range(n):
            bn = f'{name}.{i + 1:02d}'
            bones[bn] = dict(parent=names[-1] if names else parent, head=joints[i].tolist(), tail=joints[i + 1].tolist())
            names.append(bn)
        chains[name] = dict(kind='tentacle', parent=parent, depth=depth, bones=names, poly=spline)
    for name, (parent, depth, pts) in A.LIMBS.items():
        names = []
        for i, part in enumerate(('upper', 'mid', 'blade')):
            bn = f'{name}.{part}'
            bones[bn] = dict(parent=names[-1] if names else parent, head=list(pts[i]), tail=list(pts[i + 1]))
            names.append(bn)
        poly = np.array(pts, float)
        dense = np.concatenate([np.linspace(poly[i], poly[i + 1], 24) for i in range(len(poly) - 1)])
        chains[name] = dict(kind='limb', parent=parent, depth=depth, bones=names, poly=dense)
    return bones, chains


# ---------------------------------------------------------------- segmentation
def ivory_mask(rgb, mask):
    """bone-coloured pixels: plates, horns, claws, teeth."""
    return mask & (rgb[..., 0] > 100) & (rgb[..., 1] > 0.55 * rgb[..., 0])


def segment(rgb, mask, chains):
    """Geodesic flood from every chain and the body; crossing dark outlines is expensive,
    so labels stop at the painted borders between neighbouring structures."""
    h, w = mask.shape
    lum = rgb @ np.array([0.299, 0.587, 0.114])
    names = ['body'] + list(chains)
    # armour never belongs to a tentacle: tentacle labels cannot spread into bone colour
    ivory = ivory_mask(rgb, mask)
    soft = {k for k, n in enumerate(names) if n != 'body' and chains[n]['kind'] == 'tentacle'}
    dist = np.full((h, w), np.inf)
    label = np.full((h, w), -1)
    heap = []

    def seed(x, y, k):
        if 0 <= x < w and 0 <= y < h and mask[y, x] and not (k in soft and ivory[y, x]):
            heapq.heappush(heap, (0.0, int(y), int(x), k))

    for cx, cy, rx, ry in A.BODY_SEEDS:
        for y in range(cy - ry, cy + ry + 1):
            for x in range(cx - rx, cx + rx + 1):
                if ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1:
                    seed(x, y, 0)
    for k, name in enumerate(names[1:], 1):
        poly = chains[name]['poly']
        s = arclen(poly)
        for p, d in zip(poly, s):
            if d > 0.22 * s[-1]:
                x, y = int(round(p[0])), int(round(p[1]))
                for dx in (-1, 0, 1):
                    for dy in (-1, 0, 1):
                        seed(x + dx, y + dy, k)
    while heap:
        d, y, x, k = heapq.heappop(heap)
        if label[y, x] >= 0:
            continue
        label[y, x], dist[y, x] = k, d
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                ny, nx = y + dy, x + dx
                if (dx or dy) and 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and label[ny, nx] < 0 and not (k in soft and ivory[ny, nx]):
                    cost = math.hypot(dx, dy) * (1.0 + (3.0 if lum[ny, nx] < 45 else 0.0))
                    heapq.heappush(heap, (d + cost, ny, nx, k))
    label[(label < 0) & mask] = 0
    for poly in getattr(A, 'BODY_POLYS', []):          # armour over a limb root stays on the body
        for y, x in zip(*np.nonzero(mask)):
            if in_poly(x + 0.5, y + 0.5, poly):
                label[y, x] = 0
    for part, poly in getattr(A, 'PART_POLYS', []):    # pixels the flood gives to the wrong neighbour
        for y, x in zip(*np.nonzero(mask)):
            if in_poly(x + 0.5, y + 0.5, poly):
                label[y, x] = names.index(part)
    return label, names


def components(sel):
    h, w = sel.shape
    seen = np.zeros_like(sel)
    out = []
    for y, x in zip(*np.nonzero(sel)):
        if seen[y, x]:
            continue
        stack, comp = [(y, x)], []
        seen[y, x] = True
        while stack:
            cy, cx = stack.pop()
            comp.append((int(cy), int(cx)))
            for ny, nx in ((cy + 1, cx), (cy - 1, cx), (cy, cx + 1), (cy, cx - 1)):
                if 0 <= ny < h and 0 <= nx < w and sel[ny, nx] and not seen[ny, nx]:
                    seen[ny, nx] = True
                    stack.append((ny, nx))
        out.append(comp)
    return out


# ---------------------------------------------------------------- per pixel weights
def pixel_weights(x, y, part, chains, bones):
    """weights {bone: w} and depth for the pixel centre (x, y) belonging to `part`."""
    # core blend (body pixels, and the root end of every chain)
    core = A.core_weights(x, y, smooth01, in_poly)
    if part == 'body':
        depth_of = getattr(A, 'body_depth', None)      # draw order between overlapping body parts
        return core, depth_of(x, y) if depth_of else 0.0
    c = chains[part]
    poly = c['poly']
    _, s = project(poly, np.array([x, y], float))
    total = arclen(poly)[-1]
    names = c['bones']
    lens = [math.dist(bones[b]['head'], bones[b]['tail']) for b in names]
    ends = np.cumsum(lens)
    s_b = s * ends[-1] / total
    w = {}
    if c['kind'] == 'tentacle':
        centres = ends - np.array(lens) / 2
        i = int(np.searchsorted(centres, s_b))
        if i == 0:
            w[names[0]] = 1.0
        elif i >= len(names):
            w[names[-1]] = 1.0
        else:
            t = (s_b - centres[i - 1]) / (centres[i] - centres[i - 1])
            w[names[i - 1]], w[names[i]] = 1 - t, t
        blend = 11.0
    else:                      # limbs: hard segments, narrow organic blend at each joint
        i = min(int(np.searchsorted(ends, s_b)), len(names) - 1)
        w[names[i]] = 1.0
        for j in range(len(names) - 1):
            d = s_b - ends[j]
            if abs(d) < 4:
                t = smooth01((d + 4) / 8)
                w = {names[j]: 1 - t, names[j + 1]: t}
        blend = 8.0
    a = smooth01(s / blend)    # attachment: fade from the parent body into the chain
    out = {k: v * a for k, v in w.items()}
    base = A.chain_base(c['parent'], core)
    for k, v in base.items():
        out[k] = out.get(k, 0) + v * (1 - a)
    return out, c['depth'] * a


def build_skin(rgb, mask, label, names, chains, bones):
    """One grid cell (two triangles) per opaque pixel. Corners are shared between pixels of
    the same structure and between a structure and the body, so anatomy stays continuous.
    Two different limbs that merely touch in the painting are NOT welded to each other."""
    verts, index, faces, uvs = [], {}, [], []
    h, w = mask.shape
    pix = {}
    for y, x in zip(*np.nonzero(mask)):
        pix[(int(x), int(y))] = names[label[y, x]]

    cut = set(getattr(A, 'CUT_FROM_BODY', ()))      # limbs that only pass behind the body: never welded to it

    def welded(p, q):
        if p == q:
            return True
        return 'body' in (p, q) and not {p, q} & cut

    jaw_poly = getattr(A, 'JAW_POLY', None)
    jaw = set()                                        # vertices that belong to the cut lower jaw

    def corner(cx, cy, part, side):
        side = side and cx > A.JAW_HINGE_X
        around = {pix[q] for q in ((cx - 1, cy - 1), (cx, cy - 1), (cx - 1, cy), (cx, cy)) if q in pix}
        group = frozenset(p for p in around if welded(p, part))
        if 'body' in group:
            group = frozenset(p for p in around if p not in cut)   # shared by everyone at the body
        key = (cx, cy, group, side)
        if key not in index:
            index[key] = len(verts)
            if side:
                jaw.add(len(verts))
            verts.append((cx, cy, group))
        return index[key]

    for (x, y), part in sorted(pix.items()):
        side = bool(jaw_poly) and part == 'body' and in_poly(x + 0.5, y + 0.5, jaw_poly)
        q = [corner(x, y, part, side), corner(x, y + 1, part, side),
             corner(x + 1, y + 1, part, side), corner(x + 1, y, part, side)]
        for tri in ((q[0], q[1], q[2]), (q[0], q[2], q[3])):
            faces.append(tri)
            uvs.append([(verts[i][0] / w, 1 - verts[i][1] / h) for i in tri])

    # vertex weights = mean over the structures meeting at that corner
    cache, vw, depth = {}, [], []
    for i, (cx, cy, group) in enumerate(verts):
        if i in jaw:                                   # eases from the head into the jaw past the hinge
            t = smooth01((cx - A.JAW_HINGE_X) / 5)
            vw.append({'jaw': t, 'head': 1 - t})
            depth.append(0.0)
            continue
        acc, z = {}, 0.0
        for part in group:
            key = (cx, cy, part)
            if key not in cache:
                cache[key] = pixel_weights(cx, cy, part, chains, bones)
            wd, d = cache[key]
            for k, v in wd.items():
                acc[k] = acc.get(k, 0) + v / len(group)
            z += d / len(group)
        vw.append(acc)
        depth.append(z)
    return verts, faces, uvs, vw, depth, pix, jaw


def rigid_discs(verts, vw, jaw):
    """monsters without bone-coloured armour list their rigid parts as ellipses."""
    rigid, groups = [False] * len(verts), []
    ids = [i for i in sorted(jaw) if vw[i].get('jaw', 0) >= 1]
    if ids:
        for i in ids:
            vw[i] = {'jaw': 1.0}
            rigid[i] = True
        groups.append(dict(bone='jaw', verts=ids, pixels=len(ids)))
    for cx, cy, rx, ry, bone in A.RIGID_DISCS:
        ids = [i for i, (x, y, g) in enumerate(verts)
               if ('body' in g or g == frozenset([bone.split('.')[0]])) and i not in jaw and not rigid[i] and ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1]
        for i in ids:
            vw[i] = {bone: 1.0}
            rigid[i] = True
        groups.append(dict(bone=bone, verts=ids, pixels=len(ids)))
    return rigid, groups


def rigidify(rgb, mask, pix, verts, vw, label, names, chains, jaw):
    """Connected patches of bone colour (plates, horns, claws, teeth) move as one piece."""
    if hasattr(A, 'RIGID_DISCS'):
        return rigid_discs(verts, vw, jaw)
    ivory = ivory_mask(rgb, mask)
    vid = {}
    for i, (cx, cy, _) in enumerate(verts):
        vid.setdefault((cx, cy), []).append(i)
    rigid = [False] * len(verts)
    groups = []
    found = [(len(c), i, c) for i in range(len(names)) for c in components(ivory & (label == i))]
    for size, part_id, comp in sorted(found, reverse=True):      # big pieces claim shared corners
            part = names[part_id]
            if size < 14:
                continue
            ids = set()
            for y, x in comp:
                for c in ((x, y), (x + 1, y), (x, y + 1), (x + 1, y + 1)):
                    for i in vid.get(c, []):
                        if part in verts[i][2] and not rigid[i]:
                            ids.add(i)
            if not ids:
                continue
            total = {}
            for i in ids:
                for k, v in vw[i].items():
                    total[k] = total.get(k, 0) + v
            ys = sum(y for y, _ in comp) / len(comp)
            if part == 'body' and ys < getattr(A, 'CARAPACE_LINE', -99) + 8:
                best = 'carapace'
            elif part.startswith('claw'):
                own = {k: v for k, v in total.items() if k.endswith(('.mid', '.blade'))}
                best = max(own or total, key=(own or total).get)
            else:
                best = max(total, key=total.get)
            for i in ids:
                vw[i] = {best: 1.0}
                rigid[i] = True
            groups.append(dict(bone=best, verts=sorted(ids), pixels=len(comp)))
    return rigid, groups


def rigid_arms(verts, vw, rigid, groups, bones):
    """FK arms: the forearm and the weapon past the wrist each keep their shape; only the joints bend."""
    for name in getattr(A, 'FK_LIMBS', ()):
        elbow = np.array(bones[name + '.mid']['head'], float)
        wrist, tip = (np.array(bones[name + '.blade'][k], float) for k in ('head', 'tail'))
        fore = (wrist - elbow) / np.linalg.norm(wrist - elbow)
        edge = (tip - wrist) / np.linalg.norm(tip - wrist)
        own = [(i, np.array(v[:2], float)) for i, v in enumerate(verts) if v[2] == frozenset([name]) and not rigid[i]]
        parts = {'blade': [i for i, p in own if (p - wrist) @ edge > 3],
                 'mid': [i for i, p in own if (p - elbow) @ fore > 4 and (p - wrist) @ edge < -3]}
        for part, ids in parts.items():
            for i in ids:
                vw[i] = {f'{name}.{part}': 1.0}
                rigid[i] = True
            groups.append(dict(bone=f'{name}.{part}', verts=ids, pixels=len(ids)))


def rigid_shanks(verts, vw, rigid, groups, bones):
    """long thin legs: thigh and shank each keep their shape between the joints (A.RIGID_SHANKS)."""
    for name in getattr(A, 'RIGID_SHANKS', ()):
        root, knee, ankle = (np.array(bones[f'{name}.{p}']['head'], float) for p in ('upper', 'mid', 'blade'))
        thigh = (knee - root) / np.linalg.norm(knee - root)
        shin = (ankle - knee) / np.linalg.norm(ankle - knee)
        own = [(i, np.array(v[:2], float)) for i, v in enumerate(verts) if v[2] == frozenset([name]) and not rigid[i]]
        parts = {'mid': [i for i, p in own if (p - knee) @ shin > 4 and (p - ankle) @ shin < -2 and p[1] < ankle[1] - 2],
                 'upper': [i for i, p in own if (p - root) @ thigh > 8 and (p - knee) @ thigh < -4 and (p - knee) @ shin < -4]}
        for part, ids in parts.items():
            for i in ids:
                vw[i] = {f'{name}.{part}': 1.0}
                rigid[i] = True
            if ids:
                groups.append(dict(bone=f'{name}.{part}', verts=ids, pixels=len(ids)))


def smooth_weights(faces, vw, depth, rigid, iterations=24):
    nb = [set() for _ in vw]
    for a, b, c in faces:
        nb[a].update((b, c)); nb[b].update((a, c)); nb[c].update((a, b))
    for _ in range(iterations):
        new_w, new_d = list(vw), list(depth)
        for i, ns in enumerate(nb):
            tentacle_only = (any(k.startswith('ten') for k in vw[i])
                             and not any(vw[i].get(k, 0) > 0.05 for k in A.CORE))
            if rigid[i] or not ns or tentacle_only:
                continue    # spreading weights along a tentacle would collapse it
            acc = {k: 0.5 * v for k, v in vw[i].items()}
            for j in ns:
                for k, v in vw[j].items():
                    acc[k] = acc.get(k, 0) + 0.5 * v / len(ns)
            new_w[i] = acc
            new_d[i] = 0.5 * depth[i] + 0.5 * sum(depth[j] for j in ns) / len(ns)
        vw, depth = new_w, new_d
    out = []
    for wd in vw:
        top = sorted(((v, k) for k, v in wd.items() if v > 0.01), reverse=True)[:4]
        s = sum(v for v, _ in top)
        out.append({k: v / s for v, k in top})
    return out, depth


def underlap(pix, verts, faces, uvs, vw, depth, chains, size, reach=2):
    """Hidden overlap where two different structures only touch in the painting (neither is the
    body, so they are not welded). The rear one continues `reach` px underneath the front one,
    painted with its own border colour. Invisible at rest; it fills the seam when they part."""
    w, h = size
    by_part = {}
    for i, (cx, cy, group) in enumerate(verts):
        for part in group:
            by_part[(cx, cy, part)] = i
    cells = {}
    for (x, y), front in sorted(pix.items()):
        if front == 'body':
            continue
        span = 1 if front == 'tentA' else reach     # open air above this tentacle: keep its lip thin
        for dy in range(-span, span + 1):
            for dx in range(-span, span + 1):
                q = (x + dx, y + dy)
                rear = pix.get(q)
                if rear in (None, 'body', front) or rear in getattr(A, 'NO_UNDERLAP', ()) or chains[rear]['depth'] >= chains[front]['depth']:
                    continue
                key, d = (x, y, rear), dx * dx + dy * dy
                if key not in cells or d < cells[key][0]:
                    cells[key] = (d, q)
    for (x, y, rear), (_, (sx, sy)) in sorted(cells.items()):
        corners = [(sx, sy), (sx + 1, sy), (sx, sy + 1), (sx + 1, sy + 1)]
        src = min((c for c in corners if (c[0], c[1], rear) in by_part),
                  key=lambda c: (c[0] - x) ** 2 + (c[1] - y) ** 2, default=None)
        if src is None:
            continue
        weights = vw[by_part[(src[0], src[1], rear)]]
        base = len(verts)
        for cx, cy in ((x, y), (x, y + 1), (x + 1, y + 1), (x + 1, y)):
            verts.append((cx, cy, frozenset([rear])))
            vw.append(dict(weights))
            depth.append(-8.0)
        uv = ((sx + 0.5) / w, 1 - (sy + 0.5) / h)
        for tri in ((base, base + 1, base + 2), (base, base + 2, base + 3)):
            faces.append(tri)
            uvs.append([uv] * 3)
    return len(cells)


def bite_shape(verts, groups):
    """rest-space offsets (dx, dy) that bring the painted tooth rows together; the throat between
    them compresses. Only body vertices move, and each rigid tooth moves as one piece."""
    b = A.BITE
    top, full, edge = b['upper']
    low, bottom = b['lower']
    h0, h1 = b['hinge']

    def offset(x, y):
        if x < b['front'] or y < top or y > bottom:
            return 0.0
        fx = 1 - smooth01((x - h0) / (h1 - h0))
        if y <= edge:
            dy = b['upper_travel'] * smooth01((y - top) / (full - top))
        elif y >= low:
            dy = -b['lower_travel']
        else:
            t = (y - edge) / (low - edge)
            dy = b['upper_travel'] * (1 - t) - b['lower_travel'] * t
        return dy * fx

    out = [offset(x, y) if 'body' in g else 0.0 for x, y, g in verts]
    for piece in groups:
        ids = piece['verts']
        mean = sum(out[i] for i in ids) / len(ids)
        if abs(mean) > 0.5:
            for i in ids:
                out[i] = mean
    return out


def drive_from_ctrl(key, rig, channel):
    driver = key.driver_add('value').driver
    driver.type = 'SUM'                              # no Python expression, so no auto-run prompt
    var = driver.variables.new()
    var.type = 'TRANSFORMS'
    t = var.targets[0]
    t.id, t.bone_target, t.transform_type, t.transform_space = rig, 'ctrl_bite', channel, 'LOCAL_SPACE'


def add_behind_key(skin, rig, verts, depth, limb='clawFB'):
    """draw-order only: sends one front leg behind the face (used while biting)."""
    key = skin.shape_key_add(name='FrontLegBehind', from_mix=False)
    for i, (_, _, group) in enumerate(verts):
        if group == frozenset([limb]) and depth[i] > -3:
            key.data[i].co.z = -3.0
    drive_from_ctrl(key, rig, 'LOC_Y')


def add_offset_key(skin, rig, name, channel, offsets):
    """offsets: {vertex index: (dx, dy)} in source pixels, driven by the control bone."""
    key = skin.shape_key_add(name=name, from_mix=False)
    for i, (dx, dy) in offsets.items():
        key.data[i].co.x += dx
        key.data[i].co.y -= dy
    drive_from_ctrl(key, rig, channel)


def add_bite_key(skin, rig, offsets, depth):
    key = skin.shape_key_add(name='JawsShut', from_mix=False)
    for i, dy in enumerate(offsets):
        co = key.data[i].co
        co.y -= dy                                   # source y is down, Blender y is up
        if abs(dy) > 1 and depth[i] > -5:
            co.z += 2.0 if dy > 0 else 1.0           # upper fangs over lower teeth over the throat
    drive_from_ctrl(key, rig, 'LOC_X')


# ---------------------------------------------------------------- Blender scene
def make_armature(bones):
    arm = bpy.data.armatures.new(A.NAME + '_Armature')
    obj = bpy.data.objects.new(A.NAME + '_Rig', arm)
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.mode_set(mode='EDIT')
    for name, b in bones.items():
        eb = arm.edit_bones.new(name)
        eb.head, eb.tail = to_bl(*b['head']), to_bl(*b['tail'])
        eb.roll = 0
        if b['parent']:
            eb.parent = arm.edit_bones[b['parent']]
    bpy.ops.object.mode_set(mode='OBJECT')
    arm.display_type = 'STICK'
    obj.show_in_front = True
    for pb in obj.pose.bones:
        pb.rotation_mode = 'QUATERNION'
    return obj


def make_material(path):
    img = bpy.data.images.load(path)
    img.pack()
    mat = bpy.data.materials.new('Unlit_Nearest')
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    tex = nt.nodes.new('ShaderNodeTexImage')
    tex.image, tex.interpolation, tex.extension = img, 'Closest', 'CLIP'
    cut = nt.nodes.new('ShaderNodeMath')
    cut.operation, cut.inputs[1].default_value = 'GREATER_THAN', 0.5
    emit = nt.nodes.new('ShaderNodeEmission')
    clear = nt.nodes.new('ShaderNodeBsdfTransparent')
    mix = nt.nodes.new('ShaderNodeMixShader')
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    nt.links.new(tex.outputs['Alpha'], cut.inputs[0])
    nt.links.new(tex.outputs['Color'], emit.inputs['Color'])
    nt.links.new(cut.outputs[0], mix.inputs[0])
    nt.links.new(clear.outputs[0], mix.inputs[1])
    nt.links.new(emit.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs['Surface'])
    mat.surface_render_method = 'DITHERED'
    return mat, img


def setup_scene():
    sc = bpy.context.scene
    cam = bpy.data.cameras.new('OrthoCam')
    cam.type = 'ORTHO'
    cam.ortho_scale = max(A.CELL)
    co = bpy.data.objects.new('OrthoCam', cam)
    sc.collection.objects.link(co)
    w, h = A.CELL
    # centre of the cell expressed relative to the feet anchor
    co.location = (w / 2 - A.ANCHOR[0], A.ANCHOR[1] - h / 2, 500)
    cam.clip_end = 2000
    sc.camera = co
    r = sc.render
    r.engine = 'BLENDER_EEVEE'
    r.resolution_x, r.resolution_y, r.resolution_percentage = w, h, 100
    r.film_transparent = True
    r.filter_size = 0.0
    r.dither_intensity = 0.0
    r.use_motion_blur = False
    r.image_settings.file_format = 'PNG'
    r.image_settings.color_mode = 'RGBA'
    sc.eevee.taa_render_samples = 1
    sc.view_settings.view_transform = 'Standard'
    sc.view_settings.look = 'None'
    sc.render.fps = 12


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    os.makedirs(OUT, exist_ok=True)
    src = os.path.join(ROOT, A.SOURCE)
    mat, img = make_material(src)
    w, h = img.size
    px = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)[::-1]
    rgb = np.round(px[..., :3] * 255).astype(float)
    mask = px[..., 3] > 0.5

    bones, chains = bone_table()
    label, names = segment(rgb, mask, chains)
    verts, faces, uvs, vw, depth, pix, jaw = build_skin(rgb, mask, label, names, chains, bones)
    rigid, groups = rigidify(rgb, mask, pix, verts, vw, label, names, chains, jaw)
    rigid_arms(verts, vw, rigid, groups, bones)
    rigid_shanks(verts, vw, rigid, groups, bones)
    vw, depth = smooth_weights(faces, vw, depth, rigid)
    skin_tris = len(faces)
    hidden = underlap(pix, verts, faces, uvs, vw, depth, chains, (w, h))

    me = bpy.data.meshes.new(A.NAME + '_Skin')
    me.from_pydata([to_bl(x, y, depth[i]) for i, (x, y, _) in enumerate(verts)], [], faces)
    uvl = me.uv_layers.new(name='UVMap')
    for poly, uv in zip(me.polygons, uvs):
        for li, c in zip(poly.loop_indices, uv):
            uvl.data[li].uv = c
    me.materials.append(mat)
    skin = bpy.data.objects.new(A.NAME + '_Skin', me)
    bpy.context.collection.objects.link(skin)

    rig = make_armature(bones)
    vgs = {n: skin.vertex_groups.new(name=n) for n in bones}
    for i, wd in enumerate(vw):
        for k, v in wd.items():
            vgs[k].add([i], v, 'REPLACE')
    mod = skin.modifiers.new('Armature', 'ARMATURE')
    mod.object = rig
    skin.parent = rig
    skin.shape_key_add(name='Basis', from_mix=False)
    if hasattr(A, 'BITE'):
        add_bite_key(skin, rig, bite_shape(verts, groups), depth)
        add_behind_key(skin, rig, verts, depth)
    if hasattr(A, 'mouth_close'):
        add_offset_key(skin, rig, 'MouthClose', 'LOC_X', A.mouth_close(verts))
    setup_scene()
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, A.BLEND))

    json.dump(dict(
        bones=bones, skin_tris=skin_tris,
        chains={k: dict(kind=v['kind'], parent=v['parent'], bones=v['bones']) for k, v in chains.items()},
        verts=[[x, y] for x, y, _ in verts], faces=faces, rigid=groups,
        labels=[[x, y, p] for (x, y), p in pix.items()],
        weights=[{k: round(v, 3) for k, v in d.items()} for d in vw],
    ), open(os.path.join(OUT, 'rig_data.json'), 'w'))
    print(f'RIG verts={len(verts)} skin_tris={skin_tris} hidden_overlap_px={hidden} bones={len(bones)} rigid_pieces={len(groups)}')


main()
