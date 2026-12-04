"""Dark selective outline: every opaque pixel that touches transparency (4-neighbourhood) is darkened to a deep shade of its own hue, like the Stage sprites and Specimen 007
(their edge ring averages brightness .10; the Butcher and Leech originally had .45 / .60, which made them look cut out and unlit). No growth: the silhouette stays the same size."""
import numpy as np
from PIL import Image
def outline(img, strength=1.0):
    a = np.array(img.convert('RGBA')); al = a[..., 3] > 0; pad = np.pad(al, 1)
    inner = pad[:-2, 1:-1] & pad[2:, 1:-1] & pad[1:-1, :-2] & pad[1:-1, 2:]; edge = al & ~inner
    c = a[..., :3].astype(float); dark = np.stack([c[..., 0] * 0.22 + 14, c[..., 1] * 0.16 + 5, c[..., 2] * 0.18 + 8], -1)
    c[edge] = c[edge] * (1 - strength) + dark[edge] * strength; a[..., :3] = np.clip(c, 0, 255).astype(np.uint8)
    return Image.fromarray(a, 'RGBA')
