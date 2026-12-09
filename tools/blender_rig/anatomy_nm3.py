"""Anatomy of NIGHTMARE III (main character, Nightmare branch, Stage III), faces LEFT.
Same layout as Level 2 (five two-bone legs, two horns round a central eye), so poses_nm3 reuses its helpers."""
NAME = 'Nm3'
BLEND = 'nm3.blend'
FACING = -1
SOURCE = 'assets/source/nm3_idle_game.png'
OUT = 'docs/blender_rig_nm3'
CELL = (157, 118)
PAD = (20, 30)
ANCHOR = (78, 114)         # game anchor (58, 84) + PAD
GAME = dict(sprites='assets/sprites/nm3', cell=(117, 88), anchor=(58, 84))

CORE = {
    'root':  (None,    (58, 84), (58, 70)),
    'torso': ('root',  (58, 56), (58, 36)),
    'ctrl_bite': ('root', (10, 100), (10, 90)),
}
TENTACLES = {
    'hornL': ('torso', 3, 2, [(48, 28), (46, 20), (42, 15), (38, 16), (38, 21)]),
    'hornR': ('torso', 5, 2, [(66, 28), (65, 20), (62, 13), (60, 9)]),
}
LIMBS = {
    'legUL': ('torso', 3, [(43, 39), (32, 28), (20, 42), (14, 66)]),
    'legUR': ('torso', 3, [(72, 33), (87, 21), (97, 38), (104, 56)]),
    'legLL': ('torso', 4, [(44, 54), (36, 52), (31, 66), (32, 81)]),
    'legLR': ('torso', 4, [(73, 46), (84, 41), (90, 55), (92, 80)]),
    'legC':  ('torso', 4, [(65, 55), (72, 60), (76, 66), (77, 72)]),
}
BODY_SEEDS = [(58, 45, 14, 12), (58, 34, 10, 5), (58, 55, 8, 4)]
RIGID_DISCS = [(57, 43, 9, 9, 'torso')]


def core_weights(x, y, smooth01, in_poly):
    return {'torso': 1.0}


def chain_base(parent, core):
    return {parent: 1.0} if parent != 'torso' else core


def mouth_close(verts):
    return {}
