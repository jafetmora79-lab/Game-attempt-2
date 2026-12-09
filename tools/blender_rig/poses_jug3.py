"""Jug3 choreography (faces LEFT), shared spider choreography with the Juggernaut timings."""
from spiderpose import anims, anims_jv, make

M = make({'strike': 'FL', 'second': 'LL', 'high': 'FL', 'sweep': 'LL', 'ground': ['FL', 'LL', 'LC', 'LR'], 'tents': {}, 'upper': ['FR'], 'reach': 0.25, 'lunge': 0.6, 'roll': 0.5, 'n': {'attack': 9, 'high': 8, 'low': 8}, 'act': {'attack': (5, 6), 'high': (4, 5), 'low': (4, 5)}})
idle, walk, retreat, attack, high, low, hit, block = (M[k] for k in ('idle', 'walk', 'retreat', 'attack', 'high', 'low', 'hit', 'block'))
POSE_NAMES = ['neutral', 'lunge', 'rear', 'sweep', 'knocked']


def POSES():
    p = M['pose']
    return [p(), p((-6, 1, -6)), p((-3, -3, -6)), p((-6, 3, -4)), p((6, 2, 8))]


ANIMS = anims_jv(M) + anims(M, {'attack': [2, 2, 2, 2, 2, 2, 3, 3, 4], 'high': [3, 3, 3, 2, 2, 2, 3, 4], 'low': [2, 3, 2, 3, 2, 2, 3, 4]})


import victory_forms as _VF     # victory v2: threat display for this form (see victory_forms.CFG)

ANIMS[:] = [a for a in ANIMS if a[1] not in ('victory', 'vidle')] + _VF.anims('jug3', idle(0))
