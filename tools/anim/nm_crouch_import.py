"""Nightmare V and VI crouch from the owner's ChatGPT sheets (green background, assets/source/nm*_crouch_gen.webp).
Frame 1 of each sheet is the standing pose: it sets the size and position; the ground line and colours come from the in-game idle. Run tools/anim/grain.py afterwards."""
import sys
from PIL import Image

def key(im):
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if g > 110 and g > r * 1.35 and g > b * 1.35: px[x, y] = (0, 0, 0, 0)
    return im

def stats(ims):
    v = [p for im in ims for p in im.getdata() if p[3] > 200]
    m = [sum(p[i] for p in v) / len(v) for i in range(3)]
    return m, [(sum((p[i] - m[i]) ** 2 for p in v) / len(v)) ** 0.5 for i in range(3)]

for name, CW, CH in (('nm5', 143, 72), ('nm6', 275, 143)):
    D = 'assets/sprites/%s/' % name
    idle = Image.open(D + 'idle.png').convert('RGBA').crop((0, 0, CW, CH)); IB = idle.getbbox()
    cols = sorted({p[:3] for p in idle.getdata() if p[3] > 200})
    src = key(Image.open('assets/source/%s_crouch_gen.webp' % name).convert('RGBA'))
    al = src.getchannel('A'); ink = [al.crop((0, y, src.width, y + 1)).getbbox() is not None for y in range(src.height)]
    bands = []; y = 0      # the three poses are separated by empty rows, not by exact thirds
    while y < src.height:
        if ink[y]:
            y1 = y
            while y1 < src.height and ink[y1]: y1 += 1
            if y1 - y > 60: bands.append((y, y1))
            y = y1
        else: y += 1
    assert len(bands) == 3, bands
    cuts = []
    for y0, y1 in bands:
        f = src.crop((0, y0, src.width, y1)); b = f.getbbox(); cuts.append((f.crop(b), b[0]))
    k = (((IB[2] - IB[0]) * (IB[3] - IB[1])) / (cuts[0][0].width * cuts[0][0].height)) ** 0.5
    m, sd = stats([f for f, _ in cuts]); IM, ISD = stats([idle])
    lut = [[max(0, min(255, round((v - m[c]) * ISD[c] / sd[c] + IM[c]))) for v in range(256)] for c in range(3)]
    def shrink(f):
        s = f.convert('RGBa').resize((round(f.width * k), round(f.height * k)), Image.BOX).convert('RGBA'); px = s.load(); memo = {}
        for y in range(s.height):
            for x in range(s.width):
                r, g, b, a = px[x, y]
                if a < 110: px[x, y] = (0, 0, 0, 0); continue
                q = (lut[0][r], lut[1][g], lut[2][b])
                if q not in memo: memo[q] = min(cols, key=lambda c: (c[0] - q[0]) ** 2 * 2 + (c[1] - q[1]) ** 2 * 4 + (c[2] - q[2]) ** 2 * 3)
                px[x, y] = memo[q] + (255,)
        return s
    small = [shrink(f) for f, _ in cuts]
    mask = {(x, y) for y in range(CH) for x in range(CW) if idle.getpixel((x, y))[3]}
    def over(x):
        c = Image.new('RGBA', (CW, CH)); c.paste(small[0], (x, IB[3] - small[0].height), small[0])
        return sum(1 for p in mask if c.getpixel(p)[3])
    x0 = max(range(IB[0] - 6, IB[0] + 7), key=over)
    sheet = Image.new('RGBA', (CW * 3, CH))
    for i, s in enumerate(small):
        x = x0 + round((cuts[i][1] - cuts[0][1]) * k)
        sheet.paste(s, (i * CW + x, IB[3] - s.height))
    sheet.save(D + 'crouch.png')
    print(name, round(k, 3), IB, [sheet.crop((i * CW, 0, (i + 1) * CW, CH)).getbbox() for i in range(3)])
    if len(sys.argv) > 1:
        fr = [sheet.crop((i * CW, 0, (i + 1) * CW, CH)) for i in range(3)]
        z = 6 if name == 'nm5' else 3
        def on(f):
            c = Image.new('RGBA', (CW, CH), (150, 160, 175, 255)); c.alpha_composite(f); return c.resize((CW * z, CH * z), 0).convert('RGB')
        seq = [on(f) for f in [idle] * 4 + fr + [fr[2]] * 8 + [fr[1]]]
        seq[0].save(sys.argv[1] + '/%s_crouch.gif' % name, save_all=True, append_images=seq[1:], duration=90, loop=0)
        st = Image.new('RGB', (CW * z * 4, CH * z))
        for i, f in enumerate([idle] + fr): st.paste(on(f), (i * CW * z, 0))
        st.save(sys.argv[1] + '/%s_crouch_frames.png' % name)
