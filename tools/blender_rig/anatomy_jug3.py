"""Anatomy of Jug3 (Juggernaut branch), faces LEFT: armoured, low and heavy. Limbs are short planted legs."""
NAME = 'Jug3'
BLEND = 'jug3.blend'
FACING = -1
SOURCE = 'assets/source/jug3_idle_game.png'
OUT = 'docs/blender_rig_jug3'
CELL = (160, 113)
PAD = (20, 28)
ANCHOR = (80, 109)
GAME = dict(sprites='assets/sprites/jug3', cell=(120, 85), anchor=(60, 81))

CORE = {
    'root':  (None,    (60, 81), (60, 81 - 14)),
    'torso': ('root',  (55, 56), (55, 36)),
    'ctrl_bite': ('root', (10, 100), (10, 90)),
}
TENTACLES = {}
LIMBS = {
    'FL': ('torso', 4, [(30, 48), (19, 46), (14, 58), (18, 76)]),
    'FR': ('torso', 4, [(76, 42), (90, 36), (103, 52), (98, 76)]),
    'LL': ('torso', 4, [(42, 57), (36, 62), (32, 70), (33, 79)]),
    'LC': ('torso', 4, [(63, 58), (66, 66), (68, 74), (66, 80)]),
    'LR': ('torso', 4, [(70, 58), (78, 60), (86, 64), (88, 72)]),
}
BODY_SEEDS = [(55, 46, 20, 16), (55, 28, 16, 8)]
RIGID_DISCS = [(52, 49, 9, 9, 'torso')]


def core_weights(x, y, smooth01, in_poly):
    return {'torso': 1.0}


def chain_base(parent, core):
    return {parent: 1.0} if parent != 'torso' else core


def mouth_close(verts):
    return {}
