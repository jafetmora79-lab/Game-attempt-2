"""Anatomy of Jug5 (Juggernaut branch), faces LEFT: armoured, low and heavy. Limbs are short planted legs."""
NAME = 'Jug5'
BLEND = 'jug5.blend'
FACING = -1
SOURCE = 'assets/source/jug5_idle_game.png'
OUT = 'docs/blender_rig_jug5'
CELL = (176, 108)
PAD = (20, 28)
ANCHOR = (88, 104)
GAME = dict(sprites='assets/sprites/jug5', cell=(136, 80), anchor=(68, 76))

CORE = {
    'root':  (None,    (68, 76), (68, 76 - 14)),
    'torso': ('root',  (65, 50), (65, 25)),
    'ctrl_bite': ('root', (10, 100), (10, 90)),
}
TENTACLES = {}
LIMBS = {
    'A': ('torso', 4, [(22, 48), (20, 56), (22, 64), (26, 72)]),
    'B': ('torso', 4, [(36, 56), (35, 62), (35, 67), (35, 72)]),
    'C': ('torso', 4, [(48, 50), (49, 58), (50, 66), (50, 75)]),
    'D': ('torso', 4, [(70, 52), (72, 58), (74, 64), (75, 70)]),
    'E': ('torso', 4, [(92, 52), (92, 58), (94, 64), (94, 71)]),
    'F': ('torso', 4, [(106, 52), (106, 58), (108, 65), (109, 72)]),
}
BODY_SEEDS = [(65, 40, 40, 15), (65, 22, 30, 8)]
RIGID_DISCS = []


def core_weights(x, y, smooth01, in_poly):
    return {'torso': 1.0}


def chain_base(parent, core):
    return {parent: 1.0} if parent != 'torso' else core


def mouth_close(verts):
    return {}
