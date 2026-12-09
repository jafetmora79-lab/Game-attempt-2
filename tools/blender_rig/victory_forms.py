"""Victory displays for the remaining main-character forms (Stage V, Specimen 007, Nightmare III-VI, Juggernaut III-VI).

Same rules as victory_devourer.py (threat displays, claws and tentacles only move outward, planted claws never slide), driven by one
config per form so each can be tuned on its own anatomy. Time is normalised: anticipation 0-.15, expansion .15-.45, signature
.45-.70, hold .70-.85, recovery .85-1. Frame 0 and the last frame are the form's idle frame 0.

cfg keys
  N, ms            frame count, frame duration
  low              (dy while lowered, dy while expanded): the painted legs are almost straight, so "rise" is back to ~0
  wide             {limb: dx} stance widening during anticipation, held through the hold   (planted claws, same dy)
  spread           {limb: (dx, dy)} outer claws sent outward during the expansion
  twitch           {limb: (dx, dy)}, tw_n jabs inside tw (t0, t1)
  slams            [(limb, lift_dy, lift_dx, t_lift, t_strike)]  claw lifted and struck back on its own foot
  recoil           body dip after each strike
  tents            {chain: (target deg, fraction, t_start, bone_lag_frames, wave_deg)}  unfurl root-to-tip, wave, retract
  roll             body lean during the hold (deg, positive leans back)
  shiver           aggressive body judder (px) during the signature
  extra            fn(f, t, spec) -> spec for form-specific parts (jaw, head)
"""
import math
import os

from rigmath import CHAINS, TAU
from victory_devourer import Builder, bump, key, sm, unfurl_deltas


def kt(t, pts):
    return key(t, pts)


