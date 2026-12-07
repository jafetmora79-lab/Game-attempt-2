"""Stage III forms of the Juggernaut and Nightmare lineages, built from the approved reference bases (assets/source/lineages/*_III_exact.png).
 python tools/build_lineage3.py
Writes assets/sprites/<id>/<anim>.png and data/lineage_forms.js (BTK.lineageForms). Idle and victory are procedural breathing from the exact reference (same method as every
shipped form); (WARNING: re-running this would undo tools/anim/branch_recolour.py and branch_moves.py.) Every other state is a TEMPORARY pose (row squash, lean) flagged temp:true, to be replaced by the approved PixelLab set in Phase D. No credits are spent here."""
import os, sys, json
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_sprites as bs
from build_forms import save_sheet, profile, plant
import lineage_rig as rig
def _j(st, hp, stam, spd, back, jv, arm, jc, bd, dmg, reach, ab, name):
    return dict(src='juggernaut', stage=st, fam='jug', name='STAGE %s - JUGGERNAUT' % ('', '', '', 'III', 'IV', 'V', 'VI')[st], short='JUG ' + ('', '', '', 'III', 'IV', 'V', 'VI')[st], amp=0.030, sway=0.4, bob=1,
                stats=dict(hp=hp, stamina=stam, speed=spd, backSpeed=back, jumpV=jv, armor=arm, jumpCost=jc, staminaRegen=0.13, blockDrain=bd, gravity=0.45),
                dmg=dmg, reach=reach, tk=(3, 4, 4), hs=(16, 20, 18), kb=(2.3, 3.0, 2.6), stam=(10 + st - 3, 14 + st - 3, 13 + st - 3), abil=ab)
