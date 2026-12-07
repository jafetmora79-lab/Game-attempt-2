"""The lair door of each dungeon, from the PixelLab sheets (assets/source/pixellab/exped/door_l1..3.png, front view above, top view below).
Writes assets/expedition/doors.png at screen pixels (the world is drawn at 2x): one 112 px row per level: the front view (108 x 52, a door
in an east-west wall) at x 0 and the top view turned upright (28 x 108, a door in a north-south wall) at x 112.
A door opening is 3 tiles = 96 screen pixels; the frame overlaps the wall a little.
python tools/build_exped_doors.py   (run from the repo root)"""
import numpy as np
from PIL import Image

ROW, SIDE_X = 112, 112


def pieces(im):
    """the front view and the top view: the two blocks of ink separated by empty rows"""
    a = np.array(im)[..., 3] > 128
    rows = np.nonzero(a.any(1))[0]
    cuts = np.nonzero(np.diff(rows) > 4)[0]
    assert len(cuts) >= 1, 'expected two separate pieces'
    c = cuts[np.argmax(np.diff(rows)[cuts])]
    spans = [(rows[0], rows[c] + 1), (rows[c + 1], rows[-1] + 1)]
    return [im.crop((0, y0, im.width, y1)).crop(im.crop((0, y0, im.width, y1)).getbbox()) for y0, y1 in spans]


def shrink(im, size):
    out = np.array(im.convert('RGBa').resize(size, Image.LANCZOS).convert('RGBA'))
    mask = out[..., 3] > 110
    out[..., 3] = np.where(mask, 255, 0)
    p = np.pad(mask, 1)
    edge = mask & ~(p[:-2, 1:-1] & p[2:, 1:-1] & p[1:-1, :-2] & p[1:-1, 2:])
    out[edge, :3] = (out[edge, :3] * 0.5).astype(np.uint8)
    return Image.fromarray(out, 'RGBA')


def main():
    sheet = Image.new('RGBA', (140, ROW * 3))
    for i in range(3):
        front, top = pieces(Image.open('assets/source/pixellab/exped/door_l%d.png' % (i + 1)).convert('RGBA'))
        sheet.paste(shrink(front, (108, 52)), (0, i * ROW))
        sheet.paste(shrink(top, (108, 28)).transpose(Image.ROTATE_90), (SIDE_X, i * ROW))
    sheet.save('assets/expedition/doors.png', optimize=True)
    print('assets/expedition/doors.png', sheet.size)


if __name__ == '__main__':
    main()
