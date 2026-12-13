"""Preview GIFs of the living ending pictures, using the game's own code (src/ending_life.js) through node.  python tools/ending_loop.py <outdir> [name ...]"""
import sys, os, json, subprocess, tempfile, numpy as np
from PIL import Image
out = sys.argv[1]; ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
JS = """const fs=require('fs');global.window=global;require(process.argv[1]+'/data/ending_life.js');require(process.argv[1]+'/src/ending_life.js');const L=BTK.EndingLife,c=BTK.ENDING_LIFE[process.argv[2]],src=fs.readFileSync(process.argv[3]),P=L.prepare(c),o=new Uint8Array(P.bw*P.bh*4),all=[];
for(let f=0;f<L.N;f++){L.render(c,P,src,o,f);all.push(Buffer.from(o));}fs.writeFileSync(process.argv[3]+'.out',Buffer.concat(all));process.stdout.write(JSON.stringify([P.x0,P.y0,P.bw,P.bh,L.N]));"""
names = sys.argv[2:] or json.loads(subprocess.check_output(['node', '-e', "global.window=global;require(process.argv[1]+'/data/ending_life.js');process.stdout.write(JSON.stringify(Object.keys(BTK.ENDING_LIFE)))", ROOT]))
for n in names:
    base = Image.open(os.path.join(ROOT, 'assets/ending/%s.png' % n)).convert('RGBA'); raw = os.path.join(tempfile.gettempdir(), 'ending_%s.raw' % n); open(raw, 'wb').write(base.tobytes())
    x0, y0, w, h, N = json.loads(subprocess.check_output(['node', '-e', JS, ROOT, n, raw])); data = np.frombuffer(open(raw + '.out', 'rb').read(), np.uint8).reshape(N, h, w, 4)
    frames = []
    for i in range(N):
        im = base.copy(); im.paste(Image.fromarray(data[i].copy()), (x0, y0)); frames.append(im.convert('RGB').resize((960, 540), Image.NEAREST))
    pal = frames[0].quantize(255, method=Image.MEDIANCUT, dither=Image.NONE); q = [f.quantize(palette=pal, dither=Image.NONE) for f in frames]
    p = os.path.join(out, n + '_loop.gif'); q[0].save(p, save_all=True, append_images=q[1:], duration=80, loop=0, optimize=True)
    Image.fromarray(np.vstack([np.array(frames[i].convert('RGB').resize((480, 270))) for i in (0, 12, 45)])).save(os.path.join(out, n + '_check.png'))
    print(n, os.path.getsize(p) // 1024, 'KB'); os.remove(raw); os.remove(raw + '.out')
