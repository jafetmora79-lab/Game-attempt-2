"""Build a consistent Stage II sprite set from the approved generated body and existing rig.

No image generation is used here. Run after build_stage2_chatgpt_attack.py.
The Stage II animation frame counts in data/forms.js match these exports.
"""
from pathlib import Path
import sys
import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools/anim'))
import stage2 as S
import stage2_anims as A
from rig2d import Rig

CELL = (S.CW, S.CH)
OUT = ROOT / 'assets/sprites/stage2'
OUT.mkdir(parents=True, exist_ok=True)


def study_pose(index):
    source = Image.open(ROOT / 'assets/source/stage2_chatgpt_pose_study.png').convert('RGBA')
    col = source.width // 4
    raw = np.asarray(source.crop((index * col, 0, (index + 1) * col, source.height))).copy()
    raw[raw[:, :, 3] < 128] = 0
    raw[:, :, 3] = np.where(raw[:, :, 3] > 0, 255, 0).astype(np.uint8)
    ys, xs = np.where(raw[:, :, 3] > 0)
    x0, x1, y0, y1 = int(xs.min()), int(xs.max()) + 1, int(ys.min()), int(ys.max()) + 1
    scale = 0.20
    sprite = Image.fromarray(raw[y0:y1, x0:x1]).resize(
        (round((x1 - x0) * scale), round((y1 - y0) * scale)), Image.Resampling.NEAREST)
    frame = Image.new('RGBA', CELL)
    # Both study poses share the same eye position; frame registration stays fixed.
    eye = [240, 780, 1325, 1880][index] - index * col
    frame.alpha_composite(sprite, (round(S.ANCHOR[0] - (eye - x0) * scale), S.ANCHOR[1] - sprite.height))
    return frame


base = study_pose(0)
rig = Rig(base, S.BODY, S.CHAINS, rigid=S.RIGID)
A.R = rig
order = A.ORDER


def render(dx=0, dy=0, roll=0, tips=None):
    return A.clean(rig.render({'body': (dx, dy, roll), 'tips': tips or {}, 'order': order}))


def pose_seq(params):
    return [render(*p) for p in params]


frames = {}
frames['idle'] = pose_seq([(0, d, 0, {'TD': (94 + j, 25)}) for j, d in
                             enumerate([0, 0, -1, -1, -1, 0, 0, 1, 1, 1, 0, 0])])
frames['victory'] = pose_seq([(0, d, r, {'UL': (49, 29 - h), 'UR': (133, 30 - h)}) for d, r, h in
                                zip([0, -1, -2, -2, -3, -3, -2, -2, -1, -1, 0, 0],
                                    [0, -2, -3, -3, -4, -4, -3, -3, -2, -2, 0, 0],
                                    [0, 2, 5, 8, 10, 10, 8, 8, 5, 2, 0, 0])])
frames['walk'], _ = A.build('walk')
attack = Image.open(ROOT / 'assets/source/stage2_mid_attack_candidate.png').convert('RGBA')
frames['attack'] = [attack.crop((i * CELL[0], 0, (i + 1) * CELL[0], CELL[1])) for i in range(8)]
frames['high'], _ = A.build('high')
frames['low'], _ = A.build('low')
frames['crouch'] = pose_seq([(0, d, r, {'UL': (59, 54), 'LL': (67, 77), 'LR': (115, 77)}) for d, r in
                             zip([1, 2, 3, 4, 5, 6, 6, 6], [0, 0, 1, 1, 1, 0, 0, 0])])
frames['jump'] = pose_seq([(0, d, r, {'LL': (72, 66 + j), 'LR': (109, 65 + j), 'UL': (54, 51)}) for d, r, j in
                           zip([0, -2, -4, -7, -9, -8, -5, -2], [0, -1, -2, -3, -2, -1, 1, 2], [0, -1, -2, -3, -3, -2, -1, 0])])
frames['block'] = pose_seq([(-d, 0, -r, {'UL': (73, 38), 'UR': (112, 41)}) for d, r in
                            zip([0, 1, 2, 2, 2, 2, 1, 1], [0, 1, 2, 2, 2, 2, 1, 1])])
frames['lowblock'] = pose_seq([(0, d, -r, {'UL': (69, 48), 'UR': (113, 48), 'LL': (67, 77), 'LR': (115, 77)}) for d, r in
                               zip([1, 2, 3, 4, 4, 4, 3, 3], [0, 1, 2, 2, 2, 2, 1, 1])])
frames['hit'] = pose_seq([(d, 0, r, {'UL': (65, 59), 'UR': (126, 62)}) for d, r in
                          zip([0, 2, 4, 5, 4, 3, 1, 0], [0, 3, 6, 7, 5, 3, 1, 0])])
frames['guardbreak'] = pose_seq([(d, y, r, {'UL': (66, 64), 'UR': (132, 60)}) for d, y, r in
                                 zip([0, 2, 5, 8, 9, 7, 5, 3], [0, -1, -2, 0, 2, 3, 2, 1], [0, 5, 11, 15, 17, 14, 9, 4])])
frames['ko'] = []
for angle, dx in zip([0, 10, 24, 42, 60, 75, 88, 90], [0, -1, -2, -3, -4, -5, -5, -5]):
    rotated = base.rotate(angle, Image.Resampling.NEAREST, center=(S.BODY[0], S.BODY[1]))
    box = rotated.getbbox()
    grounded = Image.new('RGBA', CELL)
    piece = rotated.crop(box)
    grounded.alpha_composite(piece, (round(88 - piece.width / 2 + dx), S.ANCHOR[1] - piece.height))
    frames['ko'].append(A.clean(grounded))

rows = []
for name, poses in frames.items():
    sheet = Image.new('RGBA', (CELL[0] * len(poses), CELL[1]))
    for i, frame in enumerate(poses):
        sheet.alpha_composite(frame, (i * CELL[0], 0))
    sheet.save(OUT / (name + '.png'))
    row = Image.new('RGB', (CELL[0] * 12, CELL[1] + 14), (21, 13, 18))
    d = ImageDraw.Draw(row)
    d.text((3, CELL[1] + 1), name.upper(), fill=(216, 179, 136))
    row.paste(sheet, (0, 0), sheet)
    rows.append(row)

contact = Image.new('RGB', (CELL[0] * 12, (CELL[1] + 14) * len(rows)), (21, 13, 18))
for i, row in enumerate(rows):
    contact.paste(row, (0, i * (CELL[1] + 14)))
contact.save(ROOT / 'docs/stage2_full_animation_review.png')
print('Built', len(frames), 'animation candidates:', ', '.join(frames))
