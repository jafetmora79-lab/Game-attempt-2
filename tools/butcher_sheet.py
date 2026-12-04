"""python -m tools.butcher_sheet <anim> [dir] [scale] -> scratch contact sheet of one strip (frame numbers, floor line)"""
import sys, json
from PIL import Image, ImageDraw
a = sys.argv[1]; d = sys.argv[2] if len(sys.argv) > 2 else 'assets/sprites/butcher/nofx'; sc = int(sys.argv[3]) if len(sys.argv) > 3 else 1
im = Image.open(f'{d}/{a}.png').convert('RGBA'); ch = im.height
import re; cw = int(re.search(r'cell: \[(\d+)', open('data/butcher.js').read()).group(1)) if False else None
meta = json.load(open(f'{d}/cell.json')); cw, ay = meta['cell'][0], meta['anchor'][1]; n = im.width // cw
cols = min(n, 4); rows = (n + cols - 1) // cols; s = Image.new('RGBA', (cols * cw, rows * ch), (58, 44, 38, 255)); dr = ImageDraw.Draw(s)
for i in range(n):
    x, y = (i % cols) * cw, (i // cols) * ch; s.alpha_composite(im.crop((i * cw, 0, (i + 1) * cw, ch)), (x, y)); dr.line([(x, y + ay + 9), (x + cw, y + ay + 9)], fill=(0, 255, 0, 160)); dr.text((x + 3, y + 3), str(i), fill=(255, 255, 255, 255))
s = s.resize((s.width * sc, s.height * sc), Image.NEAREST); s.save(f'C:/Users/Themo/AppData/Local/Temp/claude/182bfd317919c161/6faa14f3-f5b6-4136-95fc-37a5c695303d/scratchpad/sheet_{a}.png'); print(s.size)
