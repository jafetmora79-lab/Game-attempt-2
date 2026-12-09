"""Stage5 choreography (faces LEFT), shared spider choreography with this form's timings."""
from spiderpose import anims, anims_jv, make

M = make({'strike': 'UL', 'second': 'ML', 'high': 'UL', 'sweep': 'LL', 'ground': ['ML', 'LL', 'C1', 'C2', 'R1'], 'upper': ['UL', 'R2'], 'reach': 0.3, 'lunge': 0.7, 'roll': 0.5, 'horn': 0.5, 'tents': {'tA': 3, 'tB': 2}, 'idle_n': 8, 'vic_n': 8, 'vic_ms': 83, 'stride': 10, 'n': {'attack': 8, 'high': 8, 'low': 8, 'hit': 5, 'block': 3}, 'act': {'attack': (2, 3), 'high': (2, 4), 'low': (2, 3)}})
idle, walk, retreat, attack, high, low, hit, block = (M[k] for k in ('idle', 'walk', 'retreat', 'attack', 'high', 'low', 'hit', 'block'))
POSE_NAMES = ['neutral', 'lunge', 'rear', 'sweep', 'knocked']


def POSES():
    p = M['pose']
    return [p(), p((-6, 1, -6)), p((-3, -3, -6)), p((-6, 3, -4)), p((6, 2, 8))]


ANIMS = anims_jv(M)[1:] + anims(M, {'attack': [3, 3, 2, 2, 3, 3, 3, 3], 'high': [3, 3, 3, 3, 3, 3, 3, 3], 'low': [3, 3, 2, 2, 3, 3, 3, 3]}, {'idle': [83, 83, 83, 83, 83, 83, 83, 83], 'walk': [50, 50, 50, 50, 50, 50, 50, 50], 'hit': [50, 50, 50, 50, 400], 'block': [50, 50, 500]})


import victory_forms as _VF     # victory v2: threat display for this form (see victory_forms.CFG)

ANIMS[:] = [a for a in ANIMS if a[1] not in ('victory', 'vidle')] + _VF.anims('stage5', idle(0))
