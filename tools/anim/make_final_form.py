"""Convert the approved final-form concept (assets/reference/final_form_new.png, white background, ~8x upscaled pixel art) into a game-density sprite: background removed, shrunk to the game's pixel density, palette-quantised, hard alpha.
No AI. python tools/anim/make_final_form.py [width]"""
import sys, numpy as np
from PIL import Image
import scipy.ndimage as ndi
W = int(sys.argv[1]) if len(sys.argv) > 1 else 150
src = Image.open('assets/reference/final_form_new.png').convert('RGBA'); a = np.array(src.convert('RGB')).astype(int); al = np.array(src)[..., 3]
if (al < 250).mean() > 0.05: fg = al > 128                                            # the concept already carries transparency
else:
    bgc = a.min(axis=2) > 232; lab, n = ndi.label(bgc); edge = set(lab[0, :]) | set(lab[-1, :]) | set(lab[:, 0]) | set(lab[:, -1]); fg = ~np.isin(lab, [e for e in edge if e])
fg = ndi.binary_opening(fg, iterations=2); lab, n = ndi.label(fg); sizes = ndi.sum(fg, lab, range(1, n + 1)); fg = lab == (1 + int(np.argmax(sizes)))
holes = ndi.binary_fill_holes(fg) & ~fg; hl, hn = ndi.label(holes)
for i in range(1, hn + 1):
    if (hl == i).sum() < 60: fg[hl == i] = True
ys, xs = np.where(fg); x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
rgb = Image.fromarray(a.astype('uint8')).crop((x0, y0, x1, y1)); mask = Image.fromarray((fg[y0:y1, x0:x1] * 255).astype('uint8'))
H = round(W * rgb.height / rgb.width); rgb = rgb.resize((W, H), Image.BOX); m = np.array(mask.resize((W, H), Image.BOX)) > 140
q = rgb.quantize(colors=48, method=Image.MEDIANCUT, dither=Image.NONE).convert('RGB'); out = np.dstack([np.array(q), (m * 255).astype('uint8')])
im = Image.fromarray(out, 'RGBA'); im.save('assets/source/stage6_new_sprite.png'); print(im.size)