def compose(base, cfg):
    off = os.environ.get('VF_NO', '').split(',')
    cfg = {k: ({} if k in off else v) if k in ('tents', 'slams', 'spread', 'twitch') else v for k, v in cfg.items()}
    if 'slams' in off:
        cfg['slams'] = []
    N = cfg['N']
    low0, low1 = cfg.get('low', (3.5, 0.0))
    safe = cfg.get('safe', {})
    b = Builder(base, safe, curl_safe=cfg.get('curl_safe', 48.0))
    if os.environ.get('VF_ONLYT'):
        cfg['tents'] = {k: v for k, v in cfg.get('tents', {}).items() if k in os.environ['VF_ONLYT'].split(',')}
    deltas = {n: unfurl_deltas(n, v[0]) for n, v in cfg.get('tents', {}).items()}
    tw0, tw1 = cfg.get('tw', (0.5, 0.7))

    def fn(f):
        t = f / float(N - 1)
        dy = kt(t, [(0, 0), (0.13, low0), (0.2, low0), (0.42, low1), (0.85, low1), (1.0, 0)])
        wide = kt(t, [(0, 0), (0.13, 1), (0.85, 1), (1.0, 0)])
        spread = kt(t, [(0, 0), (0.15, 0), (0.42, 1), (0.85, 1), (1.0, 0)])
        limbs = {n: [dx * wide, 0.0] for n, dx in cfg.get('wide', {}).items()}
        for n, (dx, dy_) in cfg.get('spread', {}).items():
            e = limbs.setdefault(n, [0.0, 0.0])
            e[0] += dx * spread
            e[1] += dy_ * spread
        # jabs
        nj = cfg.get('tw_n', 2)
        tw = {}
        for k in range(nj):
            a = tw0 + (tw1 - tw0) * k / nj
            c = tw0 + (tw1 - tw0) * (k + 0.8) / nj
            for n in cfg.get('twitch', {}):
                lag = 0.012 * list(cfg['twitch']).index(n)
                tw[n] = tw.get(n, 0.0) + bump(t, a + lag, c + lag, 1.5)
        for n, (dx, dy_) in cfg.get('twitch', {}).items():
            e = limbs.setdefault(n, [0.0, 0.0])
            e[0] += dx * tw[n]
            e[1] += dy_ * tw[n]
        # slams
        recoil = 0.0
        roll = 0.0
        for k, (n, lift_dy, lift_dx, tl, tc) in enumerate(cfg.get('slams', [])):
            fl, fc = tl * (N - 1), tc * (N - 1)
            lift = sm((f - fl) / max(1.0, 0.6 * (fc - fl))) if fl <= f < fc else 0.0
            hit = math.exp(-1.0 * (f - fc)) * math.cos(1.1 * (f - fc)) if fc <= f <= fc + 5 else 0.0
            e = limbs.setdefault(n, [0.0, 0.0])
            e[0] += lift_dx * lift
            e[1] += lift_dy * lift
            recoil += cfg.get('recoil', 2.0) * max(hit, 0.0)
            roll += (1 if k % 2 == 0 else -1) * 0.8 * hit
        shiver = cfg.get('shiver', 0.0)
        sh = 0.0
        if shiver:
            sh = shiver * math.sin(TAU * f * 0.9) * bump(t, 0.45, 0.7, 0.5)
        lean = cfg.get('roll', 0.0) * kt(t, [(0, 0), (0.3, 0), (0.5, 1), (0.85, 1), (1, 0)])
        breath = 0.35 * math.sin(TAU * t * 5) * bump(t, 0.7, 0.9)
        body = (sh, dy + recoil + abs(breath), roll + lean)
        tents = {}
        flare = kt(t, [(0, 0), (0.15, 0), (0.42, 1), (0.85, 1), (1.0, 0)]) * (1.0 + 0.5 * sum(tw.values()))
        for n, deltas_f in cfg.get('flare', {}).items():
            tents[n] = [d * flare for d in deltas_f]
        for i, (n, (target, cap, t0, lag, wv)) in enumerate(cfg.get('tents', {}).items()):
            nb = len(CHAINS[n]['bones'])
            curl = []
            for j in range(nb):
                op = sm((f - (t0 + 0.03 * i) * (N - 1) - lag * j) / (0.13 * N))
                cl = sm((f - 0.82 * (N - 1) - 0.25 * lag * j) / (0.15 * N))
                u = cap * op * (1 - cl)
                amp = wv * (0.4 + 0.6 * (j + 1) / nb) * bump(t, t0 + 0.05, 0.88, 0.6)
                w = amp * math.sin(TAU * (t * cfg.get('wave_cycles', 5) - 0.1 * i) - 0.9 * j)
                curl.append(u * deltas[n][j] + w)
            tents[n] = [a + b_ for a, b_ in zip(curl, tents.get(n, [0.0] * nb))]
        spec = b.spec(body, {n: tuple(v) for n, v in limbs.items()}, tents)
        if cfg.get('extra'):
            spec = cfg['extra'](f, t, spec)
        return spec
    return fn


def vidle(base, fn, N, n=16, level=0.3):
    """subtle result-screen loop: the dominant pose at `level`, breathing; starts and ends on the combat stance"""
    from victory_devourer import lerp_spec
    hold = fn(int(round(0.78 * (N - 1))))

    def f(i):
        s = lerp_spec(base, hold, level * (0.5 - 0.5 * math.cos(TAU * i / n)))
        s['body'] = (s['body'][0], s['body'][1] + 0.5 * math.sin(TAU * i / n), s['body'][2])
        return s
    return f


L = lambda **k: k      # noqa: E731

