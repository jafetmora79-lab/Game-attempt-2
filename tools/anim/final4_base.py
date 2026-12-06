"""Build a rig base cell for one of the final-four opponents from the approved full-size art (facing right after a mirror, scaled with a box filter, whole-pixel alpha).
usage: python tools/anim/final4_base.py bastion"""
import sys, numpy as np
from PIL import Image, ImageDraw
CFG = {'bastion': dict(src='bastion_full.webp', scale=0.125, cell=(240, 150), feet=138), 'ravager': dict(src='ravager_full.webp', scale=0.125, cell=(240, 150), feet=138),
       'myceliarch': dict(src='myceliarch_full.webp', scale=0.125, cell=(190, 150), feet=138), 'sovereign': dict(src='sovereign_full.webp', scale=0.105, cell=(170, 150), feet=142)}
def build(name, flip=True):
    c = CFG[name]; a = Image.open('assets/source/final4/' + c['src']).convert('RGBA')
    if flip: a = a.transpose(Image.FLIP_LEFT_RIGHT)
    a = a.crop(a.getchannel('A').point(lambda v: 255 if v > 128 else 0).getbbox())
    w, h = round(a.width * c['scale']), round(a.height * c['scale']); b = a.resize((w, h), Image.BOX)
    ar = np.array(b); ar[:, :, 3] = np.where(ar[:, :, 3] > 110, 255, 0); b = Image.fromarray(ar)
    cell = Image.new('RGBA', c['cell'], (0, 0, 0, 0)); cell.alpha_composite(b, ((c['cell'][0] - w) // 2, c['feet'] - h)); return cell
def grid(cell, path, k=4):
    bg = Image.new('RGBA', cell.size, (40, 40, 50, 255)); bg.alpha_composite(cell); bg = bg.resize((cell.width * k, cell.height * k), Image.NEAREST); d = ImageDraw.Draw(bg)
    for gx in range(0, cell.width, 20): d.line((gx * k, 0, gx * k, cell.height * k), fill=(255, 255, 255, 70)); d.text((gx * k + 2, 2), str(gx), fill=(255, 255, 0, 255))
    for gy in range(0, cell.height, 20): d.line((0, gy * k, cell.width * k, gy * k), fill=(255, 255, 255, 70)); d.text((2, gy * k + 2), str(gy), fill=(255, 255, 0, 255))
    bg.save(path)
if __name__ == '__main__':
    n = sys.argv[1]; cell = build(n); cell.save(f'assets/source/{n}_idle_approved.png'); grid(cell, f'docs/{n}_grid.png'); print(cell.size, cell.getchannel('A').getbbox())
