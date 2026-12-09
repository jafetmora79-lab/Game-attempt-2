/* Visual effects of the evolution (labui.js drawEvolve) and the mutation (lineage.js drawMutate). Visuals only: the timelines, sounds and creature frames belong to the callers.
   Everything is drawn at the canvas resolution (480x270, the same pixel grid as the laboratory art) and computed from the sequence clock, so nothing carries on after a sequence ends or is skipped.
   Inside the tank: chamber() draws into a layer that is cut to the glass (a mask traced from the artwork), with rear effects, the creature, then front effects.
   Outside: light is added only to the painted surfaces and lamps, and electricity runs between fixed fittings of the artwork (SCENE below, in canvas coordinates). */
(function () {
  const B = window.BTK, K = B.K, L = B.Lab, FX = B.EvoFX = { state: null };
  const W = 480, H = 270;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1), ease = x => x * x * (3 - 2 * x);
  const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const rgbOf = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${clamp(a, 0, 1).toFixed(3)})`;
  const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));

  // ------------------------------------------------------------------ the two laboratories, traced from assets/lab/lab_bg.png and lab_bg2.png
  // glass: outline of the visible glass. circuits: feed = a painted pipe that carries the charge to a lamp plate (src); the plate arcs to a fitting on the glass rim (el); the fitting arcs to the specimen.
  const SCENE = {
    1: {
      glass: [[186, 51], [192, 48], [210, 46], [245, 45], [280, 46], [298, 48], [304, 51], [304, 168], [298, 172], [280, 174], [245, 175], [210, 174], [192, 172], [186, 168]],
      circuits: [
        { feed: [[166, 6], [167, 30], [171, 44], [186, 40], [191, 28]], src: [191, 27], el: [189, 49] },
        { feed: [[324, 6], [323, 30], [319, 44], [304, 40], [298, 29]], src: [298, 27], el: [302, 49] },
        { src: [245, 25], el: [245, 46] },
        { src: [180, 184], el: [190, 170] },
        { src: [309, 184], el: [297, 170] }],
      consoles: [[106, 92], [156, 120], [336, 135], [418, 107]], monitor: [85, 95, 43, 28],
      shiver: [[229, 20, 33, 11], [176, 178, 14, 12], [301, 178, 14, 12], [180, 40, 12, 12], [298, 40, 12, 12]],
      clamps: [{ y: 66 }, { y: 142 }]
    },
    2: {
      glass: [[155, 64], [158, 60], [166, 55], [180, 51], [200, 48], [230, 47], [260, 46], [290, 47], [314, 48], [334, 51], [347, 55], [354, 60], [357, 64], [357, 178], [354, 183], [347, 188], [334, 191], [300, 193], [257, 194], [214, 193], [180, 191], [167, 188], [158, 183], [155, 178]],
      circuits: [
        { feed: [[136, 8], [134, 30], [135, 52], [139, 68], [147, 80], [146, 100]], src: [146, 108], el: [160, 66] },
        { feed: [[378, 8], [380, 30], [379, 56], [370, 70], [366, 80], [366, 100]], src: [365, 108], el: [350, 66] },
        { src: [242, 32], el: [200, 56] },
        { src: [274, 32], el: [314, 56] },
        { src: [150, 211], el: [165, 179] },
        { src: [361, 212], el: [348, 179] }],
      consoles: [[56, 149], [113, 150], [389, 142], [443, 149]], monitor: [33, 151, 44, 20],
      shiver: [[238, 26, 40, 12], [143, 98, 8, 24], [361, 98, 8, 24], [143, 204, 16, 14], [354, 204, 16, 14]],
      clamps: [{ y: 80 }, { y: 150 }]
    },
    3: {
      glass: [[145, 58], [155, 52], [173, 47], [200, 43], [250, 41], [300, 43], [329, 47], [349, 52], [360, 58], [364, 66], [364, 155], [348, 162], [343, 172], [320, 181], [300, 188], [257, 189], [214, 188], [180, 185], [160, 175], [158, 165], [140, 156], [139, 66]],
      circuits: [{ src: [232, 22], el: [200, 52] }, { src: [272, 22], el: [304, 52] }],
      consoles: [[44, 152], [97, 152], [401, 146], [449, 152]], monitor: [25, 153, 41, 19],
      shiver: [[236, 24, 40, 12], [140, 98, 8, 24], [358, 98, 8, 24]],
      clamps: [{ y: 80 }, { y: 150 }]
    }
  };

  // ------------------------------------------------------------------ cached resources
  const mk = (w, h, read) => { const c = document.createElement('canvas'); c.width = w || W; c.height = h || H; const g = c.getContext('2d', read ? { willReadFrequently: true } : undefined); g.imageSmoothingEnabled = false; return [c, g]; };
  const CACHE = {};
  const inPoly = (p, x, y) => { let inside = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, yi] = p[i], [xj, yj] = p[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside; } return inside; };
  /** per scene: the glass mask (inside the traced outline AND green on the artwork, so clamps and bolts stay in front), the glass reflections, the lamps and the surfaces that catch light */
  function scene(n) {
    if (CACHE[n]) return CACHE[n];
    const S = SCENE[n], img = B.Render.img[n === 3 ? 'labbg3' : n === 2 ? 'labbg2' : 'labbg'], [bg, bgc] = mk(W, H, true); bgc.drawImage(img, 0, 0);
    let px = null; try { px = bgc.getImageData(0, 0, W, H).data; } catch (e) { px = null; }     // a page opened from disk cannot read pixels: the traced outline alone is used
    let m = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (!inPoly(S.glass, x + 0.5, y + 0.5)) continue; const i = (y * W + x) * 4; m[y * W + x] = !px || (px[i + 1] >= px[i] * 0.93 && px[i + 1] > 30) ? 1 : 0; }
    for (let pass = 0; pass < 2; pass++) { const o = m.slice(); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const q = y * W + x; if (m[q] || !inPoly(S.glass, x + 0.5, y + 0.5)) continue; if (m[q - 1] + m[q + 1] + m[q - W] + m[q + W] + m[q - W - 1] + m[q - W + 1] + m[q + W - 1] + m[q + W + 1] >= 5) o[q] = 1; } m = o; }
    const layer = fn => { const [c, g] = mk(), d = g.createImageData(W, H), a = d.data; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const q = y * W + x, v = fn(q, x, y); if (!v) continue; a[q * 4] = v[0]; a[q * 4 + 1] = v[1]; a[q * 4 + 2] = v[2]; a[q * 4 + 3] = v[3]; } g.putImageData(d, 0, 0); return c; };
    let x0 = W, x1 = 0, y0 = H, y1 = 0; for (let q = 0; q < m.length; q++) if (m[q]) { const x = q % W, y = (q / W) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const mask = layer(q => m[q] ? [255, 255, 255, 255] : null);
    const shine = layer(q => { if (!m[q] || !px) return null; const i = q * 4, g = px[i + 1]; return g > 150 ? [px[i], g, px[i + 2], Math.min(170, (g - 150) * 3)] : null; });
    const lamps = layer((q, x, y) => { if (m[q] || !px || y > 228) return null; const i = q * 4, r = px[i], g = px[i + 1], b = px[i + 2]; return r > 215 && g > 120 && b < 150 ? [r, g, b, 255] : null; });
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    return (CACHE[n] = { n, S, m, mask, shine, lamps, px, box: { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 }, cx, cy, lit: {} });
  }
  /** the painted metal around the tank, brightened in one colour and fading with distance from the glass: light that lands on surfaces instead of a shape laid over them */
  function litLayer(sc, col) {
    const k = col.join();
    if (sc.lit[k]) return sc.lit[k];
    const [c, g] = mk(), d = g.createImageData(W, H), a = d.data, b = sc.box;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const q = y * W + x; if (sc.m[q] || !sc.px) continue;
      const dx = Math.max(b.x - x, 0, x - (b.x + b.w)), dy = Math.max(b.y - y, 0, y - (b.y + b.h)), f = Math.pow(clamp(1 - Math.hypot(dx, dy * 1.2) / 120, 0, 1), 1.7), i = q * 4;
      const lum = (sc.px[i] * 0.5 + sc.px[i + 1] * 0.4 + sc.px[i + 2] * 0.1) / 255, al = f * Math.min(1, lum * 1.7);
      if (al < 0.02) continue; a[i] = col[0]; a[i + 1] = col[1]; a[i + 2] = col[2]; a[i + 3] = Math.round(al * 255);
    }
    g.putImageData(d, 0, 0); return (sc.lit[k] = c);
  }
  let TANK = null, BODY = null, TMP = null;
  const layers = () => { if (!TANK) { TANK = mk(); BODY = mk(W, H, true); TMP = mk(); } };

  // ------------------------------------------------------------------ pixel drawing
  const dot = (c, x, y, col, s) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), s || 1, s || 1); };
  const line = (pts, x0, y0, x1, y1) => { x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1); const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy; for (let n = 0; n < 600; n++) { pts.push([x0, y0]); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } } };
  /** jagged path between two fixed ends: midpoint displacement, short segments, a new shape for every seed */
  const jag = (a, b, seed, amp) => { let p = [a, b]; for (let lv = 0; lv < 5; lv++) { const o = [p[0]]; let split = false; for (let i = 1; i < p.length; i++) { const q = p[i - 1], r = p[i], len = Math.hypot(r[0] - q[0], r[1] - q[1]); if (len > 7) { split = true; const k = (hash(seed + lv * 31 + i * 7) - 0.5) * Math.min(amp, len * 0.55), nx = -(r[1] - q[1]) / len, ny = (r[0] - q[0]) / len; o.push([(q[0] + r[0]) / 2 + nx * k, (q[1] + r[1]) / 2 + ny * k]); } o.push(r); } p = o; if (!split) break; } return p; };
  /** one discharge: a pale core inside a coloured edge, now and then a short side branch */
  function bolt(c, a, b, seed, col, alpha, amp, branches) {
    const p = jag(a, b, seed, amp || 14), core = [], twigs = [];
    for (let i = 1; i < p.length; i++) line(core, p[i - 1][0], p[i - 1][1], p[i][0], p[i][1]);
    if (branches !== false) for (let i = 2; i < p.length - 1; i += 3) { if (hash(seed + i * 53) < 0.55) continue; const an = Math.atan2(b[1] - a[1], b[0] - a[0]) + (hash(seed + i) - 0.5) * 2.4, len = 5 + hash(seed + i * 3) * 9, q = jag(p[i], [p[i][0] + Math.cos(an) * len, p[i][1] + Math.sin(an) * len], seed + i * 11, 6); for (let j = 1; j < q.length; j++) line(twigs, q[j - 1][0], q[j - 1][1], q[j][0], q[j][1]); }
    c.fillStyle = rgba(col, alpha * 0.5); core.forEach(([x, y]) => { c.fillRect(x - 1, y, 3, 1); c.fillRect(x, y - 1, 1, 3); });
    c.fillStyle = rgba(col, alpha * 0.85); twigs.forEach(([x, y]) => c.fillRect(x, y, 1, 1));
    c.fillStyle = rgba(mix(col, [255, 255, 255], 0.82), alpha); core.forEach(([x, y]) => c.fillRect(x, y, 1, 1));
  }
  const sparks = (c, x, y, seed, col, n) => { for (let i = 0; i < n; i++) { const a = hash(seed + i) * 6.283, d = 2 + hash(seed + i * 5) * 6; dot(c, x + Math.cos(a) * d, y + Math.sin(a) * d + d * 0.3, i % 2 ? rgba(col, 0.95) : '#fff6dc'); } };
  /** a soft round light (additive), used only where a round source exists: a fitting, the core, the specimen */
  const halo = (c, x, y, r, col, a, keep) => { if (a <= 0.01 || r < 1) return; const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgba(col, a)); g.addColorStop(0.45, rgba(col, a * 0.45)); g.addColorStop(1, rgba(col, 0)); c.save(); if (!keep) c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); c.restore(); };
  const ring = (c, x, y, rx, ry, col, a, seed) => { const n = Math.round((rx + ry) * 2.2); for (let i = 0; i < n; i++) { const an = i / n * 6.283; if (hash(seed + (i >> 2)) < 0.25) continue; dot(c, x + Math.cos(an) * rx, y + Math.sin(an) * ry, rgba(col, a), 1); if (i % 3 === 0) dot(c, x + Math.cos(an) * (rx - 2), y + Math.sin(an) * (ry - 2), rgba(col, a * 0.4)); } };

  // ------------------------------------------------------------------ the timeline: every intensity comes from the caller's clock
  function timeline(o) {
    const t = o.t, T = { t };
    if (o.mode === 'evo') {
      const m = t - o.pre, TK = o.tk, climax = 7 * TK, after = m - o.morph, charge = seg(t, 0, o.pre), mph = seg(m, 0, o.morph), calm = 1 - seg(after, 0, 50);
      T.power = m < 0 ? 0.15 + 0.6 * charge : after < 0 ? 0.75 : 0.5 * (1 - seg(after, 0, 40));
      T.surge = (m >= 0 && m < o.morph && m % TK < 5 ? 0.55 : 0) + (m >= climax - 4 && m < climax + 16 ? 1 : 0) + (m >= 0 && m < 8 ? 0.8 : 0);
      T.light = m < 0 ? 0.12 + 0.35 * charge * (0.75 + 0.25 * Math.sin(t * (0.2 + charge * 0.4))) : after < 0 ? 0.45 + 0.25 * Math.sin(mph * Math.PI) : 0.2 + 0.3 * calm;
      T.turb = m < 0 ? charge * 0.5 : after < 0 ? 0.55 + 0.45 * Math.max(0, 1 - Math.abs(m - climax) / 70) : calm * 0.6;
      T.kick = m >= 0 && after < 0 ? Math.max(0, 1 - (m % TK) / 12) : 0;
      T.helix = m < 0 ? 0 : seg(m, 0, 30) * (0.45 + 0.55 * mph) * (1 - seg(after, 0, 60));
      T.shed = m >= 0 && after < 30 ? seg(m, 0, 40) * (1 - seg(after, 0, 30)) : 0;
      T.burst = m >= climax && m < climax + 50 ? (m - climax) / 50 : -1;
      T.build = seg(m, climax - 46, climax);
      T.reveal = after >= 0 ? (1 - seg(after, 20, 100)) * seg(after, 0, 10) : 0;
      T.settle = after >= 0 ? seg(after, 0, 40) : 0;
      T.alarm = 0; T.murk = 0; T.core = 0; T.clamp = 0; T.charge = charge;
    } else {
      T.power = t < 150 ? 0.1 * seg(t, 40, 150) : t < 240 ? 0.45 : t < 450 ? 0.85 : 0.6 * (1 - seg(t, 450, 540));
      T.surge = (t >= 240 && t < 250 ? 0.9 : 0) + (t >= 360 && t < 376 ? 1 : 0) + (t >= 418 && t < 440 ? 1 : 0);
      T.light = (0.1 + 0.55 * ease(seg(t, 110, 400))) * (1 - 0.7 * ease(seg(t, 470, 600))) + 0.12;
      T.turb = ease(seg(t, 120, 420)) * (1 - ease(seg(t, 460, 600)));
      T.kick = t >= 300 && t < 560 ? Math.max(0, 1 - (t % 40) / 14) : 0;
      T.helix = ease(seg(t, 320, 380)) * (1 - ease(seg(t, 450, 500)));
      T.shed = t >= 296 && t < 440 ? seg(t, 296, 320) * (1 - seg(t, 410, 440)) : 0;
      T.burst = t >= 420 && t < 470 ? (t - 420) / 50 : -1;
      T.build = seg(t, 374, 420);
      T.reveal = seg(t, 556, 580) * (1 - seg(t, 600, 690));
      T.settle = seg(t, 480, 600);
      T.alarm = (t < 300 ? 1 : 1 - seg(t, 300, 380)) * seg(t, 0, 20) * ((t % 40) < 20 ? 1 : 0.25);
      T.murk = ease(seg(t, 240, 330)) * (1 - ease(seg(t, 480, 570)));
      T.core = ease(seg(t, 300, 380)) * (1 - seg(t, 425, 452));
      T.clamp = ease(seg(t, 0, 90)) * (1 - ease(seg(t, 560, 640))); T.charge = seg(t, 0, 240);
    }
    return T;
  }
  /** call before drawing the laboratory; end() afterwards */
  FX.begin = o => {
    layers(); const g = L.geom(), sc = scene(L.sceneNo()), col = rgbOf(o.col);
    const T = timeline(o);
    FX.state = { o, T, sc, col, pale: mix(col, [255, 255, 255], 0.6), cx: g.cx, base: g.base, body: null, edge: [], arcs: [] };
  };
  FX.end = () => { FX.state = null; };

  // ------------------------------------------------------------------ inside the tank
  FX.tankLayer = () => { const c = TANK[1]; c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.clearRect(0, 0, W, H); return c; };
  FX.bodyLayer = () => { const c = BODY[1]; c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.clearRect(0, 0, W, H); return c; };
  /** cut the finished tank picture to the glass, then put the painted reflections back in front of it */
  FX.endTank = out => {
    const s = FX.state, c = TANK[1];
    c.globalCompositeOperation = 'destination-in'; c.drawImage(s.sc.mask, 0, 0); c.globalCompositeOperation = 'source-over';
    out.drawImage(TANK[0], 0, 0);
    out.save(); out.globalAlpha = 0.55; out.drawImage(s.sc.shine, 0, 0);
    if (s.T.light > 0.2) { out.globalCompositeOperation = 'lighter'; out.globalAlpha = (s.T.light - 0.2) * 0.45 + (s.T.core || 0) * 0.15; out.drawImage(s.sc.shine, 0, 0); }
    out.restore();
  };
  const centre = s => s.o.mode === 'mut' && s.o.t >= 300 && s.o.t < 480 ? [s.cx, s.base - 32] : s.body ? [s.body.cx, s.body.cy] : [s.cx, s.base - 30];
  /** DNA: two strands circling the specimen; the half behind it is drawn first and dimmer */
  function helix(c, s, front) {
    const T = s.T; if (T.helix <= 0.01) return;
    const b = s.body || { w: 60 }, rx = clamp(b.w * 0.28 + 20, 32, 54), bot = s.base + 2, top = Math.max(s.sc.box.y + 7, bot - clamp((s.body ? s.body.h : 50) + 38, 78, 130)), n = 110, turns = 1.9;
    for (let strand = 0; strand < 2; strand++) {
      const col = strand ? [255, 200, 96] : mix(s.pale, [255, 255, 255], 0.3), at = i => { const u = i / n, a = u * turns * 6.283 + T.t * 0.07 + strand * Math.PI; return { x: s.cx + Math.cos(a) * rx, y: bot - u * (bot - top), z: Math.sin(a), u, a }; };
      let p = at(0);
      for (let i = 1; i <= n; i++) {
        const q = at(i), z = q.z, al = T.helix * Math.min(1, q.u * 6, (1 - q.u) * 6 + 0.1) * (front ? 0.6 + 0.35 * z : 0.55);
        if ((z >= 0) === front) { const pts = []; line(pts, p.x, p.y, q.x, q.y); c.fillStyle = rgba(col, al); pts.forEach(([x, y]) => c.fillRect(x, y, 1, 2)); if (i % 6 === 0) { dot(c, q.x - 1, q.y - 1, rgba(col, al), 3); dot(c, q.x, q.y, rgba([255, 255, 255], al)); } }
        if (!front && strand === 0 && i % 6 === 0) { const x2 = s.cx + Math.cos(q.a + Math.PI) * rx; for (let x = Math.min(q.x, x2) + 3; x < Math.max(q.x, x2) - 1; x += 3) dot(c, x, q.y, rgba(s.col, al * 0.75)); }
        p = q;
      }
    }
  }
  /** suspended matter and currents in the liquid */
  function fluid(c, s, front) {
    const T = s.T, b = s.sc.box, [cx, cy] = centre(s), t = T.t, n = front ? 16 : 34;
    for (let i = 0; i < n; i++) {
      const k = i + (front ? 200 : 0), sp = 0.08 + hash(k) * 0.22 + T.turb * (0.25 + hash(k * 3) * 0.5), fall = T.settle * (k % 2 ? 1 : -0.4);
      const y = b.y + b.h - (((hash(k * 7) * b.h) + t * sp * (1 - 1.6 * fall * (k % 3 === 0 ? 1 : 0))) % b.h + b.h) % b.h;
      const x = b.x + 4 + hash(k * 13) * (b.w - 8) + Math.sin(t * (0.02 + T.turb * 0.05) + k) * (1.5 + T.turb * 4);
      const al = (front ? 0.55 : 0.34) * (1 - T.reveal * (Math.abs(x - cx) < 45 ? 0.8 : 0));
      if (front && k % 3 === 0) { dot(c, x, y, rgba([210, 255, 230], al), 2); dot(c, x, y, rgba([255, 255, 255], al)); } else dot(c, x, y, rgba(k % 4 ? [190, 250, 205] : s.pale, al));
    }
    // currents: short curved trails sweeping round the specimen, harder on every change of form
    const amt = T.turb * 0.5 + T.kick * 0.6; if (amt > 0.05) {
      const bw = s.body ? s.body.w : 50, bh = s.body ? s.body.h : 40;
      for (let i = 0; i < 7; i++) { if ((i % 2 === 0) !== front) continue; const a0 = t * (0.035 + hash(i) * 0.02) + i * 0.9, rx = bw * (0.5 + hash(i * 5) * 0.3) + 6 + T.kick * 5, ry = bh * 0.32 + hash(i * 9) * bh * 0.3, oy = (hash(i * 11) - 0.5) * bh * 0.5; for (let j = 0; j < 9; j++) { const a = a0 - j * 0.07; dot(c, cx + Math.cos(a) * rx, cy + oy + Math.sin(a) * ry, rgba([205, 255, 232], amt * (1 - j / 9) * 0.6)); } }
    }
    // bubbles shaken loose near the limbs
    if (front && s.edge.length && T.turb > 0.2) for (let i = 0; i < 12; i++) { const life = 34, ph = (t + i * 9) % life, e = s.edge[Math.floor(hash(i * 17 + Math.floor((t + i * 9) / life)) * s.edge.length)]; dot(c, e[0] + Math.sin(ph * 0.4 + i) * 1.5, e[1] - ph * 0.5, rgba([225, 255, 240], T.turb * 0.8 * (1 - ph / life))); }
  }
  function murk(c, s) {
    const T = s.T, [cx, cy] = centre(s), t = T.t; if (T.murk <= 0) return;
    const sx = s.sc.box.w / 118;
    for (let i = 0; i < Math.round(5 * sx); i++) { const bx = cx + Math.sin(t * 0.017 + i * 2.1) * 24 * sx, by = cy + Math.cos(t * 0.013 + i * 1.7) * 18, r = 28 + 6 * Math.sin(t * 0.02 + i), g = c.createRadialGradient(bx, by, 2, bx, by, r); g.addColorStop(0, `rgba(40,126,80,${0.3 * T.murk})`); g.addColorStop(1, 'rgba(40,126,80,0)'); c.fillStyle = g; c.fillRect(bx - r, by - r, r * 2, r * 2); }
    for (let i = 0; i < 60; i++) { const a = t * 0.012 * (i % 2 ? 1 : -1) + i * 2.4, r = 10 + hash(i) * 48; dot(c, cx + Math.cos(a) * r * 1.3, cy + Math.sin(a) * r * 0.8, rgba(i % 5 ? [74, 150, 104] : s.col, T.murk * 0.6)); }
  }
  /** arcs from the glass fittings to the specimen. Which circuits fire and when is decided here, so the plates outside light up with them */
  function plan(s) {
    const T = s.T, t = T.t; s.arcs = [];
    s.sc.S.circuits.forEach((cc, i) => {
      const slot = Math.floor((t + i * 5) / 11), inSlot = (t + i * 5) % 11, fire = (inSlot < 6 && hash(slot * 13 + i * 71) < T.power * (s.o.mode === 'mut' ? 0.75 : 0.55)) || T.surge > 0.45 + hash(slot * 3 + i) * 0.5;
      if (!fire) return;
      let end = null;
      if (s.edge.length) { let best = 1e9; for (let k = 0; k < 18; k++) { const e = s.edge[Math.floor(hash(slot * 29 + i * 7 + k) * s.edge.length)], d = Math.hypot(e[0] - cc.el[0], e[1] - cc.el[1]); if (d < best) { best = d; end = e; } } }
      if (!end) { const [cx, cy] = centre(s); end = [cx, cy]; }
      s.arcs.push({ i, c: cc, end, seed: slot * 17 + i * 101 + Math.floor(t / 3) * 7, a: Math.min(1, 0.55 + T.surge * 0.45), front: (i + slot) % 2 === 0 });
    });
  }
  const arcsIn = (c, s, front) => s.arcs.forEach(a => { if (a.front !== front) return; bolt(c, a.c.el, a.end, a.seed, s.col, a.a, 16, true); if (front) { sparks(c, a.end[0], a.end[1], a.seed, s.col, 4); halo(c, a.end[0], a.end[1], 11, s.col, 0.45 * a.a); } });

  /** behind the specimen */
  FX.rear = c => {
    const s = FX.state, T = s.T, b = s.sc.box, [cx, cy] = [s.cx, s.base - 34];
    halo(c, cx, cy, Math.max(b.w, b.h) * 0.62, s.col, T.light * 0.28);
    halo(c, s.cx, s.base + 4, b.w * 0.45, [190, 255, 220], T.light * 0.22);
    fluid(c, s, false); murk(c, s); helix(c, s, false);
  };
  /** the specimen itself (already drawn into the body layer) with the effects that follow its outline */
  FX.body = c => {
    const s = FX.state, T = s.T, b = s.sc.box, bc = BODY[1];
    // outline and bounds from the sprite's own transparency
    let data = null; try { data = bc.getImageData(b.x, b.y, b.w, b.h).data; } catch (e) { data = null; }
    if (data) {
      let x0 = b.w, x1 = 0, y0 = b.h, y1 = 0, sx = 0, sy = 0, n = 0; const edge = [];
      const solid = (x, y) => x >= 0 && y >= 0 && x < b.w && y < b.h && data[(y * b.w + x) * 4 + 3] > 200;
      for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) { if (!solid(x, y)) continue; n++; sx += x; sy += y; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); if (!solid(x - 1, y) || !solid(x + 1, y) || !solid(x, y - 1) || !solid(x, y + 1)) edge.push([x + b.x, y + b.y, data[(y * b.w + x) * 4], data[(y * b.w + x) * 4 + 1], data[(y * b.w + x) * 4 + 2]]); }
      if (n > 20) { s.body = { cx: b.x + sx / n, cy: b.y + sy / n, w: x1 - x0, h: y1 - y0, y: b.y + y0 }; s.edge = edge; }
    }
    plan(s); arcsIn(c, s, false);
    const stamp = (col, dx, dy, al) => { const g = TMP[1]; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H); g.drawImage(BODY[0], 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = col; g.fillRect(0, 0, W, H); c.save(); c.globalAlpha = al; c.drawImage(TMP[0], dx, dy); c.restore(); };
    // energy gathering around it, and the rim that shows the new anatomy at the reveal
    const rim = Math.max(T.reveal * 0.5, s.o.mode === 'evo' ? T.light * 0.35 * (1 - T.settle) : T.turb * 0.3);
    if (rim > 0.03) { const col = rgba(s.pale, 1); [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([dx, dy]) => stamp(col, dx, dy, rim)); }
    c.drawImage(BODY[0], 0, 0);
    if (!s.body) return;
    // highlights travelling over the anatomy, and light from the arcs and the core, only on the sprite's own pixels
    const g = TMP[1], [cx, cy] = centre(s), hl = T.turb * (1 - T.settle);
    g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H); g.drawImage(BODY[0], 0, 0);
    g.globalCompositeOperation = 'source-in'; g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-atop';
    if (hl > 0.05) for (let k = 0; k < 2; k++) { const off = ((T.t * 2.2 + k * 70) % 170) - 85; for (let y = b.y; y < b.y + b.h; y += 1) { const x = Math.round(cx + off + Math.sin(y * 0.18 + k * 2) * 7 + (y - cy) * 0.25); for (let j = -5; j <= 5; j++) { if (((x + j) + y) % 2 || hash((x + j) * 3 + y * 7) < Math.abs(j) / 7) continue; g.fillStyle = rgba(s.pale, 0.4 * hl * (1 - Math.abs(j) / 7)); g.fillRect(x + j, y, 1, 1); } } }
    s.arcs.forEach(a => halo(g, a.end[0], a.end[1], 18, s.pale, 0.9, true));
    if (T.core > 0) halo(g, cx, cy, 46, s.col, T.core, true);
    if (T.burst >= 0) halo(g, cx, cy, 70, [255, 255, 255], 1 - T.burst, true);
    c.save(); c.globalCompositeOperation = 'lighter'; c.drawImage(TMP[0], 0, 0); c.restore();
  };
  /** in front of the specimen */
  FX.front = c => {
    const s = FX.state, T = s.T, [cx, cy] = centre(s), t = T.t, b = s.sc.box;
    helix(c, s, true); arcsIn(c, s, true);
    // matter leaving the body, taking its colours with it
    if (T.shed > 0 && s.edge.length) for (let i = 0; i < 40; i++) { const life = 46, ph = (t + i * 7) % life, e = s.edge[Math.floor(hash(i * 23 + Math.floor((t + i * 7) / life) * 5) * s.edge.length)], k = ph / life, dx = e[0] - cx, dy = e[1] - cy, tow = s.o.mode === 'mut' && t < 425 ? -k : k * 0.7; dot(c, e[0] + dx * tow + Math.sin(ph * 0.25 + i) * 2, e[1] + dy * tow - k * 8, rgba(i % 3 ? [e[2], e[3], e[4]] : s.pale, T.shed * (1 - k)), i % 7 === 0 ? 2 : 1); }
    // the core that holds the specimen's place
    if (T.core > 0) { const r = 7 + 14 * ease(seg(t, 330, 425)) + 2 * Math.sin(t * 0.3);
      halo(c, cx, cy, r * 3.2, s.col, T.core * 0.75); halo(c, cx, cy, r * 1.2, [255, 255, 255], T.core * 0.6);
      for (let i = 0; i < 70; i++) { const a = hash(i) * 6.283 + t * (0.05 + hash(i * 3) * 0.08), d = Math.pow(hash(i * 7), 0.7) * r * 0.8; dot(c, cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.85, rgba(i % 3 ? s.pale : [255, 255, 255], T.core), d < r * 0.35 ? 2 : 1); } }
    fluid(c, s, true);
    // climax: light bursts out of the specimen and a pressure wave runs through the liquid
    if (T.burst >= 0) { const u = T.burst, f = Math.pow(1 - u, 1.4);
      halo(c, cx, cy, 24 + u * 90, [235, 255, 245], f * 0.9);
      for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283 + hash(i) * 0.3, r0 = 10 + u * 70, len = 8 + hash(i * 3) * 18; for (let j = 0; j < len; j += 1) dot(c, cx + Math.cos(a) * (r0 + j), cy + Math.sin(a) * (r0 + j) * 0.75, rgba(s.pale, f * (j / len))); }
      ring(c, cx, cy, 8 + u * b.w * 0.62, 6 + u * b.h * 0.62, [230, 255, 242], f, 5);
      if (u > 0.2) ring(c, cx, cy, 4 + (u - 0.2) * b.w * 0.55, 3 + (u - 0.2) * b.h * 0.55, s.pale, f * 0.6, 9); }
    // a smaller wave on each change of form
    if (T.kick > 0.05 && T.burst < 0) { const k = 1 - T.kick, bw = s.body ? s.body.w : 50, bh = s.body ? s.body.h : 40; ring(c, cx, cy, bw * 0.45 + k * 22, bh * 0.4 + k * 14, s.pale, T.kick * 0.4, Math.floor(t / 40)); }
  };

  // ------------------------------------------------------------------ outside the glass: drawn over the laboratory
  /** the room darkens around the tank; the glass keeps most of its own light */
  FX.dim = (c, a) => { if (a <= 0.004) return; const g = TMP[1]; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H); g.fillStyle = `rgba(6,4,10,${a.toFixed(3)})`; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 0.65; g.drawImage(FX.state.sc.mask, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; c.drawImage(TMP[0], 0, 0); };
  const alongPath = (pts, u) => { let total = 0; const d = []; for (let i = 1; i < pts.length; i++) { d.push(Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); total += d[i - 1]; } let w = u * total; for (let i = 0; i < d.length; i++) { if (w <= d[i]) { const k = w / d[i]; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k]; } w -= d[i]; } return pts[pts.length - 1]; };
  /** copper clamps that travel out of the frame and grip the glass */
  function clamps(c, s) {
    const T = s.T; if (T.clamp <= 0) return;
    const sc = s.sc, t = T.t;
    sc.S.clamps.forEach(({ y }) => {
      const mid = y + 8; let l = sc.box.x; while (l < sc.cx && !sc.m[mid * W + l]) l++; let r = sc.box.x + sc.box.w - 1; while (r > sc.cx && !sc.m[mid * W + r]) r--;
      for (const side of [-1, 1]) {
        const edge = side < 0 ? l : r, reach = Math.round(-6 + 16 * T.clamp), jawX = side < 0 ? edge + reach - 8 : edge - reach, rodX = side < 0 ? edge - 10 : jawX + 8, rodW = side < 0 ? Math.max(0, jawX - rodX) : Math.max(0, edge + 10 - rodX);
        const rect = (x, yy, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(x), yy, Math.round(w), h); };
        rect(rodX, y + 6, rodW, 5, '#2a1710'); rect(rodX, y + 7, rodW, 2, '#9a6a44');
        rect(jawX, y, 8, 17, '#1c0e0a'); rect(jawX + 1, y + 1, 6, 15, '#6e3a24'); rect(jawX + 1, y + 1, 6, 2, '#b97044'); rect(jawX + 1, y + 13, 6, 3, '#43221a');
        rect(jawX + 3, y + 4, 2, 2, '#e0a060'); rect(jawX + 3, y + 11, 2, 2, '#e0a060');
        const on = T.alarm > 0.5; rect(jawX + 3, y + 7, 2, 2, on ? '#ff6a48' : '#5a1810'); if (on) halo(c, jawX + 4, y + 8, 9, [255, 70, 40], 0.7);
        if (t >= 80 && t < 108) { sparks(c, side < 0 ? jawX + 8 : jawX, y + 8, Math.floor(t / 3) * 13 + y + side, [255, 170, 80], 7); halo(c, side < 0 ? jawX + 8 : jawX, y + 8, 12, [255, 170, 80], 0.5 * (1 - seg(t, 80, 108))); }
      }
    });
  }
  FX.outside = c => {
    const ctxBg = B.Render.img[FX.state.sc.n === 3 ? 'labbg3' : FX.state.sc.n === 2 ? 'labbg2' : 'labbg'], s = FX.state, T = s.T, t = T.t, sc = s.sc, S = sc.S, add = fn => { c.save(); c.globalCompositeOperation = 'lighter'; fn(); c.restore(); };
    // parts under pressure shiver by a pixel; the room itself stays still
    const press = Math.max(T.turb - 0.25, 0) + T.surge * 0.3;
    if (press > 0.05) S.shiver.forEach(([x, y, w, h], i) => { if (hash(Math.floor(t / 3) * 7 + i * 31) > press) return; c.drawImage(ctxBg, x, y, w, h, x + (hash(t + i) < 0.5 ? -1 : 1), y, w, h); });
    // reflected light on the surrounding metal, the painted lamps burning brighter, the red emergency light
    add(() => {
      c.globalAlpha = clamp(T.light * 0.55 + (T.burst >= 0 ? (1 - T.burst) * 0.45 : 0), 0, 0.8); c.drawImage(litLayer(sc, mix(s.col, [120, 255, 190], 0.4)), 0, 0);
      c.globalAlpha = clamp(T.charge * 0.35 + T.surge * 0.3 + (s.o.mode === 'evo' ? 0 : T.turb * 0.2), 0, 0.75) * (1 - 0.7 * T.settle) * (0.8 + 0.2 * Math.sin(t * 0.5)); c.drawImage(sc.lamps, 0, 0);
      if (T.alarm > 0) { c.globalAlpha = 0.45 * T.alarm; c.drawImage(litLayer(sc, [255, 40, 24]), 0, 0); }
    });
    // the charge running down the overhead pipes into the plates
    if (T.power > 0.05) S.circuits.forEach((cc, i) => { if (!cc.feed) return; for (let k = 0; k < 2; k++) { const u = (t * (0.012 + 0.012 * T.power) + k * 0.5 + i * 0.27) % 1; for (let j = 0; j < 5; j++) { const [x, y] = alongPath(cc.feed, clamp(u - j * 0.018, 0, 1)); dot(c, x, y, rgba(j ? s.col : [255, 255, 240], T.power * (1 - j / 5)), j < 2 ? 2 : 1); } } });
    // plate to fitting: the visible half of every discharge
    s.arcs.forEach(a => { bolt(c, a.c.src, a.c.el, a.seed + 3, s.col, a.a, 9, a.a > 0.8); sparks(c, a.c.src[0], a.c.src[1], a.seed, s.col, 3); sparks(c, a.c.el[0], a.c.el[1], a.seed + 9, s.col, 4); halo(c, a.c.src[0], a.c.src[1], 13, s.col, 0.55 * a.a); halo(c, a.c.el[0], a.c.el[1], 10, s.pale, 0.5 * a.a); });
    // the consoles that drive it
    S.consoles.forEach(([x, y], i) => { const slot = Math.floor((t + i * 9) / 17); if ((t + i * 9) % 17 < 6 && hash(slot * 7 + i) < T.power * 0.45) { sparks(c, x, y, Math.floor(t / 2) * 5 + i, [255, 200, 110], 5); halo(c, x, y, 8, [255, 190, 100], 0.55); } });
    // the genetics monitor works harder
    const mon = T.power * 0.8 + T.surge * 0.2; if (mon > 0.05) { const [x, y, w, h] = S.monitor; add(() => { c.fillStyle = rgba([60, 220, 140], 0.14 * mon); c.fillRect(x + 1, y + 1, w - 2, h - 2); for (let i = 0; i < 3; i++) { const yy = y + 2 + Math.floor((t * (1 + i * 0.7) + i * 11) % (h - 4)); c.fillStyle = rgba([180, 255, 215], 0.4 * mon); c.fillRect(x + 2 + Math.floor(hash(t + i) * (w - 14)), yy, 6 + Math.floor(hash(t * 3 + i) * 5), 1); } }); halo(c, x + w / 2, y + h / 2, 30, [90, 255, 170], 0.18 * mon); }
    clamps(c, s);
  };
})();
