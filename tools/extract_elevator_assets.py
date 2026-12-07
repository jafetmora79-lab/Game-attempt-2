"""Crop the supplied elevator and blast-door sheets without resampling their pixels."""
from pathlib import Path
from PIL import Image
import numpy as np
from scipy.ndimage import distance_transform_edt

ROOT = Path(__file__).resolve().parents[1] / 'assets/expedition/cinematic'
PARTS = ROOT / 'parts'
PARTS.mkdir(parents=True, exist_ok=True)


def extract(sheet, name, box):
    image = Image.open(ROOT / 'source' / sheet).convert('RGBA').crop(box)
    pixels = image.load()
    for y in range(image.height):
        for x in range(image.width):
            r, g, b, a = pixels[x, y]
            if r > 105 and b > 100 and g < 145 and min(r, b) > g * 1.4:
                pixels[x, y] = (0, 0, 0, 0)
    data = np.array(image)
    distance = distance_transform_edt(data[:, :, 3] > 0)
    edge = (distance <= 3) & (data[:, :, 0] > 75) & (data[:, :, 2] > 75) & (data[:, :, 0] > data[:, :, 1] * 1.25) & (data[:, :, 2] > data[:, :, 1] * 1.25)
    data[edge, 3] = 0
    Image.fromarray(data).save(PARTS / (name + '.png'))


E = 'elevator_modular_assets.png'
D = 'blast_door_assets.png'
for n, box in {
    'wall_plain': (21, 21, 146, 360), 'wall_light': (146, 21, 272, 360),
    'wall_vent': (272, 21, 398, 360), 'wall_cracked': (398, 21, 524, 360),
    'beam': (551, 22, 646, 360), 'rail': (673, 22, 773, 359),
    'wall_side': (798, 22, 894, 360), 'pipe_wall': (27, 386, 113, 532),
    'platform': (536, 396, 914, 646), 'cable_left': (927, 20, 985, 477),
    'cable_right': (985, 20, 1046, 477), 'vent': (27, 694, 132, 800),
    'fan': (279, 694, 394, 800), 'terminal': (421, 688, 524, 800),
    'hazard': (946, 502, 1032, 622), 'pipe_elbow': (112, 910, 196, 991),
    'pipe_straight': (27, 834, 141, 880), 'amber_light': (170, 834, 278, 880),
    'cable_clamp': (1062, 655, 1138, 847), 'railing': (1076, 887, 1274, 989),
}.items():
    extract(E, n, box)
for n, box in {
    'door_top': (0, 0, 256, 86), 'door_left_frame': (0, 70, 38, 309),
    'door_right_frame': (218, 70, 256, 309),
    'door_left_panel': (37, 80, 129, 275), 'door_right_panel': (129, 80, 219, 275),
    'door_lock': (121, 782, 193, 861), 'door_light_amber': (458, 700, 607, 757),
    'door_light_red': (650, 706, 787, 757), 'door_track': (28, 695, 190, 754),
}.items():
    extract(D, n, box)
