/* Prepare reusable CRT and lamp masks without blocking interactive frames. */
const W = 480, H = 270;
const hash = (a, b, c) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul((c | 0) + 1, 2246822519); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const grain = (x, y, sc, s) => { const gx = Math.floor(x / sc), gy = Math.floor(y / sc), fx = x / sc - gx, fy = y / sc - gy, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), a = hash(gx, gy, s), b = hash(gx + 1, gy, s), c = hash(gx, gy + 1, s), d = hash(gx + 1, gy + 1, s); return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy; };
function overlay(data, w, h) { const canvas = new OffscreenCanvas(w, h); canvas.getContext('2d').putImageData(new ImageData(data, w, h), 0, 0); return canvas.transferToImageBitmap(); }
  function buildTube() {
    const data = new Uint8ClampedArray(W * H * 4), mix = (x, y, r, g, b, a) => { if (x < 0 || y < 0 || x >= W || y >= H || a <= 0) return; const i = (y * W + x) * 4, b0 = data[i + 3] / 255, out = a + b0 * (1 - a); data[i] = (r * a + data[i] * b0 * (1 - a)) / out; data[i + 1] = (g * a + data[i + 1] * b0 * (1 - a)) / out; data[i + 2] = (b * a + data[i + 2] * b0 * (1 - a)) / out; data[i + 3] = Math.round(255 * out); };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const nx = x / (W - 1) * 2 - 1, ny = y / (H - 1) * 2 - 1, edge = nx * nx * nx * nx + ny * ny * ny * ny, side = Math.min(1, Math.max(0, edge - 0.15));
      mix(x, y, 120, 128, 50, 0.05);                                                                          // sick yellow-green cast
      const smear = grain(x, y, 38, 71) * 0.65 + grain(x * 2, y, 11, 72) * 0.35; if (smear > 0.52) mix(x, y, 58, 44, 20, (smear - 0.52) * (0.2 + side * 0.9));
      const g = hash(x, y, 73); if (g < 0.013) mix(x, y, 15, 12, 6, 0.28 + side * 0.4); else if (g > 0.996) mix(x, y, 200, 200, 160, 0.3);
      if (y % 2) mix(x, y, 0, 0, 0, 0.18);
      mix(x, y, 4, 5, 2, Math.max(0, Math.min(0.82, (edge - 0.5) * 0.46)));
      const cx = Math.max(0, 9 - Math.min(x, W - 1 - x)), cy = Math.max(0, 9 - Math.min(y, H - 1 - y)); if (Math.hypot(cx, cy) > 9 || Math.min(x, W - 1 - x, y, H - 1 - y) < 2) mix(x, y, 0, 0, 0, 1);
    }
    for (let n = 0; n < 9; n++) { let x = hash(n, 1, 81) * W, y = hash(n, 2, 81) * H; const an = hash(n, 3, 81) * 6.283, len = 14 + hash(n, 4, 81) * 52; for (let d = 0; d < len; d++) mix(Math.round(x + Math.cos(an) * d), Math.round(y + Math.sin(an) * d + Math.sin(d / 9) * 1.5), 205, 210, 180, 0.13 * Math.sin(Math.PI * d / len)); }
    [[163, 258, 9], [466, 158, 8], [304, 7, 5], [9, 132, 7]].forEach(([cx, cy, r], n) => { for (let y = -r * 3; y <= r * 3; y++) for (let x = -r * 3; x <= r * 3; x++) { const d = Math.hypot(x, y) / r + (grain(cx + x, cy + y, 4, 90 + n) - 0.5); if (d < 0.8) mix(cx + x, cy + y, 52, 4, 6, 0.55); else if (d < 2.6 && hash(cx + x, cy + y, 95) < 0.03) mix(cx + x, cy + y, 62, 6, 8, 0.6); } });
    return overlay(data, W, H);
  }
  /* the drone carries the only good light: the further from it, the darker the room (a soft ring, centred on the drone) */
  function buildLamp() {
    const w = W * 2, h = H * 2, data = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const d = Math.hypot(x - W, (y - H) * 1.15), k = Math.max(0, Math.min(1, (d - 55) / 150)), i = (y * w + x) * 4; data[i] = 3; data[i + 1] = 4; data[i + 2] = 6; data[i + 3] = Math.round(255 * 0.6 * k * k * (3 - 2 * k)); }
    return overlay(data, w, h);
  }

self.onmessage = () => { const lamp = buildLamp(), tube = buildTube(); self.postMessage({ lamp, tube }, [lamp, tube]); };
