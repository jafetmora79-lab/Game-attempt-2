/* The ending paintings come alive: the painted pixels themselves are bent by a smooth displacement (nothing is cut out, no new art). Settings in data/ending_life.js; one loop = 64 frames at 80 ms.
   prepare() and render() are plain array work so tools/ending_loop.py can preview the very same motion. */
(function () {
  const B = window.BTK, W = 480, H = 270, N = 64, Life = B.EndingLife = { N };
  const ramp = v => v < 0 ? 0 : v > 1 ? 1 : v, smooth = (a, b, v) => { const k = ramp((v - a) / (b - a)); return k * k * (3 - 2 * k); };
  const look = f => { const u = f / N; return -smooth(.10, .18, u) + smooth(.36, .42, u) + smooth(.52, .60, u) - smooth(.78, .86, u); };      // rest, left, rest, right, rest
  const dense = pts => {      // a smooth line through the points, sampled evenly from base to tip
    const p = [pts[0]].concat(pts, [pts[pts.length - 1]]), raw = [];
    for (let i = 1; i < p.length - 2; i++) for (let k = 0; k < 40; k++) { const t = k / 40; raw.push([0, 1].map(j => 0.5 * (2 * p[i][j] + (p[i + 1][j] - p[i - 1][j]) * t + (2 * p[i - 1][j] - 5 * p[i][j] + 4 * p[i + 1][j] - p[i + 2][j]) * t * t + (3 * p[i][j] - p[i - 1][j] - 3 * p[i + 1][j] + p[i + 2][j]) * t * t * t))); }
    raw.push(p[p.length - 2]); const d = [0]; for (let i = 1; i < raw.length; i++) d.push(d[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
    const out = [], n = 80; let j = 0; for (let i = 0; i < n; i++) { const s = d[d.length - 1] * i / (n - 1); while (j < d.length - 2 && d[j + 1] < s) j++; const k = (s - d[j]) / ((d[j + 1] - d[j]) || 1); out.push([0, 1].map(a => raw[j][a] + (raw[j + 1][a] - raw[j][a]) * k)); }
    return out;
  };
  /** per-pixel coefficients, worked out once: the frame is then a few multiplications per pixel */
  Life.prepare = c => {
    const [x0, y0, x1, y1] = c.box, bw = x1 - x0, bh = y1 - y0, n = bw * bh, A = () => new Float32Array(n), P = { x0, y0, bw, bh, mask: A(), ax: A(), bx: A(), ay: A(), by: A(), sx: A(), sy: A(), fy: A(), eye: A() };
    const arms = (c.arms || []).map((pts, i) => ({ q: dense(pts), off: i * 2.4 }));
    for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) {
      const x = x0 + i, y = y0 + j, o = j * bw + i;
      let m = smooth(0, 7, Math.min(x - x0, x1 - x, y0 ? y - y0 : 7, y1 - y));
      (c.keep || []).forEach(r => { m *= smooth(0, 5, Math.hypot(Math.max(r[0] - x, x - r[2], 0), Math.max(r[1] - y, y - r[3], 0))); });
      if (!m) continue; P.mask[o] = m; let tot = 0, ax = 0, bx = 0, ay = 0, by = 0;
      arms.forEach(a => {
        let best = 1e9, k = 0; const q = a.q; for (let s = 0; s < q.length; s++) { const d = (x - q[s][0]) * (x - q[s][0]) + (y - q[s][1]) * (y - q[s][1]); if (d < best) { best = d; k = s; } }
        const s = k / (q.length - 1), r = Math.sqrt(best) / c.R, w = smooth(0.08, 0.85, s) * Math.exp(-r * r * r * r); if (w < 0.002) return;
        const p0 = q[Math.max(0, k - 1)], p1 = q[Math.min(q.length - 1, k + 1)], len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1, nx = -(p1[1] - p0[1]) / len, ny = (p1[0] - p0[0]) / len;
        const off = a.off - s * 4.2, v = w * w * c.amp; tot += w; ax += v * nx * Math.cos(off); bx += v * nx * Math.sin(off); ay += v * ny * Math.cos(off); by += v * ny * Math.sin(off);
      });
      const norm = Math.max(1, tot); P.ax[o] = ax / norm; P.bx[o] = bx / norm; P.ay[o] = ay / norm; P.by[o] = by / norm;
      if (c.body) { const [cx, cy, r] = c.body, q = ((x - cx) * (x - cx) + (y - cy) * (y - cy)) / (r * r), w = 0.014 * Math.exp(-q * q); P.sx[o] = (x - cx) * w; P.sy[o] = (y - cy) * w; }
      if (c.heave) { const [cx, cy, rx, ry, px] = c.heave, q = (x - cx) * (x - cx) / (rx * rx) + (y - cy) * (y - cy) / (ry * ry); P.sy[o] += px * Math.exp(-q * q); }
      if (c.flap) { const [cx, cy, hw, hh, px] = c.flap, u = Math.abs(x - cx) / hw, v = (y - cy) / hh; P.fy[o] = px * smooth(0.12, 1, u) * (1 - smooth(1.05, 1.3, u)) * Math.exp(-v * v * v * v); }
      let e = 0; (c.eyes || []).forEach(([ex, ey, r]) => { e = Math.max(e, ramp((1 - ((x - ex) * (x - ex) + (y - ey) * (y - ey)) / (r * r)) * 1.8)); }); P.eye[o] = e;
    }
    return P;
  };
  /** frame f of the loop: fills out (RGBA of the box) from src (RGBA of the whole painting) */
  Life.render = (c, P, src, out, f) => {
    const ph = 2 * Math.PI * f / N, s2 = Math.sin((c.cycles || 2) * ph), c2 = Math.cos((c.cycles || 2) * ph), s1 = Math.sin(ph), lx = look(f) * (c.look || 0), shut = Math.max(0, 1 - Math.abs(f - 45) / 3);
    const { x0, y0, bw, bh } = P;
    for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) {
      const o = j * bw + i, x = x0 + i, y = y0 + j; let dx = P.ax[o] * s2 + P.bx[o] * c2 + P.sx[o] * s1, dy = P.ay[o] * s2 + P.by[o] * c2 + P.sy[o] * s1 + P.fy[o] * s2;
      const e = P.eye[o]; if (e) { dx = dx * (1 - e) + lx * e; dy *= 1 - e; }
      const px = Math.max(0, Math.min(W - 1, Math.round(x - dx * P.mask[o]))), py = Math.max(0, Math.min(H - 1, Math.round(y - dy * P.mask[o]))), a = (py * W + px) * 4, z = o * 4;
      out[z] = src[a]; out[z + 1] = src[a + 1]; out[z + 2] = src[a + 2]; out[z + 3] = 255;
    }
    if (shut > 0) (c.eyes || []).forEach(([ex, ey, r]) => {      // one blink: a domed lid with two folds closing from above and below
      const rr = r * 1.08, gap = rr * (1 - shut), col = [0, 0, 0]; let n = 0;
      for (let y = Math.floor(ey + r + 2); y < ey + r + 5; y++) for (let x = Math.floor(ex - 2); x < ex + 3; x++) { const a = (y * W + x) * 4; for (let k = 0; k < 3; k++) col[k] += src[a + k]; n++; }
      for (let y = Math.floor(ey - rr); y <= ey + rr; y++) for (let x = Math.floor(ex - rr); x <= ex + rr; x++) {
        const d = Math.abs(y - ey); if ((x - ex) * (x - ex) + (y - ey) * (y - ey) > rr * rr || d < gap - 0.6 || x < x0 || y < y0 || x >= x0 + bw || y >= y0 + bh) continue;
        const z = ((y - y0) * bw + x - x0) * 4, dome = 1.5 - 0.95 * ((x - ex) * (x - ex) + (y - ey + rr * 0.35) * (y - ey + rr * 0.35)) / (rr * rr), fold = Math.abs(d - gap - rr * 0.38) < 0.7 || Math.abs(d - gap - rr * 0.68) < 0.7 ? 0.72 : 1;
        const k = Math.max(0.45, Math.min(1.45, dome)) * fold, seam = d < gap + 0.6; out[z] = seam ? 28 : col[0] / n * k; out[z + 1] = seam ? 8 : col[1] / n * k; out[z + 2] = seam ? 6 : col[2] / n * k;
      }
    });
  };
  // ------------------------------------------------------------------ in the game
  const cache = {};
  const load = art => {
    const e = cache[art] = {}, im = new Image(); im.onload = () => { try {
      const full = document.createElement('canvas'); full.width = W; full.height = H; const g = full.getContext('2d'); g.drawImage(im, 0, 0, W, H); const c = B.ENDING_LIFE[art];
      e.src = g.getImageData(0, 0, W, H).data; e.P = Life.prepare(c); e.can = document.createElement('canvas'); e.can.width = e.P.bw; e.can.height = e.P.bh; e.g = e.can.getContext('2d'); e.img = e.g.createImageData(e.P.bw, e.P.bh); e.f = -1;
    } catch (err) { console.error(err); } }; im.src = 'assets/ending/' + art + '.png'; return e;
  };
  Life.preload = art => (B.ENDING_LIFE || {})[art] ? cache[art] || load(art) : null;
  /** drawn right over the still painting; does nothing until the picture is ready */
  Life.draw = (ctx, art, t) => {
    const e = Life.preload(art); if (!e || !e.img) return; const f = Math.floor(t / 4.8) % N;
    if (f !== e.f) { e.f = f; Life.render(B.ENDING_LIFE[art], e.P, e.src, e.img.data, f); e.g.putImageData(e.img, 0, 0); }
    ctx.drawImage(e.can, e.P.x0, e.P.y0);
  };
})();
