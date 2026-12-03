"""Layout guides for PixelLab: user concept art (assets/reference/concept) with HUD removed, downscaled to the game's 480x270 (guide only, never shipped)."""
from PIL import Image
S = 'C:/Users/Themo/AppData/Local/Temp/claude/182bfd317919c161/6faa14f3-f5b6-4136-95fc-37a5c695303d/scratchpad/'
def flipfill(im, y0, y1, src0):      # replace rows y0..y1 with the vertical mirror of rows starting at src0
    h = y1 - y0; im.paste(im.crop((0, src0, im.width, src0 + h)).transpose(Image.FLIP_TOP_BOTTOM), (0, y0))
lab = Image.open('assets/reference/concept/lab_concept.webp').convert('RGB'); flipfill(lab, 0, 100, 100); flipfill(lab, 790, 941, 640)
lab.save(S + 'lab_clean.png'); g = lab.resize((480, 270), Image.BOX); g.save(S + 'lab_g.png')
g.crop((0, 0, 400, 270)).crop((0, 0, 400, 268)).save(S + 'labg_L.png'); g.crop((80, 0, 480, 268)).save(S + 'labg_R.png')
ar = Image.open('assets/reference/concept/arena_concept.webp').convert('RGB')
flipfill(ar, 0, 150, 150); flipfill(ar, 790, 941, 640)      # top bars + skill icons
ar.save(S + 'arena_clean.png'); a = ar.resize((480, 270), Image.BOX)
A = Image.new('RGB', (1200, 270)); c0 = a.crop((0, 0, 180, 270)); A.paste(c0, (0, 0)); A.paste(c0.transpose(Image.FLIP_LEFT_RIGHT), (180, 0)); A.paste(a, (360, 0))
c1 = a.crop((300, 0, 480, 270)); A.paste(c1.transpose(Image.FLIP_LEFT_RIGHT), (840, 0)); A.paste(c1, (1020, 0)); A.save(S + 'arena_world_g.png')
for i in range(3): A.crop((i * 400, 0, i * 400 + 400, 268)).save(S + f'arg_{i}.png')
