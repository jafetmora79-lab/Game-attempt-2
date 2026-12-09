"""Anatomy of Stage5 (Devourer branch, main character), faces LEFT."""
NAME = 'Stage5'
BLEND = 'stage5.blend'
FACING = -1
SOURCE = 'assets/source/stage5_idle_game.png'
OUT = 'docs/blender_rig_stage5'
CELL = (279, 167)
PAD = (20, 28)
ANCHOR = (141, 147)
GAME = dict(sprites='assets/sprites/stage5', cell=(239, 139), anchor=(121, 119))

CORE = {
    'root':  (None,    (121, 119), (121, 119 - 14)),
    'torso': ('root',  (118, 78), (118, 50)),
    'ctrl_bite': ('root', (10, 100), (10, 90)),
}
TENTACLES = {
    'tA': ('torso', 3, 2, [(140, 52), (153, 46), (166, 48), (174, 56)]),
    'tB': ('torso', 2, 2, [(143, 58), (155, 56), (164, 58)]),
}
LIMBS = {
    'UL': ('torso', 4, [(98, 62), (86, 52), (76, 60), (73, 68)]),
    'ML': ('torso', 4, [(96, 74), (82, 72), (74, 84), (76, 106)]),
    'LL': ('torso', 4, [(102, 82), (93, 88), (90, 100), (91, 118)]),
    'C1': ('torso', 4, [(116, 86), (120, 92), (117, 100), (119, 109)]),
    'C2': ('torso', 4, [(130, 92), (133, 98), (128, 104), (129, 108)]),
    'R1': ('torso', 4, [(152, 80), (158, 88), (162, 98), (162, 114)]),
    'R2': ('torso', 4, [(142, 64), (152, 66), (162, 76), (172, 86)]),
}
BODY_SEEDS = [(118, 68, 28, 16), (112, 48, 16, 8)]
RIGID_DISCS = []


def core_weights(x, y, smooth01, in_poly):
    return {'torso': 1.0}


def chain_base(parent, core):
    return {parent: 1.0} if parent != 'torso' else core


def mouth_close(verts):
    return {}
