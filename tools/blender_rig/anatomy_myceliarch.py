"""Anatomy of ROTMAW (id myceliarch), faces RIGHT. The texture is frame 0 of the V191 in-game idle strip.

Points are source PNG pixels. Four stubby clawed feet (the two far ones dark), hips and a front section,
the big spotted cap, the flower mouth on its neck, the two small mushrooms on the back and the vine tuft.
"""
NAME = 'Rotmaw'
BLEND = 'myceliarch.blend'
FACING = 1
SOURCE = 'assets/source/myceliarch_idle_game.png'
OUT = 'docs/blender_rig_myceliarch'
CELL = (280, 170)          # source is the 260x150 game cell
PAD = (10, 10)
ANCHOR = (140, 148)        # game anchor (130, 138) + PAD
GAME = dict(sprites='assets/sprites/myceliarch', cell=(260, 150), anchor=(130, 138))

CORE = {                   # parents listed before children
    'root':  (None,    (130, 138), (130, 126)),
    'torso': ('root',  (102, 108), (120, 100)),      # hips
    'chest': ('torso', (125, 102), (150, 98)),
    'cap':   ('chest', (135, 78),  (140, 40)),       # big mushroom cap
    'neck':  ('chest', (150, 100), (166, 101)),
    'head':  ('neck',  (166, 101), (200, 102)),      # flower mouth
    'shroom_hi': ('torso', (84, 78), (73, 45)),
    'shroom_lo': ('torso', (82, 80), (59, 64)),
    'vine':  ('torso', (76, 90),   (62, 108)),       # hanging tuft at the rear
    'ctrl_bite': ('root', (10, 138), (10, 128)),     # unused
}
TENTACLES = {}
FLAT_FEET = True            # claws stay level on the ground
SPECK_MAX = 6
KEEP_PAINTED_HOLES = True
LIMBS = {                  # name: (parent, depth, [root, knee, ankle, tip])
    'leg_hn': ('torso',  4, [(98, 107), (92, 118), (100, 127), (114, 134)]),     # hind near
    'leg_hf': ('torso', -5, [(80, 108), (74, 117), (71, 126), (61, 132)]),       # hind far
    'leg_ff': ('chest', -4, [(141, 107), (149, 117), (146, 126), (160, 133)]),   # front far
    'leg_fn': ('chest',  4, [(171, 108), (180, 117), (183, 127), (202, 134)]),   # front near
}
BODY_SEEDS = [(135, 55, 22, 14), (128, 90, 10, 10), (182, 101, 10, 8), (95, 92, 6, 6), (73, 46, 6, 4),
              (60, 64, 4, 4), (150, 82, 6, 5), (112, 100, 6, 6), (63, 100, 3, 4)]
FLOWER = [(156, 99), (160, 90), (170, 83), (182, 81), (192, 85), (200, 91), (208, 96), (209, 112), (200, 118),
          (190, 121), (178, 120), (167, 116), (158, 108)]
BODY_POLYS = [
    FLOWER,
    [(88, 62), (88, 48), (104, 36), (124, 22), (140, 22), (160, 30), (176, 46), (192, 70), (190, 78),
     (160, 78), (130, 64), (104, 58)],               # big cap
]
# parts that must keep their shape: (cx, cy, rx, ry, bone)
RIGID_DISCS = [
    (183, 101, 25, 20, 'head'),      # flower mouth
    (124, 46, 28, 17, 'cap'),
    (146, 48, 30, 22, 'cap'),
    (170, 62, 22, 14, 'cap'),
    (73, 46, 14, 10, 'shroom_hi'),
    (60, 65, 12, 10, 'shroom_lo'),
    (95, 92, 12, 11, 'torso'),       # glowing eyes
    (102, 132, 23, 10, 'leg_hn.blade'),   # paws
    (69, 131, 15, 9, 'leg_hf.blade'),
    (149, 131, 19, 10, 'leg_ff.blade'),
    (191, 131, 22, 10, 'leg_fn.blade'),
]


def core_weights(x, y, smooth01, in_poly):
    # rear growths, each faded in from where it leaves the back
    lo = smooth01((76 - x) / 10) * smooth01((y - 51) / 6) * smooth01((86 - y) / 8)
    hi = smooth01((92 - x) / 8) * smooth01((74 - y) / 12) * (1 - lo)
    vine = smooth01((74 - x) / 8) * smooth01((y - 86) / 10) * smooth01((117 - y) / 6)
    # cap: everything above the gills; its front rim hangs lower than its back
    rim = 66 + 18 * smooth01((x - 140) / 30)
    cap = smooth01((x - 86) / 8) * smooth01((rim - y) / 10) * (1 - hi) * (1 - lo)
    # flower mouth and the short neck behind it
    d = ((x - 183) / 27) ** 2 + ((y - 101) / 21) ** 2
    head = smooth01((1.5 - d) / 0.5) * (1 - cap)
    neck = smooth01((x - 146) / 14) * smooth01((y - 78) / 8) * smooth01((122 - y) / 8) * (1 - cap) * (1 - head)
    rest = max(0.0, 1 - lo - hi - vine - cap - head - neck)
    front = smooth01((x - 108) / 30)
    return {'torso': rest * (1 - front), 'chest': rest * front, 'cap': cap, 'head': head, 'neck': neck,
            'shroom_hi': hi, 'shroom_lo': lo, 'vine': vine}


def body_depth(x, y):
    """draw order inside the body: the flower passes over the front foot, the cap over the flower."""
    if y < 66 + 14 * (x > 150) and x > 86:
        return 7.0
    if ((x - 183) / 27) ** 2 + ((y - 101) / 21) ** 2 <= 1:
        return 6.0
    return 0.0


def chain_base(parent, core):
    return {parent: 1.0}
