"""Anatomy of THE SOVEREIGN, faces RIGHT (painted near front-on). Texture: frame 0 of the V191 idle strip.

Points are source PNG pixels. Hips, chest, crowned head, two clawed arms, two clawed legs, five side
tentacles (the small top-right curl rides on the right loop) and the hanging centre tendril.
"""
NAME = 'Sovereign'
BLEND = 'sovereign.blend'
FACING = 1
SOURCE = 'assets/source/sovereign_idle_game.png'
OUT = 'docs/blender_rig_sovereign'
CELL = (200, 170)          # source is the 170x150 game cell
PAD = (15, 10)
ANCHOR = (100, 152)        # game anchor (85, 142) + PAD
GAME = dict(sprites='assets/sprites/sovereign', cell=(170, 150), anchor=(85, 142))

CORE = {                   # parents listed before children
    'root':  (None,    (85, 142), (85, 130)),
    'torso': ('root',  (92, 98),  (92, 80)),        # hips
    'chest': ('torso', (92, 80),  (96, 60)),
    'neck':  ('chest', (96, 60),  (96, 50)),
    'head':  ('neck',  (96, 50),  (97, 28)),
    'ctrl_bite': ('root', (10, 142), (10, 132)),    # unused
}
TENTACLES = {              # name: (parent, bones, depth, points from root to tip); 'ten' = no weight smoothing
    'ten_tl': ('chest', 7, -4, [(65, 76), (57, 68), (47, 68), (35, 70), (31, 61), (36, 55), (46, 50), (51, 44),
                                (47, 39), (39, 39), (36, 43)]),
    'ten_ml': ('chest', 6, -5, [(61, 84), (52, 86), (47, 95), (39, 99), (29, 96), (26, 89), (30, 83), (36, 81),
                                (40, 83)]),
    'ten_bl': ('torso', 6, -4, [(68, 102), (56, 105), (47, 112), (47, 122), (43, 129), (35, 132), (30, 126),
                                (32, 122), (35, 121)]),
    'ten_r':  ('chest', 5, -4, [(115, 80), (124, 71), (133, 68), (142, 74), (146, 84), (142, 94), (133, 97),
                                (126, 93), (119, 84)]),
    'ten_rt': ('ten_r.03', 4, -3, [(138, 72), (143, 64), (138, 56), (130, 54), (124, 58), (124, 63)]),
    'ten_br': ('torso', 5, -4, [(107, 106), (116, 113), (124, 115), (132, 115), (136, 120), (134, 125),
                                (126, 128)]),
    'ten_mid': ('torso', 4, -2, [(93, 100), (91, 110), (87, 118), (86, 125), (87, 130)]),
}
FK_LIMBS = ('arm_l', 'arm_r')
FLAT_FEET = True
RIGID_SHANKS = ('leg_l', 'leg_r')
SPECK_MAX = 6
KEEP_PAINTED_HOLES = True
LIMBS = {                  # name: (parent, depth, [root, knee, ankle, tip])
    'leg_l': ('torso', 3, [(82, 97), (71, 112), (66, 128), (61, 139)]),
    'leg_r': ('torso', 3, [(101, 99), (106, 114), (108, 128), (114, 139)]),
    'arm_l': ('chest', 5, [(69, 67), (63, 81), (60, 91), (60, 102)]),
    'arm_r': ('chest', 5, [(110, 69), (116, 82), (119, 93), (120, 104)]),
}
BODY_SEEDS = [(92, 80, 8, 10), (97, 40, 7, 7), (97, 57, 5, 5), (80, 35, 3, 3), (112, 37, 3, 3), (92, 95, 4, 4),
              (65, 53, 3, 3), (112, 55, 3, 3), (78, 56, 3, 3)]
BODY_POLYS = [
    # crown, horns and shoulder spikes
    [(62, 48), (63, 30), (70, 27), (73, 19), (81, 16), (92, 16), (106, 16), (114, 25), (120, 33), (120, 50),
     (119, 63), (105, 64), (80, 64), (66, 62), (56, 59), (56, 47)],
]
PART_POLYS = [
    ('ten_tl', [(25, 30), (56, 30), (56, 60), (50, 62), (58, 68), (62, 73), (58, 77), (50, 76), (40, 76),
                (27, 73), (26, 58), (36, 49), (33, 45)]),
    ('ten_ml', [(21, 76), (50, 76), (58, 78), (57, 83), (53, 90), (52, 100), (47, 104), (27, 103), (21, 95)]),
    ('ten_bl', [(26, 104), (43, 104), (52, 101), (60, 100), (65, 105), (58, 110), (55, 114), (53, 125),
                (49, 134), (33, 135), (26, 128), (27, 117)]),
    ('ten_r', [(119, 74), (126, 66), (138, 68), (142, 70), (151, 78), (151, 97), (138, 101), (127, 100),
               (126, 87), (120, 83)]),
    ('ten_rt', [(119, 50), (148, 50), (148, 70), (142, 72), (136, 67), (128, 66), (120, 66)]),
    ('ten_br', [(111, 107), (122, 105), (142, 108), (142, 131), (123, 131), (122, 120), (116, 119), (111, 114)]),
    ('ten_mid', [(82, 112), (94, 110), (93, 124), (90, 132), (83, 132), (82, 122)]),
    ('ten_bl', [(50, 101), (67, 101), (67, 106), (58, 113), (50, 112)]),
    # the flood hands the arms a slab of torso: give it back, then cut the arms out exactly
    ('body', [(70, 62), (111, 64), (112, 78), (113, 90), (112, 98), (101, 99), (86, 100), (72, 98), (68, 101),
              (68, 90), (68, 83), (71, 74)]),
    ('arm_l', [(62, 64), (70, 65), (71, 74), (68, 83), (68, 92), (68, 100), (65, 104), (57, 104), (52, 98),
               (53, 89), (57, 84), (58, 74), (60, 67)]),
    ('arm_r', [(109, 65), (116, 67), (121, 78), (122, 86), (126, 93), (126, 105), (117, 107), (112, 100),
               (111, 92), (114, 84), (111, 76)]),
    # the lower tentacles' roots must stay joined to the body
    ('body', [(63, 99), (73, 98), (76, 104), (69, 108), (63, 106)]),
    ('body', [(103, 101), (111, 101), (113, 108), (106, 110)]),
]
CUT_FROM_BODY = ('arm_l', 'arm_r')    # a swung arm must not drag the torso with it
NO_UNDERLAP = ('ten_tl', 'ten_ml', 'ten_bl', 'ten_r', 'ten_rt', 'ten_br', 'ten_mid')
# parts that must keep their shape: (cx, cy, rx, ry, bone)
RIGID_DISCS = [
    (96, 33, 28, 18, 'head'),            # crown and horns
    (71, 40, 10, 12, 'head'),
    (114, 41, 8, 10, 'head'),
    (97, 57, 10, 8, 'chest'),            # core
    (62, 135, 15, 9, 'leg_l.blade'),     # claws
    (110, 135, 15, 9, 'leg_r.blade'),
]


def core_weights(x, y, smooth01, in_poly):
    head = smooth01((54 - y) / 8)
    neck = smooth01((62 - y) / 8) * (1 - head)
    chest = smooth01((96 - y) / 16) * (1 - head - neck)
    return {'torso': max(0.0, 1 - head - neck - chest), 'chest': chest, 'neck': neck, 'head': head}


def chain_base(parent, core):
    return {parent: 1.0}
