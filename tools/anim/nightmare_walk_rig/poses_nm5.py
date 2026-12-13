"""NIGHTMARE V choreography (faces LEFT), via the shared spider choreography."""
from spiderpose import anims, anims_jv, make

M = make(dict(strike='UL', second='LL', high='UL', sweep='LL', ground=['LL', 'C3', 'R1', 'R2'], upper=['UL'],
              tents={'tA': 5, 'tB': 4}, stride=8, lift=3.5, walk_horn=2.0, reach=0.25, lunge=0.6, horn=0.35))
idle, walk, retreat, attack, high, low, hit, block = (M[k] for k in ('idle', 'walk', 'retreat', 'attack', 'high', 'low', 'hit', 'block'))
POSE_NAMES = ['neutral', 'rake', 'stab', 'sweep', 'knocked']


def POSES():
    p = M['pose']
    return [p(), p((-2, 1, -7), {'UL': (-4, 5)}), p((-5, -3, -6), {'UL': (-3, -10)}), p((-5, 4, -5), {'LL': (-13, 0)}), p((6, 2, 11))]


ANIMS = anims_jv(M) + anims(M)


import victory_forms as _VF     # victory v2: threat display for this form (see victory_forms.CFG)

ANIMS[:] = [a for a in ANIMS if a[1] not in ('victory', 'vidle')] + _VF.anims('nm5', idle(0))


import endings as _E     # victory and defeat on the bones (endings.py)

ANIMS[:] = [a for a in ANIMS if a[1] not in ("victory", "vidle", "ko")] + _E.anims("nm5", idle(0))
