"""Gameplay preview: Specimen 007 (stage VI idle) standing on the fighting surface between layer 5 and the foreground layers."""
import glob, os
from PIL import Image
OUT = '../../assets/wip/pit/'
Ls = [Image.open(f).convert('RGBA') for f in sorted(glob.glob(OUT + 'layers/*.png'), key=lambda f: int(os.path.basename(f)[0]))]
mon = Image.open('../../assets/wip/pit/specimen007/idle_0.png').convert('RGBA').transpose(Image.FLIP_LEFT_RIGHT)      # the cleaned Specimen 007, facing right
comp = Image.new('RGBA', (480, 270), (0, 0, 0, 255))
for L in Ls[:5]: comp.alpha_composite(L)
fx, feet = 135, 238                                           # the monster stands left of centre, feet on the plates
def shadow(cx, cy, rx, ry, c):                                    # solid stepped ground-contact shadow (no dither)
    for dy in range(-ry, ry + 1):
        for dx in range(-rx, rx + 1):
            if (dx / rx) ** 2 + (dy / ry) ** 2 <= 1: comp.putpixel((cx + dx, cy + dy), c)
shadow(fx + 6, feet + 8, 62, 5, (24, 14, 14, 255)); shadow(fx + 6, feet + 8, 46, 3, (14, 8, 10, 255))
comp.alpha_composite(mon, (fx - 75, feet + 8 - 114))
for L in Ls[5:]: comp.alpha_composite(L)
comp.save(OUT + 'gameplay_preview_480x270.png'); comp.resize((1920, 1080), Image.NEAREST).save(OUT + 'gameplay_preview_1920x1080.png')
