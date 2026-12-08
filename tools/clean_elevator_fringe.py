"""Remove hot-magenta spill from extracted elevator part edges without touching metal shading.

The source sheets stay intact. Only opaque, saturated magenta pixels within three pixels of
transparency or a crop edge are replaced with the nearest non-magenta artwork pixel.
"""
from pathlib import Path
from PIL import Image
import numpy as np
from scipy.ndimage import distance_transform_edt

PARTS = Path(__file__).resolve().parents[1] / 'assets/expedition/cinematic/parts'
NAMES = (
    'wall_plain', 'wall_light', 'wall_vent', 'wall_cracked', 'beam', 'rail',
    'wall_side', 'pipe_wall', 'platform', 'cable_left', 'cable_right', 'vent',
    'fan', 'terminal', 'hazard', 'pipe_elbow', 'pipe_straight', 'amber_light',
    'cable_clamp', 'railing',
)
for name in NAMES:
    path = PARTS / (name + '.png')
    data = np.array(Image.open(path).convert('RGBA'))
    rgb = data[:, :, :3].astype(np.int16)
    opaque = data[:, :, 3] > 0
    edge_distance = distance_transform_edt(np.pad(opaque, 1))[1:-1, 1:-1]
    edge = edge_distance <= 3
    hot = (rgb[:, :, 0] >= 140) & (rgb[:, :, 2] >= 140) & (rgb[:, :, 1] < 100)
    hot &= (np.abs(rgb[:, :, 0] - rgb[:, :, 2]) < 70)
    hot &= (rgb[:, :, 0] - rgb[:, :, 1] > 95) & (rgb[:, :, 2] - rgb[:, :, 1] > 95)
    spill = opaque & edge & hot
    if spill.any():
        safe = opaque & ~hot
        _, nearest = distance_transform_edt(~safe, return_indices=True)
        data[spill, :3] = data[nearest[0][spill], nearest[1][spill], :3]
    if name == 'platform':
        # The platform's outer silhouette also has a darker magenta key fringe.
        # Remove only those boundary pixels; interior purple metal stays intact.
        for _ in range(2):
            edge_distance = distance_transform_edt(np.pad(data[:, :, 3] > 0, 1))[1:-1, 1:-1]
            dark_fringe = (data[:, :, 3] > 0) & (edge_distance <= 2) & (rgb[:, :, 0] >= 35) & (rgb[:, :, 2] >= 30)
            dark_fringe &= (rgb[:, :, 1] < 45) & (rgb[:, :, 0] - rgb[:, :, 1] >= 30)
            dark_fringe &= (rgb[:, :, 2] - rgb[:, :, 1] >= 25) & (rgb[:, :, 2] * 2 >= rgb[:, :, 0])
            data[dark_fringe] = 0
    # The keyed pixels still held RGB magenta under alpha=0; clear that color
    # so canvas scaling cannot sample it into the visible edge.
    data[~opaque, :3] = 0
    Image.fromarray(data).save(path)
    print(name, int(spill.sum()))
