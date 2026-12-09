"""Anatomy of Stage4 (Devourer branch, main character), faces LEFT."""
NAME = 'Stage4'
BLEND = 'stage4.blend'
FACING = -1
SOURCE = 'assets/source/stage4_idle_game.png'
OUT = 'docs/blender_rig_stage4'
CELL = (244, 144)
PAD = (20, 28)
ANCHOR = (135, 125)
GAME = dict(sprites='assets/sprites/stage4', cell=(204, 116), anchor=(115, 97))

CORE = {
    'root':  (None,    (115, 97), (115, 97 - 14)),
    'torso': ('root',  (115, 66), (115, 38)),
    'ctrl_bite': ('root', (10, 100), (10, 90)),
}
TENTACLES = {

}
LIMBS = {
    'A': ('torso', 4, [(98, 56), (88, 40), (78, 52), (72, 76)]),
    'B': ('torso', 4, [(100, 64), (92, 74), (84, 86), (79, 98)]),
    'E': ('torso', 4, [(130, 68), (135, 76), (138, 86), (138, 92)]),
    'F': ('torso', 4, [(142, 62), (148, 72), (150, 84), (147, 96)]),
    'G': ('torso', 4, [(146, 52), (152, 56), (156, 66), (158, 72)]),
}
BODY_SEEDS = [(115, 58, 26, 14), (115, 35, 20, 10)]
RIGID_DISCS = [(122, 62, 7, 7, 'torso')]


def core_weights(x, y, smooth01, in_poly):
    return {'torso': 1.0}


def chain_base(parent, core):
    return {parent: 1.0} if parent != 'torso' else core


def mouth_close(verts):
    return {}
