"""Anatomy of THE BUTCHER, faces RIGHT. The texture is frame 0 of the V191 in-game idle strip.

Points are source PNG pixels. Two legs, two cleaver arms (shoulder, elbow, wrist), a neck, a head
and a lower jaw cut along the painted mouth. Cleavers, forearms and bone plates keep their shape.
"""
NAME = 'Butcher'
BLEND = 'butcher.blend'
FACING = 1
SOURCE = 'assets/source/butcher_idle_game.png'
OUT = 'docs/blender_rig_butcher'
CELL = (279, 206)          # source is the 263x194 game cell
PAD = (8, 6)
ANCHOR = (136, 186)        # game anchor (128, 180) + PAD; the painted claws reach 8 px below it
GAME = dict(sprites='assets/sprites/butcher', cell=(263, 194), anchor=(128, 180))

CORE = {                   # parents listed before children
    'root':  (None,    (128, 180), (128, 168)),
    'torso': ('root',  (118, 150), (128, 118)),
    'chest': ('torso', (117, 143), (127, 116)),     # upper back: bends and twists over the hips
    'neck':  ('chest', (142, 124), (156, 127)),
    'head':  ('neck',  (156, 127), (178, 136)),
    'jaw':   ('head',  (160, 143), (180, 148)),
    'ctrl_bite': ('root', (10, 180), (10, 170)),     # unused by the Butcher (the jaw is a real bone)
}
TENTACLES = {}
FLAT_FEET = True            # claws stay level on the ground
FK_LIMBS = ('arm_r', 'arm_f')
LIMBS = {                  # name: (parent, depth, [root, knee/elbow, wrist, tip])
    'arm_r': ('chest',  3, [(96, 126), (75, 137), (58, 149), (32, 186)]),     # trailing cleaver (near side)
    'arm_f': ('chest', -3, [(163, 143), (188, 155), (203, 164), (221, 185)]), # leading cleaver (far side)
    'leg_n': ('torso',  4, [(106, 146), (91, 162), (89, 175), (90, 186)]),
    'leg_f': ('torso', -4, [(130, 150), (131, 165), (143, 175), (146, 186)]),
}
BODY_SEEDS = [(122, 128, 18, 20), (168, 128, 9, 8), (150, 103, 5, 5), (112, 106, 6, 6), (150, 118, 6, 6)]
# the shoulder plate and the face sit on top of the arm roots
BODY_POLYS = [
    [(79, 113), (88, 108), (100, 104), (104, 96), (117, 93), (131, 95), (122, 112), (120, 130), (112, 118), (103, 119), (97, 129), (91, 118), (85, 114)],
    [(150, 108), (176, 104), (181, 118), (184, 130), (182, 140), (182, 148), (174, 149), (166, 147), (157, 142), (150, 130)],
]
JAW_POLY = [(157, 142), (167, 142), (175, 145), (182, 146), (180, 149), (166, 149), (158, 148)]
JAW_HINGE_X = 160          # corners at or behind this x stay welded to the head
# parts that must keep their shape: (cx, cy, rx, ry, bone)
RIGID_DISCS = [
    (112, 107, 13, 16, 'chest'),     # middle back plate
    (93, 114, 13, 9, 'chest'),       # rear shoulder plate
    (151, 102, 13, 14, 'chest'),     # crest plate
    (168, 119, 14, 10, 'head'),      # brow plate
    (170, 132, 11, 8, 'head'),       # eye and upper face
]


def core_weights(x, y, smooth01, in_poly):
    neck = smooth01((x - 136) / 14)
    head = smooth01((x - 150) / 10)
    chest = smooth01((154 - y) / 22)
    return {'torso': (1 - neck) * (1 - chest), 'chest': (1 - neck) * chest, 'neck': neck * (1 - head), 'head': neck * head}


def chain_base(parent, core):
    return core
