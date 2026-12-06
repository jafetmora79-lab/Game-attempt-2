"""Level 3 (VOSS'S VAULT) TEMPORARY art: level 1's kit and atlas repainted as dark vault steel with brass accents, same rectangles. Replace with a cut of the user's own sheets when they arrive.
Writes assets/expedition/atlas_l3.png and wallkit4_l3.png. Run after tools/build_exped_art.py. usage (repo root): python tools/build_vault_art.py"""
import numpy as np
from PIL import Image
def vault(src, out):
    a = np.array(Image.open(src).convert('RGBA')).astype(float); rgb = a[:, :, :3]; lum = rgb @ [0.35, 0.5, 0.15]; dull = (rgb.max(2) - rgb.min(2)) < 62
    a[:, :, :3] = np.where(dull[:, :, None], np.clip(lum[:, :, None] * (0.62, 0.64, 0.92), 0, 255), rgb)
    Image.fromarray(a.astype(np.uint8), 'RGBA').save(out); print('wrote', out)
vault('assets/expedition/atlas.png', 'assets/expedition/atlas_l3.png')
vault('assets/expedition/wallkit4.png', 'assets/expedition/wallkit4_l3.png')
