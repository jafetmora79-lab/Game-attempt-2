"""Anatomy of Specimen 007 (assets/source/stage6_idle_approved.png, faces LEFT).

All points are pixel coordinates in the source PNG (x right, y down). This is the only
monster-specific file: the mesh, weights, rigid plates and rig are derived from it.
"""
SOURCE = 'assets/source/stage6_idle_approved.png'
OUT = 'docs/blender_rig_007'
CELL = (263, 169)          # source is 263x145; 24 px of headroom for the overhead strike
PAD = (0, 24)              # where the source sits inside the cell
ANCHOR = (131, 150)        # feet anchor in the cell (game anchor 131,126 + PAD)

# core bones: name -> (parent, head, tail)
CORE = {
    'root':     (None,    (131, 126), (131, 112)),
    'torso':    ('root',  (146, 76),  (134, 62)),
    'carapace': ('torso', (134, 48),  (128, 28)),
    'head':     ('torso', (130, 66),  (106, 66)),
    'jaw':      ('head',  (124, 82),  (100, 94)),
    'ctrl_bite': ('root', (50, 140),  (50, 130)),    # control only: slide 1 px = jaws fully shut
}

# curled organic chains: name -> (parent, bone count, depth, control points root->tip)
TENTACLES = {
    'tentA': ('torso', 9, 12, [(160, 44), (170, 30), (178, 20), (190, 17), (200, 23), (203, 31), (198, 38)]),
    'tentB': ('torso', 9, 6,  [(166, 58), (178, 48), (190, 45), (200, 52), (202, 62), (200, 72), (206, 76), (212, 73)]),
    'tentC': ('torso', 6, 3,  [(158, 52), (168, 44), (178, 39), (184, 41)]),
    'tentL': ('torso', 6, -3, [(101, 58), (96, 46), (89, 39), (82, 43), (81, 52)]),
    'tendD': ('torso', 7, 2,  [(150, 88), (156, 97), (153, 103), (145, 107), (143, 114)]),
    'tendE': ('torso', 7, -4, [(172, 94), (178, 93), (183, 89), (184, 82), (181, 76)]),
}

# armoured claw limbs: name -> (parent, depth, [root, knee, wrist, tip])
LIMBS = {
    'clawFA': ('head',  5,  [(99, 69),  (79, 60),  (69, 74),  (62, 105)]),
    'clawFB': ('head',  4,  [(104, 81), (90, 75),  (81, 90),  (84, 116)]),
    'clawC':  ('torso', 8,  [(146, 62), (134, 72), (141, 85), (123, 111)]),
    'clawRB': ('torso', 7,  [(152, 76), (162, 82), (170, 98), (160, 127)]),
    'clawRA': ('torso', 9,  [(166, 70), (185, 68), (196, 85), (201, 114)]),
}

# (cx, cy, rx, ry) ellipses that are definitely body; they seed the torso in segmentation
BODY_SEEDS = [(136, 62, 20, 16), (152, 66, 12, 14), (112, 64, 12, 10), (130, 44, 14, 6), (110, 88, 12, 5)]
# soft regions that blend the core bones
HEAD_REGION = (108, 74, 30, 26)
JAW_POLY = [(92, 84), (104, 90), (120, 84), (130, 86), (122, 102), (104, 108), (94, 104)]
CARAPACE_LINE = 52         # rigid bone plates above this row belong to the carapace

# 'jaws shut' shape: how far each tooth row travels, and the rows/columns it acts on (source px)
BITE = dict(upper_travel=3.5, lower_travel=7.0,
            upper=(58, 68, 75),        # fades in from y=58, full 68..75
            lower=(85, 112),           # full 85..112 (lower teeth and chin)
            front=90, hinge=(116, 132))  # nothing left of `front`; fades out toward the hinge
