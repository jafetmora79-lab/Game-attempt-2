"""Chained PixelLab arena: world guide from the user's concept (no mirroring), windows of 400 px every 200 px; each window's init = previous result's right half + guide's next half, so seams stay continuous.
Usage: python tools/arena_chain.py   (needs PIXELLAB_KEY_FILE and the scratchpad guide images produced by tools/concept_guides.py steps)"""
import os, subprocess, sys
from PIL import Image, ImageDraw
S = 'C:/Users/Themo/AppData/Local/Temp/claude/182bfd317919c161/6faa14f3-f5b6-4136-95fc-37a5c695303d/scratchpad/'; E_ = 'assets/source/pixellab/env/'
a = Image.open(S + 'ar480_clean.png').convert('RGB'); d = ImageDraw.Draw(a)
for y in range(0, 40): k = y / 40; d.line((0, y, 480, y), fill=(int(34 + 10 * k), int(16 + 6 * k), int(12 + 4 * k)))
for y, h in ((5, 6), (16, 5), (27, 7)): d.rectangle((0, y, 480, y + h), fill=(92, 52, 34)); d.line((0, y, 480, y), fill=(150, 90, 56)); d.line((0, y + h, 480, y + h), fill=(40, 22, 16))
floor = a.crop((190, 226, 226, 268))
for fx in range(0, 480, 36): a.paste(floor, (fx, 226))
def filler(cols, w):
    out = Image.new('RGB', (w, 268)); x = 0
    for x0, x1 in cols: out.paste(a.crop((x0, 0, x1, 268)), (x, 0)); x += x1 - x0
    assert x == w; return out
G = Image.new('RGB', (1200, 268)); G.paste(filler([(0, 40), (40, 225), (262, 345), (100, 152)], 360), (0, 0)); G.paste(a, (360, 0)); G.paste(filler([(262, 345), (40, 225), (262, 314), (440, 480)], 360), (840, 0)); G.save(S + 'arena_world_g4.png')
D = "dark industrial monster fighting pit arena, flat 2D side view, warm red and orange light, rusty ceiling pipes and hanging chains, hanging lamps, silhouettes of a cheering crowd behind a chain-link fence, riveted steel pillars with red warning lights, a tall stone pillar with the text THE PIT and hazard stripes in the centre, a red cloth banner reading BRED TO KILL with a DNA helix hanging on the right, stone-tile fighting floor with blood stains, no creatures, highly detailed pixel art"
PRE = os.environ.get('PREFIX', 'arenaE'); STR = int(os.environ.get('STR', '250')); prev = None; wins = []
for k in range(5):
    x0 = k * 200; init = G.crop((x0, 0, x0 + 400, 268)).copy()
    if prev is not None: init.paste(prev.crop((200, 0, 400, 268)).convert('RGB'), (0, 0))
    ip = S + f'chain_init_{k}.png'; init.save(ip)
    r = subprocess.run([sys.executable, 'tools/pl_env.py', f'{PRE}_{k}', '400', '268', str(130 + k), D, ip, str(STR)], capture_output=True, text=True); print(r.stdout.strip(), r.stderr.strip()[-200:], flush=True)
    prev = Image.open(E_ + f'{PRE}_{k}.png').convert('RGBA'); wins.append(prev)
W = Image.new('RGBA', (1200, 268))
for k, w in enumerate(wins):
    a0 = 0 if k == 0 else k * 200 + 100; a1 = 1200 if k == 4 else k * 200 + 300; W.paste(w.crop((a0 - k * 200, 0, a1 - k * 200, 268)), (a0, 0))
W.save(E_ + f'{PRE}_join.png'); print('joined')