CFG = {
    'stage5': dict(N=30, ms=83, low=(4.5, 1.8), wide={'UL': -3, 'ML': -3, 'R1': 2, 'R2': 2},
                   slams=[('ML', -7, -2, 0.40, 0.49), ('UL', -7, -2, 0.52, 0.61), ('R2', -6, 2, 0.62, 0.70)], recoil=2.4,
                   tents={'tA': (-35.0, 0.8, 0.24, 0.8, 12), 'tB': (-12.0, 0.8, 0.28, 0.8, 12)}),
    'nm3': dict(N=36, ms=67, low=(3.5, -0.2), spread={'legUL': (-12, -2), 'legUR': (12, -2)}, tw=(0.46, 0.72), tw_n=3,
                twitch={'legUL': (2, 4), 'legUR': (-2, 4)}, flare={'hornL': [-3, -3, -4], 'hornR': [2, 3, 3, 3, 3]}),
    'jug3': dict(N=36, ms=67, low=(3.5, -0.2), spread={'FL': (-9, -2), 'FR': (10, -2)}, tw=(0.46, 0.72), tw_n=2,
                 twitch={'FL': (2, 4), 'FR': (-2, 4)}),
    'nm4': dict(N=36, ms=67, low=(4.0, 0.3), spread={'L1': (-12, -3), 'L6': (8, -2)}, tw=(0.62, 0.72), tw_n=2, twitch={'L1': (2, 5)},
                slams=[('L2', -6, -3, 0.45, 0.54), ('L7', -5, 2, 0.56, 0.64)], recoil=1.8),
    'jug4': dict(N=38, ms=67, low=(4.5, 1.5), wide={'FL': -3, 'FR': 3}, spread={'FR': (5, -1)},
                 slams=[('FL', -7, -2, 0.42, 0.52), ('FR', -7, 2, 0.55, 0.65)], recoil=2.4),
    'nm5': dict(N=38, ms=67, low=(4.0, 1.0), shiver=1.0, tw=(0.46, 0.7), tw_n=3, twitch={'UL': (-1, 3)}, roll=1.5,
                tents={'tA': (-8.0, 0.6, 0.2, 0.8, 8), 'tB': (-14.0, 0.6, 0.24, 0.8, 8)}),
    # Juggernaut V/VI: the legs are bound to the hull in the approved rig, so no foot is lifted or slammed (it would leave the leg behind).
    # The weight is shown with the torso bone only: lower, brace, two heavy drops on planted feet, a slow lean and a shudder.
    'jug5': dict(N=40, ms=67, low=(4.5, 1.5), slams=[('A', 0, 0, 0.42, 0.53), ('F', 0, 0, 0.56, 0.67)], recoil=2.8, shiver=0.6, roll=1.5),
    'nm6': dict(N=40, ms=67, low=(3.0, 0.5), slams=[('HL', -5, 0, 0.48, 0.58), ('HR2', -5, 1, 0.60, 0.70)], recoil=1.5,
                tents={'wL': (-155.0, 0.0, 0.16, 0.8, 2), 'wR': (-25.0, 0.0, 0.16, 0.8, 2)}, wave_cycles=3,
                flare={'wL': [8, 0, 0, 0], 'wR': [-8, 0, 0, 0, 0]}),
    'jug6': dict(N=44, ms=67, low=(2.5, 1.0), slams=[('A', 0, 0, 0.44, 0.58), ('E', 0, 0, 0.60, 0.72)], recoil=2.2),
}


def jaw_007(f, t, spec):
    r = kt(t, [(0, 0), (0.3, 0), (0.45, 1), (0.72, 1), (0.88, 0.3), (1, 0)])
    spec['core']['jaw'] = (spec['core'].get('jaw', (0, 0, 0))[0] - 22 * r, 0, 0)
    spec['core']['head'] = (spec['core'].get('head', (0, 0, 0))[0] + 5 * r, 0, -1 * r)
    spec['body'] = (spec['body'][0], spec['body'][1], spec['body'][2] + 1.2 * r)
    return spec


CFG['007'] = dict(N=36, ms=83, low=(1.0, 0.0), spread={'clawFA': (-10, -2), 'clawFB': (-6, 0), 'clawRA': (8, -1)},
                  slams=[('clawFA', -8, -2, 0.50, 0.60)], recoil=2.0, extra=jaw_007, wave_cycles=3,
                  tents={'tentA': (-20.0, 0.3, 0.2, 0.7, 6), 'tentB': (15.0, 0.3, 0.22, 0.7, 6), 'tentC': (-45.0, 0.3, 0.24, 0.7, 6),
                         'tentL': (-170.0, 0.3, 0.2, 0.7, 6), 'tendD': (100.0, 0.0, 0.3, 0.6, 7), 'tendE': (0.0, 0.0, 0.3, 0.6, 7)})


def anims(form, idle0):
    cfg = CFG[form]
    fn = compose(idle0, cfg)
    return [('Victory', 'victory', fn, [cfg['ms']] * cfg['N']),
            ('VictoryIdle', 'vidle', vidle(idle0, fn, cfg['N']), [cfg['ms']] * 16)]
