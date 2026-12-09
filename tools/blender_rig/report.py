"""QA numbers, topology / bone / weight previews, sprite sheets and GIFs (system Python + Pillow).

python tools/blender_rig/report.py [poses] [anims]     (from the repo root)
"""
import colorsys
import importlib
import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
MONSTER = os.environ.get('MONSTER', '007')
A = importlib.import_module('anatomy_' + MONSTER)

ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
OUT = os.path.join(ROOT, A.OUT)
DATA = json.load(open(os.path.join(OUT, 'rig_data.json')))
BG = (74, 82, 94, 255)
K = 6


def load(path):
    return Image.open(path).convert('RGBA')


def source_in_cell():
    c = Image.new('RGBA', A.CELL, (0, 0, 0, 0))
    c.alpha_composite(load(os.path.join(ROOT, A.SOURCE)), A.PAD)
    return c


def flood(mask, eight):
    """connected components of a boolean array -> list of pixel lists."""
    h, w = mask.shape
    seen = np.zeros_like(mask)
    steps = [(1, 0), (-1, 0), (0, 1), (0, -1)] + ([(1, 1), (1, -1), (-1, 1), (-1, -1)] if eight else [])
    out = []
    for y, x in zip(*np.nonzero(mask)):
        if seen[y, x]:
            continue
        seen[y, x] = True
        stack, comp = [(y, x)], []
        while stack:
            cy, cx = stack.pop()
            comp.append((cy, cx))
            for dy, dx in steps:
                ny, nx = cy + dy, cx + dx
                if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not seen[ny, nx]:
                    seen[ny, nx] = True
                    stack.append((ny, nx))
        out.append(comp)
    return out


def holes(alpha):
    """enclosed transparent regions (not connected to the cell border)."""
    h, w = alpha.shape
    res = []
    for comp in flood(~alpha, False):
        if not any(y in (0, h - 1) or x in (0, w - 1) for y, x in comp):
            res.append(len(comp))
    return res


def repair(path, max_size=2):
    """Pixel clean-up on a rendered frame: fill enclosed 1-2 px holes with the darkest touching
    colour (the original has none that small) and drop detached 1-2 px specks. Changes the file."""
    img = load(path)
    a = np.array(img)
    solid = a[..., 3] > 127
    h, w = solid.shape
    filled = removed = 0
    painted = np.array(source_in_cell())[..., 3] > 127       # A.KEEP_PAINTED_HOLES: holes of the original stay open
    if not getattr(A, 'KEEP_PAINTED_HOLES', False):
        painted[:] = True
    painted = {(y, x) for c in flood(~painted, False) if len(c) <= max_size for y, x in c}
    for comp in flood(~solid, False):
        if len(comp) > max_size or painted.issuperset(comp) or any(y in (0, h - 1) or x in (0, w - 1) for y, x in comp):
            continue
        near = [tuple(a[y + dy, x + dx]) for y, x in comp for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1))
                if solid[y + dy, x + dx]]
        colour = min(near, key=lambda c: int(c[0]) + int(c[1]) + int(c[2]))
        for y, x in comp:
            a[y, x] = colour
        filled += len(comp)
    for comp in flood(a[..., 3] > 127, True):
        if len(comp) <= getattr(A, 'SPECK_MAX', max_size):
            for y, x in comp:
                a[y, x] = 0
            removed += len(comp)
    if filled or removed:
        Image.fromarray(a).save(path)
    return dict(repaired_hole_pixels=filled, removed_specks=removed)


