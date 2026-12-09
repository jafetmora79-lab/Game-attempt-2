"""Anatomy of THE VESPER, faces RIGHT. The texture is frame 0 of the V191 in-game idle strip.

Points are source PNG pixels. Two legs, two blade arms, the wing (with its tail curl riding on it),
the small rear hook limb, a neck and a head. Blades, the wing sail and the armour keep their shape.
"""
NAME = 'Vesper'
BLEND = 'vesper.blend'
FACING = 1
SOURCE = 'assets/source/vesper_idle_game.png'
OUT = 'docs/blender_rig_vesper'
CELL = (214, 166)          # source is the 190x146 game cell
PAD = (12, 14)
ANCHOR = (96, 147)         # game anchor (84, 133) + PAD
GAME = dict(sprites='assets/sprites/vesper', cell=(190, 146), anchor=(84, 133))

CORE = {                   # parents listed before children
    'root':  (None,    (84, 133), (84, 121)),
    'torso': ('root',  (84, 86),  (102, 66)),
    'neck':  ('torso', (110, 62), (125, 57)),
    'head':  ('neck',  (125, 57), (152, 68)),
    'ctrl_bite': ('root', (4, 133), (4, 123)),       # unused by the Vesper
}
TENTACLES = {}
FLAT_FEET = True            # claws stay level on the ground
FK_LIMBS = ('wing', 'tail', 'spur', 'arm_n', 'arm_f')
LIMBS = {                  # name: (parent, depth, [root, joint, joint, tip]); the tail rides on the wing
    'wing':  ('torso',      -2, [(88, 66), (68, 42), (59, 22), (18, 68)]),
    'tail':  ('wing.mid',   -5, [(42, 25), (29, 20), (16, 22), (21, 32)]),
    'spur':  ('torso',      -3, [(66, 84), (56, 87), (47, 96), (46, 111)]),
    'arm_n': ('torso',       4, [(106, 89), (121, 89), (130, 88), (138, 129)]),   # inner blade
    'arm_f': ('torso',       2, [(134, 83), (147, 85), (156, 90), (158, 126)]),   # leading blade
    'leg_n': ('torso',       3, [(78, 87), (75, 103), (60, 117), (62, 129)]),
    'leg_f': ('torso',      -4, [(93, 89), (104, 102), (96, 113), (111, 126)]),
}
BODY_SEEDS = [(96, 72, 9, 9), (84, 78, 8, 7), (103, 48, 6, 6), (134, 58, 8, 6), (50, 76, 5, 4)]
BODY_POLYS = [
    # head, so the blades below and the crest never claim it
    [(112, 46), (126, 42), (140, 44), (150, 55), (157, 64), (155, 72), (146, 74), (130, 70), (116, 68)],
    # knob of tubing behind the hip
    [(39, 70), (54, 70), (60, 74), (60, 82), (46, 83), (39, 78)],
]
# the wing's leading edge sits right under the tail curl and must not leave with it
PART_POLYS = [('wing', [(13, 36), (23, 35), (28, 31), (40, 25), (50, 22), (50, 46), (13, 46)])]
# parts that must keep their shape: (cx, cy, rx, ry, bone)
RIGID_DISCS = [
    (138, 57, 17, 12, 'head'),       # skull, eye and teeth
    (108, 68, 9, 12, 'torso'),       # chest plate
    (114, 40, 13, 9, 'torso'),       # back plate
]


def core_weights(x, y, smooth01, in_poly):
    high = smooth01((80 - y) / 8)    # the blade arms hang below the head and stay on the torso
    neck = smooth01((x - 108) / 12) * high
    head = smooth01((x - 120) / 10)
    return {'torso': 1 - neck, 'neck': neck * (1 - head), 'head': neck * head}


def chain_base(parent, core):
    return core if parent == 'torso' else {parent: 1.0}
