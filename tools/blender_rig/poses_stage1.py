"""Stage1 (Level 1) choreography, faces LEFT. Only the victory display and the neutral idle are rigged; everything else keeps its painted art."""
import math

import victory_devourer as _VD
from rigmath import TAU

TENTS = {'tA': 3, 'tUL': 3, 'tML': 4, 'tR': 3, 'gL1': 2, 'gL2': 2, 'gC': 2, 'gR': 2}
POSE_NAMES = ['neutral']


def _spec(body=(0, 0, 0), curls=None):
    return dict(body=body, core={}, shut=0.0, limb={}, tent={n: dict(curl=list((curls or {}).get(n, [0.0] * k))) for n, k in TENTS.items()})


def idle(f):
    ph = TAU * f / 8
    return _spec((0, 0.8 * math.sin(ph), 0.6 * math.sin(ph + 0.6)), {n: [4 * math.sin(ph + 0.7 * i - 0.5 * j) for j in range(k)] for i, (n, k) in enumerate(TENTS.items()) if n[0] == 't'})


def POSES():
    return [_spec()]


_vf, _vms = _VD.victory_anim('stage1', idle(0))
_if, _ims = _VD.hold_idle('stage1', idle(0))
ANIMS = [('Idle', 'idle', idle, [83] * 8), ('Victory', 'victory', _vf, _vms), ('VictoryIdle', 'vidle', _if, _ims)]
