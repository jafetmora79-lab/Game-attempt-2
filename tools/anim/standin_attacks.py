"""STAND-IN attack sheets for fighters whose attack art has not been drawn yet (Bastion, Ravager, the Sovereign's high / low / block).
Every frame is an existing frame of that fighter (idle, crouch, dash-prep, jump, landing ...), leaned and pushed forward on the beats of the move, so the attack reads in play.
Replace a sheet by importing the real art over it. Run from the repo root: python tools/anim/standin_attacks.py"""
from PIL import Image

CELL = {'bastion': (240, 150, 138), 'ravager': (240, 150, 138), 'sovereign': (170, 150, 142)}      # w, h, feet row


def frames(who, anim):
    w, h, _ = CELL[who]
    im = Image.open('assets/sprites/%s/%s.png' % (who, anim)).convert('RGBA')
    return [im.crop((i * w, 0, (i + 1) * w, h)) for i in range(im.width // w)]


def pose(who, anim, i, dx=0, lean=0.0, squash=1.0, dy=0):
    """frame i of `anim`, scaled in height about the feet, sheared about the feet (lean > 0 = head forward), then moved"""
    w, h, feet = CELL[who]
    src = frames(who, anim)
    f = src[i % len(src)]
    if squash != 1.0:
        s = f.resize((w, max(1, round(h * squash))), Image.NEAREST)
        f = Image.new('RGBA', (w, h)); f.paste(s, (0, round(feet - feet * squash)))
    if lean:
        f = f.transform((w, h), Image.AFFINE, (1, lean, -lean * feet, 0, 1, 0), Image.NEAREST)
    out = Image.new('RGBA', (w, h)); out.paste(f, (dx, dy)); return out


def write(who, name, beats):
    w, h, _ = CELL[who]
    sheet = Image.new('RGBA', (w * len(beats), h))
    for i, b in enumerate(beats):
        sheet.paste(pose(who, *b), (i * w, 0))
    sheet.save('assets/sprites/%s/%s.png' % (who, name), optimize=True)


def strike(wind, hit, back, reach, n, active):
    """n frames: pull back, throw the body forward on the active frames, return. wind/hit/back = source animations"""
    out = []
    for i in range(n):
        if i < active[0]: k = (i + 1) / float(active[0]); out.append((wind, i, -round(8 * k), -0.06 * k, 1.0 - 0.05 * k))
        elif i <= active[1]: out.append((hit, 2 + i - active[0], reach, 0.14, 1.0))
        else: k = 1 - (i - active[1]) / float(n - active[1]); out.append((back, i - active[1] - 1, round(reach * k), 0.09 * k, 1.0))
    return out


for who, r in (('bastion', 22), ('ravager', 26)):
    write(who, 'attack', strike('dashprep', 'idle', 'idle', r, 6, (2, 3)))
    write(who, 'high', strike('dashprep', 'jump', 'landing', r, 6, (2, 3)))
    write(who, 'block', [('crouch', min(i, 3), -min(i, 2) * 3, -0.04, 1.0) for i in range(6)])
    write(who, 'lowblock', [('crouch', 3, -min(i, 2) * 3, -0.04, 1.0 - min(i, 2) * 0.05) for i in range(6)])
    write(who, 'counter', strike('crouch', 'jump', 'landing', r, 8, (3, 4)))
write('bastion', 'low', [(a, i, d, l, s * 0.9) for a, i, d, l, s in strike('crouch', 'crouch', 'crouch', 24, 8, (3, 4))])
write('ravager', 'low', [(a, i, d, l, s * 0.86) for a, i, d, l, s in strike('crouch', 'crouch', 'crouch', 28, 6, (2, 3))])
# the specials: a long tell, then the whole body goes
write('bastion', 'special1', [('dashprep', i, -i, -0.05 * i / 3, 1.0) for i in range(3)] + [('jump', 2, -4, -0.16, 1.0, -10), ('jump', 3, -4, -0.18, 1.0, -14), ('jump', 3, 0, -0.1, 1.0, -8), ('landing', 1, 14, 0.12, 0.82), ('landing', 2, 14, 0.08, 0.86), ('landing', 3, 10, 0.04, 0.92), ('crouch', 2, 6, 0, 1.0), ('idle', 0, 2, 0, 1.0), ('idle', 1)])
write('bastion', 'special2', [('dashprep', i, -2 * i, 0.02 * i, 1.0) for i in range(4)] + [('walk', 0, 12, 0.18, 0.94), ('walk', 1, 26, 0.2, 0.94), ('walk', 2, 20, 0.14, 0.96), ('landing', 1, 12, 0.06), ('idle', 0, 6), ('idle', 1, 2)])
write('ravager', 'special1', [('dashprep', i, -3 * i, -0.04, 1.0) for i in range(3)] + [('run', 1, 8, 0.12), ('jump', 2, 24, 0.18), ('run', 4, 12, 0.08), ('jump', 3, 26, 0.18), ('run', 7, 14, 0.08), ('jump', 2, 24, 0.16), ('run', 2, 12, 0.08), ('dashprep', 4, 0, -0.08), ('jump', 4, 28, 0.16, 1.0, -8), ('exhaustion', 0, 10), ('exhaustion', 3, 6)])
write('ravager', 'special2', [('dashprep', 1, -6, -0.06), ('dashprep', 4, -10, -0.1, 0.9), ('jump', 1, 0, 0.08), ('jump', 2, 12, 0.16), ('jump', 3, 22, 0.18), ('jump', 4, 24, 0.14), ('landing', 1, 18, 0.08), ('landing', 3, 10), ('crouch', 2, 4), ('idle', 0)])
# the Sovereign has its strike, specials and impalement drawn: high and low borrow the impalement and the strike, blocking is a drawn-in crouch
write('sovereign', 'high', [('attack', i, 0) for i in (0, 1)] + [('impale', i, 4, 0.04) for i in (1, 2, 3)] + [('attack', i, 6, 0.06) for i in (1, 2, 3)] + [('attack', 4, 3), ('attack', 5)])
write('sovereign', 'low', [('crouch', 1), ('crouch', 3, -3), ('impale', 1, 2, 0.1, 0.82), ('impale', 2, 8, 0.16, 0.78), ('impale', 3, 8, 0.16, 0.8), ('impale', 4, 4, 0.08, 0.86), ('crouch', 3), ('crouch', 1)])
write('sovereign', 'block', [('crouch', min(i, 1), -min(i, 2) * 2, -0.08, 1.0) for i in range(6)])
write('sovereign', 'lowblock', [('crouch', 3, -min(i, 2) * 2, -0.06, 1.0 - min(i, 2) * 0.05) for i in range(6)])
print('stand-in sheets written')
