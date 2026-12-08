"""Experimental continuous-mesh Leech animation. Does not alter runtime assets.

Run from the repository root: python3 tools/anim/mesh_poc_leech.py
"""
from __future__ import annotations

import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import label
from scipy.spatial import Delaunay

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "docs" / "mesh_poc_leech"
SOURCE = ROOT / "assets" / "source" / "leech_idle_approved.png"
CELL = (200, 104)
ANCHOR = (82, 96)
CONFIG = {
    "body_center": (77, 55), "body_radii": (64, 35),
    "head_neck": (118, 60), "mouth_ring": (143, 55),
    "leg_roots": [(33, 68), (53, 71), (72, 74), (100, 74), (129, 76)],
    "leg_tips": [(23, 94), (49, 95), (72, 95), (104, 95), (137, 94)],
    "rigid_regions": {"mouth_ring": [143, 55, 17], "dorsal_plates": [85, 39, 29]},
    "flexible_regions": {"torso": [77, 55, 64, 35], "neck": [118, 60, 20, 18]},
    "cell": CELL, "anchor": ANCHOR,
    "source": str(SOURCE.relative_to(ROOT)),
}


def gaussian(v, center, sigma):
    return np.exp(-0.5 * ((v - center) / sigma) ** 2)


def displacement(x, y, state, phase):
    # Smooth skin weights. Lower feet stay nearly planted; the neck and rigid
    # mouth share a coherent translation, while the attached flesh bends.
    upper = np.clip((96 - y) / 52, 0, 1)
    neck = gaussian(x, 121, 29) * gaussian(y, 59, 31)
    mouth = gaussian(x, 143, 17) * gaussian(y, 55, 18)
    torso = gaussian(x, 77, 67) * gaussian(y, 58, 46)
    if state == "idle":
        breath = np.sin(phase * 2 * np.pi)
        dx = breath * 0.75 * torso * upper
        dy = -breath * (1.25 * torso + 0.45 * neck) * upper
        return dx, dy
    if state == "attack":
        # Same eight visual phases as the existing move; active frames 3-4.
        thrust = np.array([0, -0.8, -1.8, 2.5, 5.0, 3.0, 1.0, 0.0])[round(phase * 7)]
        coil = np.array([0, 0.4, 0.9, 0.5, 0, 0, 0, 0])[round(phase * 7)]
        dx = thrust * (0.20 * torso + 0.48 * neck + 0.32 * mouth) * upper
        dx -= 2.0 * coil * torso * upper
        dy = -1.5 * coil * torso * upper - 0.9 * max(thrust, 0) / 5 * neck * upper
        return dx, dy
    # Hit reaction: recoil across neck and upper body, stable grounded tips.
    recoil = np.array([0, 3.0, 4.2, 2.0, 0.0])[round(phase * 4)]
    dx = -recoil * (0.3 * torso + 0.65 * neck + 0.7 * mouth) * upper
    dy = 0.7 * recoil * torso * upper
    return dx, dy


def make_mesh():
    # A dense, connected triangular mesh includes the transparent padding.
    # All anatomical areas share vertices, so no cutout can pull away.
    xs = np.arange(0, CELL[0] + 1, 5)
    ys = np.arange(0, CELL[1] + 1, 5)
    points = np.array([(x, y) for y in ys for x in xs], dtype=float)
    return points, Delaunay(points)


