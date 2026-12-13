"""NIGHTMARE VI choreography (faces LEFT), via the shared spider choreography; the wing chains flap."""
from spiderpose import anims, anims_jv, make

M = make(dict(strike='FL1', second='FL1', high='FL1', sweep='FL1', ground=['FL1', 'HL', 'HR2'], upper=[],
              tents={'wL': 4, 'wR': 5}, stride=8, lift=4.0, walk_horn=1.0, reach=0.4, lunge=0.6, horn=0.2, roll=0.15))
idle, walk, retreat, attack, high, low, hit, block = (M[k] for k in ('idle', 'walk', 'retreat', 'attack', 'high', 'low', 'hit', 'block'))
POSE_NAMES = ['neutral', 'rake', 'stab', 'sweep', 'knocked']


def POSES():
    p = M['pose']
    return [p(), p((-2, 1, -7), {'FL1': (-4, 5)}), p((-5, -3, -6), {'FL1': (-3, -10)}), p((-5, 4, -5), {'FL1': (-13, 0)}), p((6, 2, 11))]


ANIMS = anims_jv(M) + anims(M)


import victory_forms as _VF     # victory v2: threat display for this form (see victory_forms.CFG)

ANIMS[:] = [a for a in ANIMS if a[1] not in ('victory', 'vidle')] + _VF.anims('nm6', idle(0))


import endings as _E     # victory and defeat on the bones (endings.py)

ANIMS[:] = [a for a in ANIMS if a[1] not in ("victory", "vidle", "ko")] + _E.anims("nm6", idle(0))
