"""Replaces atlas sprites with the clean-background redraws from assets/drain/source/sheet4_props_clean.webp (transparent PNG-style sheet, ~3.5x the game's pixel scale).
Each loose box (sheet coords) is trimmed to its alpha, the 1px edge fringe is eroded, the art is area-downscaled to fit the old atlas rect (aspect kept, bottom-centred), alpha is made hard.
Run AFTER tools/clean_drain_atlas.py on the original atlas."""
import re, json
from PIL import Image, ImageFilter
SHEET = Image.open('assets/drain/source/sheet4_props_clean.webp').convert('RGBA')
s = open('data/drain_atlas.js').read(); names = json.loads(re.search(r'"names": (\{.*?\})(,|\})', s, re.S).group(1))
A = Image.open('assets/drain/atlas.png').convert('RGBA')
# atlas name -> loose box in sheet pixels
M = {
 'generator': (10, 170, 195, 416), 'tanks_twin': (190, 100, 394, 416), 'boiler': (400, 90, 748, 416), 'boiler_ladder': (748, 80, 872, 416), 'reactor': (940, 48, 1120, 416),
 'airlock': (4, 470, 268, 735), 'door_c3': (272, 485, 428, 728), 'door_plain': (430, 485, 562, 728), 'gate_arch': (564, 470, 768, 728), 'floodgate': (764, 465, 1028, 740), 'outlet_big': (1024, 478, 1242, 744),
 'lamp_strip': (22, 794, 226, 912), 'lamp_cage': (228, 815, 350, 896), 'cables': (352, 800, 580, 945), 'junction': (578, 798, 742, 947), 'chain_a': (760, 792, 798, 954), 'chain_b': (835, 792, 872, 954), 'coil': (880, 802, 1036, 916),
 'crate_wood': (188, 960, 338, 1120), 'barrel_bio': (346, 968, 466, 1138), 'barrel': (82, 1048, 188, 1218), 'crate_moss': (472, 966, 580, 1084), 'toolbox': (580, 992, 692, 1078), 'crate_tarp': (698, 968, 862, 1108),
 'crate_big': (548, 1098, 688, 1228), 'crate_steel': (186, 1124, 298, 1226), 'rocks': (692, 1118, 992, 1222), 'rubble': (862, 948, 1122, 1104), 'sign_bio': (992, 1114, 1114, 1226), 'sign_warn': (1112, 1110, 1232, 1226),
}
TOP = {'chain_a', 'chain_b'}
for n, box in M.items():
    x0, y0, w, h = names[n]; c = SHEET.crop(box); a = c.split()[3]
    a = a.point(lambda v: 255 if v > 60 else 0).filter(ImageFilter.MinFilter(3)); c.putalpha(a); bb = a.getbbox(); c = c.crop(bb)
    k = min(w / c.width, h / c.height); nw, nh = max(1, round(c.width * k)), max(1, round(c.height * k))
    pm = Image.new('RGBA', c.size, (0, 0, 0, 0)); px = c.load(); r, g, b, al = c.split()
    c2 = Image.merge('RGBA', (r, g, b, al)).resize((nw, nh), Image.BOX if k < 1 else Image.NEAREST); c2.putalpha(c2.split()[3].point(lambda v: 255 if v > 110 else 0))
    A.paste(Image.new('RGBA', (w, h), (0, 0, 0, 0)), (x0, y0))
    A.alpha_composite(c2, (x0 + (w - nw) // 2, y0 + (0 if n in TOP else h - nh)))
    print(n, (w, h), '<-', (nw, nh))
A.save('assets/drain/atlas.png')