def mesh_stats(posed):
    rest = np.array(DATA['verts'], float)
    p = np.array(posed, float)
    f = np.array(DATA['faces'][:DATA['skin_tris']])    # visible skin, not the hidden overlap
    e = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]])
    ratio = np.linalg.norm(p[e[:, 0]] - p[e[:, 1]], axis=1) / np.linalg.norm(rest[e[:, 0]] - rest[e[:, 1]], axis=1)

    def area(v):
        a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]
        return (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (b[:, 1] - a[:, 1]) * (c[:, 0] - a[:, 0])

    flipped = int((np.sign(area(p)) != np.sign(area(rest))).sum())
    err = 0.0
    for g in DATA['rigid']:
        ids = np.array(g['verts'])
        a, b = rest[ids] - rest[ids].mean(0), p[ids] - p[ids].mean(0)
        err = max(err, float(np.abs(np.linalg.norm(a, axis=1) - np.linalg.norm(b, axis=1)).max()))
    return dict(edge_stretch_p99=round(float(np.percentile(ratio, 99)), 3),
                edge_stretch_max=round(float(ratio.max()), 3),
                flipped_triangles=flipped, rigid_piece_max_error_px=round(err, 3))


def frame_stats(img):
    a = np.array(img)[..., 3] > 127
    comps = sorted((len(c) for c in flood(a, True)), reverse=True)
    h = holes(a)
    edge = bool(a[0].any() or a[-1].any() or a[:, 0].any() or a[:, -1].any())
    return dict(opaque_pixels=int(a.sum()), components=len(comps), loose_pixels=comps[1:],
                holes=len(h), hole_pixels=int(sum(h)), touches_border=edge)


def on_bg(img, k=K):
    c = Image.new('RGBA', img.size, BG)
    c.alpha_composite(img)
    return c.resize((img.width * k, img.height * k), Image.NEAREST)


def label_row(images, titles, cols):
    w, h = images[0].size
    rows = (len(images) + cols - 1) // cols
    sheet = Image.new('RGBA', (w * cols, (h + 22) * rows), (30, 30, 36, 255))
    d = ImageDraw.Draw(sheet)
    for i, (im, t) in enumerate(zip(images, titles)):
        x, y = (i % cols) * w, (i // cols) * (h + 22)
        d.text((x + 8, y + 5), t, fill='white')
        sheet.paste(im, (x, y + 22))
    return sheet


def pose_module():
    return importlib.import_module('poses_' + MONSTER)    # needs rig_data.json to exist


def previews():
    src = source_in_cell()
    px, py = A.PAD
    pt = lambda p: ((p[0] + px) * K, (p[1] + py) * K)
    # topology
    img = on_bg(src)
    d = ImageDraw.Draw(img)
    for f in DATA['faces'][:DATA['skin_tris']]:
        q = [pt(DATA['verts'][i]) for i in f]
        d.line(q + [q[0]], fill=(120, 255, 200, 255), width=1)
    img.save(os.path.join(OUT, 'preview_mesh_topology.png'))
    # bones
    names = list(DATA['chains'])
    colour = {n: tuple(int(255 * c) for c in colorsys.hsv_to_rgb((i * 0.381) % 1, 0.75, 1)) + (255,) for i, n in enumerate(names)}
    img = on_bg(Image.blend(Image.new('RGBA', src.size, (0, 0, 0, 0)), src, 0.55))
    d = ImageDraw.Draw(img)
    for n, b in DATA['bones'].items():
        c = colour.get(n.split('.')[0], (255, 255, 255, 255))
        d.line([pt(b['head']), pt(b['tail'])], fill=c, width=4)
        x, y = pt(b['head'])
        d.ellipse([x - 4, y - 4, x + 4, y + 4], fill=c, outline=(0, 0, 0, 255))
    for n in names:
        d.text(pt(DATA['bones'][DATA['chains'][n]['bones'][-1]]['tail']), n, fill=colour[n])
    img.save(os.path.join(OUT, 'preview_bones.png'))
    lines = []

    def tree(parent, depth):
        for n, b in DATA['bones'].items():
            if b['parent'] == parent:
                lines.append('  ' * depth + n)
                tree(n, depth + 1)

    tree(None, 0)
    open(os.path.join(OUT, 'bone_hierarchy.txt'), 'w').write('\n'.join(lines) + '\n')
    # segmentation + rigid pieces
    img = Image.new('RGBA', A.CELL, BG)
    for x, y, part in DATA['labels']:
        img.putpixel((x + px, y + py), colour.get(part, (150, 150, 150, 255)))
    rigid = set()
    for g in DATA['rigid']:
        rigid.update(g['verts'])
    big = img.resize((img.width * K, img.height * K), Image.NEAREST)
    d = ImageDraw.Draw(big)
    for i in rigid:
        x, y = pt(DATA['verts'][i])
        d.point((x, y), fill=(0, 0, 0, 255))
        d.rectangle([x - 1, y - 1, x + 1, y + 1], fill=(0, 0, 0, 255))
    big.save(os.path.join(OUT, 'preview_segmentation_rigid.png'))


def poses():
    previews()
    src = source_in_cell()
    names = pose_module().POSE_NAMES
    posed = json.load(open(os.path.join(OUT, 'poses', 'posed_verts.json')))
    fixes = [repair(os.path.join(OUT, 'poses', f'{i:02d}.png')) for i in range(len(names))]
    imgs = [load(os.path.join(OUT, 'poses', f'{i:02d}.png')) for i in range(len(names))]
    s, n = np.array(src).astype(int), np.array(imgs[0]).astype(int)
    vis = (s[..., 3] > 127) | (n[..., 3] > 127)
    diff = np.abs(s - n)[vis]
    qa = {'neutral_vs_source': dict(differing_pixels=int((diff.max(1) > 2).sum()), max_channel_diff=int(diff.max()),
                                    visible_pixels=int(vis.sum())),
          'source': frame_stats(src)}
    for i, name in enumerate(names):
        qa[name] = {**fixes[i], **frame_stats(imgs[i]), **mesh_stats(posed[i])}
    json.dump(qa, open(os.path.join(OUT, 'qa_poses.json'), 'w'), indent=1)
    label_row([on_bg(src, 4)] + [on_bg(i, 4) for i in imgs], ['ORIGINAL PNG'] + names, 3).save(os.path.join(OUT, 'preview_extreme_poses.png'))
    print(json.dumps(qa, indent=1))


def anims():
    if not pose_module().ANIMS:
        print('no animations defined yet for', MONSTER)
        return
    qa = {}
    sheets = os.path.join(OUT, 'sheets')
    os.makedirs(sheets, exist_ok=True)
    contact = []
    for _, name, _, ms in pose_module().ANIMS:
        n = len(ms)
        folder = os.path.join(OUT, 'frames', name)
        fixes = [repair(os.path.join(folder, f'{i:02d}.png')) for i in range(n)]
        frames = [load(os.path.join(folder, f'{i:02d}.png')) for i in range(n)]
        posed = json.load(open(os.path.join(folder, 'posed_verts.json')))
        strip = Image.new('RGBA', (A.CELL[0] * n, A.CELL[1]), (0, 0, 0, 0))
        for i, f in enumerate(frames):
            strip.paste(f, (i * A.CELL[0], 0))
        strip.save(os.path.join(sheets, f'{name}.png'))
        gif = [on_bg(f, 3).convert('RGB') for f in frames]
        gif[0].save(os.path.join(OUT, f'{name}.gif'), save_all=True, append_images=gif[1:], duration=ms, loop=0)
        qa[name] = [{**x, **frame_stats(f), **mesh_stats(p)} for x, f, p in zip(fixes, frames, posed)]
        contact.append(label_row([on_bg(f, 2) for f in frames], [f'{name} {i}' for i in range(n)], 4))
    w = max(c.width for c in contact)
    sheet = Image.new('RGBA', (w, sum(c.height for c in contact)), (30, 30, 36, 255))
    y = 0
    for c in contact:
        sheet.paste(c, (0, y))
        y += c.height
    sheet.save(os.path.join(OUT, 'preview_contact.png'))
    json.dump(dict(cell=A.CELL, anchor=A.ANCHOR, facing=A.FACING, animations=qa), open(os.path.join(OUT, 'qa_anims.json'), 'w'), indent=1)
    for name, rows in qa.items():
        print(name, {k: max(r[k] for r in rows) for k in ('components', 'holes', 'hole_pixels', 'edge_stretch_p99', 'edge_stretch_max', 'flipped_triangles', 'rigid_piece_max_error_px', 'repaired_hole_pixels', 'removed_specks')},
              'border', any(r['touches_border'] for r in rows))


if __name__ == '__main__':
    want = sys.argv[1:] or ['poses', 'anims']
    if 'poses' in want:
        poses()
    if 'anims' in want:
        anims()
