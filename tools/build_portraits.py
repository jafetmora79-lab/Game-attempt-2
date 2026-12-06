"""Rebuilds every square portrait (champions and all forms of the specimen) from the sprite art, with the face in the middle.
Each entry is name: (face x, face y, window, brightness) in pixels of idle frame 0 (frame 0 starts at the left edge of the sheet, cell size from the data).
Writes assets/ui/portrait_<name>.png (32 px, HUD and Pit cards) and portrait_<name>_big.png (64 px, cinematic and intro card). Run: python tools/build_portraits.py"""
from PIL import Image, ImageEnhance
P = {
    # champions
    'leech': (124, 60, 68, 1.0), 'spitter': (171, 84, 78, 1.08), 'butcher': (170, 68, 74, 1.15), 'vesper': (141, 63, 74, 1.12),
    'bastion': (153, 94, 88, 1.1), 'ravager': (186, 72, 76, 1.1), 'myceliarch': (135, 66, 80, 1.15), 'sovereign': (96, 50, 72, 1.1),
    # the specimen: stages, then the two other lineages
    'stage1': (67, 45, 48, 1.3), 'stage2': (93, 51, 56, 1.3), 'stage3': (114, 71, 66, 1.3), 'stage4': (119, 59, 70, 1.3), 'stage5': (118, 73, 68, 1.3), 'specimen007': (120, 68, 88, 1.3),
    'jug3': (53, 47, 62, 1.15), 'jug4': (52, 43, 62, 1.15), 'jug5': (54, 43, 64, 1.15), 'jug6': (74, 50, 66, 1.15),
    'nm3': (57, 42, 62, 1.15), 'nm4': (51, 34, 58, 1.15), 'nm5': (49, 32, 52, 1.15), 'nm6': (100, 77, 62, 1.15),
}
CELLS = {'leech': (200, 104), 'spitter': (220, 152), 'butcher': (263, 134), 'vesper': (190, 146), 'bastion': (240, 150), 'ravager': (240, 150), 'myceliarch': (260, 150), 'sovereign': (170, 150),
         'stage1': (114, 82), 'stage2': (155, 98), 'stage3': (199, 132), 'stage4': (204, 116), 'stage5': (239, 139), 'specimen007': (263, 145),
         'jug3': (120, 85), 'jug4': (126, 80), 'jug5': (136, 80), 'jug6': (211, 107), 'nm3': (117, 88), 'nm4': (136, 79), 'nm5': (143, 72), 'nm6': (275, 143)}
BG = (27, 14, 16, 255)


def backdrop(n):
    """a dull red glow behind the head, so dark creatures still have an outline"""
    im = Image.new('RGBA', (n, n), BG)
    for y in range(n):
        for x in range(n):
            d = (((x - n / 2) ** 2 + (y - n / 2) ** 2) ** 0.5) / (n * 0.62)
            k = max(0.0, 1 - d)
            im.putpixel((x, y), (int(27 + 46 * k), int(14 + 14 * k), int(16 + 14 * k), 255))
    return im


for name, (fx, fy, win, bright) in P.items():
    w, h = CELLS[name]
    frame = Image.open('assets/sprites/%s/idle.png' % name).convert('RGBA').crop((0, 0, w, h))
    pad = Image.new('RGBA', (w + 256, h + 256), (0, 0, 0, 0)); pad.alpha_composite(frame, (128, 128))
    x0, y0 = fx - win // 2 + 128, fy - win // 2 + 128
    head = pad.crop((x0, y0, x0 + win, y0 + win))
    if bright != 1.0:
        a = head.getchannel('A'); head = ImageEnhance.Brightness(head.convert('RGB')).enhance(bright).convert('RGBA'); head.putalpha(a)
    full = backdrop(win); full.alpha_composite(head)
    for size, tail in ((32, ''), (64, '_big')):
        small = full.convert('RGB').resize((size, size), Image.BOX if size <= win else Image.NEAREST)
        small = ImageEnhance.Sharpness(small).enhance(1.35)
        small.quantize(48, dither=Image.NONE).convert('RGBA').save('assets/ui/portrait_%s%s.png' % (name, tail))
    print(name, 'ok')
