"""Anatomy of NIGHTMARE VI (main character, Stage VI), faces LEFT: a winged hunter. Wings are tentacle
chains from the shoulders (they bend a little, never stretch); five legs are planted two-bone limbs."""
NAME = 'Nm6'
BLEND = 'nm6.blend'
FACING = -1
SOURCE = 'assets/source/nm6_idle_game.png'
OUT = 'docs/blender_rig_nm6'
CELL = (315, 183)
PAD = (20, 30)
ANCHOR = (157, 155)        # game anchor (137, 125) + PAD
GAME = dict(sprites='assets/sprites/nm6', cell=(275, 143), anchor=(137, 125))

CORE = {
    'root':  (None,    (137, 125), (137, 110)),
    'torso': ('root',  (120, 80), (120, 60)),
    'ctrl_bite': ('root', (10, 100), (10, 90)),
}
TENTACLES = {
    'wL': ('torso', 4, 3, [(96, 54), (80, 56), (62, 68), (48, 88), (41, 100)]),
    'wR': ('torso', 5, 3, [(140, 55), (165, 52), (200, 62), (225, 85), (235, 108)]),
}
LIMBS = {
    'FL1': ('torso', 4, [(97, 88), (75, 90), (55, 105), (43, 118)]),
    'FL2': ('torso', 4, [(85, 95), (72, 98), (64, 106), (62, 114)]),
    'ML':  ('torso', 4, [(128, 92), (118, 98), (108, 106), (101, 113)]),
    'HL':  ('torso', 4, [(146, 88), (150, 98), (146, 108), (140, 118)]),
    'HR2': ('torso', 4, [(158, 90), (172, 96), (185, 106), (192, 114)]),
}
BODY_SEEDS = [(120, 78, 22, 14), (100, 68, 10, 10), (118, 58, 14, 6), (135, 80, 12, 10)]
RIGID_DISCS = []


def core_weights(x, y, smooth01, in_poly):
    return {'torso': 1.0}


def chain_base(parent, core):
    return {parent: 1.0} if parent != 'torso' else core


def mouth_close(verts):
    return {}
