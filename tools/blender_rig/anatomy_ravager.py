"""Anatomy of THE RAVAGER, faces RIGHT. The texture is frame 0 of the V191 in-game idle strip.

Points are source PNG pixels. Four long clawed legs (the two far ones dark), hips and a separate chest,
the mane of back spines, neck, skull, a lower jaw that can shut or gape, and the curled spiked tail.
"""
NAME = 'Ravager'
BLEND = 'ravager.blend'
FACING = 1
SOURCE = 'assets/source/ravager_idle_game.png'
OUT = 'docs/blender_rig_ravager'
CELL = (340, 210)          # source is the 320x190 game cell
PAD = (10, 10)
ANCHOR = (170, 188)        # game anchor (160, 178) + PAD
GAME = dict(sprites='assets/sprites/ravager', cell=(320, 190), anchor=(160, 178))

CORE = {                   # parents listed before children
    'root':  (None,    (160, 178), (160, 166)),
    'torso': ('root',  (138, 114), (155, 108)),      # hips
    'chest': ('torso', (152, 108), (180, 102)),
    'mane':  ('chest', (172, 96),  (158, 72)),       # back spines
    'neck':  ('chest', (188, 100), (204, 103)),
    'head':  ('neck',  (204, 103), (240, 110)),
    'jaw':   ('head',  (212, 113), (236, 139)),
    'ctrl_bite': ('root', (10, 178), (10, 168)),     # unused: the jaw is a real bone
}
TENTACLES = {              # name: (parent, bones, depth, points from root to tip); 'ten' = no weight smoothing
    'ten_tail': ('torso', 7, -2, [(126, 117), (112, 123), (96, 123), (83, 114), (78, 100), (84, 87), (97, 77),
                                  (113, 75), (126, 79), (135, 83)]),
}
FLAT_FEET = True            # claws stay level on the ground
NO_UNDERLAP = ('ten_tail',)  # a hidden strip of tail showed as a dark line when the hind leg moved
SPECK_MAX = 6               # loose crumbs of claw or tail up to this size are dropped
KEEP_PAINTED_HOLES = True   # the painting has 1-2 px see-through gaps; the clean-up must not fill them
RIGID_SHANKS = ('leg_hn', 'leg_fn', 'leg_hf', 'leg_ff')
LIMBS = {                  # name: (parent, depth, [root, knee, ankle, tip])
    'leg_hn': ('torso',  4, [(131, 117), (125, 142), (102, 159), (101, 175)]),   # hind near
    'leg_fn': ('chest',  5, [(172, 106), (155, 127), (186, 154), (197, 174)]),   # front near
    'leg_hf': ('torso', -5, [(160, 134), (144, 148), (155, 162), (168, 172)]),   # hind far
    'leg_ff': ('chest', -4, [(186, 118), (198, 138), (225, 155), (236, 173)]),   # front far
}
BODY_SEEDS = [(150, 105, 6, 6), (172, 85, 9, 7), (193, 108, 5, 5), (222, 98, 6, 3), (135, 106, 3, 3),
              (160, 66, 2, 2), (180, 64, 2, 2), (207, 78, 1, 3), (231, 140, 1, 1)]
BODY_POLYS = [
    # skull, crest horns and both jaws, so the front far leg never claims them
    [(188, 92), (200, 64), (212, 70), (229, 84), (249, 110), (246, 124), (240, 128), (242, 132), (234, 146),
     (227, 144), (212, 128), (204, 122), (192, 110)],
]
# the tail's bone-coloured spikes (the tentacle flood stops at bone colour)
PART_POLYS = [('ten_tail', [(66, 66), (136, 66), (139, 88), (112, 90), (92, 92), (91, 106), (104, 108),
                            (118, 111), (119, 132), (116, 136), (66, 136)])]
JAW_POLY = [(206, 114), (211, 115), (216, 122), (224, 128), (232, 130), (238, 126), (243, 129), (240, 138),
            (234, 147), (227, 145), (214, 131), (206, 122)]
JAW_HINGE_X = 211
# parts that must keep their shape: (cx, cy, rx, ry, bone)
RIGID_DISCS = [
    (227, 106, 22, 14, 'head'),      # skull, eye and upper teeth
    (211, 84, 14, 20, 'head'),       # crest horns
    (174, 104, 13, 12, 'chest'),     # shoulder boss
    (178, 66, 16, 10, 'mane'),       # top spines
    (156, 66, 16, 8, 'mane'),
    (150, 76, 14, 7, 'mane'),
    (131, 124, 11, 13, 'leg_hn.upper'),  # haunch
    (101, 167, 22, 11, 'leg_hn.blade'),  # paws
    (195, 165, 20, 12, 'leg_fn.blade'),
    (233, 165, 19, 12, 'leg_ff.blade'),
    (161, 167, 12, 8, 'leg_hf.blade'),
]


def core_weights(x, y, smooth01, in_poly):
    neck = smooth01((x - 185) / 12)
    head = smooth01((x - 199) / 10)
    mane = smooth01((96 - y) / 12) * smooth01((x - 138) / 8)
    front = smooth01((x - 142) / 16)
    body = (1 - neck) * (1 - mane)
    return {'torso': body * (1 - front), 'chest': body * front, 'mane': (1 - neck) * mane,
            'neck': neck * (1 - head), 'head': neck * head}


def chain_base(parent, core):
    return {parent: 1.0}
