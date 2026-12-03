import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from layers import *
from layers3 import wall, structures, crowd, fences, floor, foreground, light
OUT = '../../assets/wip/pit/'; os.makedirs(OUT + 'layers', exist_ok=True)
names = [wall, structures, crowd, fences, floor, foreground, light]
Ls = [f() for f in names]
comp = Image.new('RGBA', (W, H), (0, 0, 0, 255))
for i, L in enumerate(Ls):
    L.im.save(OUT + f'layers/{i+1}_{L.name.split(" ", 1)[1].replace(" ", "_")}.png'); comp.alpha_composite(L.im)
comp.save(OUT + 'the_pit_480x270.png'); comp.resize((1920, 1080), Image.NEAREST).save(OUT + 'the_pit_1920x1080.png')
cols = {c[:3] for c in comp.getdata()}; print('colours used', len(cols))
