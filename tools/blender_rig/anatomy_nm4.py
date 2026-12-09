"""Anatomy of NIGHTMARE IV (main character, Stage IV), faces LEFT: a wide armoured spider, eye at the front."""
NAME = 'Nm4'
BLEND = 'nm4.blend'
FACING = -1
SOURCE = 'assets/source/nm4_idle_game.png'
OUT = 'docs/blender_rig_nm4'
CELL = (176, 111)
PAD = (20, 28)
ANCHOR = (88, 103)         # game anchor (68, 75) + PAD
GAME = dict(sprites='assets/sprites/nm4', cell=(136, 79), anchor=(68, 75))

CORE = {
    'root':  (None,    (68, 75), (68, 62)),
    'torso': ('root',  (68, 40), (68, 22)),
    'ctrl_bite': ('root', (10, 100), (10, 90)),
}
TENTACLES = {}
LIMBS = {
    'L1': ('torso', 3, [(38, 29), (35, 16), (22, 25), (12, 43)]),
    'L2': ('torso', 4, [(41, 38), (30, 36), (20, 48), (13, 68)]),
    'L3': ('torso', 4, [(48, 42), (40, 47), (37, 52), (36, 59)]),
    'L4': ('torso', 4, [(60, 42), (64, 50), (65, 58), (55, 64)]),
    'L5': ('torso', 4, [(79, 30), (83, 40), (86, 54), (87, 70)]),
    'L6': ('torso', 3, [(97, 32), (103, 28), (111, 40), (121, 55)]),
    'L7': ('torso', 4, [(96, 40), (104, 44), (110, 54), (112, 63)]),
}
BODY_SEEDS = [(68, 30, 22, 9), (50, 30, 8, 8), (84, 28, 10, 8), (70, 20, 18, 4)]
RIGID_DISCS = [(47, 31, 7, 7, 'torso')]


def core_weights(x, y, smooth01, in_poly):
    return {'torso': 1.0}


def chain_base(parent, core):
    return {parent: 1.0} if parent != 'torso' else core


def mouth_close(verts):
    return {}
