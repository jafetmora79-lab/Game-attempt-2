"""Anatomy of THE LEECH, faces RIGHT. The texture is frame 0 of the in-game idle strip (recoloured
in v141); assets/source/leech_idle_approved.png is the older pink art and is not used.

Points are source PNG pixels. Owner rule: the body segments never stretch or squeeze, so the
spine only bends; each segment follows one bone and blends only across its crease.
"""
NAME = 'Leech'
BLEND = 'leech.blend'
FACING = 1
SOURCE = 'assets/source/leech_idle_game.png'
OUT = 'docs/blender_rig_leech'
CELL = (220, 128)          # source is 200x104; room for rearing up and lunging
PAD = (8, 24)
ANCHOR = (90, 120)         # game anchor (82, 96) + PAD
GAME = dict(sprites='assets/sprites/leech', cell=(200, 104), anchor=(82, 96))

CORE = {                   # parents listed before children
    'root':  (None,    (82, 96),  (82, 84)),
    'torso': ('root',  (68, 60),  (85, 58)),
    'rear':  ('torso', (66, 60),  (49, 63)),
    'tail':  ('rear',  (47, 64),  (27, 72)),
    'fore':  ('torso', (85, 58),  (101, 59)),
    'neck':  ('fore',  (101, 59), (113, 60)),
    'head':  ('neck',  (113, 60), (140, 61)),
    'ctrl_bite': ('root', (10, 100), (10, 90)),     # control only: slide 1 px = mouth fully closed
}
TENTACLES = {}
LIMBS = {                  # name: (parent, depth, [root, knee, wrist, tip])
    'leg1': ('rear',  4, [(40, 70), (31, 75), (26, 83), (22, 94)]),
    'leg2': ('rear',  4, [(61, 68), (53, 74), (49, 83), (50, 95)]),
    'leg3': ('torso', 4, [(82, 67), (74, 73), (71, 83), (73, 95)]),
    'leg4': ('fore',  4, [(97, 71), (101, 78), (103, 85), (105, 95)]),
    'leg5': ('neck',  4, [(125, 79), (132, 82), (135, 87), (137, 94)]),
    # the two far-side legs: behind the body, only their lower half shows
    'far1': ('torso', -4, [(88, 76), (85, 80), (84, 84), (85, 89)]),
    'far2': ('neck',  -4, [(115, 79), (117, 83), (118, 87), (119, 93)]),
}
BODY_SEEDS = [(50, 55, 8, 6), (70, 44, 10, 8), (92, 47, 8, 8), (108, 55, 5, 9), (128, 60, 11, 15),
              (35, 64, 4, 4), (60, 63, 6, 3), (88, 64, 5, 3)]
# segment creases from the tail to the head, each as a line (top point, bottom point)
CREASES = [((52, 40), (42, 78)), ((66, 30), (59, 80)), ((85, 28), (79, 82)), ((104, 34), (96, 82)), ((119, 40), (110, 80))]
SEGMENTS = ['tail', 'rear', 'torso', 'fore', 'neck', 'head']
# parts that must keep their shape: (cx, cy, rx, ry, bone)
RIGID_DISCS = [(128, 61, 16, 21, 'head'), (49, 53, 4.6, 4.6, 'rear'), (70, 46, 4.6, 4.6, 'torso'), (92, 51, 5, 5, 'fore')]
MOUTH = (127.5, 61.0, 14.0, 18.0)      # centre and radii of the toothed opening


def core_weights(x, y, smooth01, in_poly):
    passed = []
    for (x0, y0), (x1, y1) in CREASES:
        line = x0 + (x1 - x0) * (y - y0) / (y1 - y0)
        passed.append(smooth01((x - line + 3) / 6))
    for i in range(1, len(passed)):
        passed[i] = min(passed[i], passed[i - 1])
    edges = [1.0] + passed + [0.0]
    return {bone: edges[i] - edges[i + 1] for i, bone in enumerate(SEGMENTS)}


def chain_base(parent, core):
    return core


def mouth_close(verts):
    """ring-mouth closing: teeth draw in toward the middle, the outer lip stays put."""
    cx, cy, rx, ry = MOUTH
    xs, ys = (0.0, 0.45, 0.75, 1.0), (0.0, 0.10, 0.40, 1.0)
    out = {}
    for i, (x, y, group) in enumerate(verts):
        dx, dy = x - cx, y - cy
        r = ((dx / rx) ** 2 + (dy / ry) ** 2) ** 0.5
        if 'body' not in group or not 0 < r < 1:
            continue
        k = next(j for j in range(3) if r <= xs[j + 1])
        new = ys[k] + (ys[k + 1] - ys[k]) * (r - xs[k]) / (xs[k + 1] - xs[k])
        out[i] = (dx * (new / r - 1), dy * (new / r - 1))
    return out
