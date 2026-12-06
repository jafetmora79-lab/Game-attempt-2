// tiny PNG decoder (RGBA 8-bit) shared by the expedition tools
const zlib = require('zlib');
function decodePng(b) { let o = 8, w, h, ct, idat = []; while (o < b.length) { const l = b.readUInt32BE(o), t = b.toString('latin1', o + 4, o + 8), d = b.subarray(o + 8, o + 8 + l); if (t === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); ct = d[9]; } if (t === 'IDAT') idat.push(d); o += 12 + l; }
  if (ct !== 6) throw new Error('png must be RGBA 8-bit'); const raw = zlib.inflateSync(Buffer.concat(idat)), bpp = 4, st = w * bpp, data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) { const f = raw[y * (st + 1)], row = y * st; for (let x = 0; x < st; x++) { const v = raw[y * (st + 1) + 1 + x], a = x >= bpp ? data[row + x - bpp] : 0, u = y ? data[row - st + x] : 0, c = x >= bpp && y ? data[row - st + x - bpp] : 0; let r; if (f === 0) r = v; else if (f === 1) r = v + a; else if (f === 2) r = v + u; else if (f === 3) r = v + ((a + u) >> 1); else { const p = a + u - c, pa = Math.abs(p - a), pb = Math.abs(p - u), pc = Math.abs(p - c); r = v + (pa <= pb && pa <= pc ? a : pb <= pc ? u : c); } data[row + x] = r & 255; } }
  return { width: w, height: h, data }; }
module.exports = { decodePng };