def render(source, points, mesh, state, phase):
    x, y = points.T
    dx, dy = displacement(x, y, state, phase)
    moved = points + np.stack([dx, dy], axis=1)
    tri = mesh.simplices
    a = moved[tri[:, 1]] - moved[tri[:, 0]]
    b = moved[tri[:, 2]] - moved[tri[:, 0]]
    area = a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]
    base_a = points[tri[:, 1]] - points[tri[:, 0]]
    base_b = points[tri[:, 2]] - points[tri[:, 0]]
    base_area = base_a[:, 0] * base_b[:, 1] - base_a[:, 1] * base_b[:, 0]
    ratio = area / base_area
    if (ratio <= 0).any():
        raise ValueError(f"inverted mesh triangles: {int((ratio <= 0).sum())}")
    if ratio.min() < 0.76 or ratio.max() > 1.26:
        raise ValueError(f"excessive mesh deformation: {ratio.min():.2f}..{ratio.max():.2f}")

    # Inverse-map every destination pixel through its deformed triangle.
    # Nearest sampling retains original pixel colours and hard edges.
    deformed_mesh = Delaunay(moved)
    gx, gy = np.meshgrid(np.arange(CELL[0]) + 0.5, np.arange(CELL[1]) + 0.5)
    samples = np.stack([gx.ravel(), gy.ravel()], axis=1)
    ids = deformed_mesh.find_simplex(samples)
    valid = ids >= 0
    t = deformed_mesh.transform[ids[valid], :2]
    delta = samples[valid] - deformed_mesh.transform[ids[valid], 2]
    weights = np.einsum("nij,nj->ni", t, delta)
    bary = np.column_stack([weights, 1 - weights.sum(axis=1)])
    uv = np.einsum("ni,nij->nj", bary, points[deformed_mesh.simplices[ids[valid]]])
    sx = np.clip(np.floor(uv[:, 0]).astype(int), 0, CELL[0] - 1)
    sy = np.clip(np.floor(uv[:, 1]).astype(int), 0, CELL[1] - 1)
    out = np.zeros((CELL[1] * CELL[0], 4), dtype=np.uint8)
    out[valid] = source[sy, sx]
    return Image.fromarray(out.reshape(CELL[1], CELL[0], 4)), (float(ratio.min()), float(ratio.max()))


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    src = np.zeros((CELL[1], CELL[0], 4), dtype=np.uint8)
    original = np.array(Image.open(SOURCE).convert("RGBA"))
    src[:original.shape[0], :original.shape[1]] = original
    points, mesh = make_mesh()
    (OUT / "anatomy.json").write_text(json.dumps(CONFIG, indent=2) + "\n")
    counts = {"idle": 16, "attack": 8, "hit": 5}
    qa = {}
    contacts = []
    for state, count in counts.items():
        frames = []
        for i in range(count):
            image, ratio = render(src, points, mesh, state, i / count if state == "idle" else i / (count - 1))
            arr = np.array(image)
            components, n = label(arr[:, :, 3] > 20)
            if n != 1:
                raise ValueError(f"{state} frame {i}: {n} disconnected alpha components")
            if arr[0, :, 3].any() or arr[-1, :, 3].any() or arr[:, 0, 3].any() or arr[:, -1, 3].any():
                raise ValueError(f"{state} frame {i}: clipped edge")
            frames.append(image)
            qa[f"{state}_{i}"] = {"triangle_area_ratio": [round(v, 3) for v in ratio], "components": n}
        sheet = Image.new("RGBA", (CELL[0] * count, CELL[1]))
        for i, frame in enumerate(frames):
            sheet.alpha_composite(frame, (i * CELL[0], 0))
        sheet.save(OUT / f"{state}.png")
        frames[0].save(OUT / f"{state}.gif", save_all=True, append_images=frames[1:], duration=67 if state == "idle" else (60 if state == "attack" else 90), loop=0, disposal=2)
        contacts.append((state, frames))
    (OUT / "qa.json").write_text(json.dumps(qa, indent=2) + "\n")
    review = Image.new("RGB", (CELL[0] * 8, CELL[1] * 3), (30, 24, 31))
    for row, (state, frames) in enumerate(contacts):
        for i, frame in enumerate(frames[:8]):
            review.paste(frame, (i * CELL[0], row * CELL[1]), frame)
        ImageDraw.Draw(review).text((4, row * CELL[1] + 4), state, fill="white")
    review.save(OUT / "contact.png")
    (OUT / "preview.html").write_text('''<!doctype html><meta charset="utf-8"><title>Leech continuous mesh proof</title><style>body{background:#17131b;color:#ddd;font:16px monospace;padding:24px}img{image-rendering:pixelated;width:800px;max-width:100%;display:block;margin:12px 0 32px;background:#302935}small{color:#aaa}</style><h1>Leech mesh proof</h1><small>Experimental frames only. Original game art and combat unchanged.</small><h2>Idle</h2><img src="idle.gif"><h2>Basic attack</h2><img src="attack.gif"><h2>Hit</h2><img src="hit.gif">''')
    print(f"wrote {OUT}")


if __name__ == "__main__":
    main()
