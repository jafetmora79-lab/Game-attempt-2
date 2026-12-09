"""Create the named actions on the rig and render them.

blender -b <OUT>/specimen007.blend --python tools/blender_rig/animate.py -- [poses] [anims]
`poses` renders the neutral + three extreme test poses, `anims` the three animations.
"""
import json
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import anatomy_007 as A  # noqa: E402

ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
OUT = os.path.join(ROOT, A.OUT)
DATA = json.load(open(os.path.join(OUT, 'rig_data.json')))
BONES, CHAINS = DATA['bones'], DATA['chains']
ANCHOR_SRC = (A.ANCHOR[0] - A.PAD[0], A.ANCHOR[1] - A.PAD[1])
TAU = 2 * math.pi


def smooth01(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


# ------------------------------------------------------------ 2D rigid transforms
# Everything is computed in source-pixel space (y down); positive angle = clockwise on screen.
def T(dx, dy):
    return np.array([[1, 0, dx], [0, 1, dy], [0, 0, 1]], float)


def R(deg, c):
    a = math.radians(deg)
    m = np.array([[math.cos(a), -math.sin(a), 0], [math.sin(a), math.cos(a), 0], [0, 0, 1]])
    return T(*c) @ m @ T(-c[0], -c[1])


def apply(m, p):
    return (m @ np.array([p[0], p[1], 1.0]))[:2]


def ang(v):
    return math.degrees(math.atan2(v[1], v[0]))


def wrap(d):
    return (d + 180) % 360 - 180


def solve(spec):
    """spec: body=(dx,dy,deg), core={bone:(deg,dx,dy)}, tent={name:{...}}, limb={name:(dx,dy,deg)}
    -> {bone: 3x3 delta from rest}. Bones are only rotated and translated, never scaled."""
    M = {'root': np.eye(3)}
    bx, by, br = spec.get('body', (0, 0, 0))
    core = spec.get('core', {})
    for name in ('torso', 'carapace', 'head', 'jaw'):
        b = BONES[name]
        deg, dx, dy = core.get(name, (0, 0, 0))
        local = T(dx, dy) @ R(deg, b['head'])
        if name == 'torso':
            local = T(bx, by) @ R(br, b['head']) @ local
        M[name] = M[b['parent']] @ local

    M['ctrl_bite'] = T(spec.get('shut', 0.0), -spec.get('behind', 0.0))   # drives the two shape keys

    for name, c in CHAINS.items():
        parent = M[c['parent']]
        if c['kind'] == 'tentacle':
            p = spec.get('tent', {}).get(name, {})
            n = len(c['bones'])
            cur = parent
            for i, bn in enumerate(c['bones']):
                b = BONES[bn]
                v = np.subtract(b['tail'], b['head'])
                delta = p['curl'][i] if 'curl' in p else 0.0
                ext = p['stretch'][i] if 'stretch' in p else 1.0
                world = cur @ R(delta, b['head'])
                M[bn] = world
                # children slide along this bone when the tentacle extends (organic stretch)
                direction = v / np.linalg.norm(v)
                cur = world @ T(*(direction * np.linalg.norm(v) * (ext - 1.0)))
        else:
            # planted claw: two-bone IK. mid+blade are one rigid shank, so the claw never bends.
            ub, mb, tb = c['bones']
            root, knee, tip = BONES[ub]['head'], BONES[ub]['tail'], BONES[tb]['tail']
            dx, dy, lift_deg = spec.get('limb', {}).get(name, (0, 0, 0))
            S = apply(parent, root)
            G = np.array([tip[0] + dx, tip[1] + dy])
            l1 = math.dist(root, knee)
            l2 = math.dist(knee, tip)
            d = np.linalg.norm(G - S)
            dist = min(max(d, abs(l1 - l2) + 0.01), l1 + l2 - 0.01)
            base = ang(G - S)
            a1 = math.degrees(math.acos((l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist)))
            # keep the knee on the same side as the painted pose
            side = np.sign(wrap(ang(np.subtract(knee, root)) - ang(np.subtract(tip, root)))) or 1
            th1 = base + side * a1
            K = S + l1 * np.array([math.cos(math.radians(th1)), math.sin(math.radians(th1))])
            rest1 = ang(np.subtract(knee, root))
            M1 = T(*(S - np.array(root))) @ R(wrap(th1 - rest1), root)
            rest2 = ang(np.subtract(tip, knee))
            M2 = T(*(K - np.array(knee))) @ R(wrap(ang(G - K) - rest2), knee)
            if lift_deg:
                M2 = M2 @ R(lift_deg, knee)
            M[ub], M[mb], M[tb] = M1, M2, M2
    return M


# ------------------------------------------------------------ writing into Blender
def to_world(m):
    """source-space delta -> Blender-space delta (flip y, origin at the anchor)."""
    F = np.array([[1, 0, -ANCHOR_SRC[0]], [0, -1, ANCHOR_SRC[1]], [0, 0, 1]], float)
    w = F @ m @ np.linalg.inv(F)
    return Matrix(((w[0, 0], w[0, 1], 0, w[0, 2]), (w[1, 0], w[1, 1], 0, w[1, 2]), (0, 0, 1, 0), (0, 0, 0, 1)))


def key_pose(rig, spec, frame, prev):
    M = solve(spec)
    pose = {n: to_world(M[n]) @ rig.data.bones[n].matrix_local for n in BONES}
    for n in BONES:
        b = rig.data.bones[n]
        if b.parent:
            basis = b.matrix_local.inverted() @ b.parent.matrix_local @ pose[b.parent.name].inverted() @ pose[n]
        else:
            basis = b.matrix_local.inverted() @ pose[n]
        pb = rig.pose.bones[n]
        loc, rot, _ = basis.decompose()
        if n in prev:
            rot.make_compatible(prev[n])
        prev[n] = rot.copy()
        pb.location, pb.rotation_quaternion = loc, rot
        pb.keyframe_insert('location', frame=frame)
        pb.keyframe_insert('rotation_quaternion', frame=frame)


def make_action(rig, name, specs):
    old = bpy.data.actions.get(name)
    if old:
        bpy.data.actions.remove(old)
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    rig.animation_data_create()
    rig.animation_data.action = act
    prev = {}
    for f, spec in enumerate(specs, 1):
        key_pose(rig, spec, f, prev)
    return act


def render_action(rig, act, n, folder):
    rig.animation_data.action = act
    if act.slots:
        rig.animation_data.action_slot = act.slots[0]
    sc = bpy.context.scene
    out = os.path.join(OUT, folder)
    os.makedirs(out, exist_ok=True)
    skin = bpy.data.objects['Specimen007_Skin']
    posed = []
    for f in range(1, n + 1):
        sc.frame_set(f)
        sc.render.filepath = os.path.join(out, f'{f - 1:02d}.png')
        bpy.ops.render.render(write_still=True)
        ev = skin.evaluated_get(bpy.context.evaluated_depsgraph_get())
        me = ev.to_mesh()
        posed.append([[round(v.co.x + ANCHOR_SRC[0], 3), round(ANCHOR_SRC[1] - v.co.y, 3)] for v in me.vertices])
        ev.to_mesh_clear()
    json.dump(posed, open(os.path.join(out, 'posed_verts.json'), 'w'))


# ------------------------------------------------------------ choreography
def wave(name, phase, amp, lag=0.7, power=1.0):
    """curl that travels from root to tip; larger toward the tip."""
    n = len(CHAINS[name]['bones'])
    return [amp * ((i + 1) / n) ** power * math.sin(phase - i * lag) for i in range(n)]


def idle(f):
    ph = TAU * f / 8
    b = math.sin(ph)                                   # breath
    tent = {
        'tentA': dict(curl=wave('tentA', ph, 5.0, 0.55)),
        'tentB': dict(curl=wave('tentB', ph + 2.2, 4.5, 0.55)),
        'tentC': dict(curl=wave('tentC', ph + 4.0, 5.0, 0.7)),
        'tentL': dict(curl=wave('tentL', ph + 1.2, 6.0, 0.7)),
        'tendD': dict(curl=wave('tendD', ph + 3.1, 5.0, 0.8)),
        'tendE': dict(curl=wave('tendE', ph + 5.0, 3.5, 0.8)),
    }
    return dict(body=(0.6 * math.sin(ph - 1.2), -1.6 * b, 0.5 * math.sin(ph - 0.8)),
                core={'carapace': (0, 0, -0.7 * math.sin(ph - 0.5)),
                      'head': (1.4 * math.sin(ph - 1.0), 0, 0),
                      'jaw': (-3.5 * (0.5 - 0.5 * math.cos(ph - 0.6)), 0, 0)},
                tent=tent,
                limb={'clawFA': (0, -1.5 * max(0, math.sin(ph + 2.0)), 0),
                      'clawC': (0, -1.0 * max(0, math.sin(ph + 4.2)), 0)})


# BITE. (body, head (deg, dx, dy), jaw deg, jaws-shut 0..1, claw offsets, secondary phase / amplitude)
# jaw: negative opens, positive closes.  head: positive tips the snout up.
# The two front legs ride with the head (see attack()), so the face never swallows their arms.
# Their entries below are only (extra reach, lift) on top of that.
STEP = {'clawRA': (-8, 0, 0), 'clawRB': (-6, 0, 0), 'clawC': (-6, 0, 0)}
ATTACK = [
    ((3, 1, 2),    (4, 1, 0),    -7, 0.0, {}, (0.6, 5)),
    ((7, 3, 4),    (9, 2, -1),  -16, 0.0, {}, (1.2, 8)),                                      # anticipation, brace
    ((-3, 0, -2),  (8, -1, -2), -24, 0.0, {'clawFA': (-3, -7, 0), 'clawFB': (-3, -5, 0)}, (2.2, 8)),   # launch, full gape
    ((-11, 1, -3), (3, -4, -1), -20, 0.0, {'clawFA': (-5, -6, 0), 'clawFB': (-5, -5, 0), 'clawRA': (-4, -3, 0), 'clawC': (-3, -2, 0)}, (3.0, 10)),
    ((-14, 3, -4), (-6, -5, 1),   6, 1.0, {**STEP, 'clawFA': (-6, 0, 0), 'clawFB': (-6, -2, 0)}, (3.8, 12)),   # impact: jaws shut
    ((-12, 3, -3), (-2, -4, 2),   5, 0.85, {**STEP, 'clawFA': (-5, 0, 0), 'clawFB': (-5, -2, 0)}, (4.6, 9)),    # follow-through
    ((-5, 2, -1),  (2, -1, 0),   -6, 0.2, {'clawFA': (-2, -3, 0), 'clawFB': (-2, -2, 0)}, (5.4, 5)),
    ((0, 0, 0),    (0, 0, 0),     0, 0.0, {}, (0, 0)),
]


def attack(f):
    body, head, jaw, shut, limbs, (ph, amp) = ATTACK[f]
    tent = {}
    for k, off, s in (('tentA', 5.0, 0.7), ('tentB', 0.0, 1.0), ('tentC', 1.3, 1.0),
                      ('tentL', 2.1, 1.0), ('tendD', 3.0, 1.0), ('tendE', 4.1, 0.6)):
        tent[k] = dict(curl=wave(k, ph + off, amp * s, 0.6))
    spec = dict(body=body, core={'head': head, 'jaw': (jaw, 0, 0), 'carapace': (-0.4 * body[2], 0, 0)},
                tent=tent, limb=dict(limbs), shut=shut, behind=0.0 if f == 7 else 1.0)
    face = solve(spec)['head']
    for name in ('clawFA', 'clawFB'):
        root = BONES[CHAINS[name]['bones'][0]]['head']
        carried = apply(face, root) - np.array(root, float)    # how far the shoulder travelled
        extra = limbs.get(name, (0, 0, 0))
        if f < 7:
            spec['limb'][name] = (carried[0] + extra[0], carried[1] + extra[1], 0)
    return spec


# (body, head, jaw, carapace sink, secondary amplitude, phase)
HIT = [
    ((6, 1, 4),   4,  -8, 1.0, 13, 1.5),
    ((10, 4, 6),  5,  -7, 2.0, 18, 2.3),     # compression
    ((8, 3, 5),   3,  -4, 1.5, 15, 3.5),
    ((4, 1, 2),   1,  -2, 0.7, 9, 4.8),
    ((2, 0, 1),  -1,  -1, 0.2, 6, 6.0),
    ((0, 0, 0),   0,   0, 0.0, 0, 0.0),
]


def hit(f):
    body, hd, jw, sink, amp, ph = HIT[f]
    tent = {}
    for k, off, s in (('tentA', 0.0, 0.8), ('tentB', 0.9, 0.7), ('tentC', 1.8, 0.8),
                      ('tentL', 2.6, 1.0), ('tendD', 3.3, 0.9), ('tendE', 4.4, 0.5)):
        tent[k] = dict(curl=wave(k, ph + off, amp * s, 0.75))
    return dict(body=body, core={'head': (hd, 0, 0), 'jaw': (jw, 0, 0), 'carapace': (0, 0, sink)},
                tent=tent, limb={'clawFA': (3 * sink, -2 * sink, 0), 'clawFB': (2 * sink, -sink, 0)})


def extreme_poses():
    neutral = {}
    gape, shut = attack(2), attack(4)
    recoil = hit(1)
    curl = dict(body=(0, -4, -3), core={'head': (-5, 0, 0), 'jaw': (-12, 0, 0)},
                tent={k: dict(curl=[(14 if k != 'tendE' else 6) * ((i + 1) / len(c['bones'])) for i in range(len(c['bones']))])
                      for k, c in CHAINS.items() if c['kind'] == 'tentacle'},
                limb={'clawFA': (-8, -16, 0), 'clawC': (-5, -8, 0)})
    return [neutral, gape, shut, recoil, curl]


def main():
    want = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['poses', 'anims']
    rig = bpy.data.objects['Specimen007_Rig']
    todo = []
    if 'poses' in want:
        todo.append(('Test_ExtremePoses', extreme_poses(), 'poses'))
    if 'anims' in want:
        todo += [('Idle', [idle(f) for f in range(8)], 'frames/idle'),
                 ('BasicAttack', [attack(f) for f in range(8)], 'frames/attack'),
                 ('HitReaction', [hit(f) for f in range(6)], 'frames/hit')]
    for name, specs, folder in todo:
        act = make_action(rig, name, specs)
        render_action(rig, act, len(specs), folder)
        print('RENDERED', name, len(specs))
    idle_act = bpy.data.actions.get('Idle') or rig.animation_data.action
    rig.animation_data.action = idle_act
    if idle_act.slots:
        rig.animation_data.action_slot = idle_act.slots[0]
    bpy.context.scene.frame_start, bpy.context.scene.frame_end = 1, 8
    bpy.context.scene.frame_set(1)
    bpy.context.scene.render.filepath = '//render_'
    bpy.ops.wm.save_mainfile()


main()
