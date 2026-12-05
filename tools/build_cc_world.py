"""Corrosion Chamber world: joins the generated centre (cc_preview2, 792 wide) to the generated right-hand bay (cc_extE, offset 240) along a minimum-difference seam,
then mirrors the right half about the door so the arena is symmetric around the B-03 door (the approved concept is symmetric). No credits. -> assets/arena/corrosion/world_flat.png (1200x270)"""
import numpy as np, os
from PIL import Image
d = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'source', 'pixellab', 'arena') + os.sep
A = Image.open(d + 'cc_preview2.png').convert('RGB'); E = Image.open(d + 'cc_extE2.png').convert('RGB'); OFF = 196; X0, X1 = 560, 640
W = OFF + 792; S = Image.new('RGB', (W, 270)); S.paste(A, (0, 0))
a = np.asarray(A).astype(float); e = np.asarray(E).astype(float); band = slice(X0, X1)
diff = np.abs(a[:, band] - e[:, X0 - OFF:X1 - OFF]).sum(2) ; H, w = diff.shape
cost = diff.copy(); back = np.zeros((H, w), int)
for y in range(1, H):
    for x in range(w):
        lo, hi = max(0, x - 1), min(w, x + 2); k = lo + int(np.argmin(cost[y - 1, lo:hi])); cost[y, x] += cost[y - 1, k]; back[y, x] = k
x = int(np.argmin(cost[-1])); seam = [0] * H
for y in range(H - 1, -1, -1): seam[y] = x; x = back[y, x]
out = np.asarray(A).copy(); full = np.zeros((270, W, 3), np.uint8); full[:, :792] = out
for y in range(270):
    s = X0 + seam[y]; full[y, s:] = np.asarray(E)[y, s - OFF:]
full = Image.fromarray(full)
# door core C = x300..492 of the centre; R = everything right of x492 (540 px); L = mirror(R)
C = full.crop((300, 0, 492, 270)); R = full.crop((492, 0, W, 270)); L = R.transpose(Image.FLIP_LEFT_RIGHT)
world = Image.new('RGB', (L.width + C.width + R.width, 270)); world.paste(L, (0, 0)); world.paste(C, (L.width, 0)); world.paste(R, (L.width + C.width, 0))
pad = (1200 - world.width) // 2
if pad > 0:
    big = Image.new('RGB', (1200, 270)); big.paste(world, (pad, 0)); big.paste(world.crop((0, 0, pad, 270)).transpose(Image.FLIP_LEFT_RIGHT), (0, 0)); big.paste(world.crop((world.width - pad, 0, world.width, 270)).transpose(Image.FLIP_LEFT_RIGHT), (pad + world.width, 0)); world = big
else:
    cut = -pad; world = world.crop((cut, 0, cut + 1200, 270))
# the centre image carries a floor grate strip (rows 243-258) that the side bay lacks: it is continued across the whole floor by tiling the centre's own strip (ping-pong, so no seam), feathered into the tiles above and below
GR0, GR1 = 243, 259; strip = np.asarray(A)[GR0:GR1, 0:396].copy(); pp = np.concatenate([strip, strip[:, ::-1]], 1); wd = np.asarray(world).copy()
for x in range(1200):
    src = pp[:, (x + 7) % pp.shape[1]]
    for k, y in enumerate(range(GR0, GR1)):
        f = min(1.0, (k + 1) / 3.0, (GR1 - y) / 3.0); wd[y, x] = (wd[y, x] * (1 - f) + src[k] * f).astype(np.uint8)
world = Image.fromarray(wd)
os.makedirs(d + '../../../arena/corrosion', exist_ok=True); world.save(d + '../../../arena/corrosion/world_flat.png'); full.save(d + 'cc_joined_right.png'); print(world.size, 'seam x', X0 + min(seam), X0 + max(seam))
