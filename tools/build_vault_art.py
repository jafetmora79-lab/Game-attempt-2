"""Level 3 (VOSS'S VAULT) art. Walls: the user's sheet assets/source/chatgpt/vault_walls.webp (same layout as the level 1 kit). Floor: the plates of that sheet's example room.
Props: the user's vault_props.webp. Every level 1 name keeps its rectangle (the rare sample node is added); what no sheet covers is level 1 art repainted dark.
Writes assets/expedition/atlas_l3.png, wallkit4_l3.png and data/expedition_art_l3.js. Run after tools/build_exped_art.py. usage (repo root): python tools/build_vault_art.py"""
import json, re, subprocess, sys
import numpy as np
from PIL import Image
SRC = 'assets/source/chatgpt/'
sheet = Image.open(SRC + 'vault_walls.webp').convert('RGB')
sheet.crop((0, 0, 790, 1024)).save(SRC + 'vault_kit.png')
subprocess.check_call([sys.executable, 'tools/build_wallkit4.py', SRC + 'vault_kit.png', 'assets/expedition/wallkit4_l3.png', 'own'])
a = np.array(Image.open('assets/expedition/atlas.png').convert('RGBA')).astype(float); rgb = a[:, :, :3]; lum = rgb @ [0.35, 0.5, 0.15]; dull = (rgb.max(2) - rgb.min(2)) < 62
a[:, :, :3] = np.where(dull[:, :, None], np.clip(lum[:, :, None] * (0.62, 0.64, 0.92), 0, 255), rgb); atlas = Image.fromarray(a.astype(np.uint8), 'RGBA')
rects = json.loads(re.search(r'EXPEDITION_ART = (\{.*\});', open('data/expedition_art.js').read()).group(1))
# one clean plate of the example floor; its brass seam is softened so a whole room of them does not read as a grid of frames
plate = np.array(sheet.crop((1030, 383, 1161, 514)).resize((32, 32), Image.BOX)).astype(float)
mean = plate[5:27, 5:27].reshape(-1, 3).mean(0)
for d in range(3):
    k = (0.5, 0.4, 0.2)[d]
    for sl in (np.s_[d, :], np.s_[31 - d, :], np.s_[:, d], np.s_[:, 31 - d]): plate[sl] = plate[sl] * (1 - k) + mean * k
def put(key, tile):
    x, y, w, h = rects[key]; atlas.paste(Image.fromarray(np.dstack([np.clip(tile, 0, 255), np.full((32, 32), 255)]).astype(np.uint8), 'RGBA'), (x, y))
put('floorM', plate)
put('floorB', np.concatenate([plate[:, :3], plate[:, 3:29][:, ::-1], plate[:, 29:]], 1))      # the same plate, brushed the other way
v = plate.copy(); v[5:27, 5:27] *= 0.86; put('floorReinf', v)
# doorway stripes in the sheet's red
x, y, w, h = rects['floorHazard']; z = np.array(atlas.crop((x, y, x + w, y + h))).astype(float); yellow = (z[:, :, 0] - z[:, :, 2] > 50) & (z[:, :, 1] - z[:, :, 2] > 30)
z[yellow, 1] *= 0.25; z[yellow, 2] *= 0.6; atlas.paste(Image.fromarray(z.astype(np.uint8), 'RGBA'), (x, y))
# ---- the user's props (assets/source/chatgpt/vault_props.webp, 4 x 3, same slot order as level 2's sheet)
sys.path.insert(0, 'tools/anim')
from leech_import import shrink
ps = np.array(Image.open(SRC + 'vault_props.webp').convert('RGB')).astype(int); H, W = ps.shape[:2]
NAMES = ['capsule', 'capsuleBroken', 'boxes', 'safe', 'safeBroken', 'scanner', 'canister', 'cables', 'spill', 'torn', 'grate', 'vial']
prop = {}
for i, n in enumerate(NAMES):
    c = ps[(i // 4) * H // 3:(i // 4 + 1) * H // 3, (i % 4) * W // 4:(i % 4 + 1) * W // 4]
    ink = ~((c[:, :, 0] > 150) & (c[:, :, 2] > 150) & (c[:, :, 1] < 110)); ys, xs = np.nonzero(ink); box = (slice(ys.min(), ys.max() + 1), slice(xs.min(), xs.max() + 1))
    prop[n] = np.dstack([c[box], np.where(ink[box], 255, 0)]).astype(np.uint8)
def fit(name, w, h, middle=False):
    p = prop[name]; im = shrink(p, min(w / p.shape[1], h / p.shape[0])); out = Image.new('RGBA', (w, h))
    out.paste(im, ((w - im.width) // 2, (h - im.height) // 2 if middle else h - im.height), im); return out
def paint(key, name, middle=False): x, y, w, h = rects[key]; atlas.paste(fit(name, w, h, middle), (x, y))
for key, name in (('pTankL', 'capsule'), ('pTankLDmg', 'capsuleBroken'), ('pTank', 'capsule'), ('pTankDmg', 'capsuleBroken'), ('pBarrel', 'canister'), ('pDrum', 'canister'), ('barrel', 'canister'), ('pVent', 'canister'),
                  ('pCrateL', 'safe'), ('crate', 'boxes'), ('pCrateS', 'boxes'), ('pCrateDmg', 'safeBroken'), ('pDebris', 'safeBroken'), ('pWorkL', 'scanner'), ('pWork', 'scanner'), ('terminal', 'scanner'), ('pCase', 'cables'), ('pPipes', 'cables')):
    paint(key, name)
# the vault is sealed, not infested: the growths become spills and torn floor cabling, the corner tendrils disappear
for key, name in (('orgStain', 'spill'), ('oResidue', 'spill'), ('oMoss', 'spill'), ('orgRoots', 'torn'), ('oFloorTend', 'torn'), ('orgPods', 'torn'), ('orgEggs', 'spill'), ('oEggStalk', 'torn'), ('orgFungus', 'spill'), ('oDrain', 'grate')):
    paint(key, name, True)
for key in ('orgCornerL', 'orgCornerR', 'orgBase'): x, y, w, h = rects[key]; atlas.paste(Image.new('RGBA', (w, h)), (x, y))
# ---- new: the rare sample node (full and emptied)
full = fit('vial', 20, 26); e = np.array(full).astype(float); e[:, :, :3] *= 0.4
out = Image.new('RGBA', (atlas.width, atlas.height + 28)); out.paste(atlas, (0, 0))
out.paste(full, (0, atlas.height + 1)); out.paste(Image.fromarray(e.astype(np.uint8), 'RGBA').resize((20, 15), Image.NEAREST), (21, atlas.height + 1))
rects['nRare'] = [0, atlas.height + 1, 20, 26]; rects['nRareDep'] = [21, atlas.height + 1, 20, 15]
out.save('assets/expedition/atlas_l3.png'); print('wrote assets/expedition/atlas_l3.png')
open('data/expedition_art_l3.js', 'w').write('/* generated by tools/build_vault_art.py: rectangles inside assets/expedition/atlas_l3.png */\nwindow.BTK = window.BTK || {};\nBTK.EXPEDITION_ART_L3 = ' + json.dumps(rects) + ';\n')
