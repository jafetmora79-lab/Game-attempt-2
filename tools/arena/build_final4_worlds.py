"""Build the four final-championship arena worlds (1200x270, floor line y=236) from the approved 16:9 backgrounds in assets/source/final4/arenas/.
The picture is reduced with a box filter to 270 px tall (480 wide, no stretching), kept as the central screen, and extended to 1200 wide by reflecting its outer 360 px on each side (a seamless continuation of the
railing, floor and wall panels; the reflected wings never contain the central landmark). Output: assets/arena/<id>/world.png + an empty bodies.png (no tank bodies yet)."""
import os, numpy as np
from PIL import Image
ARENAS = {'foundry': 'foundry.webp', 'brokencage': 'brokencage.webp', 'labzero': 'labzero.webp', 'ascension': 'ascension.webp'}
def build(aid, src):
    im = Image.open('assets/source/final4/arenas/' + src).convert('RGB'); w = round(im.width * 270 / im.height); im = im.resize((w, 270), Image.BOX)
    if w != 480: im = im.crop(((w - 480) // 2, 0, (w - 480) // 2 + 480, 270))
    a = np.array(im); left = a[:, :360][:, ::-1]; right = a[:, -360:][:, ::-1]; world = np.concatenate([left, a, right], axis=1)
    q = Image.fromarray(world).quantize(96, method=Image.MEDIANCUT, dither=Image.NONE).convert('RGB')
    os.makedirs('assets/arena/' + aid, exist_ok=True); q.save(f'assets/arena/{aid}/world.png'); Image.new('RGBA', (1, 1)).save(f'assets/arena/{aid}/bodies.png'); print(aid, q.size)
if __name__ == '__main__':
    for k, v in ARENAS.items(): build(k, v)
