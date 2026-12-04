"""The Butcher: articulated limb-cut rig built from the approved base sprite (assets/source/butcher/base_draft.png, 195x108, facing right). 0 credits.
Anatomy is only subdivided, never added to: shoulder/upper limb + biological cleaver, thigh + shin + foot claws, head + jaw, torso.
Parts are polygon cuts of the approved pixels; neighbours overlap by a few pixels so joints stay closed when a part rotates.
Parent/child joints use forward kinematics (rigid 2D transforms composed into ONE nearest-neighbour resample per part, so pixels never blur),
legs can be solved with two-bone IK so planted feet stay planted. render(pose) -> RGBA working canvas; per-pose layering via 'behind'/'front'."""
import math, os
from PIL import Image, ImageDraw
import numpy as np
BASE = Image.open('assets/source/butcher/base_draft.png').convert('RGBA'); SW, SH = BASE.size
W, H, AX, AY = 340, 270, 170, 215            # working canvas; sprite feet anchor (97, 99) lands on (AX, AY)
OX, OY = AX - 97, AY - 99
FLOOR = AY + 9                                # rest tips of the cleavers hang 9 px under the feet anchor in the approved art
NOFX = bool(os.environ.get('NOFX'))           # review mode: no smears, no dust
POLY = {
 'armL_u': [(44,26),(60,30),(66,46),(60,60),(46,66),(38,64),(36,50),(40,36)],
 'armL_c': [(0,72),(12,48),(30,30),(42,28),(40,36),(36,50),(38,64),(46,66),(37,72),(34,86),(32,108),(0,108)],
 'armR_u': [(128,60),(140,54),(152,46),(162,44),(166,60),(158,72),(152,82),(138,84),(128,76)],
 'armR_c': [(162,44),(176,42),(184,58),(194,78),(195,108),(172,108),(160,94),(152,82),(158,72),(166,60)],
 'head':   [(121,34),(140,28),(157,33),(160,52),(153,63),(138,67),(124,63),(117,50)],
 'jaw':    [(121,53),(142,52),(161,52),(161,57),(155,65),(138,69),(123,65)],
 'legL_t': [(44,54),(90,54),(92,76),(80,84),(64,83),(48,76)],
 'legL_s': [(38,80),(86,76),(82,91),(36,91)],
 'legL_f': [(32,89),(78,89),(78,106),(32,106)],
 'legR_t': [(90,60),(122,60),(130,76),(116,84),(98,83)],
 'legR_s': [(92,80),(124,78),(124,91),(92,91)],
 'legR_f': [(92,89),(138,89),(138,106),(92,106)],
}
ORDER_DEFAULT = ['body','legL_t','legL_s','legL_f','legR_t','legR_s','legR_f','armL_u','armL_c','armR_u','armR_c','head','jaw']
PARENT = {'head':'body','jaw':'head','armL_u':'body','armL_c':'armL_u','armR_u':'body','armR_c':'armR_u','legL_t':'body','legL_s':'legL_t','legL_f':'legL_s','legR_t':'body','legR_s':'legR_t','legR_f':'legR_s'}
PIV = {'body':(97,60),'head':(122,52),'jaw':(126,54),'armL_u':(54,40),'armL_c':(38,58),'armR_u':(136,66),'armR_c':(160,66),
       'legL_t':(70,60),'legL_s':(62,82),'legL_f':(55,90),'legR_t':(108,66),'legR_s':(108,82),'legR_f':(108,90)}
TORSO_FILL = [(50,28),(92,20),(124,24),(134,52),(140,70),(134,82),(100,82),(66,80),(52,62)]
def mask(poly):
    m = Image.new('L', (SW, SH), 0); ImageDraw.Draw(m).polygon(poly, fill=255); return m
alpha = np.array(BASE.getchannel('A')) > 0
M = {k: (np.array(mask(p)) > 0) & alpha for k, p in POLY.items()}
def grow(m, n):
    for _ in range(n):
        g = m.copy(); g[1:] |= m[:-1]; g[:-1] |= m[1:]; g[:, 1:] |= m[:, :-1]; g[:, :-1] |= m[:, 1:]; m = g
    return m
# exclusive ownership (later in this list wins a shared pixel), then each parent keeps a 3 px collar under its child so joints stay closed
owner = np.full((SH, SW), '', dtype=object)
for k in ['legL_t','legR_t','legL_s','legR_s','legL_f','legR_f','armL_u','armR_u','head','armL_c','armR_c','jaw']:
    owner[M[k]] = k
arr = np.array(BASE); PARTS = {}
for k in POLY:
    sel = owner == k
    for ch_, par in PARENT.items():
        if par == k: sel = sel | (grow(owner == ch_, 3) & M[k])
    a = np.zeros_like(arr); a[sel] = arr[sel]; PARTS[k] = Image.fromarray(a, 'RGBA')
