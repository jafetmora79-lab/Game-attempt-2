"""Builds every Butcher animation strip from the limb-cut rig (tools/butcher_rig.py). 0 PixelLab credits.
Writes assets/sprites/butcher/<anim>.png (horizontal strips), base.png, preview sheets in assets/source/butcher/, and prints the cell/anchor for data/butcher.js."""
import math, json, os
from PIL import Image
import tools.butcher_rig as R
S = math.sin; PI = math.pi
def ph(i, n): return 2 * PI * i / n
def lerp(a, b, t): return a + (b - a) * t
def P(body=(0, 0), **k): d = {'body': body}; d.update(k); return d
ANIMS = {}
# ---- idle (8, loop): torso rises and settles, shoulders and cleavers drift, head tilts, jaw drops once per cycle
def idle(i):
    t = ph(i, 8); b = round(-1.2 * (0.5 - 0.5 * math.cos(t)) * 1.0)
    return P((0, b), armL=(2.0 * S(t + 0.6), 0, 0), armR=(-2.2 * S(t), 0, 0), head=(1.5 * S(t - 0.8), 0, 1 if i in (5, 6) else 0), legL=(0.0, 0, 0), legR=(0, 0, 0))
ANIMS['idle'] = [idle(i) for i in range(8)]
# ---- walk (8, loop): legs swing about the hips and lift on the forward swing; arms counter-swing; body bobs twice per cycle
def walk(i):
    t = ph(i, 8)
    def leg(off): s = S(t + off); lift = max(0, math.cos(t + off)); return (11 * s, 5 * s, round(-4 * lift))
    return P((0, round(-1.5 * abs(S(t)))), legL=leg(0), legR=leg(PI), armL=(5 * S(t + PI), 0, 0), armR=(5.5 * S(t), 0, 0), head=(1.2 * S(2 * t), 0, round(S(2 * t))))
ANIMS['walk'] = [walk(i) for i in range(8)]
# ---- crouch (4): body, shoulders and head lower; cleavers come in toward the floor; legs stay planted (no squash)
ANIMS['crouch'] = [P((0, d), armL=(a, 0, 0), armR=(-a * 0.8, 0, 0), head=(0, 0, 1 if d > 6 else 0)) for d, a in ((3, 2), (7, 5), (10, 8), (12, 9))]
# ---- jump (6): compress, drive, airborne tuck, reach for the floor, impact, settle (the engine supplies the arc)
ANIMS['jump'] = [P((0, 8), armL=(9, 0, 0), armR=(-7, 0, 0)), P((0, -3), armL=(-6, 0, 0), armR=(6, 0, 0), legL=(-4, 0, 0), legR=(4, 0, 0)),
                 P((0, -6), armL=(-12, 0, 0), armR=(9, 0, 0), legL=(9, 0, -8), legR=(-9, 0, -8)), P((0, -4), armL=(-6, 0, 0), armR=(5, 0, 0), legL=(4, 0, -4), legR=(-4, 0, -4)),
                 P((0, 9), armL=(7, 0, 0), armR=(-5, 0, 0)), P((0, 3), armL=(2, 0, 0), armR=(-2, 0, 0))]
# ---- regular attack (6): the front cleaver draws back, the shoulder drives, the blade comes through level, follow-through, return
ANIMS['attack'] = [P((-2, 2), armR=(16, -4, 0), armL=(-3, 0, 0), head=(-2, 0, 1), legL=(-3, 0, 0), legR=(3, 0, 0)),
                   P((-4, 2), armR=(30, -8, 0), armL=(-7, 0, 0), head=(-3, 0, 1), legL=(-5, 0, 0), legR=(5, 0, 0)),
                   P((7, 1), armR=(-52, 7, 0), smear=('armR', [20, -5, -30]), armL=(6, 0, 0), head=(4, 2, 1), legL=(5, 1, 0), legR=(-5, 0, 0)),
                   P((10, 1), armR=(-62, 10, 0), smear=('armR', [-20, -40]), armL=(7, 0, 0), head=(4, 2, 1), legL=(6, 2, 0), legR=(-6, 0, 0)),
                   P((6, 1), armR=(-34, 4, 0), armL=(3, 0, 0), head=(2, 1, 0), legL=(3, 1, 0), legR=(-3, 0, 0)), P((1, 0), armR=(-8, 0, 0), armL=(0, 0, 0))]

