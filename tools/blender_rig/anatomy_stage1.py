"""Anatomy of Level 1 (STAGE I - SPECIMEN), faces LEFT. Texture = frame 0 of the in-game idle strip.
A round body round a central eye; four short legs below, one antenna on top and three arms. Everything that bends is a
tentacle chain (the stubs are too short for two-bone claws), the body is one rigid-ish torso. Points are source PNG pixels."""
NAME = 'Stage1'
BLEND = 'stage1.blend'
FACING = -1
SOURCE = 'assets/source/stage1_idle_game.png'
OUT = 'docs/blender_rig_stage1'
CELL = (154, 110)
PAD = (20, 28)
ANCHOR = (86, 91)          # game anchor (66, 63) + PAD
GAME = dict(sprites='assets/sprites/stage1', cell=(114, 82), anchor=(66, 63))

CORE = {
    'root':  (None,    (66, 63), (66, 52)),
    'torso': ('root',  (69, 50), (69, 36)),
    'ctrl_bite': ('root', (10, 80), (10, 72)),
}
TENTACLES = {
    'tA':  ('torso', 3, 2, [(70, 32), (70, 28), (72, 24), (75, 22)]),
    'tUL': ('torso', 3, 2, [(61, 37), (57, 34), (53, 32), (52, 31)]),
    'tML': ('torso', 4, 2, [(60, 42), (54, 43), (49, 45), (46, 49), (46, 51)]),
    'tR':  ('torso', 3, 2, [(79, 41), (84, 42), (87, 45), (87, 51)]),
    'gL1': ('torso', 2, 2, [(60, 52), (57, 57), (56, 62)]),
    'gL2': ('torso', 2, 2, [(64, 55), (62, 59), (61, 62)]),
    'gC':  ('torso', 2, 2, [(69, 56), (69, 60), (69, 64)]),
    'gR':  ('torso', 2, 2, [(75, 55), (79, 59), (82, 62)]),
}
LIMBS = {}
BODY_SEEDS = [(69, 45, 12, 11)]
RIGID_DISCS = [(70, 47, 6, 6, 'torso')]


def core_weights(x, y, smooth01, in_poly):
    return {'torso': 1.0}


def chain_base(parent, core):
    return {parent: 1.0} if parent != 'torso' else core


def mouth_close(verts):
    return {}