bodyarr = arr.copy(); bodyarr[owner != ''] = 0
# the torso keeps the pixels the limbs would uncover: fill holes inside the torso outline from the nearest remaining torso pixels (dilation)
fillm = np.array(mask(TORSO_FILL)) > 0; hole = fillm & (owner != '') & alpha; cur = bodyarr.copy()
for _ in range(16):
    new = cur.copy(); empty = hole & (cur[..., 3] == 0)
    if not empty.any(): break
    for dy, dx in ((0,1),(0,-1),(1,0),(-1,0)):
        sh = np.roll(np.roll(cur, dy, 0), dx, 1); take = empty & (new[..., 3] == 0) & (sh[..., 3] > 0); new[take] = sh[take]
    cur = new
PARTS['body'] = Image.fromarray(cur, 'RGBA')
# ---------------------------------------------------------------- transforms
def Tm(dx, dy): return np.array([[1,0,dx],[0,1,dy],[0,0,1.0]])
def Rm(a, px, py):
    c, s = math.cos(math.radians(a)), math.sin(math.radians(a)); return Tm(px, py) @ np.array([[c,-s,0],[s,c,0],[0,0,1.0]]) @ Tm(-px, -py)
def local(pose, k):
    """local transform of part k: rotate about its joint (rest-pose coordinates) then translate"""
    v = pose.get(k, (0, 0, 0)); a, dx, dy = (v + (0, 0, 0))[:3] if k != 'body' else (v[2] if len(v) > 2 else 0, v[0], v[1])
    px, py = PIV[k]; return Tm(dx, dy) @ Rm(a, px, py)
def world(pose, k):
    m = local(pose, k)
    while k in PARENT: k = PARENT[k]; m = local(pose, k) @ m
    return m
def pt(m, p): v = m @ np.array([p[0], p[1], 1.0]); return float(v[0]), float(v[1])
def place(im, m):
    """put a sprite-space image on the working canvas under rigid transform m (single nearest-neighbour resample)"""
    c = Image.new('RGBA', (W, H), (0, 0, 0, 0)); c.paste(im, (OX, OY))
    full = Tm(OX, OY) @ m @ Tm(-OX, -OY); inv = np.linalg.inv(full)
    return c.transform((W, H), Image.AFFINE, (inv[0,0], inv[0,1], inv[0,2], inv[1,0], inv[1,1], inv[1,2]), resample=Image.NEAREST)
# ---------------------------------------------------------------- IK for legs (planted feet)
LEGS = {'L': ('legL_t','legL_s','legL_f'), 'R': ('legR_t','legR_s','legR_f')}
def solve_leg(pose, side, foot, bend=1, level=0.0):
    """two-bone IK. foot = (dx,dy) offset of the ankle from its rest position in WORLD pixels (the sprite anchor frame).
    Sets the thigh/shin/foot angles in pose so the ankle lands there with the body at its current pose. bend = knee side (+1 forward/right)."""
    t, s, f = LEGS[side]; hip0, knee0, ank0 = PIV[t], PIV[s], PIV[f]
    mb = local(pose, 'body'); hip = pt(mb, hip0); tgt = (pt(mb, ank0)[0] - (mb @ np.array([ank0[0], ank0[1], 1]))[0] + ank0[0] + foot[0], ank0[1] + foot[1])
    bodyrot = math.degrees(math.atan2(mb[1,0], mb[0,0]))
    L1 = math.dist(hip0, knee0); L2 = math.dist(knee0, ank0); dx, dy = tgt[0] - hip[0], tgt[1] - hip[1]; d = min(max(math.hypot(dx, dy), abs(L1 - L2) + 0.5), L1 + L2 - 0.01)
    base = math.atan2(dy, dx); cosk = (L1*L1 + d*d - L2*L2) / (2*L1*d); off = math.acos(max(-1, min(1, cosk)))
    th1 = base - bend * off                       # world direction of the thigh
    kn = (hip[0] + L1 * math.cos(th1), hip[1] + L1 * math.sin(th1)); th2 = math.atan2(tgt[1] - kn[1], tgt[0] - kn[0])
    r1 = math.atan2(knee0[1] - hip0[1], knee0[0] - hip0[0]); r2 = math.atan2(ank0[1] - knee0[1], ank0[0] - knee0[0])
    at = math.degrees(th1 - r1) - bodyrot; asn = math.degrees(th2 - r2) - math.degrees(th1 - r1)
    pose[t] = (at, 0, 0); pose[s] = (asn, 0, 0); pose[f] = (level - (bodyrot + at + asn), 0, 0)
    return pose
# ---------------------------------------------------------------- render
def tint(img, keep_every=2):
    a = np.array(img); yy, xx = np.mgrid[0:H, 0:W]; a[..., :3] = (a[..., :3].astype(int) * 0.35 + np.array([245, 225, 175]) * 0.65).astype(np.uint8)
    a[..., 3] = np.where(((xx % keep_every == 0) & (yy % keep_every == 0)) & (a[..., 3] > 0), 255, 0); return Image.fromarray(a, 'RGBA')