# ---- high: overhead cleaver (8): raise high and back (clear tell), hold, slam down through the front, impact, heavy recovery
ANIMS['high'] = [P((1, 3), armR=(8, -2, 0), armL=(4, 0, 0), head=(2, 0, 1), legL=(-4, 0, 0), legR=(3, 0, 0)),
                 P((-2, 1), armR=(-72, -12, -12), armL=(-6, 0, 0), head=(-3, 0, 0), legL=(3, 0, 0)),
                 P((-5, -1), armR=(-100, -26, -24), armL=(-10, 0, 0), head=(-5, 0, -1), legL=(5, 0, 0), legR=(-4, 0, 0)),
                 P((-6, -2), armR=(-106, -30, -28), armL=(-12, 0, 0), head=(-6, 0, -1), legL=(6, 0, 0), legR=(-5, 0, 0)),
                 P((7, 2), armR=(-46, 8, 2), smear=('armR', [-92, -66]), armL=(7, 0, 0), head=(4, 1, 2), legL=(-5, 2, 0), legR=(6, 0, 0)),
                 P((10, 4), armR=(10, 11, 3), smear=('armR', [-26, -8]), armL=(9, 0, 0), head=(5, 1, 3), legL=(-7, 2, 0), legR=(7, 0, 0), dust=[(52, 0, 4)]),
                 P((9, 4), armR=(14, 11, 3), armL=(8, 0, 0), head=(4, 1, 3), legL=(-6, 2, 0), legR=(6, 0, 0), dust=[(50, 0, 6), (62, 0, 3)]),
                 P((3, 1), armR=(0, 3, 0), armL=(2, 0, 0), dust=[(54, 0, 2)])]

# ---- low: ground sweep (8): drop the stance, pull the cleaver back at floor height, sweep it forward along the ground, retract, rise
ANIMS['low'] = [P((0, 5), armR=(8, -2, 0), armL=(-3, 0, 0)),
                P((-1, 11), armR=(32, -5, 0), armL=(-8, 0, 0), head=(-2, 0, 1)),
                P((-3, 13), armR=(40, -8, 0), armL=(-9, 0, 0), head=(-3, 0, 2)),
                P((5, 13), armR=(-10, 6, 0), smear=('armR', [34, 20, 6]), armL=(-4, 0, 0), head=(2, 1, 2), dust=[(30, 0, 3)]),
                P((9, 13), armR=(-24, 12, 0), smear=('armR', [-2, -12]), armL=(2, 0, 0), head=(3, 1, 2), dust=[(48, 0, 5)]),
                P((6, 12), armR=(-16, 9, 0), armL=(3, 0, 0), head=(2, 1, 2), dust=[(60, 0, 3)]), P((3, 8), armR=(0, 3, 0), armL=(1, 0, 0)), P((0, 3), armR=(-3, 0, 0))]

# ---- special: crushing charge (8): drop low, pull both cleavers forward and shake (telegraph), rush with the head down, slow recovery
ANIMS['special1'] = [P((0, 6), armR=(-6, 0, 0), armL=(-14, 0, 0), legL=(-4, 0, 0), legR=(4, 0, 0)),
                     P((-3, 12), armR=(-14, 0, 0), armL=(-36, 0, 0), head=(-3, 0, 1), legL=(-8, 0, 0), legR=(7, 0, 0)),
                     P((-4, 15), armR=(-20, -1, 0), armL=(-54, 0, 0), head=(-4, 0, 2), legL=(-10, 0, 0), legR=(9, 0, 0), dust=[(-40, 0, 3)]),
                     P((-2, 15), armR=(-22, 0, 0), armL=(-56, 0, 0), head=(-1, 0, 2), legL=(-11, 0, 0), legR=(10, 0, 0), dust=[(-44, 0, 4)]),
                     P((10, 13), armR=(-28, 6, 0), armL=(-60, 6, 0), smear=('armR', [-12, -20]), head=(6, 3, 3), legL=(7, 2, 0), legR=(-7, 0, 0), dust=[(-52, 0, 6), (-30, 0, 4)]),
                     P((14, 13), armR=(-30, 8, 0), armL=(-62, 8, 0), smear=('armL', [-40, -52]), head=(7, 3, 3), legL=(8, 3, 0), legR=(-8, 0, 0), dust=[(-60, 0, 7), (-36, 0, 5)]),
                     P((8, 10), armR=(-14, 4, 0), armL=(-36, 3, 0), head=(3, 1, 2), legL=(3, 1, 0), legR=(-3, 0, 0), dust=[(-52, 0, 4)]), P((2, 5), armR=(-5, 0, 0), armL=(-12, 0, 0))]

