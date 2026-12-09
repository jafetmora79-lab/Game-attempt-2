"""Extend a 792-wide PixelLab arena preview to the game's 1200x270 symmetric world (same method as build_hollow_world.py).
Usage: PIXELLAB_KEY_FILE=... python tools/extend_arena.py <preview name in assets/source/pixellab/arena> <arena id> "<what the room looks like>"
1. the preview shifted left by OFF becomes the composition reference of a second generation that continues the room to the right (25 credits),
2. the two are joined along a minimum-difference seam, 3. the right half is mirrored about the centre line (x = 396 of the preview) -> assets/arena/<id>/world_flat.png (1200x270)."""
import sys, os, subprocess
import numpy as np
from PIL import Image
name, aid, desc = sys.argv[1], sys.argv[2], sys.argv[3]
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); d = os.path.join(root, 'assets', 'source', 'pixellab', 'arena') + os.sep
OFF, X0, X1, MID = int(os.environ.get('OFF', 214)), 540, 640, 396      # OFF 492 = the reference holds only the plain right-hand bays (no centrepiece to copy)
TAG = os.environ.get('TAG', '')
A = Image.open(d + name + '.png').convert('RGB'); a = np.asarray(A)
ref = np.zeros((270, 792, 3), np.uint8); keep = 792 - OFF; ref[:, :keep] = a[:, OFF:]; ref[:, keep:] = a[:, 791:792]    # right side smeared: the model fills it in
Image.fromarray(ref).save(d + aid + TAG + '_extE_ref.png')
cmd = [sys.executable, os.path.join(root, 'tools', 'pl_arena.py'), aid + TAG + '_extE', '792', '270', '11', 'side-view fighting game arena, continuing to the right: ' + desc, d + aid + TAG + '_extE_ref.png', d + name + '.png',
       'continue this room seamlessly to the right: the left part is already drawn, paint the next bay of the same room on the right with the same floor line, lighting and style', 'pixel density, rendering style, palette, floor perspective']
if not os.environ.get('SKIP_GEN'): print(subprocess.run(cmd, capture_output=True, text=True, cwd=root).stdout[-300:])
E = Image.open(d + aid + TAG + '_extE.png').convert('RGB'); e = np.asarray(E).astype(float); af = a.astype(float)
W = OFF + 792; diff = np.abs(af[:, X0:X1] - e[:, X0 - OFF:X1 - OFF]).sum(2); H, w = diff.shape
cost = diff.copy(); back = np.zeros((H, w), int)
for y in range(1, H):
    for x in range(w):
        lo, hi = max(0, x - 1), min(w, x + 2); k = lo + int(np.argmin(cost[y - 1, lo:hi])); cost[y, x] += cost[y - 1, k]; back[y, x] = k
x = int(np.argmin(cost[-1])); seam = [0] * H
for y in range(H - 1, -1, -1): seam[y] = x; x = back[y, x]
full = np.zeros((270, W, 3), np.uint8); full[:, :792] = a
for y in range(270): s = X0 + seam[y]; full[y, s:] = np.asarray(E)[y, s - OFF:]
full = Image.fromarray(full); R = full.crop((MID, 0, W, 270)); L = R.transpose(Image.FLIP_LEFT_RIGHT)
world = Image.new('RGB', (L.width + R.width, 270)); world.paste(L, (0, 0)); world.paste(R, (L.width, 0)); cut = (world.width - 1200) // 2; world = world.crop((cut, 0, cut + 1200, 270))
os.makedirs(os.path.join(root, 'assets', 'arena', aid), exist_ok=True); world.save(os.path.join(root, 'assets', 'arena', aid, 'world_flat' + TAG + '.png')); full.save(d + aid + '_joined_right.png'); print(aid, world.size)
