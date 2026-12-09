"""NIGHTMARE IV choreography (faces LEFT), via the shared spider choreography."""
from spiderpose import anims, anims_jv, make

M = make(dict(strike='L1', second='L2', high='L1', sweep='L2', ground=['L2', 'L3', 'L4', 'L5', 'L7'], upper=['L1', 'L6'],
              tents={}, reach=0.35, lunge=0.6))
idle, walk, retreat, attack, high, low, hit, block = (M[k] for k in ('idle', 'walk', 'retreat', 'attack', 'high', 'low', 'hit', 'block'))
POSE_NAMES = ['neutral', 'rake', 'stab', 'sweep', 'knocked']


def POSES():
    p = M['pose']
    return [p(), p((-3, 1, -8), {'L1': (-11, 14)}), p((-5, -3, -6), {'L1': (-9, -30)}), p((-8, 4, -5), {'L2': (-38, 0)}), p((9, 2, 11))]


ANIMS = anims_jv(M) + anims(M)


import victory_forms as _VF     # victory v2: threat display for this form (see victory_forms.CFG)

ANIMS[:] = [a for a in ANIMS if a[1] not in ('victory', 'vidle')] + _VF.anims('nm4', idle(0))