def _n(st, hp, stam, spd, back, jv, jc, bd, dmg, reach, ab, sway=1.2):
    return dict(src='nightmare', stage=st, fam='nm', name='STAGE %s - NIGHTMARE' % ('', '', '', 'III', 'IV', 'V', 'VI')[st], short='NTM ' + ('', '', '', 'III', 'IV', 'V', 'VI')[st], amp=0.050, sway=sway, bob=2,
                stats=dict(hp=hp, stamina=stam, speed=spd, backSpeed=back, jumpV=jv, armor=0.0, jumpCost=jc, staminaRegen=0.14 + 0.005 * (st - 3), blockDrain=bd, gravity=0.36),
                dmg=dmg, reach=reach, tk=(2, 2, 2), hs=(13, 17, 15), kb=(1.7, 2.2, 2.0), stam=(7 + (st - 3) // 2, 10 + (st - 3) // 2, 9 + (st - 3) // 2), abil=ab)
LIN = {
    'jug3': _j(3, 108, 100, 1.28, 1.03, 5.9, .18, 11, .10, (7, 10, 9), .62, ['CARAPACE GUARD'], ''),
    'jug4': _j(4, 172, 106, 1.34, 1.09, 5.9, .22, 11, .09, (9, 12, 11), .62, ['CARAPACE GUARD', 'SEISMIC SLAM'], ''),
    'jug5': _j(5, 172, 110, 1.36, 1.11, 6.0, .18, 11, .08, (10, 13, 12), .60, ['SEISMIC SLAM', 'BONE BREAKER'], ''),
    'jug6': _j(6, 166, 108, 1.38, 1.12, 6.0, .18, 12, .07, (9, 12, 10), .48, ['BONE BREAKER', 'LIVING FORTRESS'], ''),
    'nm3': _n(3, 74, 92, 1.62, 1.32, 7.7, 7, .17, (5, 7, 6), .70, ['PREDATORY DASH']),
    'nm4': _n(4, 100, 96, 1.70, 1.38, 7.9, 7, .17, (6, 9, 7), .75, ['PREDATORY DASH', 'AERIAL REND']),
    'nm5': _n(5, 120, 100, 1.80, 1.45, 8.1, 7, .16, (7, 10, 8), .68, ['AERIAL REND', 'PHANTOM STRIKE']),
    'nm6': _n(6, 84, 104, 1.95, 1.60, 8.4, 7, .17, (7, 10, 8), .52, ['PHANTOM STRIKE', 'APEX PREDATOR'], 1.6)}
def lean(im, dx, rows):
    """whole-pixel horizontal lean of the upper part of the body (feet stay planted); no resampling"""
    a = np.asarray(im).copy(); ys = np.where(a[:, :, 3].any(1))[0]; top, bot = ys.min(), ys.max()
    for y in range(top, bot + 1):
        w = max(0.0, (bot - y) / max(1, bot - top)) ** 1.4; s = int(round(dx * w))
        if s: a[y] = np.roll(a[y], s, axis=0)
    return Image.fromarray(a, 'RGBA')
def build(fid, c):
    base = Image.open(f"assets/source/lineages/{c['src']}_{'III' if c['stage'] == 3 else c['stage']}_exact.png").convert('RGBA'); bb = base.getchannel('A').getbbox(); base = base.crop(bb)
    bw, bh = base.size; px, pt, pb = rig.PAD.get(fid, (12, 8, 0)); cw, ch = bw + 2 * px, bh + pt + 4 + pb; ax, ay = cw // 2, ch - 4 - pb
    cv = Image.new('RGBA', (cw, ch), (0, 0, 0, 0)); cv.alpha_composite(base, (ax - bw // 2, ay - bh)); h = bh
    rd = lambda im, fr: bs.rowdrop(im, max(1, round(fr * h)), 0.15, 0.2)
    S = {}
    S['idle'] = bs.breathe(cv, 16, max(1.5, c['amp'] * h * 1.5), c['sway'], ay - 1)
    S['victory'] = bs.breathe(cv, 16, max(2.2, c['amp'] * h * 2.3), c['sway'] * 1.5, ay - 1)
    S['walk'] = [lean(rd(cv, 0.05 + 0.05 * abs(np.sin(np.pi * i / 4))), int(round(c['bob'] * np.sin(2 * np.pi * i / 8))), 0) for i in range(8)]
    S['attack'] = [cv, lean(rd(cv, .06), -2, 0), lean(rd(cv, .10), -3, 0), lean(cv, 5, 0), lean(cv, 6, 0), lean(cv, 3, 0), cv]
    S['low'] = [rd(cv, .10), rd(cv, .20), lean(rd(cv, .22), 4, 0), lean(rd(cv, .22), 5, 0), rd(cv, .18), rd(cv, .10)]
    S['crouch'] = [rd(cv, .10), rd(cv, .20), rd(cv, .30)]
    S['jump'] = [rd(cv, .08), cv, cv, cv, rd(cv, .10)]
    S['block'] = [rd(cv, .08), rd(cv, .14), rd(cv, .14)]; S['lowblock'] = [rd(cv, .20), rd(cv, .30), rd(cv, .30)]
    S['hit'] = [lean(rd(cv, .05), -3, 0), lean(rd(cv, .10), -4, 0), lean(rd(cv, .08), -2, 0), cv]
    S['guardbreak'] = [rd(cv, .10), rd(cv, .20), rd(cv, .20), rd(cv, .10)]
    S['ko'] = [rd(cv, .08), rd(cv, .18), rd(cv, .30), rd(cv, .40), rd(cv, .45), rd(cv, .45)]
    RIGGED = fid in rig.MOVES and fid in rig.PARTS
    if RIGGED:
        off = (ax - bw // 2, ay - bh)
        for nm in rig.MOVES[fid]:
            if nm != 'special1': S[nm] = rig.frames(fid, nm, cv, off)
        for slot, ab in zip(('special1', 'special2'), c['abil']): S[slot] = rig.frames_spec(fid, rig.winged(rig._soft(rig.ABIL[ab], 0.55), lambda i, n: 14 if 2 <= i <= 5 else 4) if fid == 'nm6' else rig.ABIL[ab], cv, off)
    d = f'assets/sprites/{fid}/'
    for k, fr in S.items(): save_sheet(d + k + '.png', fr, (cw, ch))
    m = dict(bw=bw, bh=bh); f = lambda v: int(round(v)); reach = max(c['reach'] * bw, 22); dm = c['dmg']; tk = c['tk']
    mv = {}
    N = {k: len(v) for k, v in S.items()}
    mv['attack'] = dict(anim='attack', level='mid', seq=[0, 1, 2, 3, 4, 5, 6], ticks=[tk[0]] * 3 + [tk[0]] * 4, active=[3, 4], vx=[0, 0, 0.4, 1.0, 0.8, 0, 0], box=dict(x=f(0.10 * bw), y=f(-0.72 * bh), w=f(reach - 0.10 * bw), h=f(0.46 * bh)),
                        dmg=dm[0], hitstun=c['hs'][0], blockstun=c['hs'][0] - 5, kb=c['kb'][0], hitstop=4, stamina=c['stam'][0], bio=5, sfx='bite', temp=True)
    mv['high'] = dict(anim='attack', level='high', seq=[0, 1, 2, 3, 4, 5, 6], ticks=[tk[1]] * 7, active=[3, 4], lift=[0, 2, 5, 8, 8, 5, 2], box=dict(x=f(0.08 * bw), y=f(-1.12 * bh), w=f(reach - 0.08 * bw), h=f(0.42 * bh)),
                      dmg=dm[1], hitstun=c['hs'][1], blockstun=c['hs'][1] - 6, kb=c['kb'][1], hitstop=6, stamina=c['stam'][1], bio=6, sfx='whip', temp=True)
    mv['low'] = dict(anim='low', level='low', seq=[0, 1, 2, 3, 4, 5], ticks=[tk[2]] * 6, active=[2, 3], vx=[0, 0.4, 0.8, 0.8, 0, 0], box=dict(x=f(0.10 * bw), y=f(-0.26 * bh), w=f(reach * 1.05 - 0.10 * bw), h=f(0.26 * bh)),
                     dmg=dm[2], hitstun=c['hs'][2], blockstun=c['hs'][2] - 5, kb=c['kb'][2], hitstop=5, stamina=c['stam'][2], bio=5, sfx='whip', temp=True)
    if RIGGED:
        TIM = {'jug3': dict(attack=dict(ticks=[2, 2, 2, 2, 2, 2, 3, 3, 4], active=[5, 6], vx=[0, 0, 0, 0, 0.8, 1.6, 0.8, 0, 0]), high=dict(ticks=[3, 3, 3, 2, 2, 2, 3, 4], active=[4, 5], lift=[0, 1, 3, 5, 5, 2, 0, 0]), low=dict(ticks=[2, 3, 2, 3, 2, 2, 3, 4], active=[4, 5], vx=[0, 0, 0, 0, 0.8, 1.2, 0.6, 0])),
               'nm3': dict(attack=dict(ticks=[2, 2, 2, 2, 2, 3, 3], active=[3, 4], vx=[0, 0, 0, 1.6, 2.4, 1.0, 0]), high=dict(ticks=[3, 3, 2, 2, 2, 3, 3], active=[3, 4], lift=[0, 1, 3, 6, 6, 3, 0]), low=dict(ticks=[2, 2, 3, 2, 2, 3, 3], active=[3, 4], vx=[0, 0, 0, 1.2, 1.6, 0.6, 0]))}[c['fam'] + '3']
        for k, v in TIM.items():
            n = len(S[k]); mv[k].update(v, anim=k, seq=list(range(n)), temp=False)
            if k != 'high': mv[k].pop('lift', None)
    if RIGGED:
        k = 1 + 0.10 * (c['stage'] - 3); fd = lambda v: int(round(v * k))
        FLOOR = dict(x=f(0.0), y=f(-0.30 * bh), w=f(reach * 1.5), h=f(0.30 * bh)); MIDB = dict(x=f(0.05 * bw), y=f(-0.85 * bh), w=f(reach * 1.15), h=f(0.70 * bh)); DASHB = dict(x=f(0.05 * bw), y=f(-0.8 * bh), w=f(reach * 1.2), h=f(0.55 * bh))
        AB = {'CARAPACE GUARD': dict(level='mid', ticks=[4, 3, 3, 4, 4, 2, 2, 3, 4, 4], active=[6, 7], vx=[0, 0, 0, 0, 0, 0.6, 1.8, 1.4, 0, 0], carapace=[2, 4], box=MIDB, dmg=fd(11), hitstun=24, blockstun=16, kb=3.4, hitstop=8, stamina=14, bioCost=35, guardDmg=10, sfx='chomp', icon='assets/ui/icon_bite.png'),
              'SEISMIC SLAM': dict(level='low', ticks=[3, 3, 3, 4, 4, 2, 3, 4, 4, 5], active=[5, 6], vx=[0] * 10, box=FLOOR, dmg=fd(12), hitstun=26, blockstun=16, kb=3.8, hitstop=10, stamina=16, bioCost=40, guardDmg=8, sfx='chomp', icon='assets/ui/icon_bite.png'),
              'BONE BREAKER': dict(level='mid', ticks=[4, 4, 4, 4, 4, 2, 2, 3, 4, 4, 4], active=[5, 6], vx=[0, 0, 0, 0, 0, 1.0, 2.2, 1.0, 0, 0, 0], box=MIDB, dmg=fd(13), hitstun=24, blockstun=16, kb=3.6, hitstop=9, stamina=18, bioCost=40, guardDmg=24, sfx='chomp', icon='assets/ui/icon_bite.png'),
              'LIVING FORTRESS': dict(level='mid', ticks=[4, 4, 3, 3, 4, 4, 4, 2, 2, 3, 4], active=[7, 8], vx=[0, 0, 0, 0, 0, 0, 0.6, 1.8, 1.4, 0, 0], carapace=[2, 5], carapaceMul=0.2, box=MIDB, dmg=fd(13), hitstun=26, blockstun=17, kb=3.8, hitstop=9, stamina=18, bioCost=45, guardDmg=12, sfx='chomp', icon='assets/ui/icon_bite.png'),
              'PREDATORY DASH': dict(level='mid', ticks=[3, 3, 3, 2, 2, 2, 3, 3, 4], active=[3, 5], vx=[0, 0, 0, 3.6, 4.2, 3.0, 0.8, 0, 0], box=DASHB, dmg=fd(8), hitstun=20, blockstun=12, kb=3.0, hitstop=7, stamina=12, bioCost=30, sfx='whip', trail=True, icon='assets/ui/icon_lash.png'),
              'AERIAL REND': dict(level='high', ticks=[3, 3, 3, 2, 2, 2, 3, 3, 4], active=[3, 5], vx=[0, 0, 0, 2.4, 3.0, 2.0, 0.8, 0, 0], lift=[0, 2, 6, 10, 12, 10, 6, 2, 0], box=dict(x=f(0.05 * bw), y=f(-1.0 * bh), w=f(reach * 1.15), h=f(0.75 * bh)), dmg=fd(9), hitstun=22, blockstun=13, kb=3.0, hitstop=7, stamina=13, bioCost=30, sfx='whip', trail=True, icon='assets/ui/icon_lash.png'),
              'PHANTOM STRIKE': dict(level='mid', ticks=[3, 3, 2, 2, 2, 3, 3, 3, 4], active=[4, 5], vx=[0, 0, 2.4, 5.0, 5.0, 1.0, 0.5, 0, 0], phase=[2, 4], box=DASHB, dmg=fd(10), hitstun=22, blockstun=13, kb=3.4, hitstop=8, stamina=14, bioCost=35, sfx='whip', trail=True, icon='assets/ui/icon_lash.png'),
              'APEX PREDATOR': dict(level='mid', ticks=[3, 3, 3, 2, 2, 2, 2, 3, 3, 4], active=[3, 7], vx=[0, 0, 0, 4.0, 5.0, 3.0, 1.5, 0.5, 0, 0], box=DASHB, dmg=fd(12), heal=8, hitstun=24, blockstun=14, kb=3.6, hitstop=9, stamina=16, bioCost=50, sfx='chomp', icon='assets/ui/icon_bite.png')}
        for slot, ab in zip(('special1', 'special2'), c['abil']):
            abd = dict(AB[ab]); mv[slot] = dict(anim=slot, name=ab, bio=0, seq=list(range(len(rig.ABIL[ab]))), temp=False, **abd)
    nfr = {k: len(v) for k, v in S.items()}; tkd = {'idle': 4, 'victory': 4, 'walk': 5, 'crouch': 3, 'jump': 5, 'block': 3, 'lowblock': 3, 'hit': 4, 'guardbreak': 8, 'ko': 7}
    anims = {k: dict(frames=v, **({'ticks': tkd[k]} if k in tkd else {}), **({'loop': True} if k in ('idle', 'walk', 'victory') else {})) for k, v in nfr.items()}
    st = dict(c['stats']); st.update(bio=100, bioStart=0)
    return dict(id=fid, stage=c['stage'], lineage={'jug': 'juggernaut', 'nm': 'nightmare'}[c['fam']], name=c['name'], short=c['short'], dir=d, origDir=d, nativeFacing=-1, cell=[cw, ch], anchor=[ax, ay], portrait=None,
                shadow=int(max(14, bw * 0.36)), bright=1.3, stats=st, col=profile(m), anims=anims, moves=mv, body=dict(w=bw, h=bh), temp=False)
if __name__ == '__main__':
    out = {k: build(k, v) for k, v in LIN.items()}
    for k, v in out.items(): print(k, 'cell', v['cell'], 'body', v['body'])
    open('data/lineage_forms.js', 'w').write('/* generated by tools/build_lineage3.py: Stage III of the Juggernaut and Nightmare lineages (temporary poses except idle/victory; Phase D replaces them) */\nwindow.BTK = window.BTK || {};\nBTK.lineageForms = ' + json.dumps(out, indent=1) + ';\n')
