/* Expedition static world renderer (pure pixel code, no DOM). Builds ONE RGBA layer for the whole expedition map at 32 screen pixels per tile:
   floors (one master panel + variants that share its border ring + transparent damage overlays), the connected wall structure (north / south / side faces, tops,
   pipes, doorway pillars, wall-mounted props, ONE continuous outline around the whole structure), contact shadows, organic toxic pools and infestation decals.
   Deterministic from the seed; the tile grid is only READ. Used by src/expedition_ui.js (browser) and tools/expedition_shot.js (software renderer).
   B.ExpeditionWorldArt.build(world, seed, atlas{width,data}) -> { w, h, data, lamps:[{x,y,kind}], pools:[{x,y,r}], poolMask }  (positions in logical px) */
(function () {
  const B = window.BTK = window.BTK || {}, X = B.EXPEDITION, E = B.Expedition, TL = E.TILE, D = B.ExpeditionDecor, R = B.EXPEDITION_ART, T = X.tile, TP = 32, K = TP / T;
  const hash = (a, b, c) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul((c | 0) + 1, 2246822519); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const VOID = [9, 8, 11];
  function build(world, seed, atlas) {
    const cols = world.cols, rows = world.rows, W = cols * TP, H = rows * TP, data = new Uint8ClampedArray(W * H * 4), reg = new Uint8Array(W * H);   // reg: 0 floor/open, 1 wall structure, 2 solid rock
    const tileAt = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows) ? TL.WALL : world.tile[y * cols + x], isWall = (x, y) => tileAt(x, y) === TL.WALL;
    const near = new Uint8Array(cols * rows);                     // wall tiles within two tiles of open ground are drawn as structure; the rest is solid rock
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (isWall(x, y)) { let n = 0; for (let j = -2; j <= 2 && !n; j++) for (let i = -2; i <= 2; i++) if (!isWall(x + i, y + j) && x + i >= 0 && y + j >= 0 && x + i < cols && y + j < rows) { n = 1; break; } near[y * cols + x] = n; }
    const struct = (x, y) => x >= 0 && y >= 0 && x < cols && y < rows && isWall(x, y) && near[y * cols + x] === 1;
    // ------------------------------------------------------------ pixel helpers
    const A = atlas, rect = n => R[n];
    const px = (n, u, v) => { const r = R[n], i = ((r[1] + v) * A.width + r[0] + u) * 4; return i; };
    const put = (x, y, r, g, b, a) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const i = (y * W + x) * 4; if (a >= 1) { data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = 255; } else { data[i] = data[i] * (1 - a) + r * a; data[i + 1] = data[i + 1] * (1 - a) + g * a; data[i + 2] = data[i + 2] * (1 - a) + b * a; data[i + 3] = 255; } };
    const shade = (x, y, f, tint) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const i = (y * W + x) * 4; if (f < 1) { data[i] *= f; data[i + 1] *= f; data[i + 2] *= f; } else { const k = f - 1; data[i] = Math.min(255, data[i] + (tint ? tint[0] : 255) * k); data[i + 1] = Math.min(255, data[i + 1] + (tint ? tint[1] : 255) * k); data[i + 2] = Math.min(255, data[i + 2] + (tint ? tint[2] : 255) * k); } };
    /** alpha-over blit of atlas item n with its top-left at (dx, dy); o: flipX, alpha, clip [x0,y0,x1,y1] */
    function blit(n, dx, dy, o) { const r = R[n]; if (!r) return; o = o || {}; const al = o.alpha == null ? 1 : o.alpha; for (let v = 0; v < r[3]; v++) for (let u = 0; u < r[2]; u++) { const i = px(n, o.flip ? r[2] - 1 - u : u, o.flipY ? r[3] - 1 - v : v), a = A.data[i + 3]; if (!a) continue; const x = dx + u, y = dy + v; if (o.clip && (x < o.clip[0] || y < o.clip[1] || x >= o.clip[2] || y >= o.clip[3])) continue; put(x, y, A.data[i], A.data[i + 1], A.data[i + 2], al * a / 255); } }
    const mir = (v, p) => { const m = ((v % (2 * p)) + 2 * p) % (2 * p); return m < p ? m : 2 * p - 1 - m; };
    /** a plain material swatch sampled in world pixel space, mirror-tiled so it is seamless in both directions (period 48 from the 24 px interior) */
    const tex = (n, X0, Y0) => { const i = px(n, 4 + mir(X0, 24), 4 + mir(Y0, 24)); return [A.data[i], A.data[i + 1], A.data[i + 2]]; };
    // ------------------------------------------------------------ 1. fill: rock, then floors
    for (let i = 0; i < W * H; i++) { data[i * 4] = VOID[0]; data[i * 4 + 1] = VOID[1]; data[i * 4 + 2] = VOID[2]; data[i * 4 + 3] = 255; reg[i] = 2; }
    const lamps = [], lights = [];
    const dens = (tx, ty) => D.densityAt(world, tx, ty, seed);
    for (let ty = 0; ty < rows; ty++) for (let tx = 0; tx < cols; tx++) {
      if (isWall(tx, ty)) continue; const x0 = tx * TP, y0 = ty * TP, kind = D.floorKind(tx, ty, seed, world);
      blit(kind, x0, y0); for (let v = 0; v < TP; v++) for (let u = 0; u < TP; u++) reg[(y0 + v) * W + x0 + u] = 0;
      const ov = D.floorOverlay(tx, ty, seed, world); if (ov) { const flip = hash(tx, ty, seed + 9) < 0.5; blit(ov.k, x0 + ov.dx, y0 + ov.dy, { flip, flipY: ov.fy, alpha: ov.a, clip: [x0 + 3, y0 + 3, x0 + TP - 3, y0 + TP - 3] }); }
    }
    // pad / deployment pad base (floor level, static); the lit overlay is dynamic
    // ------------------------------------------------------------ 2. wall structure
    const KMASK = ['0000', '1000', '0100', '0010', '0001', '1100', '0110', '0011', '1001', '1010', '0101', '1110', '0111', '1011', '1101', '1111'], kitM = new Uint8Array(W * H);
    const faceT = (x, y) => struct(x, y) && !isWall(x, y + 1);
    const occ = new Uint8Array(cols * rows);
    // ------------------------------------------------------------ pipe network: conduits follow the rim of the wall structure, so they turn at corners (elbows), end in caps, carry couplings, brackets, valves, T-stubs and leaks
    const PE = 1, PS = 2, PW = 4, PN = 8, DX = { 1: 1, 2: 0, 4: -1, 8: 0 }, DY = { 1: 0, 2: 1, 4: 0, 8: -1 }, OPP = { 1: 4, 2: 8, 4: 1, 8: 2 };
    const pipeAt = new Int32Array(cols * rows).fill(-1), pipes = [];        // pipes[i] = { m: arm mask, end: true if a cap, valve, leak, tee }
    {
      const rim = new Uint8Array(cols * rows); for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (struct(x, y)) { let f = 0; for (let j = -1; j <= 1 && !f; j++) for (let i = -1; i <= 1; i++) { const X1 = x + i, Y1 = y + j; if (X1 >= 0 && Y1 >= 0 && X1 < cols && Y1 < rows && !isWall(X1, Y1)) { f = 1; break; } } rim[y * cols + x] = f; }
      const nbr = (x, y) => [[1, 0], [0, 1], [-1, 0], [0, -1]].map(([dx, dy]) => [x + dx, y + dy]).filter(([a, b]) => a >= 0 && b >= 0 && a < cols && b < rows && rim[b * cols + a]);
      const seen = new Uint8Array(cols * rows), chains = [];
      const walk = (sx, sy) => { const ch = [[sx, sy]]; seen[sy * cols + sx] = 1; let [cx, cy] = [sx, sy]; for (;;) { const nx = nbr(cx, cy).filter(([a, b]) => !seen[b * cols + a]); if (!nx.length) break; let pick = nx[0]; if (nx.length > 1 && ch.length > 1) { const [px, py] = ch[ch.length - 2], dx = cx - px, dy = cy - py, st = nx.find(([a, b]) => a - cx === dx && b - cy === dy); if (st) pick = st; } cx = pick[0]; cy = pick[1]; seen[cy * cols + cx] = 1; ch.push([cx, cy]); } return ch; };
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (rim[y * cols + x] && !seen[y * cols + x] && nbr(x, y).length === 1) chains.push(walk(x, y));
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (rim[y * cols + x] && !seen[y * cols + x]) chains.push(walk(x, y));
      const dirOf = (a, b) => b[0] > a[0] ? PE : b[0] < a[0] ? PW : b[1] > a[1] ? PS : PN;
      chains.forEach(ch => {
        if (!B.EXPEDITION_PIPES || ch.length < 6) return; const cov = new Uint8Array(ch.length), h0 = (k, n) => hash(ch[0][0] * 7 + k, ch[0][1] + n, seed + 50);
        // runs that wrap a corner (the pipe turns with the wall: an elbow), plus a few straight runs
        for (let i = 1; i < ch.length - 1; i++) { const d1 = dirOf(ch[i - 1], ch[i]), d2 = dirOf(ch[i], ch[i + 1]); if (d1 !== d2 && hash(ch[i][0], ch[i][1], seed + 54) < 0.45) { const a = 3 + Math.floor(hash(ch[i][1], ch[i][0], seed + 55) * 6), b = 3 + Math.floor(hash(ch[i][0], ch[i][1], seed + 56) * 6); for (let j = Math.max(0, i - a); j <= Math.min(ch.length - 1, i + b); j++) cov[j] = 1; } }
        for (let i = 0; i + 6 < ch.length; i += 9) if (hash(ch[i][0], ch[i][1], seed + 57) < 0.16) { const l = 5 + Math.floor(hash(ch[i][1], ch[i][0], seed + 58) * 8); for (let j = i; j < Math.min(ch.length, i + l); j++) cov[j] = 1; }
        for (let s = 0; s < ch.length; s++) { if (!cov[s]) continue; let e = s; while (e + 1 < ch.length && cov[e + 1]) e++; if (e - s >= 4) {
            for (let i = s; i <= e; i++) { let m = 0; if (i > s) m |= dirOf(ch[i], ch[i - 1]); if (i < e) m |= dirOf(ch[i], ch[i + 1]); const idx = ch[i][1] * cols + ch[i][0]; pipeAt[idx] = pipes.length; pipes.push({ m, end: i === s || i === e, first: i === s, tx: ch[i][0], ty: ch[i][1], n: i - s, valve: false, leak: false }); }
            for (let i = s + 2; i <= e - 2; i++) { const p = pipes[pipeAt[ch[i][1] * cols + ch[i][0]]], straight = p.m === (PE | PW) || p.m === (PN | PS); if (!straight) continue; const h = hash(ch[i][0], ch[i][1], seed + 53); if (h < 0.08 && i % 3 === 0) p.valve = true; else if (h > 0.96) p.leak = true; } }
          s = e; }
      });
    }
    const PCOL = [[14, 11, 12], [60, 40, 28], [96, 66, 40], [128, 92, 56], [158, 118, 72], [182, 140, 88]];
    /** the colour of the pipe at pixel (u,v) of tile (tx,ty), or null: radius 4 around a polyline (arms to the edge midpoints), light from the top-left, 1 px near-black outline */
    function pipePix(p, u, v, X0, Y0, face) {
      const cx = 15.5, cy = face ? 16.5 : 15.5; let best = 1e9, bx = 0, by = 0, cap = false;
      const arms = []; for (const d of [PE, PS, PW, PN]) if (p.m & d) arms.push(d);
      const seg = (x0, y0, x1, y1) => { const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy || 1; let t = ((u - x0) * dx + (v - y0) * dy) / l2; t = Math.max(0, Math.min(1, t)); const px = x0 + dx * t, py = y0 + dy * t, d = Math.hypot(u - px, v - py); if (d < best) { best = d; bx = px; by = py; } };
      arms.forEach(d => { const ex = d === PE ? 32 : d === PW ? 0 : cx, ey = d === PS ? 32 : d === PN ? 0 : cy; seg(cx, cy, ex, ey); });
      let endX = 0, endY = 0; if (arms.length === 1) { const o = OPP[arms[0]]; endX = cx + DX[o] * 9; endY = cy + DY[o] * 9; seg(cx, cy, endX, endY); }
      if (best > 5.6) return null;
      let R4 = 4.1; const horiz = (p.m & (PE | PW)) && !(p.m & (PN | PS)), vert = (p.m & (PN | PS)) && !(p.m & (PE | PW)), ax = horiz ? X0 : Y0;
      const cpl = (horiz || vert) && ((ax % 96) >= 44 && (ax % 96) < 49), brk = (horiz || vert) && ((ax % 48) >= 10 && (ax % 48) < 12);   // coupling flange / mounting bracket
      if (arms.length === 1 && Math.hypot(u - endX, v - endY) < 6.2 && Math.hypot(u - endX, v - endY) > -1) { const q = Math.hypot(u - endX, v - endY); if (q <= 5.2) { const d2 = q; return d2 > 4.4 ? PCOL[0] : d2 > 3.2 ? [58, 52, 52] : (u + v) % 6 < 2 ? [118, 108, 100] : [92, 84, 80]; } }   // end cap: a steel flange
      if (cpl) R4 = 5.2; else if (brk) R4 = 5.6;
      if (best > R4) return null; const ox = u - bx, oy = v - by, d = best;
      if (d > R4 - 0.9) return PCOL[0];
      if (cpl) return d > R4 - 1.8 ? [40, 34, 34] : (ox + oy < 0 ? [138, 128, 116] : [92, 84, 78]);
      if (brk) return d > R4 - 1.8 ? [30, 24, 24] : [58, 48, 44];
      const lt = (-ox - oy) / (1.414 * Math.max(d, 0.5)), s = Math.max(0, Math.min(5, Math.round((d < 1 ? 0.5 : 0.5 + 0.5 * lt * Math.min(1, d / 3)) * 5)));
      return PCOL[s];
    }
    for (let ty = 0; ty < rows; ty++) for (let tx = 0; tx < cols; tx++) {
      if (!struct(tx, ty)) continue; const x0 = tx * TP, y0 = ty * TP, face = faceT(tx, ty), eW = struct(tx + 1, ty), wW = struct(tx - 1, ty), nS = struct(tx, ty - 1), sS = struct(tx, ty + 1);
      // kit mode (B.EXPEDITION_KITCELLS): a wall tile that borders open floor on N/E/W but has no south face is one hand-drawn kit cell chosen by its floor-side mask, outline included
      let kitCell = -1; if (B.EXPEDITION_KITCELLS && !face) { const fl = (a, b) => (a >= 0 && b >= 0 && a < cols && b < rows && !isWall(a, b)) ? 1 : 0, mk = '' + fl(tx, ty - 1) + fl(tx + 1, ty) + '0' + fl(tx - 1, ty); kitCell = KMASK.indexOf(mk); if (kitCell <= 0) kitCell = -1; }
      const modF = Math.floor(hash(tx >> 1, ty, seed + 1) * 100), swF = modF < 55 ? 0 : modF < 72 ? 1 : modF < 80 ? 2 : 3, modT = Math.floor(hash(tx >> 1, ty >> 1, seed + 2) * 100), swT = modT < 55 ? 0 : modT < 72 ? 1 : modT < 82 ? 2 : 3;
      for (let v = 0; v < TP; v++) for (let u = 0; u < TP; u++) {
        const X0 = x0 + u, Y0 = y0 + v; reg[Y0 * W + X0] = 1;
        if (kitCell >= 0) { const kr = R['kc' + kitCell], ki = ((kr[1] + v) * A.width + kr[0] + u) * 4; kitM[Y0 * W + X0] = 1; put(X0, Y0, A.data[ki], A.data[ki + 1], A.data[ki + 2], 1); continue; }
        if (!face) { // ---- top surface: flat slab, thin seams every tile, continuous conduits
          let c = tex('texT' + swT, X0, Y0), f = 1;
          const mu = X0 % 64, mv = Y0 % 64; if (u === 0 && !wW) f = 0.8; else if (u === 0) f = 0.9; if (v === 0) f = Math.min(f, 0.9); if (u === 1 || v === 1) f = Math.max(f, 1.04); if (mu === 0 || mv === 0) f = Math.min(f, 0.68); else if (mu === 1 || mv === 1) f = Math.max(f, 1.16); else if (mu === 63 || mv === 63) f = Math.min(f, 0.86);
          let r = c[0] * f, g = c[1] * f, b = c[2] * f; if ((mu === 5 || mu === 58) && (mv === 5 || mv === 58) && eW && wW | nS | sS) { r = 150; g = 120; b = 88; } else if ((mu === 6 || mu === 59) && (mv === 6 || mv === 59)) { r *= 0.7; g *= 0.7; b *= 0.7; }
          const horiz = eW && wW && !(nS && sS), vert = nS && sS && !(eW && wW);
          { const mh = hash(Math.floor(X0 / 64), Math.floor(Y0 / 64), seed + 40), tn = 0.93 + mh * 0.14; r *= tn; g *= tn; b *= tn;   // each 2x2-tile module is a slightly different plate; some carry an inset service hatch
            if (mh > 0.74 && !(horiz || vert) && mu >= 14 && mu < 50 && mv >= 14 && mv < 50) { const e = mu === 14 || mu === 49 || mv === 14 || mv === 49, i1 = mu === 15 || mv === 15; if (e) { r *= 0.5; g *= 0.5; b *= 0.5; } else if (i1) { r *= 1.22; g *= 1.2; b *= 1.18; } else if (mu === 48 || mv === 48) { r *= 0.8; g *= 0.8; b *= 0.8; } else if ((mu + mv) % 8 < 2) { r *= 0.84; g *= 0.84; b *= 0.84; } if (((mu === 18 || mu === 45) && (mv === 18 || mv === 45))) { r = 150; g = 120; b = 88; } }
            const nz = hash(X0, Y0, seed + 41); if (nz < 0.05) { r *= 0.88; g *= 0.88; b *= 0.88; } else if (nz > 0.975) { r *= 1.12; g *= 1.1; b *= 1.08; } }
          { const pi = pipeAt[ty * cols + tx]; if (pi >= 0) { const q = pipePix(pipes[pi], u, v, X0, Y0, false); if (q) { r = q[0]; g = q[1]; b = q[2]; } } }
          put(X0, Y0, r, g, b, 1);
        } else {   // ---- vertical face: lip, recessed panel with module seams, skirting, continuous pipe run
          // the ChatGPT wall kit supplies the face (cap lip, recessed panel, skirting, base outline); variants are picked per module so neighbours join with panel seams
          const fvr = Math.floor(hash(tx >> 1, ty, seed + 1) * 100), kv = fvr < 66 ? 0 : fvr < 78 ? 1 : fvr < 86 ? 2 : 3, kr = R['kf' + kv], ki = ((kr[1] + v) * A.width + kr[0] + u) * 4; let r = A.data[ki], g = A.data[ki + 1], b = A.data[ki + 2];
          // doorway pillars: a lighter structural jamb where the wall ends beside an opening
          const pilL = !faceT(tx - 1, ty), pilR = !faceT(tx + 1, ty);   // a structural post wherever a face ends: beside a doorway, or where it meets the side wall (the architectural joint)
          const slabL = pilL && struct(tx - 1, ty), slabR = pilR && struct(tx + 1, ty);   // joint with a side wall: the post runs the full height of the tile so face and wall read as one structure
          if ((v >= (slabL ? 0 : 7) && pilL && u < 7) || (v >= (slabR ? 0 : 7) && pilR && u >= TP - 7)) { const e = pilL ? u : TP - 1 - u; const pc = e < 1 ? 0.35 : e < 2 ? 1.35 : e < 5 ? 1.0 : 0.65; const base = [86, 72, 64]; r = base[0] * pc + (v % 8 === 3 && e > 1 && e < 5 ? 40 : 0); g = base[1] * pc + (v % 8 === 3 && e > 1 && e < 5 ? 34 : 0); b = base[2] * pc + (v % 8 === 3 && e > 1 && e < 5 ? 30 : 0); }
          { const pi = pipeAt[ty * cols + tx]; if (pi >= 0) { const q = pipePix(pipes[pi], u, v, X0, Y0, true); if (q) { r = q[0]; g = q[1]; b = q[2]; } } }
          put(X0, Y0, r, g, b, 1);
        }
      }
    }
    // wall-mounted fixtures: bolted to the panel on a mounting plate with a drop shadow, fed by a short conduit from the cap lip, sized to the 25 px panel; never on a tile that carries a pipe or beside a post
    const mount = (x, y, w, h, plate) => {
      if (plate) { for (let j = -1; j <= h; j++) for (let i = -1; i <= w; i++) if (i < 0 || j < 0 || i >= w || j >= h) put(x + i, y + j, 22, 17, 19, 1); put(x - 1, y - 1, 150, 118, 86, 1); put(x + w, y - 1, 150, 118, 86, 1); put(x - 1, y + h, 150, 118, 86, 1); put(x + w, y + h, 150, 118, 86, 1); }
      for (let j = 2; j <= h + 1; j++) for (let i = w + (plate ? 1 : 0); i <= w + (plate ? 2 : 1); i++) shade(x + i, y + j, 0.62); for (let i = 2; i <= w + 1; i++) for (let j = h + (plate ? 1 : 0); j <= h + (plate ? 2 : 1); j++) shade(x + i, y + j, 0.7);
    };
    const conduit = (cx, y0, y1) => { for (let y = y0; y < y1; y++) { put(cx - 2, y, 14, 11, 12, 1); put(cx - 1, y, 158, 118, 72, 1); put(cx, y, 112, 78, 48, 1); put(cx + 1, y, 62, 42, 30, 1); put(cx + 2, y, 14, 11, 12, 1); } };
    for (let ty = 0; ty < rows; ty++) for (let tx = 0; tx < cols; tx++) {
      if (!faceT(tx, ty) || !faceT(tx - 1, ty) || !faceT(tx + 1, ty) || occ[ty * cols + tx - 1] || pipeAt[ty * cols + tx] >= 0) continue; const h = hash(tx, ty, seed + 11), x0 = tx * TP, y0 = ty * TP;
      let k = null; const fv = D.faceVariant(tx, ty, seed); if (fv === 2) k = 'wLamp'; else if (h < 0.08) k = 'wCabinet'; else if (h < 0.13) k = 'wManifold'; else if (h < 0.17) k = 'wGrille'; else if (h < 0.2) k = 'wMonitor'; else if (h < 0.24) k = 'wHole'; else if (h < 0.27) k = 'wCables'; else if (h < 0.3) k = 'wHatch';
      if (!k) continue; const r = R[k]; occ[ty * cols + tx] = 1; const bx = x0 + ((TP - r[2]) >> 1), by = y0 + 28 - r[3];       // bottom on the skirting line: sits ON the panel
      if (k === 'wLamp') { blit(k, bx, y0 + 8); lamps.push({ x: tx * T + T / 2, y: (ty + 1) * T + 3, kind: 'amber' }); }
      else { if (k !== 'wHole' && k !== 'wCables') { mount(bx, by, r[2], r[3], false); if (by > 10 && k !== 'wMonitor') conduit(x0 + (TP >> 1), y0 + 7, by - 1); } blit(k, bx, by); if (k === 'wMonitor') lamps.push({ x: tx * T + T / 2, y: (ty + 1) * T + 2, kind: 'cyan' }); }
      if (k === 'wHole' && dens(tx, ty) > 0.15) blit('oCrackGrowth', x0 + (TP - R.oCrackGrowth[2]) / 2 | 0, y0 + 2);
      else if (dens(tx, ty) > 0.3 && h > 0.82) blit('oMembrane', x0 + (TP - R.oMembrane[2]) / 2 | 0, y0 + 2);
    }
    // pipe fittings that sit on top of the conduit: valves (wheel on a stem), leaks (streak + puddle) and the infestation that grows from a leaking joint
    pipes.forEach(p => { const x0 = p.tx * TP, y0 = p.ty * TP, face = faceT(p.tx, p.ty);
      if (p.valve) { const wy = face ? y0 + 9 : y0 + 5; for (let j = wy; j < (face ? y0 + 12 : y0 + 11); j++) { put(x0 + 15, j, 70, 62, 58, 1); put(x0 + 16, j, 110, 100, 92, 1); } for (let i = -5; i <= 5; i++) { const e = Math.abs(i) === 5; put(x0 + 16 + i, wy - 1, e ? 14 : 190, e ? 11 : 66, e ? 12 : 44, 1); put(x0 + 16 + i, wy, e ? 14 : 150, e ? 11 : 48, e ? 12 : 34, 1); put(x0 + 16 + i, wy + 1, 14, 11, 12, 1); } }
      if (p.leak && face) { for (let v = 20; v < 31; v++) put(x0 + 15 + (v % 3 === 0 ? 1 : 0), y0 + v, 120, 170, 40, 0.75 - (v - 20) * 0.04); blit('ovResidue', x0 + 2, y0 + TP + 1, { alpha: 0.7 }); if (dens(p.tx, p.ty) > 0.15) blit('oPipeWrap', x0 + (TP - R.oPipeWrap[2]) / 2 | 0, y0 + 9); } });
    // ------------------------------------------------------------ 3. ONE continuous outline around the whole structure (3 px, darkest on the edge) + rim highlight
    const dil = (src, rad) => { const t = new Uint8Array(W * H), o = new Uint8Array(W * H); for (let y = 0; y < H; y++) { let last = -1e9; for (let x = 0; x < W; x++) { if (src[y * W + x]) last = x; if (x - last <= rad) t[y * W + x] = 1; } last = 1e9; for (let x = W - 1; x >= 0; x--) { if (src[y * W + x]) last = x; if (last - x <= rad) t[y * W + x] = 1; } }
      for (let x = 0; x < W; x++) { let last = -1e9; for (let y = 0; y < H; y++) { if (t[y * W + x]) last = y; if (y - last <= rad) o[y * W + x] = 1; } last = 1e9; for (let y = H - 1; y >= 0; y--) { if (t[y * W + x]) last = y; if (last - y <= rad) o[y * W + x] = 1; } } return o; };
    const openM = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) openM[i] = reg[i] === 0 ? 1 : 0;
    const d1 = dil(openM, 1), d2 = dil(openM, 2), d3 = dil(openM, 3), d4 = dil(openM, 4);
    for (let i = 0; i < W * H; i++) if (reg[i] === 1 && !kitM[i]) { const o = i * 4; if (d1[i]) { data[o] = 8; data[o + 1] = 6; data[o + 2] = 10; } else if (d2[i]) { data[o] = 12; data[o + 1] = 10; data[o + 2] = 15; } else if (d3[i]) { data[o] = 20; data[o + 1] = 16; data[o + 2] = 22; } else if (d4[i]) { data[o] = Math.min(255, data[o] * 1.18); data[o + 1] = Math.min(255, data[o + 1] * 1.18); data[o + 2] = Math.min(255, data[o + 2] * 1.18); } }
    // ------------------------------------------------------------ 4. contact shadows of the walls on the floor (follow the real architecture: strongest under faces)
    const dist = new Uint8Array(W * H).fill(255), sideD = new Uint8Array(W * H).fill(255);
    for (let x = 0; x < W; x++) { let last = -1e9; for (let y = 0; y < H; y++) { if (reg[y * W + x] === 1) last = y; else if (reg[y * W + x] === 0) dist[y * W + x] = Math.min(255, y - last); } }
    for (let y = 0; y < H; y++) { let last = -1e9; for (let x = 0; x < W; x++) { if (reg[y * W + x] === 1) last = x; else if (reg[y * W + x] === 0) sideD[y * W + x] = Math.min(255, x - last); } last = 9999; for (let x = W - 1; x >= 0; x--) { if (reg[y * W + x] === 1) last = x; else if (reg[y * W + x] === 0) sideD[y * W + x] = Math.min(sideD[y * W + x], Math.min(255, last - x)); } }
    for (let i = 0; i < W * H; i++) if (reg[i] === 0) { const d = dist[i], s = sideD[i]; let f = 1; if (d <= 12) f *= d <= 3 ? 0.55 : d <= 7 ? 0.7 : 0.86; if (s <= 7) f *= s <= 2 ? 0.74 : s <= 4 ? 0.84 : 0.93; if (f < 1) { const o = i * 4; data[o] *= f; data[o + 1] *= f; data[o + 2] *= f; } }
    // ------------------------------------------------------------ 5. organic toxic pools: a smoothed, noise-perturbed mask over the tile footprint (grid hidden, corners rounded, damage zone ~ visible liquid)
    const pools = [], mask = new Float32Array(W * H), poolM = new Uint8Array(W * H), RAD = 10;
    let any = false; for (let ty = 0; ty < rows; ty++) for (let tx = 0; tx < cols; tx++) if (tileAt(tx, ty) === TL.TOXIC) { any = true; for (let v = 0; v < TP; v++) for (let u = 0; u < TP; u++) mask[(ty * TP + v) * W + tx * TP + u] = 1; }
    if (any) {
      const bl = new Float32Array(W * H), tmp = new Float32Array(W * H), n = 2 * RAD + 1;
      for (let y = 0; y < H; y++) { let s = 0; for (let x = -RAD; x <= RAD; x++) s += x >= 0 && x < W ? mask[y * W + x] : 0; for (let x = 0; x < W; x++) { tmp[y * W + x] = s / n; const a = x + RAD + 1, b = x - RAD; s += (a < W ? mask[y * W + a] : 0) - (b >= 0 ? mask[y * W + b] : 0); } }
      for (let x = 0; x < W; x++) { let s = 0; for (let y = -RAD; y <= RAD; y++) s += y >= 0 && y < H ? tmp[y * W + x] : 0; for (let y = 0; y < H; y++) { bl[y * W + x] = s / n; const a = y + RAD + 1, b = y - RAD; s += (a < H ? tmp[a * W + x] : 0) - (b >= 0 ? tmp[b * W + x] : 0); } }
      const vnoise = (x, y, sc, s) => { const gx = Math.floor(x / sc), gy = Math.floor(y / sc), fx = (x / sc) - gx, fy = (y / sc) - gy, a = hash(gx, gy, s), b = hash(gx + 1, gy, s), c = hash(gx, gy + 1, s), d = hash(gx + 1, gy + 1, s), sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy); return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy; };
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = bl[y * W + x]; if (v < 0.04) continue; const nz = (vnoise(x, y, 17, seed + 30) - 0.5) * 0.5 + (vnoise(x, y, 8, seed + 31) - 0.5) * 0.42 + (vnoise(x, y, 4, seed + 32) - 0.5) * 0.16; if (v + nz > 0.5 && reg[y * W + x] === 0) { poolM[y * W + x] = 1; } }
      // liquid fill, rim, contaminated edge
      const pd = dil(poolM, 1), pd2 = dil(poolM, 3);
      function dil1(m, i) { const x = i % W, y = (i / W) | 0; return !(m[i - 1] && m[i + 1] && m[i - W] && m[i + W]) ; }
      for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x;
        if (poolM[i]) { const edge = dil1(poolM, i), v = bl[i], e2 = !(poolM[i - 2] && poolM[i + 2] && poolM[i - 2 * W] && poolM[i + 2 * W]); let r, g, b;
          if (edge) { r = 8; g = 20; b = 12; } else if (e2) { r = 54; g = 92; b = 36; } else { const nz = vnoise(x, y, 6, seed + 33), deep = v > 0.8; r = deep ? 17 : 24; g = deep ? 44 : 62; b = deep ? 26 : 34; if (nz > 0.66) { r += 8; g += 22; b += 8; } else if (nz < 0.28) { r -= 5; g -= 10; b -= 6; } const s = vnoise(x * 0.5, y * 2, 5, seed + 34); if (s > 0.8 && hash(x, y, seed) < 0.4) { r = 150; g = 190; b = 60; } }
          put(x, y, r, g, b, 1); }
        else if (pd2[i] && reg[i] === 0) { const near1 = pd[i]; const sp = hash(x, y, seed + 35); put(x, y, near1 ? 34 : 44, near1 ? 62 : 70, near1 ? 24 : 30, near1 ? 0.5 : 0.28); if (sp < 0.025) put(x, y, 150, 170, 50, 0.7); } }
      // bubble / highlight sites for the animation (positions inside the liquid, away from the rim)
      for (let y = 6; y < H - 6; y += 6) for (let x = 6; x < W - 6; x += 6) { const j = hash(x, y, seed + 36); if (j < 0.2 && poolM[y * W + x] && poolM[(y + 5) * W + x] && poolM[(y - 5) * W + x] && poolM[y * W + x + 5] && poolM[y * W + x - 5]) pools.push({ x: x / K, y: y / K, s: j * 5 }); }
    }
    // ------------------------------------------------------------ 6. infestation decals (floor level) and the pad bases
    (D.build(world, seed).decals || []).forEach(d => { const r = R[d.k]; if (!r) return; const fl = d.flip; blit(d.k, Math.round(d.x * K) + (d.ox || 0), Math.round(d.y * K) + (d.oy || 0), { flip: fl, alpha: d.a == null ? 1 : d.a }); });
    const pad = world.pad, sp = world.spawn; const rp = R.padOn, rd = R.deploy; blit('deploy', Math.round(sp.x * K - rd[2] / 2), Math.round(sp.y * K - rd[3] / 2)); blit('padOn', Math.round(pad.x * K - rp[2] / 2), Math.round(pad.y * K - rp[3] / 2));
    return { w: W, h: H, data, lamps, pools, poolMask: poolM, reg, pipes, pipeAt, poolAt: (lx, ly) => { const x = Math.round(lx * K), y = Math.round(ly * K); return x >= 0 && y >= 0 && x < W && y < H && poolM[y * W + x] === 1; } };
  }
  B.ExpeditionWorldArt = { build, hash };
})();
