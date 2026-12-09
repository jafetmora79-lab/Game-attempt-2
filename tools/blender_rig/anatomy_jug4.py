"""Anatomy of Jug4 (Juggernaut branch), faces LEFT: armoured, low and heavy. Limbs are short planted legs."""
NAME = 'Jug4'
BLEND = 'jug4.blend'
FACING = -1
SOURCE = 'assets/source/jug4_idle_game.png'
OUT = 'docs/blender_rig_jug4'
CELL = (166, 108)
PAD = (20, 28)
ANCHOR = (83, 104)
GAME = dict(sprites='assets/sprites/jug4', cell=(126, 80), anchor=(63, 76))

CORE = {
    'root':  (None,    (63, 76), (63, 76 - 14)),
    'torso': ('root',  (58, 52), (58, 32)),
    'ctrl_bite': ('root', (10, 100), (10, 90)),
}
TENTACLES = {}
LIMBS = {
    'FL': ('torso', 4, [(36, 48), (26, 50), (20, 60), (20, 74)]),
    'LL': ('torso', 4, [(44, 56), (38, 60), (35, 66), (36, 74)]),
    'LR': ('torso', 4, [(86, 55), (94, 60), (101, 66), (97, 73)]),
    'FR': ('torso', 4, [(96, 46), (104, 42), (111, 54), (108, 71)]),
}
BODY_SEEDS = [(58, 45, 24, 14), (58, 28, 18, 8)]
RIGID_DISCS = [(47, 45, 8, 8, 'torso')]


def core_weights(x, y, smooth01, in_poly):
    return {'torso': 1.0}


def chain_base(parent, core):
    return {parent: 1.0} if parent != 'torso' else core


def mouth_close(verts):
    return {}
