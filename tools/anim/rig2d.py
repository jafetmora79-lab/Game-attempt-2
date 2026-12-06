"""Reusable 2D pixel-creature rig (nearest-neighbour only, constant limb lengths).

A creature is a base sprite + a BODY ellipse + chains of joints. Every ink pixel outside the body is assigned to the nearest bone segment (so no limb is ever cut in two);
neighbouring parts share a 2-3 px overlap so joints stay closed when one rotates. A pose is: body offset/roll + a tip target (two-bone IK) or explicit angles per chain.
Rendering rotates each part layer about its joint in ONE nearest-neighbour resample (no blur, no cumulative rotation). Joints are snapped to whole pixels.
Reuse: write a small config (joints + gait/attack keyframes) per creature, see tools/anim/stage2.py.
"""
import math
from PIL import Image

class Rig:
    def __init__(self, base, body, chains, rigid=(), overlap=2.6, reach=4.6):
        """base: RGBA frame. body: (cx, cy, rx, ry). chains: {name: [(x,y) joints...]} (a chain of n joints has n-1 segments). rigid: names of chains drawn with the body (horns)."""
        self.base = base.convert('RGBA'); self.W, self.H = self.base.size; self.body = body; self.chains = chains; self.parts = {}
        bx, by, rx, ry = body; bp = self.base.load(); segs = []
        for name, js in chains.items():
            for i in range(len(js) - 1): segs.append((name, i, js[i], js[i + 1]))
        self.segs = segs
        layers = {(n, i): Image.new('RGBA', (self.W, self.H), (0, 0, 0, 0)) for n, i, _, _ in segs}; lp = {k: v.load() for k, v in layers.items()}
        bodyl = Image.new('RGBA', (self.W, self.H), (0, 0, 0, 0)); bl = bodyl.load()
        def sd(p, a, b):
            ax, ay = a; bx_, by_ = b; dx, dy = bx_ - ax, by_ - ay; t = max(0, min(1, ((p[0] - ax) * dx + (p[1] - ay) * dy) / (dx * dx + dy * dy))); return math.hypot(p[0] - ax - t * dx, p[1] - ay - t * dy)
        for y in range(self.H):
            for x in range(self.W):
                px = bp[x, y]
                if not px[3]: continue
                e = math.hypot((x - bx) / rx, (y - by) / ry)
                best = None; bd = 1e9
                for n, i, a, b in segs:
                    if n in rigid: continue
                    d = sd((x, y), a, b)
                    if d < bd: bd, best = d, (n, i, a, b)
                if e <= 1.0 or best is None or bd > (reach.get(best[0], reach.get('default', 4.6)) if isinstance(reach, dict) else reach): bl[x, y] = px; 
                else:
                    n, i, a, b = best; lp[(n, i)][x, y] = px
                    # share pixels with neighbours so joints never open: previous segment near the joint, body near the root
                    if i > 0 and math.hypot(x - a[0], y - a[1]) <= overlap: lp[(n, i - 1)][x, y] = px
                    if i + 1 < len(chains[n]) - 1 and math.hypot(x - b[0], y - b[1]) <= overlap: lp[(n, i + 1)][x, y] = px
                    if i == 0 and e <= 1.0 + overlap / max(rx, ry) * 1.6: bl[x, y] = px
        self.body_layer = bodyl; self.layers = layers
        self.rest = {n: [tuple(map(float, j)) for j in js] for n, js in chains.items()}
        self.len = {n: [math.dist(js[i], js[i + 1]) for i in range(len(js) - 1)] for n, js in chains.items()}
        self.ang0 = {n: [math.atan2(js[i + 1][1] - js[i][1], js[i + 1][0] - js[i][0]) for i in range(len(js) - 1)] for n, js in chains.items()}

    # ---- kinematics
    def ik2(self, name, hip, tip):
        """two-bone IK on a 2-segment chain; returns absolute segment angles (rad). Bend side is kept from the rest pose. Tip beyond reach is clamped (lengths stay constant)."""
        l1, l2 = self.len[name]; r = self.rest[name]; cross = (r[1][0] - r[0][0]) * (r[2][1] - r[1][1]) - (r[1][1] - r[0][1]) * (r[2][0] - r[1][0]); side = 1 if cross > 0 else -1
        dx, dy = tip[0] - hip[0], tip[1] - hip[1]; d = max(abs(l1 - l2) + 0.3, min(l1 + l2 - 0.05, math.hypot(dx, dy))); a = math.atan2(dy, dx)
        cosb = max(-1, min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))); b = math.acos(cosb)
        a1 = a - side * b; k = (hip[0] + l1 * math.cos(a1), hip[1] + l1 * math.sin(a1)); a2 = math.atan2(hip[1] + d * math.sin(a) - k[1], hip[0] + d * math.cos(a) - k[0])
        return [a1, a2]
    def chain_pts(self, name, hip, angs):
        pts = [hip]
        for l, a in zip(self.len[name], angs): p = pts[-1]; pts.append((p[0] + l * math.cos(a), p[1] + l * math.sin(a)))
        return pts

    # ---- rendering
    def _xf(self, layer, rest_pivot, new_pivot, dang):
        """rotate `layer` by dang about rest_pivot and put that pivot at new_pivot, nearest-neighbour; whole-pixel pivots."""
        rx, ry = rest_pivot[0] + 0.5, rest_pivot[1] + 0.5; nx, ny = round(new_pivot[0]) + 0.5, round(new_pivot[1]) + 0.5
        if abs(dang) < 1e-6 and abs(nx - rx) < 1e-6 and abs(ny - ry) < 1e-6: return layer
        c, s = math.cos(-dang), math.sin(-dang)          # inverse rotation: out -> in
        a, b, d, e = c, -s, s, c
        return layer.transform(layer.size, Image.AFFINE, (a, b, rx - (a * nx + b * ny), d, e, ry - (d * nx + e * ny)), resample=Image.NEAREST)
    def render(self, pose):
        """pose: {'body': (dx, dy, roll_deg), 'tips': {chain: (x, y)} for IK chains, 'angs': {chain: [abs angles]}, 'hips': optional per-chain override, 'order': optional list of chain names (back to front)}"""
        bdx, bdy, broll = pose.get('body', (0, 0, 0)); bx, by = self.body[0], self.body[1]; broll = math.radians(broll)
        def bt(p):        # body transform of a rest point (translate + roll about the body centre)
            x, y = p[0] - bx, p[1] - by; c, s = math.cos(broll), math.sin(broll); return (bx + bdx + x * c - y * s, by + bdy + x * s + y * c)
        out = Image.new('RGBA', (self.W, self.H), (0, 0, 0, 0))
        front = [n for n in pose.get('front', ())]; late = []
        for name in pose.get('order', list(self.chains)):
            if name in pose.get('hide', ()): continue
            if name in front: late.append(name); continue
            self._draw_chain(out, name, pose, bt, broll)
        out.alpha_composite(self._xf(self.body_layer, (bx, by), (bx + bdx, by + bdy), broll))
        for name in late: self._draw_chain(out, name, pose, bt, broll)
        return out
    def _draw_chain(self, out, name, pose, bt, broll):
        if True:
            js = self.rest[name]; hip = pose['hips'][name] if name in pose.get('hips', {}) else bt(js[0])
            if 'tips' in pose and name in pose['tips']: angs = self.ik2(name, hip, pose['tips'][name])
            elif 'angs' in pose and name in pose['angs']: angs = pose['angs'][name]
            else: angs = [a + broll for a in self.ang0[name]]
            pts = self.chain_pts(name, hip, angs)
            for i in reversed(range(len(js) - 1)):
                out.alpha_composite(self._xf(self.layers[(name, i)], js[i], pts[i], angs[i] - self.ang0[name][i]))
    def joints(self, pose):
        """joint positions of a pose for the preview overlay: {chain: [(x, y)...]}"""
        bdx, bdy, broll = pose.get('body', (0, 0, 0)); bx, by = self.body[0], self.body[1]; broll = math.radians(broll); res = {}
        def bt(p):
            x, y = p[0] - bx, p[1] - by; c, s = math.cos(broll), math.sin(broll); return (bx + bdx + x * c - y * s, by + bdy + x * s + y * c)
        for name, js in self.rest.items():
            hip = pose['hips'][name] if name in pose.get('hips', {}) else bt(js[0])
            if 'tips' in pose and name in pose['tips']: angs = self.ik2(name, hip, pose['tips'][name])
            elif 'angs' in pose and name in pose['angs']: angs = pose['angs'][name]
            else: angs = [a + broll for a in self.ang0[name]]
            res[name] = self.chain_pts(name, hip, angs)
        return res
