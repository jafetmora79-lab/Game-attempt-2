"""Anatomy of THE SPITTER, faces RIGHT. The texture is frame 0 of the V191 in-game idle strip.

Points are source PNG pixels. Four legs, a neck, a head and a lower jaw that is cut from the head
along the painted mouth line (welded only at the hinge). Bone plates, horns and the two chemical
sacs keep their shape.
"""
NAME = 'Spitter'
BLEND = 'spitter.blend'
FACING = 1
SOURCE = 'assets/source/spitter_idle_game.png'
OUT = 'docs/blender_rig_spitter'
CELL = (236, 200)          # source is the 220x188 game cell
PAD = (8, 6)
ANCHOR = (108, 160)        # game anchor (100, 154) + PAD
GAME = dict(sprites='assets/sprites/spitter', cell=(220, 188), anchor=(100, 154))

CORE = {                   # parents listed before children
    'root':  (None,    (100, 154), (100, 142)),
    'torso': ('root',  (80, 104),  (108, 104)),
    'rear':  ('torso', (72, 104),  (44, 112)),
    'neck':  ('torso', (112, 106), (134, 111)),
    'head':  ('neck',  (134, 111), (170, 120)),
    'jaw':   ('head',  (145, 123), (168, 135)),
    'ctrl_bite': ('root', (10, 150), (10, 140)),     # unused by the Spitter (the jaw is a real bone)
}
TENTACLES = {}
FLAT_FEET = True            # paws stay level on the ground instead of tilting with the shin
LIMBS = {                  # name: (parent, depth, [root, knee, wrist, tip])
    'hind':     ('rear',   4, [(49, 112), (39, 132), (34, 144), (35, 154)]),
    'fore':     ('torso',  4, [(95, 118), (95, 134), (100, 144), (105, 154)]),
    # far-side legs: behind the body
    'far_hind': ('rear',  -4, [(68, 119), (65, 134), (67, 144), (72, 152)]),
    'far_fore': ('torso', -4, [(113, 121), (119, 136), (126, 145), (134, 153)]),
}
BODY_SEEDS = [(72, 90, 12, 12), (103, 88, 8, 10), (120, 108, 8, 8), (148, 113, 10, 5), (157, 134, 6, 1),
              (50, 100, 4, 4), (86, 116, 5, 4)]
# armour on top of a leg root belongs to the body, not to the leg
BODY_POLYS = [
    [(40, 100), (49, 108), (59, 109), (58, 114), (52, 120), (47, 132), (43, 137), (39, 130), (36, 123), (31, 121), (31, 117), (35, 108)],  # haunch plate
    [(99, 104), (103, 115), (111, 116), (111, 121), (106, 124), (106, 131), (100, 128), (96, 129), (91, 137), (87, 127), (84, 120), (80, 115), (94, 114)],  # shoulder plate
]
# lower jaw: pixels inside move with the jaw; the skin is split from the head except behind the hinge
JAW_POLY = [(144, 123), (152, 124), (158, 130), (174, 130), (174, 143), (138, 143), (140, 129)]
JAW_HINGE_X = 145          # corners at or behind this x stay welded to the head
# parts that must keep their shape: (cx, cy, rx, ry, bone)
RIGID_DISCS = [
    (70.5, 99.5, 12, 12.5, 'torso'),     # lower sac
    (85, 87, 13, 13, 'torso'),           # upper sac
    (99, 66, 11, 9, 'torso'),            # front crest horn
    (73, 63, 10, 7, 'torso'),            # rear hook horn
    (119, 84, 10, 10, 'torso'),          # neck-side crest
    (96, 119, 12, 13, 'torso'),          # shoulder plate
    (44, 116, 11, 13, 'rear'),           # haunch plate
    (155, 115, 18, 11, 'head'),          # skull plate and eyes
    (136, 104, 10, 10, 'head'),          # brow plate behind the eyes
]


def core_weights(x, y, smooth01, in_poly):
    rear = 1 - smooth01((x - 50) / 18)            # haunch
    neck = smooth01((x - 108) / 14)               # shoulders -> neck
    head = smooth01((x - 128) / 12)
    return {'rear': rear, 'torso': max(0.0, 1 - rear - neck), 'neck': neck * (1 - head), 'head': neck * head}


def chain_base(parent, core):
    return core
