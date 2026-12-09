"""Anatomy of Stage3 (Devourer branch, main character), faces LEFT."""
NAME = 'Stage3'
BLEND = 'stage3.blend'
FACING = -1
SOURCE = 'assets/source/stage3_idle_game.png'
OUT = 'docs/blender_rig_stage3'
CELL = (239, 160)
PAD = (20, 28)
ANCHOR = (133, 141)
GAME = dict(sprites='assets/sprites/stage3', cell=(199, 132), anchor=(113, 113))

CORE = {
    'root':  (None,    (113, 113), (113, 113 - 14)),
    'torso': ('root',  (108, 78), (108, 52)),
    'ctrl_bite': ('root', (10, 100), (10, 90)),
}
TENTACLES = {
    'tTL': ('torso', 4, 2, [(95, 58), (82, 50), (70, 52), (66, 60), (69, 68)]),
    'tTR': ('torso', 4, 2, [(115, 54), (125, 43), (135, 39), (144, 41), (147, 47)]),
    'tMR': ('torso', 7, 2, [(122, 66), (136, 60), (148, 63), (151, 73), (144, 82), (134, 89), (136, 100), (156, 102)]),
    'tS': ('torso', 3, 2, [(121, 72), (130, 75), (133, 81), (126, 83)]),
}
LIMBS = {
    'Lup': ('torso', 4, [(95, 68), (82, 70), (72, 82), (69, 98)]),
    'Llow': ('torso', 4, [(94, 78), (88, 86), (84, 98), (87, 114)]),
    'C1': ('torso', 4, [(112, 82), (112, 89), (113, 95), (111, 100)]),
    'Rl': ('torso', 4, [(121, 80), (125, 90), (128, 98), (123, 108)]),
}
BODY_SEEDS = [(108, 66, 18, 14), (105, 45, 10, 8)]
RIGID_DISCS = [(110, 73, 8, 8, 'torso')]


def core_weights(x, y, smooth01, in_poly):
    return {'torso': 1.0}


def chain_base(parent, core):
    return {parent: 1.0} if parent != 'torso' else core


def mouth_close(verts):
    return {}
