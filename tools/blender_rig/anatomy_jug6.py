"""Anatomy of Jug6 (Juggernaut branch), faces LEFT: armoured, low and heavy. Limbs are short planted legs."""
NAME = 'Jug6'
BLEND = 'jug6.blend'
FACING = -1
SOURCE = 'assets/source/jug6_idle_game.png'
OUT = 'docs/blender_rig_jug6'
CELL = (251, 135)
PAD = (20, 28)
ANCHOR = (125, 125)
GAME = dict(sprites='assets/sprites/jug6', cell=(211, 107), anchor=(105, 97))

CORE = {
    'root':  (None,    (105, 97), (105, 97 - 14)),
    'torso': ('root',  (110, 65), (110, 35)),
    'ctrl_bite': ('root', (10, 100), (10, 90)),
}
TENTACLES = {}
LIMBS = {
    'A': ('torso', 4, [(32, 62), (30, 72), (30, 80), (30, 90)]),
    'B': ('torso', 4, [(65, 66), (65, 74), (66, 82), (66, 90)]),
    'C': ('torso', 4, [(110, 66), (110, 74), (110, 82), (110, 90)]),
    'D': ('torso', 4, [(140, 68), (140, 76), (142, 84), (142, 92)]),
    'E': ('torso', 4, [(180, 60), (182, 70), (184, 80), (184, 90)]),
}
BODY_SEEDS = [(110, 52, 70, 22), (110, 30, 50, 8)]
RIGID_DISCS = []


def core_weights(x, y, smooth01, in_poly):
    return {'torso': 1.0}


def chain_base(parent, core):
    return {parent: 1.0} if parent != 'torso' else core


def mouth_close(verts):
    return {}
