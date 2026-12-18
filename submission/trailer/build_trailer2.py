"""Trailer v2. Fight clips come from fight_choreo.js (AIPLAY=hard: the player side is driven by the game's own CPU fighter AI, real combat, real KO).
Scene clips (lab/expedition/splice/evolution) come from record_with_audio.js. Audio = the game's own music + effects, music raised over effects in the fights."""
import json, subprocess, os
H = os.path.dirname(os.path.abspath(__file__)); R = H + '/raw'; OUT = H + '/out'; os.makedirs(OUT, exist_ok=True); FONT = H + '/../../fonts/PixelOperator-Bold.ttf'
J = lambda c: json.load(open(f'{R}/{c}.json'))
def best(c, length, lo, hi, avoid=()):
    ev = J(c)['log']; w = {'air+air': 2.0, 'move+air': 2.5, 'hit+air': 1.5, 'block': 3.0, 'blockstun': 3.0, 'move': 0.35, 'crouch': 0.5}; bt, bs = lo, -1
    t = lo
    while t + length <= hi:
        if not any(a < t + length and t < b for a, b in avoid):
            sc = sum(w.get(k, 0) for tt, k in ev if t <= tt < t + length)
            if sc > bs: bs, bt = sc, t
        t += 0.25
    return round(bt, 2)
fights = {}
for c in ['c_nm_vesper', 'c_jug_ravager', 'c_dv_butcher']:
    j = J(c); fights[c] = j
def ko(c, pre, post): j = J(c); return (j['over'] - pre, pre + post)
segs = []   # (kind, clip, start, dur, text)
segs.append(('fight', 'c_dv_butcher', best('c_dv_butcher', 2.5, J('c_dv_butcher')['fight'] + 2, J('c_dv_butcher')['over'] - 8), 2.5, None))
segs += [('scene', 'lab', J('lab')['ready'] - 0.5, 3.5, 'YOU BREED IT.'), ('scene', 'expedition', J('expedition')['control'] + 0.3, 4.5, 'YOU FEED IT.'), ('scene', 'splice', J('splice')['scene'] + 0.5, 3.5, None), ('scene', 'evolution', J('evolution')['scene'] + 2.0, 6.0, 'THEN YOU FIGHT AS IT.')]
for c, txt, in [('c_nm_vesper', 'NIGHTMARE'), ('c_jug_ravager', 'JUGGERNAUT'), ('c_dv_butcher', 'DEVOURER')]:
    j = J(c); a, b = ko(c, 2.0, 2.5); used = [(a - 0.5, a + b)]
    if c == 'c_dv_butcher': used.append((segs[0][2] - 0.5, segs[0][2] + 3))
    m = best(c, 4.0, j['fight'] + 1, j['over'] - 2.0, used); segs.append(('fight', c, m, 4.0, txt)); segs.append(('fight', c, a, b + (0.5 if c == 'c_dv_butcher' else 0), None))
print(json.dumps([(k, c, s, d, t) for k, c, s, d, t in segs]))
def audio_in(k, c):   # returns ffmpeg input args + filter that yields the segment audio
    pass
parts = []
for i, (k, c, s, d, t) in enumerate(segs):
    vf = f"fps=30,scale=1920:1080:flags=neighbor,setsar=1,fade=t=in:st=0:d=0.06,fade=t=out:st={d - 0.08}:d=0.08"
    if t: vf += f",drawtext=fontfile={FONT}:text='{t}':fontcolor=0xebd7aa:fontsize=52:x=(w-text_w)/2:y=205:shadowcolor=black:shadowx=4:shadowy=4:enable='between(t,0.3,{d - 0.2})'"
    p = f'{OUT}/s2_{i}.mp4'; j = J(c)
    if k == 'scene':
        ao = j['audioT0ms'] / 1000 + 0.5; a_s = max(0, s - ao)
        cmd = ['ffmpeg', '-v', 'error', '-y', '-ss', str(s), '-t', str(d), '-i', f'{R}/{c}.webm', '-ss', str(a_s), '-t', str(d), '-i', f'{R}/{c}.audio.webm', '-filter_complex', f"[0:v]{vf}[v];[1:a]aresample=48000,afade=t=in:st=0:d=0.1,afade=t=out:st={d - 0.12}:d=0.12[a]", '-map', '[v]', '-map', '[a]']
    else:
        off = j['tref'] / 1000 + 0.5; a_s = max(0, s - off)
        cmd = ['ffmpeg', '-v', 'error', '-y', '-ss', str(s), '-t', str(d), '-i', f'{R}/{c}.webm', '-ss', str(a_s), '-t', str(d), '-i', f'{R}/{c}.music.webm', '-ss', str(a_s), '-t', str(d), '-i', f'{R}/{c}.sfx.webm', '-filter_complex', f"[0:v]{vf}[v];[1:a]aresample=48000,volume=2.2[m];[2:a]aresample=48000,volume=0.8[x];[m][x]amix=inputs=2:normalize=0,afade=t=in:st=0:d=0.1,afade=t=out:st={d - 0.15}:d=0.15[a]", '-map', '[v]', '-map', '[a]']
    subprocess.run(cmd + ['-r', '30', '-c:v', 'libx264', '-crf', '15', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-ar', '48000', '-ac', '2', p], check=True); parts.append(p)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-loop', '1', '-t', '5', '-i', f'{OUT}/endcard.png', '-f', 'lavfi', '-t', '5', '-i', 'anullsrc=r=48000:cl=stereo', '-vf', 'fps=30,fade=t=in:st=0:d=0.6,fade=t=out:st=4.4:d=0.6,format=yuv420p', '-c:v', 'libx264', '-crf', '15', '-c:a', 'aac', '-shortest', f'{OUT}/end.mp4'], check=True); parts.append(f'{OUT}/end.mp4')
def cat(ps, out, extra=()):
    open(f'{OUT}/l.txt', 'w').write(''.join(f"file '{p}'\n" for p in ps))
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', f'{OUT}/l.txt', *extra, '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-c:v', 'libx264', '-crf', '16', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-r', '30', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', out], check=True)
cat(parts, f'{OUT}/BRED_TO_KILL_trailer_1080p30.mp4')
# social cut: opener + the three mid-fight windows + end card (trimmed to 3 s)
cat([parts[0], parts[5], parts[7], parts[9], parts[-1]], f'{OUT}/BRED_TO_KILL_social_cut.mp4', ['-t', '17'])
print('done')
