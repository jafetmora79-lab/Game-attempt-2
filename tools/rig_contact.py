"""python tools/rig_contact.py jug4 nm6 ...  -> docs/rig_<id>.png : every rigged state of a lineage form, one row per state (review image)"""
import sys
from PIL import Image
ROWS = ['attack', 'high', 'low', 'special1', 'special2', 'walk', 'jump', 'block', 'hit', 'guardbreak', 'ko']
for fid in sys.argv[1:]:
    rs = []
    for r in ROWS:
        try: rs.append(Image.open(f'assets/sprites/{fid}/{r}.png').convert('RGBA'))
        except Exception: pass
    W = max(i.width for i in rs); H = sum(i.height for i in rs); c = Image.new('RGBA', (W, H), (36, 28, 26, 255)); y = 0
    for i in rs: c.alpha_composite(i, (0, y)); y += i.height
    if W > 1700: c = c.resize((1700, int(H * 1700 / W)), Image.NEAREST)
    c.convert('RGB').save(f'docs/rig_{fid}.png'); print(fid, c.size)
