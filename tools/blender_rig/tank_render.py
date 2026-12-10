"""Render the tank animations of one form from its rig, without touching the .blend or the combat frames.

MONSTER=<id> TANK_OUT=<dir> blender -b <blend> --python tools/blender_rig/tank_render.py
"""
import os
import sys

import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import animate  # noqa: E402
import poses_tank as T  # noqa: E402

out = os.environ['TANK_OUT']
animate.OUT = os.path.join(out, T.MONSTER)
rig = bpy.data.objects[animate.A.NAME + '_Rig']
for a in T.TANK:
    act = animate.make_action(rig, a['name'], [a['fn'](f) for f in range(a['frames'])])
    animate.render_action(rig, act, a['frames'], a['name'])
    print('RENDERED', a['name'], a['frames'])
