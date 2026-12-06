"""Back-room lab (Stage I-III tank): the old painted tank (inner frame inside the glass) is replaced by the user's clean tank (assets/reference/lab_tank1_new.webp, transparent background),
downscaled and composited over the original room (assets/source/lab_bg_orig.png). Prints the glass rectangle that labui.js / lineage.js / data/lab.js use.
 python tools/build_lab_tank1.py"""
from PIL import Image
import numpy as np
S = 0.18; BX0, BX1, BY0, BY1 = 124, 1009, 18, 1266                 # ink box of the artwork
GX0, GX1, GY0, GY1 = 248, 889, 385, 1062                           # glass interior in the artwork
CX, GBOT = 245, 172                                                # game: tank centre x, glass bottom (= the specimen's floor)
src = Image.open('assets/reference/lab_tank1_new.webp').convert('RGBA').crop((BX0, BY0, BX1 + 1, BY1 + 1))
w, h = round(src.width * S), round(src.height * S)
art = src.convert('RGBa').resize((w, h), Image.LANCZOS).convert('RGBA')
px = CX - round(((GX0 + GX1) / 2 - BX0) * S); py = GBOT - round((GY1 - BY0) * S)
bg = Image.open('assets/source/lab_bg_orig.png').convert('RGBA'); bg.alpha_composite(art, (px, py))
bg.convert('RGB').save('assets/lab/lab_bg.png')
gx = px + round((GX0 - BX0) * S); gy = py + round((GY0 - BY0) * S); gw = round((GX1 - GX0) * S); gh = GBOT - gy
print('art', px, py, w, h, '| glass x', gx, 'y', gy, 'w', gw, 'h', gh)
