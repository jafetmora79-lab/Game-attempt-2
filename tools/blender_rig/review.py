"""Cheap review and export of rendered frames. Run from the repo root with system Python (needs Pillow).

    python tools/blender_rig/review.py <id> check [anim ...]          text only: frame counts, floor, game cell
    python tools/blender_rig/review.py <id> sheet [anim ...]          one small contact image, one row per anim
    python tools/blender_rig/review.py <id> compare [anim ...]        side-by-side GIFs: current game | new rig
    python tools/blender_rig/review.py <id> export <game_root> anim ...   write game strips (name each anim)

The anatomy file needs GAME = dict(sprites=..., cell=(w, h), anchor=(x, y)) for the monster's game strips.
"""
import glob
import importlib
import os
import sys

from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
BG = (74, 82, 94, 255)


def main():
    monster, cmd, rest = sys.argv[1], sys.argv[2], sys.argv[3:]
    A = importlib.import_module('anatomy_' + monster)
    gw, gh = A.GAME['cell']
    ox, oy = A.ANCHOR[0] - A.GAME['anchor'][0], A.ANCHOR[1] - A.GAME['anchor'][1]      # game cell inside the render
    out = A.OUT
    root = rest.pop(0) if cmd == 'export' else '.'
    anims = rest or sorted(os.listdir(out + '/frames'))
    if cmd == 'export' and not rest:
        sys.exit('export: name the approved anims, so old art is never overwritten by accident')

    def frames(a):
        return [Image.open(f).convert('RGBA') for f in sorted(glob.glob(f'{out}/frames/{a}/*.png'))]

    def current(a, base=os.environ.get('BTK_CURRENT', '.')):      # BTK_CURRENT: checkout holding the latest game art
        s = Image.open(os.path.join(base, A.GAME['sprites'], a + '.png')).convert('RGBA')
        return [s.crop((i * gw, 0, (i + 1) * gw, gh)) for i in range(s.width // gw)]

    def outside(boxes):
        return [i for i, b in enumerate(boxes) if b[0] < ox or b[1] < oy or b[2] > ox + gw or b[3] > oy + gh]

    if cmd == 'check':
        for a in anims:
            new = frames(a)
            boxes = [i.getbbox() for i in new]
            print(f'{a:12} frames {len(new)}/{len(current(a))}  below floor {max(b[3] for b in boxes) - A.ANCHOR[1]:+d}px'
                  f'  outside game cell {outside(boxes)}')
    elif cmd == 'sheet':
        rows = [frames(a) for a in anims]
        boxes = [i.getbbox() for r in rows for i in r]
        crop = (min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes))
        w, h, cols = crop[2] - crop[0], crop[3] - crop[1], 8
        lines = sum((len(r) + cols - 1) // cols for r in rows)
        sheet = Image.new('RGBA', (w * cols, h * lines), BG)
        y = 0
        for a, r in zip(anims, rows):
            for i, im in enumerate(r):
                sheet.alpha_composite(im.crop(crop), ((i % cols) * w, y + (i // cols) * h))
            ImageDraw.Draw(sheet).text((2, y + 1), a, fill='white')
            y += h * ((len(r) + cols - 1) // cols)
        k = max(1, min(3, 1600 // sheet.width))
        os.makedirs(out + '/review', exist_ok=True)
        sheet.resize((sheet.width * k, sheet.height * k), Image.NEAREST).save(out + '/review/sheet.png')
        print(out + '/review/sheet.png')
    elif cmd == 'compare':
        mod = importlib.import_module('poses_' + monster)
        durations = {stem: ms for _, stem, _, ms in mod.ANIMS}
        cw, ch = A.CELL
        for a in anims:
            pics = []
            for old, new in zip(current(a), frames(a)):
                c = Image.new('RGBA', (cw * 2, ch), BG)
                c.alpha_composite(old, (ox, oy))
                c.alpha_composite(new, (cw, 0))
                c = c.resize((cw * 6, ch * 3), Image.NEAREST)
                d = ImageDraw.Draw(c)
                d.text((12, 10), 'CURRENT GAME  ' + a, fill='white')
                d.text((cw * 3 + 12, 10), 'NEW RIG  ' + a, fill='white')
                pics.append(c.convert('RGB'))
            path = f'{out}/compare_{a}.gif'
            pics[0].save(path, save_all=True, append_images=pics[1:], duration=durations[a], loop=0, disposal=2)
            print(path)
    elif cmd == 'export':
        for a in anims:
            new = frames(a)
            # NEW_COUNT=1: the data (frames/ticks) is changed in the same commit, e.g. the longer victory displays
            assert os.environ.get('NEW_COUNT') or len(new) == len(current(a, root)), (a, 'frame count differs from the game strip')
            assert not outside([i.getbbox() for i in new]), (a, 'art would be cut by the game cell')
            strip = Image.new('RGBA', (gw * len(new), gh), (0, 0, 0, 0))
            for i, im in enumerate(new):
                strip.paste(im.crop((ox, oy, ox + gw, oy + gh)), (i * gw, 0))
            strip.save(os.path.join(root, A.GAME['sprites'], a + '.png'))
            print('exported', a, len(new))
    else:
        sys.exit(__doc__)


if __name__ == '__main__':
    main()
