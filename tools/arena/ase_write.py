"""Writes a layered .ase (Aseprite/LibreSprite format) from transparent PNG layers: one frame, one layer per PNG, bottom layer first."""
import struct, zlib, sys, glob, re
from PIL import Image
def write(path, layers, names, w, h):
    def chunk(t, data): return struct.pack('<IH', len(data) + 6, t) + data
    def string(s): b = s.encode(); return struct.pack('<H', len(b)) + b
    chunks = b''; n = 0
    chunks += chunk(0x2004, struct.pack('<HHHHHHB3x', 3, 0, 0, 0, 0, 0, 255) + string('x')) if False else b''
    for i, (im, name) in enumerate(zip(layers, names)):
        chunks += chunk(0x2004, struct.pack('<HHHHHHB3x', 3, 0, 0, 0, 0, 0, 255) + string(name)); n += 1
    for i, im in enumerate(layers):
        data = zlib.compress(im.convert('RGBA').tobytes())
        chunks += chunk(0x2005, struct.pack('<HhhBH7xHH', i, 0, 0, 255, 2, w, h) + data); n += 1
    frame = struct.pack('<IHHH2xI', 16 + len(chunks), 0xF1FA, n if n < 0xFFFF else 0xFFFF, 100, n) + chunks
    header = struct.pack('<IHHHHHIHII', 128 + len(frame), 0xA5E0, 1, w, h, 32, 1, 100, 0, 0) + struct.pack('<B3xHBB', 0, 0, 1, 1) + b'\0' * 92
    open(path, 'wb').write(header + frame)
if __name__ == '__main__':
    import os
    out = sys.argv[1]; files = sorted(glob.glob(sys.argv[2] + '/*.png'), key=lambda f: int(os.path.basename(f)[0]))
    ims = [Image.open(f) for f in files]
    names = [os.path.basename(f)[:-4].replace('_', ' ', 1).replace('_', ' ') for f in files]
    write(out, ims, names, *ims[0].size); print(len(ims), 'layers ->', out)