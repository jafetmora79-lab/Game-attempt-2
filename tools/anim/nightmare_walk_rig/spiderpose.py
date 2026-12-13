"""Shared choreography for the Nightmare spiders (Stage IV and up): a form config picks which leg does what.
cfg: strike (mid attack leg), second (leg beside it), high (overhead leg), sweep (floor leg), ground [legs],
upper [free legs], tents {name: bone count}, reach (scales every strike offset), lunge (scales body motion)."""
import math

from rigmath import TAU

ENV = (0.0, -0.25, 0.1, 0.5, 0.8, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 0.85, 0.6, 0.35, 0.15, 0.03)


def make(cfg):
    S, S2, H, SW = cfg['strike'], cfg['second'], cfg['high'], cfg['sweep']
    ground, upper, tents = cfg['ground'], cfg['upper'], cfg['tents']
    rx, ry, lg = cfg.get('reach', 1.0), cfg.get('reach_y', 1.0), cfg.get('lunge', 1.0)
    hs, roll = cfg.get('horn', 1.0), cfg.get('roll', 1.0)

    def pose(body=(0, 0, 0), feet=None, horn=0.0, ph=0.0):
        spec = dict(body=(body[0] * lg, body[1], body[2] * roll), core={}, shut=0.0, limb={}, tent={})
        for name, (dx, dy) in (feet or {}).items():
            spec['limb'][name] = (dx, dy, 0)
        for i, (name, n) in enumerate(tents.items()):
            spec['tent'][name] = dict(curl=[hs * horn * math.sin(ph + 0.7 * i - 0.5 * j) for j in range(n)])
        return spec

    def rows(lst):
        def fn(f):
            body, feet, horn = lst[f]
            return pose(body, feet, horn, ph=f * 0.9)
        return fn

    def idle(f):
        ph = TAU * f / cfg.get('idle_n', 16)
        feet = {leg: (1.5 * math.sin(ph + 1.0 + i), -1.8 * max(0.0, math.sin(ph + 2.1 * i))) for i, leg in enumerate(upper)}
        return pose((0, 1.3 * math.sin(ph), 1.2 * math.sin(ph + 0.6)), feet, horn=6.0, ph=ph)

    st = cfg.get('stride', 17)

    def walk(f, direction=1):
        feet = {}
        n = len(ground)
        for i, leg in enumerate(ground):
            k = (f + (i * 3) % 8) % 8
            if k < 5:
                feet[leg] = (direction * (-st + 2 * st * k / 4.0), 0.0)
            else:
                u = (k - 4) / 3.0
                feet[leg] = (direction * (st - 2 * st * u), -cfg.get('lift', 6.0) * math.sin(math.pi * u))
        ph = TAU * f / 8
        for i, leg in enumerate(upper):
            feet[leg] = (-direction * 5.0 * math.sin(ph + math.pi * i), -3.0 * max(0.0, math.cos(ph + math.pi * i)))
        for leg, lead in cfg.get('follow', {}).items():      # a claw drawn across another one moves with it, so they never come apart
            feet[leg] = feet[lead]
        return pose((0, 1.2 * abs(math.sin(ph)), -1.0 * math.sin(ph)), feet, horn=cfg.get('walk_horn', 7.0), ph=ph * 2)

    def retreat(f):
        return walk(7 - f, -1)

    A = [((3, 1, 5), {S: (7, -9), S2: (3, -1)}, 8), ((4, 1, 7), {S: (10, -12), S2: (4, -1)}, 10),
         ((-2, 0, -5), {S: (-10 * rx, 4 * ry), S2: (-3, 0)}, 14), ((-2, 1, -7), {S: (-11 * rx, 14 * ry), S2: (-3, 0)}, 16),
         ((-3, 0, -6), {S: (-11 * rx, 10 * ry), S2: (-4, 0)}, 12), ((-4, 0, -2), {S: (-12 * rx, 4)}, 8), ((0, 0, 0), {}, 6)]
    Hh = [((3, 1, 6), {H: (4, -6)}, 8), ((-1, -1, -2), {H: (-6 * rx, -14 * ry)}, 10), ((-3, -2, -4), {H: (-8 * rx, -24 * ry)}, 14),
          ((-5, -3, -6), {H: (-9 * rx, -30 * ry)}, 16), ((-4, -2, -4), {H: (-8 * rx, -26 * ry)}, 14), ((-1, 0, -1), {H: (-8, -12)}, 10),
          ((0, 0, 0), {}, 6)]
    L = [((3, 3, 3), {SW: (6, -1)}, 8), ((0, 3, 0), {SW: (-4, 0)}, 8), ((-4, 4, -4), {SW: (-22 * rx, 0)}, 10),
         ((-8, 4, -5), {SW: (-38 * rx, 0)}, 12), ((-6, 3, -4), {SW: (-28 * rx, 0)}, 10), ((-2, 1, -2), {SW: (-10, 0)}, 8), ((0, 0, 0), {}, 6)]
    Hit = [((6, 1, 8), {u: (4, -4) for u in upper}, 14), ((9, 2, 11), {u: (6, -6) for u in upper}, 18),
           ((4, 1, 4), {u: (2, -3) for u in upper}, 12), ((0, 0, 0), {}, 6)]
    B = [((-1, 1, -2), {u: (-5, 4) for u in upper}, 6), ((-1, 3, -3), {u: (-9, 8) for u in upper}, 5),
         ((-1, 4, -3), {u: (-10, 10) for u in upper}, 4)]
    def resample(lst, n, act):
        if n is None or n == len(lst):
            return lst
        out = []
        for i in range(n):
            if i <= act[0]:
                t = 3.0 * i / act[0]
            elif i <= act[1]:
                t = 3.0 + (i - act[0]) / float(act[1] - act[0])
            else:
                t = 4.0 + 2.0 * (i - act[1]) / (n - 1 - act[1])
            a, b = int(math.floor(t)), min(len(lst) - 1, int(math.floor(t)) + 1)
            u = t - a
            (b0, f0, h0), (b1, f1, h1) = lst[a], lst[b]
            body = tuple(x + (y - x) * u for x, y in zip(b0, b1))
            feet = {k: tuple(x + (y - x) * u for x, y in zip(f0.get(k, (0, 0)), f1.get(k, (0, 0)))) for k in set(f0) | set(f1)}
            out.append((body, feet, h0 + (h1 - h0) * u))
        return out

    def lin(lst, n):
        if n is None or n == len(lst):
            return lst
        out = []
        for i in range(n):
            t = i * (len(lst) - 1) / float(n - 1)
            a = int(t)
            b = min(len(lst) - 1, a + 1)
            u = t - a
            (b0, f0, h0), (b1, f1, h1) = lst[a], lst[b]
            out.append((tuple(x + (y - x) * u for x, y in zip(b0, b1)),
                        {k: tuple(x + (y - x) * u for x, y in zip(f0.get(k, (0, 0)), f1.get(k, (0, 0)))) for k in set(f0) | set(f1)},
                        h0 + (h1 - h0) * u))
        return out

    nn, act = cfg.get('n', {}), cfg.get('act', {})
    Hit = lin(Hit, nn.get('hit'))
    B = lin(B, nn.get('block'))
    A = resample(A, nn.get('attack'), act.get('attack'))
    Hh = resample(Hh, nn.get('high'), act.get('high'))
    L = resample(L, nn.get('low'), act.get('low'))
    legs = list(dict.fromkeys(list(ground) + list(upper) + [S, S2, H, SW]))

    def tuck(dy, dx=0.0):
        return {leg: (dx, dy) for leg in legs}

    J = [((0, 3, 0), {}, 6), ((-1, -2, -3), {}, 18), ((-1, -3, -4), tuck(-9), 22), ((-2, -2, -2), tuck(-4), 14), ((-1, 3, 1), {}, 6)]
    jump = rows(J)

    def victory(f):
        """16 frames: crouch, rear up and roar with the free legs waving overhead, hold with a beat, settle back to the stance."""
        vn = cfg.get('vic_n', 16)
        g = f * 16.0 / vn
        i0 = int(g)
        env = ENV[i0] + (ENV[min(i0 + 1, 15)] - ENV[i0]) * (g - i0)
        beat = math.sin(TAU * (g - 4) / 4.0) if 4 <= g <= 11 else 0.0
        wave = {leg: math.sin(TAU * g / 8.0 + i * math.pi) for i, leg in enumerate(list(upper) + [S, H])}
        feet = {leg: (4 * env + 3 * w * env, -20 * env - 4 * w * env) for leg, w in wave.items()}
        up = max(env, 0.0)
        return pose((-3 * up + 2 * min(env, 0.0), -3 * up + 2 * beat * up - 3 * min(env, 0.0), 13 * up + 4 * min(env, 0.0)), feet, 6 + 10 * up, ph=f * 0.9)

    return dict(vn=cfg.get('vic_n', 16), vms=cfg.get('vic_ms', 67), jump=jump, victory=victory, pose=pose, idle=idle, walk=walk, retreat=retreat, attack=rows(A), high=rows(Hh), low=rows(L), hit=rows(Hit),
                block=rows(B))


def anims(m, ticks=None, ms=None):
    ms = ms or {}
    tk = lambda key, dflt: [round(t * 16.7) for t in ticks[key][:-1]] + [330] if ticks and key in ticks else dflt
    return [('Idle', 'idle', m['idle'], ms.get('idle', [67] * 16)), ('Walk', 'walk', m['walk'], ms.get('walk', [83] * 8)),
            ('BasicAttack', 'attack', m['attack'], tk('attack', [33, 33, 33, 33, 33, 50, 330])),
            ('HighAttack', 'high', m['high'], tk('high', [50, 50, 33, 33, 33, 50, 330])),
            ('LowAttack', 'low', m['low'], tk('low', [33, 33, 50, 33, 33, 50, 330])),
            ('HitReaction', 'hit', m['hit'], ms.get('hit', [67, 67, 67, 400])), ('Block', 'block', m['block'], ms.get('block', [50, 50, 500]))]


def anims_jv(m):
    return [('Jump', 'jump', m['jump'], [83, 83, 83, 83, 400]), ('Victory', 'victory', m['victory'], [m['vms']] * m['vn'])]
