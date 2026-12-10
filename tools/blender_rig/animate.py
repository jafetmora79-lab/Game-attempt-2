"""Create the named actions on the rig and render them.

MONSTER=007 blender -b <blend> --python tools/blender_rig/animate.py -- [poses] [anims]
Poses and timing come from poses_<monster>.py.
"""
import importlib
import json
import os
import sys

import bpy
import numpy as np
from mathutils import Matrix

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rigmath import A, ANCHOR_SRC, BONES, MONSTER, OUT, solve  # noqa: E402

P = importlib.import_module('poses_' + MONSTER)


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
    skin = bpy.data.objects[A.NAME + '_Skin']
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


def main():
    want = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['poses', 'anims']
    rig = bpy.data.objects[A.NAME + '_Rig']
    todo = []
    if 'poses' in want:
        todo.append(('Test_ExtremePoses', P.POSES(), 'poses'))
    if 'anims' in want:
        todo += [(action, [fn(f) for f in range(len(ms))], 'frames/' + name) for action, name, fn, ms in P.ANIMS if name in os.environ.get('ONLY', name).split(',')]
    for name, specs, folder in todo:
        act = make_action(rig, name, specs)
        render_action(rig, act, len(specs), folder)
        print('RENDERED', name, len(specs))
    shown = bpy.data.actions.get('Idle') or rig.animation_data.action
    rig.animation_data.action = shown
    if shown.slots:
        rig.animation_data.action_slot = shown.slots[0]
    bpy.context.scene.frame_start, bpy.context.scene.frame_end = 1, int(shown.frame_range[1])
    bpy.context.scene.frame_set(1)
    bpy.context.scene.render.filepath = '//render_'
    bpy.ops.wm.save_mainfile()


if __name__ == '__main__':
    main()
