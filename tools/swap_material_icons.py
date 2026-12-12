"""The lab menus and the expedition show the same six materials: copy them from the cargo sheet (assets/ui/cargo_items.png,
32 px cells: biomass, muscle, bone, neural, rare sample, scrap) into cells 0-5 of the icon kit, at 32, 16 and 12 px.
Run:  python tools/swap_material_icons.py"""
from PIL import Image, ImageFilter
import numpy as np
src = Image.open('assets/ui/cargo_items.png').convert('RGBA')
for size in (32, 16, 12):
    path = 'assets/ui/icons_kit%s.png' % ('' if size == 32 else size)
    at = Image.open(path).convert('RGBA')
    for i in range(6):
        t = src.crop((i * 32, 0, i * 32 + 32, 32))
        if size < 32:
            bb = t.getbbox(); t = t.crop(bb); k = (size - 1) / max(t.size); t = t.resize((max(1, round(t.width * k)), max(1, round(t.height * k))), Image.LANCZOS)
            rgb = t.convert('RGB').filter(ImageFilter.UnsharpMask(radius=0.8, percent=140, threshold=2))
            al = np.where(np.array(t.getchannel('A')).astype(int) < 120, 0, 255).astype(np.uint8); rgb.putalpha(Image.fromarray(al)); t = rgb
        cell = Image.new('RGBA', (size, size), (0, 0, 0, 0)); cell.alpha_composite(t, ((size - t.width) // 2, (size - t.height) // 2))
        at.paste(Image.new('RGBA', (size, size), (0, 0, 0, 0)), (i * size, 0)); at.alpha_composite(cell, (i * size, 0))
    at.save(path, optimize=True)
