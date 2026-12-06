"""Prototype: rigid leg-cutout walk for Stage II (no AI, no resampling beyond nearest-neighbour rotation of whole leg pieces about their hip)."""
import math, sys
from PIL import Image, ImageEnhance
CW, CH, N = 155, 98, 12
base = Image.open('assets/sprites/stage2/idle.png').convert('RGBA').crop((0, 0, CW, CH))
# name: (x0, y0, x1, y1 region, pivot (hip), set 0/1, side sign)
LEGS = {
  'UL': ((56, 34, 79, 56), (79, 45), 0, -1), 'LL': ((56, 56, 82, 80), (82, 58), 1, -1),
  'UR': ((106, 34, 126, 56), (106, 45), 1, 1), 'LR': ((103, 56, 126, 80), (102, 58), 0, 1),
  'ML': ((83, 61, 93, 80), (88, 60), 1, -1), 'MR': ((93, 59, 102, 72), (98, 59), 0, 1)}
def piece(reg):
    m = Image.new('L', (CW, CH), 0); x0, y0, x1, y1 = reg; m.paste(255, (x0, y0, x1, y1))
    p = Image.new('RGBA', (CW, CH), (0, 0, 0, 0)); p.paste(base, (0, 0), m); return p, m
body = base.copy(); pieces = {}
for k, (reg, piv, st, sg) in LEGS.items():
    p, m = piece(reg); pieces[k] = p; clear = Image.new('RGBA', (CW, CH), (0, 0, 0, 0)); body.paste(clear, (0, 0), m)
def frame(i, amp=15):
    ph = 2 * math.pi * i / N; out = Image.new('RGBA', (CW, CH), (0, 0, 0, 0)); dy = -round(abs(math.sin(ph)) * 1)
    out.alpha_composite(body, (0, dy))
    for k, (reg, piv, st, sg) in LEGS.items():
        a = ph + (math.pi if st else 0); ang = amp * math.sin(a) * sg; lift = -round(max(0, math.cos(a)) * 2)
        r = pieces[k].rotate(ang, resample=Image.NEAREST, center=piv)
        out.alpha_composite(r, (0, lift + dy))
    return out
if __name__ == '__main__':
    K = 6; fr = []
    for i in range(N):
        f = frame(i).crop((40, 18, 140, 90)); bg = Image.new('RGBA', f.size, (27, 14, 16, 255)); bg.alpha_composite(ImageEnhance.Brightness(f).enhance(1.3) if False else f)
        fr.append(bg.resize((f.width * K, f.height * K), Image.NEAREST).convert('P', palette=Image.ADAPTIVE))
    fr[0].save('docs/leg_proto_stage2.gif', save_all=True, append_images=fr[1:], duration=130, loop=0, disposal=2)
    sheet = Image.new('RGBA', (100 * 6, 72), (27, 14, 16, 255))
    for i in range(6): sheet.alpha_composite(frame(i * 2).crop((40, 18, 140, 90)), (i * 100, 0))
    sheet.resize((sheet.width * 2, sheet.height * 2), Image.NEAREST).save('docs/leg_proto_sheet.png'); print('ok')