# ---- block (4) / lowblock (4): cleavers crossed in front of the armoured chest; clearly different from idle
ANIMS['block'] = [P((-1, 2), armR=(-25, -4, 0), armL=(-40, 0, 0)), P((-3, 3), armR=(-48, -8, -2), armL=(-72, 2, 0), head=(-2, 0, 2)), P((-4, 3), armR=(-52, -9, -2), armL=(-78, 3, 0), head=(-3, 0, 2)), P((-3, 3), armR=(-50, -8, -2), armL=(-74, 2, 0), head=(-2, 0, 2))]
ANIMS['lowblock'] = [P((-1, 7), armR=(-12, -4, 0), armL=(-30, 0, 0)), P((-3, 10), armR=(-32, -8, 0), armL=(-60, 2, 0), head=(-2, 0, 2)), P((-4, 10), armR=(-36, -9, 0), armL=(-66, 3, 0), head=(-3, 0, 3)), P((-3, 10), armR=(-34, -8, 0), armL=(-62, 2, 0), head=(-2, 0, 3))]
# ---- hit (4): recoil, head snaps back, legs take it, return; guardbreak (4): the same stagger, deeper and slower
ANIMS['hit'] = [P((-5, 1), head=(-9, -2, 0), armR=(7, -2, 0), armL=(-6, 0, 0)), P((-7, 2), head=(-12, -3, 1), armR=(10, -3, 0), armL=(-8, 0, 0), legL=(3, 0, 0), legR=(-2, 0, 0)), P((-4, 1), head=(-6, -1, 0), armR=(5, -1, 0), armL=(-4, 0, 0)), P((-1, 0), head=(-2, 0, 0))]
ANIMS['guardbreak'] = [P((-4, 2), head=(-8, -2, 0), armR=(-30, -4, 0), armL=(-46, 0, 0)), P((-9, 5), head=(-14, -4, 2), armR=(14, -4, 0), armL=(10, 0, 0), legL=(5, 0, 0), legR=(-3, 0, 0)), P((-10, 6), head=(-15, -4, 3), armR=(16, -4, 0), armL=(12, 0, 0), legL=(6, 0, 0), legR=(-4, 0, 0)), P((-4, 3), head=(-6, -1, 1), armR=(5, 0, 0), armL=(4, 0, 0))]
# ---- knockout (8): legs buckle, the torso sinks, cleavers drop to rest on the floor, head hangs; ends in a stable resting pose
def ko(i):
    t = min(1.0, i / 6.0); e = t * t * (3 - 2 * t)
    return P((round(-6 * e), round(22 * e)), legL=(round(22 * e), round(-4 * e), round(6 * e)), legR=(round(-18 * e), round(5 * e), round(6 * e)), armL=(round(13 * e), 0, 0), armR=(round(-11 * e), 0, 0), head=(round(14 * e), round(1 * e), round(2 * e)))
ANIMS['ko'] = [ko(i) for i in range(8)]
# ---- victory (8, loop): a threatening display; cleavers rise alternately, jaw opens and closes
def vic(i):
    t = ph(i, 8); return P((0, round(-1.5 * (0.5 - 0.5 * math.cos(t)))), armR=(-45 - 25 * S(t), 3, -2), armL=(-35 - 25 * S(t + PI), 0, -2), head=(-4 * S(t), 0, 1 if S(t) > 0.4 else 0))
ANIMS['victory'] = [vic(i) for i in range(8)]
LEGS_BEHIND = {'ko'}
def build():
    frames = {k: [R.render(p) for p in v] for k, v in ANIMS.items()}
    x0 = y0 = 10 ** 9; x1 = y1 = -1
    for fs in frames.values():
        for f in fs:
            bb = f.getchannel('A').getbbox()
            if bb: x0, y0, x1, y1 = min(x0, bb[0]), min(y0, bb[1]), max(x1, bb[2]), max(y1, bb[3])
    pad = 4; x0 -= pad; y0 -= pad; x1 += pad; y1 += pad; cw, ch = x1 - x0, y1 - y0
    os.makedirs('assets/sprites/butcher', exist_ok=True); info = {'cell': [cw, ch], 'anchor': [R.AX - x0, R.AY - y0], 'frames': {}}
    over = []
    for k, fs in frames.items():
        sheet = Image.new('RGBA', (cw * len(fs), ch), (0, 0, 0, 0))
        for i, f in enumerate(fs):
            sheet.paste(f.crop((x0, y0, x1, y1)), (i * cw, 0))
            bb = f.getchannel('A').getbbox()
            if bb and bb[3] > R.AY + 10: over.append((k, i, bb[3] - R.AY))
        sheet.save(f'assets/sprites/butcher/{k}.png'); info['frames'][k] = len(fs)
    base = R.render({'body': (0, 0)}).crop((x0, y0, x1, y1)); base.save('assets/sprites/butcher/base.png')
    print(json.dumps(info)); print('frames dipping >10px below the feet anchor:', over)
    # contact sheet (every frame, 2x) for review
    rows = list(frames.items()); mw = max(len(v) for v in frames.values()); sc = 1
    cs = Image.new('RGBA', (mw * cw * sc, len(rows) * ch * sc), (34, 26, 30, 255))
    for r, (k, fs) in enumerate(rows):
        for i, f in enumerate(fs): cs.alpha_composite(f.crop((x0, y0, x1, y1)), (i * cw * sc, r * ch * sc))
    cs.save('assets/source/butcher/contact_all.png'); return info
if __name__ == '__main__': build()
