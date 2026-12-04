"""Stage II attack via custom skeleton: python tools/skel_form2.py attack"""
import sys; sys.path.insert(0, 'tools')
from pl_skel import *
rig, B = load_rig(2); P = lambda **k: pose(B, **k)
L = lambda uk, ul, lk, ll, bk: {'upper_left': uk, 'lower_left': lk, 'bottom': bk}
attack = [
    P(body=(0.015, 0.02), legs={'upper_left': (0.02, 0.02, 0.04, -0.01), 'lower_left': (0.02, 0, 0.03, 0)}),                              # anticipation: sink back
    P(body=(0.035, 0.035), legs={'upper_left': (0.04, 0.04, 0.09, -0.04), 'lower_left': (0.03, 0.01, 0.06, 0), 'upper_right': (0, 0.01, 0, 0)}),   # coil
    P(body=(-0.05, 0.015), legs={'upper_left': (-0.10, -0.04, -0.20, -0.02), 'lower_left': (-0.06, -0.01, -0.12, 0), 'bottom': (-0.02, 0, -0.06, -0.04), 'upper_right': (-0.03, 0, -0.04, 0)}),  # strike
    P(body=(-0.09, 0.005), legs={'upper_left': (-0.15, -0.05, -0.30, 0.00), 'lower_left': (-0.09, -0.02, -0.19, -0.01), 'bottom': (-0.03, 0, -0.09, -0.05), 'upper_right': (-0.05, 0, -0.07, 0), 'lower_right': (-0.04, 0, -0.06, 0)}),  # full reach
    P(body=(-0.09, 0.005), legs={'upper_left': (-0.14, -0.05, -0.29, 0.00), 'lower_left': (-0.09, -0.02, -0.18, -0.01), 'bottom': (-0.03, 0, -0.09, -0.05), 'upper_right': (-0.05, 0, -0.07, 0), 'lower_right': (-0.04, 0, -0.06, 0)}),  # hold
    P(body=(-0.05, 0.01), legs={'upper_left': (-0.07, -0.02, -0.15, 0), 'lower_left': (-0.04, 0, -0.08, 0), 'upper_right': (-0.02, 0, -0.03, 0)}),
    P(body=(-0.02, 0.0), legs={'upper_left': (-0.03, -0.01, -0.06, 0), 'lower_left': (-0.02, 0, -0.03, 0)}),
    P(),
]
run_anim(2, sys.argv[1], attack, 'attack')
