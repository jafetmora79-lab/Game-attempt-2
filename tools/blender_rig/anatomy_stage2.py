"""Anatomy of the main character's LEVEL 2 form (STAGE II - ADAPTATION), faces LEFT.
Texture = frame 0 of the in-game idle strip. Six legs and two horns round a central eye.
Points are source PNG pixels. Legs are two-bone planted limbs (IK); the horns are short tentacles."""
NAME = 'Stage2'
BLEND = 'stage2.blend'
FACING = -1
SOURCE = 'assets/source/stage2_idle_game.png'
OUT = 'docs/blender_rig_stage2'
CELL = (185, 122)
PAD = (15, 24)
ANCHOR = (105, 103)        # game anchor (90, 79) + PAD
GAME = dict(sprites='assets/sprites/stage2', cell=(155, 98), anchor=(90, 79))

CORE = {
    'root':  (None,    (90, 79), (90, 66)),
    'torso': ('root',  (93, 60), (93, 40)),
    'ctrl_bite': ('root', (10, 100), (10, 90)),
}
TENTACLES = {
    'hornL': ('torso', 3, 2, [(88, 38), (87, 33), (85, 29)]),
    'hornR': ('torso', 5, 2, [(95, 38), (98, 33), (99, 29), (97, 26), (93, 25)]),
}
LIMBS = {
    'legUL': ('torso', 3, [(77, 44), (69, 40), (62, 48), (61, 58)]),
    'legUR': ('torso', 3, [(109, 44), (116, 40), (121, 48), (121, 59)]),
    'legLL': ('torso', 4, [(80, 57), (70, 57), (67, 66), (68, 77)]),
    'legLR': ('torso', 4, [(109, 57), (114, 58), (116, 64), (117, 76)]),
    'legC':  ('torso', 4, [(89, 62), (88, 66), (87, 72), (90, 79)]),
}
BODY_SEEDS = [(93, 50, 13, 11), (93, 42, 10, 5), (93, 58, 9, 4)]
RIGID_DISCS = [(94, 51, 7, 7, 'torso')]


def core_weights(x, y, smooth01, in_poly):
    return {'torso': 1.0}


def chain_base(parent, core):
    return {parent: 1.0} if parent != 'torso' else core


def mouth_close(verts):
    return {}
