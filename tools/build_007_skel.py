"""Builds Specimen 007 (Stage VI) from PixelLab skeleton frames (form6s) into assets/sprites/specimen007 and patches its anims/moves in data/creatures.js."""
import sys, re, json, os
import numpy as np
sys.path.insert(0, 'tools')
import build_skel_forms as B
R = B.build(6); sh = R['sheets']; ax, ay = R['anchor']; cw, ch = R['cell']
os.makedirs('assets/sprites/specimen007', exist_ok=True)
for nm in sh: os.replace(f'assets/sprites/stage6/{nm}.png', f'assets/sprites/specimen007/{nm}.png')
os.rmdir('assets/sprites/stage6') if not os.listdir('assets/sprites/stage6') else None
idle0 = np.asarray(sh['idle'][0])[:, :, 3] > 0; front0 = int(ax - np.where(idle0)[1].min())
s = open('data/creatures.js').read(); i0 = s.index('specimen007:'); i1 = s.index('leech:'); blk = s[i0:i1]
blk = re.sub(r'cell: \[\d+, \d+\], anchor: \[\d+, \d+\]', f'cell: [{cw}, {ch}], anchor: [{ax}, {ay}]', blk)
air = 2 * 7.6 / 0.4; an = {}
for nm, cells in sh.items():
    k = len(cells); d = {'frames': k}
    if nm in ('idle', 'victory'): d.update(ticks=5, loop=True)
    elif nm == 'walk': d.update(ticks=max(2, round(36 / k)), loop=True)
    elif nm in ('crouch', 'block', 'lowblock', 'hit'): d['ticks'] = 3
    elif nm == 'jump': d['ticks'] = max(2, round(air / k))
    elif nm == 'guardbreak': d['ticks'] = 6
    elif nm == 'ko': d['ticks'] = 7
    an[nm] = d
order = ['idle', 'walk', 'crouch', 'jump', 'attack', 'high', 'low', 'special1', 'special2', 'block', 'lowblock', 'hit', 'guardbreak', 'ko', 'victory']
js = lambda d: '{ ' + ', '.join(f'{k}: ' + ('true' if v is True else str(v)) for k, v in d.items()) + ' }'
anims = '    anims: {\n      ' + ',\n      '.join(f'{k}: {js(an[k])}' for k in order if k in an) + ' },\n'
blk = re.sub(r'    anims: \{.*?\} \},\n(?=    moves:)', lambda m: anims, blk, flags=re.S)
for mk in ('attack', 'high', 'low', 'special1', 'special2'):
    seq, ticks, active, vx = B.MOVE_SEQ[mk]; seq = seq[:len(sh[mk])]; ticks = ticks[:len(seq)]
    r, y0, y1 = B.reach(sh[mk], [seq[i] for i in range(active[0], active[1] + 1)], front0, ax, ay); x0 = max(3, int(front0 * 0.25))
    box = f'{{ x: {x0}, y: {int(y0)}, w: {max(8, r - x0 + 2)}, h: {max(8, int(y1 - y0))} }}'
    m = re.search(rf'      {mk}:\s*\{{.*?\n?(?=      \w+:\s*\{{ anim|\n    \}})', blk, flags=re.S); line = m.group(0)
    line = re.sub(r'seq: \[[^\]]*\]', 'seq: [' + ','.join(map(str, seq)) + ']', line); line = re.sub(r'ticks: \[[^\]]*\]', 'ticks: [' + ','.join(map(str, ticks)) + ']', line)
    line = re.sub(r'active: \[[^\]]*\]', f'active: [{active[0]},{active[1]}]', line); line = re.sub(r'box: \{[^}]*\}', 'box: ' + box, line); line = re.sub(r' vx: \[[^\]]*\],', '', line)
    if vx: line = line.replace(' box:', ' vx: [' + ','.join(map(str, vx[:len(seq)])) + '], box:', 1)
    blk = blk.replace(m.group(0), line); print(mk, box)
open('data/creatures.js', 'w').write(s[:i0] + blk + s[i1:])