def repair(out):
    """hand-repair pass: close 1 px seams inside the silhouette and drop stray single pixels left by rotation"""
    a = np.array(out); al = a[..., 3] > 0; n = np.zeros(al.shape, int)
    for dy, dx in ((0,1),(0,-1),(1,0),(-1,0)): n += np.roll(np.roll(al, dy, 0), dx, 1)
    seam = ~al & (n >= 3)
    for dy, dx in ((0,1),(0,-1),(1,0),(-1,0)):
        sh = np.roll(np.roll(a, dy, 0), dx, 1); take = seam & (a[..., 3] == 0) & (sh[..., 3] > 0); a[take] = sh[take]
    al = a[..., 3] > 0; n = np.zeros(al.shape, int)
    for dy, dx in ((0,1),(0,-1),(1,0),(-1,0)): n += np.roll(np.roll(al, dy, 0), dx, 1)
    a[al & (n == 0)] = 0; return Image.fromarray(a, 'RGBA')
def blade_bottom(p, side):
    k = 'arm%s_c' % side; g = place(PARTS[k], world(p, k)); bb = g.getchannel('A').getbbox(); return bb[3] if bb else 0
def plant_arm(p, side, lo=-50, hi=50):
    """continuous planted-tip constraint: smallest shoulder rotation (added to the authored angle) so the cleaver does not pass through the floor"""
    k = 'arm%s_u' % side; a0, dx, dy = (tuple(p.get(k, (0, 0, 0))) + (0, 0, 0))[:3]
    if blade_bottom(p, side) <= FLOOR: return p
    for n in range(1, int(hi * 2) + 1):
        for sg in (1, -1):
            q = dict(p); q[k] = (a0 + sg * n * 0.5, dx, dy)
            if blade_bottom(q, side) <= FLOOR: p[k] = q[k]; return p
    return p
def render(p):
    """p: part -> (angle, dx, dy); 'body' -> (dx, dy[, tilt]); 'ik': {'L'|'R': (footdx, footdy[, bend])}; 'behind'/'front': parts moved in the draw order;
    'smear': (part, [angles]); 'dust': [(dx, dy, r)]. Returns an RGBA working-canvas frame."""
    p = dict(p)
    for side, v in p.get('ik', {}).items(): solve_leg(p, side, v[:2], v[2] if len(v) > 2 else 1)
    for side in p.get('plant', ['L', 'R']): plant_arm(p, side, -90, 90)
    order = [k for k in ORDER_DEFAULT if k not in p.get('behind', []) and k not in p.get('front', [])]
    bi = order.index('body'); order = order[:bi] + [k for k in ORDER_DEFAULT if k in p.get('behind', [])] + order[bi:] + [k for k in ORDER_DEFAULT if k in p.get('front', [])]
    out = Image.new('RGBA', (W, H), (0, 0, 0, 0)); sm = p.get('smear')
    for k in order:
        m = world(p, k)
        if sm and sm[0] == k and not NOFX:
            for ang in sm[1]:
                q = dict(p); q[k] = (ang, 0, 0); g = place(PARTS[k], world(q, k))
                if g.getchannel('A').getbbox() and g.getchannel('A').getbbox()[3] <= FLOOR: out.alpha_composite(tint(g, 2))
        out.alpha_composite(place(PARTS[k], m))
    if not NOFX:
        for (dx, dy, r) in p.get('dust', []):
            px = out.load(); cols = [(96, 72, 58, 255), (150, 120, 96, 255), (205, 180, 150, 255)]
            for i in range(r * 5):
                x, y = AX + dx + int(((i * 37) % (2 * r + 3)) - r - 1), AY + 8 + dy - int(((i * 53) % (r + 2)))
                if 0 <= x < W and 0 <= y < H: px[x, y] = cols[(i + r) % 3]
    return repair(out)
if __name__ == '__main__':
    cols = {'armL_u': (60,160,255), 'armL_c': (60,255,255), 'armR_u': (80,255,120), 'armR_c': (255,255,60), 'head': (255,150,60), 'jaw': (255,60,60), 'legL_t': (255,120,255), 'legL_s': (180,60,255), 'legL_f': (255,255,255),
            'legR_t': (120,255,200), 'legR_s': (60,200,120), 'legR_f': (200,200,60), 'body': None}
    im = Image.new('RGBA', (SW, SH), (40, 40, 50, 255))
    for k in ['body'] + [x for x in ORDER_DEFAULT if x != 'body']:
        q = PARTS[k].copy(); px = q.load()
        if cols[k]:
            for y in range(SH):
                for x in range(SW):
                    r, g, b, a = px[x, y]
                    if a: px[x, y] = ((r + cols[k][0]) // 2, (g + cols[k][1]) // 2, (b + cols[k][2]) // 2, 255)
        im.alpha_composite(q)
    im.resize((SW * 5, SH * 5), Image.NEAREST).save('assets/source/butcher/parts_debug.png')
    r0 = render({'body': (0, 0)}); a0 = np.array(r0)[..., 3] > 0; b0 = np.zeros((H, W), bool); b0[OY:OY + SH, OX:OX + SW] = np.array(BASE)[..., 3] > 0
    print('rest pose differs from the approved sprite in', int((a0 ^ b0).sum()), 'pixels')
