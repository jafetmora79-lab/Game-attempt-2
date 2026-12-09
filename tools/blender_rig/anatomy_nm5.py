"""Anatomy of NIGHTMARE V (main character, Stage V), faces LEFT: a low, spiny hunter with a fan of limbs.
The thin spines at the back right are short tentacles; the dense fan of right legs is grouped into two limbs."""
NAME = 'Nm5'
BLEND = 'nm5.blend'
FACING = -1
SOURCE = 'assets/source/nm5_idle_game.png'
OUT = 'docs/blender_rig_nm5'
CELL = (183, 100)
PAD = (20, 28)
ANCHOR = (91, 96)          # game anchor (71, 68) + PAD
GAME = dict(sprites='assets/sprites/nm5', cell=(143, 72), anchor=(71, 68))

CORE = {
    'root':  (None,    (71, 68), (71, 56)),
    'torso': ('root',  (70, 38), (70, 20)),
    'ctrl_bite': ('root', (10, 100), (10, 90)),
}
TENTACLES = {
    'tA': ('torso', 5, 2, [(92, 24), (105, 22), (118, 24), (128, 28)]),
    'tB': ('torso', 4, 2, [(86, 16), (98, 11), (110, 11), (118, 13)]),
}
LIMBS = {
    'UL': ('torso', 3, [(38, 21), (27, 22), (17, 31), (11, 40)]),
    'LL': ('torso', 4, [(40, 40), (31, 39), (21, 48), (13, 62)]),
    'C1': ('torso', 4, [(47, 43), (46, 49), (45, 54), (44, 58)]),
    'C2': ('torso', 4, [(54, 43), (54, 48), (53, 52), (52, 56)]),
    'C3': ('torso', 4, [(69, 42), (66, 48), (66, 54), (71, 58)]),
    'R1': ('torso', 4, [(80, 30), (85, 42), (88, 55), (89, 66)]),
    'R2': ('torso', 4, [(88, 36), (100, 40), (110, 49), (118, 58)]),
}
BODY_SEEDS = [(65, 30, 24, 9), (46, 30, 8, 8), (62, 20, 8, 4), (78, 24, 8, 6)]
RIGID_DISCS = [(46, 32, 6, 6, 'torso')]


def core_weights(x, y, smooth01, in_poly):
    return {'torso': 1.0}


def chain_base(parent, core):
    return {parent: 1.0} if parent != 'torso' else core


def mouth_close(verts):
    return {}
