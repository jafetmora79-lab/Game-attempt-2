# Controller art for the controls page: owner's ChatGPT image, button labels painted out (the game shows the player's own bindings), reduced to game size.
import sys
from PIL import Image
im = Image.open('assets/source/pad_xbox_owner.webp').convert('RGBA'); W, H = im.size
assert (W, H) == (1536, 1024), (W, H)
px = im.load()
# label boxes (x0, y0, x1, y1): each row is refilled from the clean button surface at its two ends
for x0, y0, x1, y1 in [(1094, 332, 1162, 400), (1196, 426, 1268, 494), (994, 424, 1064, 496), (1096, 520, 1166, 592),     # Y B X A
                       (370, 80, 454, 138), (1080, 80, 1166, 138), (370, 194, 458, 248), (1074, 194, 1166, 248),          # LT RT LB RB
                       (640, 428, 702, 480), (830, 428, 894, 480)]:                                                       # view, menu
    for y in range(y0, y1):
        a, b = px[x0, y], px[x1, y]
        for x in range(x0, x1 + 1):
            t = (x - x0) / (x1 - x0); px[x, y] = tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(4))
assert im.getpixel((0, 0))[3] == 0, 'expected a transparent background'
rgba = im
box = rgba.getchannel('A').point(lambda v: 255 if v > 127 else 0).getbbox(); print('crop', box)
c = rgba; w = 200; h = round(c.height * w / c.width)
s = c.convert('RGBa').resize((w, h), Image.LANCZOS).convert('RGBA')
s.putalpha(s.getchannel('A').point(lambda v: 255 if v > 127 else 0))
s.save('assets/ui/pad_xbox.png'); print(w, h, w / c.width)
s.resize((w * 5, h * 5), Image.NEAREST).save(sys.argv[1])
