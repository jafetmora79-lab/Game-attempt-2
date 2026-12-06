"""Segmented-body rig for worm-like creatures (the Leech). The approved body is cut into rigid vertical segments at its ring grooves; each segment is moved by whole pixels (dx, dy) per frame and the head segment may roll about its neck.
Segments carry a margin of neighbouring body texture so peristaltic gaps stay closed. One nearest-neighbour paste per segment from the ORIGINAL art; no scaling. Used by tools/anim/leech.py."""
import math
from PIL import Image
class SegRig:
    def __init__(self, base, cuts, margin=10, head_pivot=None):
        self.base = base.convert('RGBA'); self.W, self.H = self.base.size; self.cuts = cuts; self.margin = margin; self.pivot = head_pivot
        edges = [0] + list(cuts) + [self.W]; self.edges = edges; self.n = len(edges) - 1
        self.cen = []
        ys = self.base.getchannel('A').point(lambda a: 255 if a else 0)
        for i in range(self.n):
            box = (edges[i], 0, edges[i + 1], self.H); bb = ys.crop(box).getbbox(); self.cen.append(((edges[i] + edges[i + 1]) / 2, (bb[1] + bb[3]) / 2 if bb else self.H / 2))
    def render(self, seg, head_roll=0, canvas=None):
        """seg = [(dx, dy)] per segment, tail -> head. head_roll in degrees (+ = head tip up for a right-facing creature)."""
        W, H = canvas or (self.W, self.H); out = Image.new('RGBA', (W, H), (0, 0, 0, 0)); m = self.margin
        order = list(range(self.n))
        for i in order:
            xa, xb = self.edges[i], self.edges[i + 1]; a = max(0, xa - (m if i else 0)); b = min(self.W, xb + (m if i < self.n - 1 else 0))
            layer = self.base.crop((a, 0, b, self.H)); dx, dy = seg[i]
            if i == self.n - 1 and head_roll and self.pivot:
                full = Image.new('RGBA', (self.W, self.H), (0, 0, 0, 0)); full.paste(layer, (a, 0)); full = full.rotate(head_roll, resample=Image.NEAREST, center=self.pivot)
                out.alpha_composite(full, (int(dx), int(dy)))
            else: out.alpha_composite(layer, (int(a + dx), int(dy)))
        return out
    def joints(self, seg):
        return {'SEG': [[self.cen[i][0] + seg[i][0], self.cen[i][1] + seg[i][1]] for i in range(self.n)]}
