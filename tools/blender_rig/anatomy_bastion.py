"""Anatomy of THE BASTION, faces RIGHT. The texture is frame 0 of the V191 in-game idle strip.

Points are source PNG pixels. Four short armoured legs (the two far ones small and dark), a neck, the
horned head with its horns, and the rear shell plates on their own bone so the armour can heave.
"""
NAME = 'Bastion'
BLEND = 'bastion.blend'
FACING = 1
SOURCE = 'assets/source/bastion_idle_game.png'
OUT = 'docs/blender_rig_bastion'
CELL = (300, 206)          # source is the 280x190 game cell
PAD = (10, 10)
ANCHOR = (150, 188)        # game anchor (140, 178) + PAD
GAME = dict(sprites='assets/sprites/bastion', cell=(280, 190), anchor=(140, 178))

CORE = {                   # parents listed before children
    'root':  (None,    (140, 178), (140, 166)),
    'torso': ('root',  (110, 135), (140, 112)),
    'hump':  ('torso', (98, 108),  (62, 112)),       # rear shell plates
    'neck':  ('torso', (148, 122), (164, 130)),
    'head':  ('neck',  (164, 130), (198, 138)),
    'ctrl_bite': ('root', (6, 178), (6, 168)),       # unused by the Bastion
}
TENTACLES = {}
FLAT_FEET = True            # claws stay level on the ground
CUT_FROM_BODY = ('leg_ff',)  # the front far leg passes behind the head, so a raised head does not drag it
LIMBS = {                  # name: (parent, depth, [root, knee, ankle, tip])
    'leg_rn': ('torso',  4, [(77, 134), (80, 153), (69, 164), (68, 175)]),      # rear near
    'leg_mn': ('torso',  5, [(122, 134), (131, 155), (140, 165), (143, 175)]),  # middle near
    'leg_rf': ('torso', -5, [(106, 140), (100, 152), (103, 161), (102, 170)]),  # rear far
    'leg_ff': ('torso', -3, [(196, 143), (202, 153), (198, 164), (204, 175)]),  # front far
}
BODY_SEEDS = [(112, 100, 22, 14), (80, 100, 10, 10), (145, 95, 10, 8), (168, 125, 8, 8), (108, 130, 5, 6)]
BODY_POLYS = [
    # head, mandibles and both horns, so the front far leg never claims them
    [(150, 104), (176, 98), (186, 112), (190, 100), (176, 78), (200, 80), (212, 92), (208, 102), (213, 105),
     (211, 102), (222, 102), (232, 120), (232, 140), (221, 153), (213, 150), (210, 142), (192, 143), (186, 150), (180, 158),
     (176, 167), (164, 166), (152, 150)],
]
# parts that must keep their shape: (cx, cy, rx, ry, bone)
RIGID_DISCS = [
    (203, 114, 28, 36, 'head'),      # both horns
    (168, 138, 18, 15, 'head'),      # eye, face and mandibles
    (108, 97, 24, 18, 'torso'),      # main back plate
    (138, 86, 22, 22, 'torso'),      # dorsal blade
    (73, 106, 18, 18, 'hump'),       # rear plates
    (128, 140, 19, 15, 'leg_mn.upper'),   # shoulder armour of the two near legs
    (73, 139, 19, 14, 'leg_rn.upper'),
    (138, 171, 24, 9, 'leg_mn.blade'),    # paws
    (68, 171, 19, 9, 'leg_rn.blade'),
    (202, 171, 18, 8, 'leg_ff.blade'),
    (102, 167, 12, 6, 'leg_rf.blade'),
]


def core_weights(x, y, smooth01, in_poly):
    hump = smooth01((92 - x) / 16) * smooth01((128 - y) / 8)
    neck = smooth01((x - 142) / 14)
    head = smooth01((x - 156) / 12)
    return {'hump': hump, 'torso': (1 - hump) * (1 - neck), 'neck': neck * (1 - head), 'head': neck * head}


def chain_base(parent, core):
    return {'torso': 1.0}      # a leg under the head stays with the body, not the head
