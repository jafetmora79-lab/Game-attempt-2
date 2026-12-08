"""Build review-only MK upgrade sprite sheets and GIFs from generated pose art.

The exact in-game south-facing robot frames are used at both ends. No runtime
asset or game code is changed. Run from the repository root.
"""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "docs" / "mk_upgrade_preview"
SOURCE = ROOT / "assets" / "source" / "mk_upgrade_preview"
OUT.mkdir(parents=True, exist_ok=True)


def robot(name):
    return Image.open(ROOT / "assets" / "expedition" / f"{name}.png").convert("RGBA").crop((0, 280, 72, 350))


def generated_frames(path, start, end):
    sheet = Image.open(path).convert("RGBA")
    w, h = sheet.size
    a = start.getchannel("A").getbbox()
    b = end.getchannel("A").getbbox()
    frames = [start]
    for i in range(1, 7):
        col, row = i % 4, i // 4
        cell = sheet.crop((round(col*w/4), round(row*h/2), round((col+1)*w/4), round((row+1)*h/2)))
        # The generator leaves nearly transparent pixels across the full cell.
        # Ignore that residue when finding the actual robot silhouette.
        alpha = cell.getchannel("A")
        box = alpha.point(lambda value: 255 if value >= 8 else 0).getbbox()
        pose = cell.crop(box)
        pose.putalpha(pose.getchannel("A").point(lambda value: 0 if value < 8 else value))
        t = i / 7
        target_w = round((a[2]-a[0]) * (1-t) + (b[2]-b[0]) * t)
        target_h = round((a[3]-a[1]) * (1-t) + (b[3]-b[1]) * t)
        pose = pose.resize((target_w, target_h), Image.Resampling.NEAREST)
        frame = Image.new("RGBA", (72, 70))
        frame.alpha_composite(pose, ((72-target_w)//2, 67-target_h))
        frames.append(frame)
    frames.append(end)
    return frames


def export(name, poses, start, end):
    frames = generated_frames(poses, robot(start), robot(end))
    sheet = Image.new("RGBA", (72*8, 70))
    for i, frame in enumerate(frames):
        sheet.alpha_composite(frame, (72*i, 0))
    sheet.save(OUT / f"{name}.png")
    gif_frames = []
    for frame in frames:
        bg = Image.new("RGB", (288, 280), (29, 26, 35))
        d = ImageDraw.Draw(bg)
        d.rectangle((0, 268, 287, 279), fill=(55, 50, 61))
        big = frame.resize((288, 280), Image.Resampling.NEAREST)
        bg.paste(big, (0, 0), big)
        gif_frames.append(bg)
    gif_frames[0].save(OUT / f"{name}.gif", save_all=True, append_images=gif_frames[1:], duration=[350,150,150,150,150,150,180,450], loop=0, optimize=False)
    review = Image.new("RGB", (288*4, 280*2), (29, 26, 35))
    for i, frame in enumerate(gif_frames):
        review.paste(frame, ((i%4)*288,(i//4)*280))
    review.save(OUT / f"{name}_contact.png")


export("mk1_to_mk2", SOURCE / "mk1_to_mk2_generated.png", "robot", "robot_mk2")
export("mk2_to_mk3", SOURCE / "mk2_to_mk3_generated.png", "robot_mk2", "robot_mk3")
