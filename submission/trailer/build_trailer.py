"""Assembles the trailer from the real-gameplay clips in raw/ (see record_with_audio.js). Usage: python3 build_trailer.py
Cuts: loudest 3-4 s windows of the fight audio (action), fixed windows for lab/splice/evolution/expedition. 1920x1080, 30 fps (Playwright records ~25 fps), H.264 + AAC.
Audio is the game's own (music + sfx) tapped from the page; its sync to the picture is approximate (+-0.3 s)."""
import json, subprocess, os, sys, numpy as np
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'raw'); OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'out'); os.makedirs(OUT, exist_ok=True)
FONT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'fonts', 'PixelOperator-Bold.ttf')
def J(c): return json.load(open(f'{R}/{c}.json'))
def off(c): return J(c)['audioT0ms'] / 1000 + 0.5      # video time at which the tapped audio starts (estimate)
def rms(c):
    a = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{R}/{c}.audio.webm', '-f', 's16le', '-ac', '1', '-ar', '8000', '-'], capture_output=True).stdout
    x = np.frombuffer(a, dtype=np.int16).astype(float); n = 8000 // 4; k = len(x) // n; return np.sqrt((x[:k * n].reshape(k, n) ** 2).mean(1))   # per 0.25 s
def loud(c, length, lo, hi, taken=()):
    r = rms(c); o = off(c); best, bt = -1, lo
    for t in np.arange(lo, hi - length, 0.25):
        if any(abs(t - u) < length for u in taken): continue
        i = int((t - o) * 4); j = i + int(length * 4)
        if i < 0 or j > len(r): continue
        s = r[i:j].mean() + 0.5 * r[i:j].max()
        if s > best: best, bt = s, t
    return round(float(bt), 2)
segs = []   # (clip, start(video s), dur, overlay text or None)
fb = J('fight_dv_butcher'); fn = J('fight_nm_vesper'); fj = J('fight_jug_bastion')
w_open = loud('fight_dv_butcher', 3.0, fb['fight'] + 4, fb['fightEnd'] - 3)
segs.append(('fight_dv_butcher', w_open, 3.0, None))
segs.append(('lab', J('lab')['ready'] - 0.5, 3.5, 'YOU BREED IT.'))
segs.append(('expedition', J('expedition')['control'] + 0.3, 5.0, 'YOU FEED IT.'))
segs.append(('splice', J('splice')['scene'] + 0.5, 3.5, None))
segs.append(('evolution', J('evolution')['scene'] + 2.0, 6.5, 'THEN YOU FIGHT AS IT.'))
nm = loud('fight_nm_vesper', 3.7, fn['fight'] + 3, fn['fightEnd'] - 2); jg = loud('fight_jug_bastion', 3.7, fj['fight'] + 3, fj['fightEnd'] - 2); dv = loud('fight_dv_butcher', 3.7, fb['fight'] + 3, fb['fightEnd'] - 2, taken=(w_open,))
segs += [('fight_nm_vesper', nm, 3.7, 'NIGHTMARE  -  PREDATORY DASH'), ('fight_jug_bastion', jg, 3.7, 'JUGGERNAUT  -  CARAPACE GUARD'), ('fight_dv_butcher', dv, 3.7, 'DEVOURER  -  RAVENOUS BITE')]
segs += [('fight_nm_vesper', loud('fight_nm_vesper', 2.2, fn['fight'] + 3, fn['fightEnd'] - 1, taken=(nm,)), 2.2, None), ('fight_jug_bastion', loud('fight_jug_bastion', 2.2, fj['fight'] + 3, fj['fightEnd'] - 1, taken=(jg,)), 2.2, None), ('fight_dv_butcher', loud('fight_dv_butcher', 2.0, fb['fight'] + 3, fb['fightEnd'] - 1, taken=(w_open, dv)), 2.0, None)]
print(json.dumps([(c, s, d, t) for c, s, d, t in segs]))
parts = []
for i, (c, s, d, t) in enumerate(segs):
    vf = f"fps=30,scale=1920:1080:flags=neighbor,setsar=1,fade=t=in:st=0:d=0.08,fade=t=out:st={d - 0.1}:d=0.1"
    if t: vf += f",drawtext=fontfile={FONT}:text='{t}':fontcolor=0xebd7aa:fontsize=56:x=(w-text_w)/2:y=h-150:shadowcolor=black:shadowx=4:shadowy=4:enable='between(t,0.3,{d - 0.2})'"
    ao = off(c); a_s = max(0, s - ao)
    p = f'{OUT}/seg{i}.mp4'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', str(s), '-t', str(d), '-i', f'{R}/{c}.webm', '-ss', str(a_s), '-t', str(d), '-i', f'{R}/{c}.audio.webm', '-vf', vf, '-af', f'aresample=48000,afade=t=in:st=0:d=0.08,afade=t=out:st={d - 0.12}:d=0.12', '-r', '30', '-c:v', 'libx264', '-crf', '15', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-ar', '48000', '-ac', '2', p], check=True); parts.append(p)
# end card: logo + tagline on dark, 5 s
from PIL import Image, ImageDraw, ImageFont
logo = Image.open(os.path.join(os.path.dirname(OUT), '..', 'cover', 'logo_extracted.png')).convert('RGBA'); card = Image.new('RGB', (1920, 1080), (8, 8, 8)); w = 1100; l = logo.resize((w, int(logo.height * w / logo.width)), Image.NEAREST); card.paste(l, ((1920 - w) // 2, 400), l)
f = ImageFont.truetype(FONT, 46); d = ImageDraw.Draw(card); s = "Champions aren't born. They're bred."; tw = d.textlength(s, font=f); d.text(((1920 - tw) / 2 + 3, 640 + 3), s, fill=(0, 0, 0), font=f); d.text(((1920 - tw) / 2, 640), s, fill=(235, 215, 170), font=f); card.save(f'{OUT}/endcard.png')
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-loop', '1', '-t', '5', '-i', f'{OUT}/endcard.png', '-f', 'lavfi', '-t', '5', '-i', 'anullsrc=r=48000:cl=stereo', '-vf', 'fps=30,fade=t=in:st=0:d=0.6,fade=t=out:st=4.4:d=0.6,format=yuv420p', '-c:v', 'libx264', '-crf', '15', '-c:a', 'aac', '-shortest', f'{OUT}/end.mp4'], check=True); parts.append(f'{OUT}/end.mp4')
open(f'{OUT}/list.txt', 'w').write(''.join(f"file '{p}'\n" for p in parts))
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', f'{OUT}/list.txt', '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-c:v', 'libx264', '-crf', '16', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-r', '30', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', f'{OUT}/BRED_TO_KILL_trailer_1080p30.mp4'], check=True)
print('done')
