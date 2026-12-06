/* Expedition static world renderer (pure pixel code, no DOM). Builds ONE RGBA layer for the whole expedition map at 32 screen pixels per tile:
   floors (one master panel + variants that share its border ring + transparent damage overlays), the connected wall structure (north / south / side faces, tops,
   pipes, doorway pillars, wall-mounted props, ONE continuous outline around the whole structure), contact shadows, organic toxic pools and infestation decals.
   Deterministic from the seed; the tile grid is only READ. Used by src/expedition_ui.js (browser) and tools/expedition_shot.js (software renderer).
   B.ExpeditionWorldArt.build(world, seed, atlas{width,data}) -> { w, h, data, lamps:[{x,y,kind}], pools:[{x,y,r}], poolMask }  (positions in logical px) */
(function () {
  const B = window.BTK = window.BTK || {}, X = B.EXPEDITION, E = B.Expedition, TL = E.TILE, D = B.ExpeditionDecor, R = B.EXPEDITION_ART, T = X.tile, TP = 32, K = TP / T;
  const hash = (a, b, c) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul((c | 0) + 1, 2246822519); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const VOID = [9, 8, 11];
  function build(world, seed, atlas, kit) {
    const R = atlas.rects || B.EXPEDITION_ART;      // a level can bring its own atlas with extra items
    const cols = world.cols, rows = world.rows, W = cols * TP, H = rows * TP, data = new Uint8ClampedArray(W * H * 4), reg = new Uint8Array(W * H);   // reg: 0 floor/open, 1 wall structure, 2 solid rock
    const tileAt = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows) ? TL.WALL : world.tile[y * cols + x], isWall = (x, y) => tileAt(x, y) === TL.WALL;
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
    // ------------------------------------------------------------ 2. walls: the MODULAR KIT (kit sheet 4, src/expedition_wallkit4.js). One tile of wall around every open area, whatever the room shape:
    // a wall tile is "structure" when it touches open ground (8-neighbourhood); the rest of the rock stays void. Detail (vents, hazard stripes, hatches, lamps) only faces the playable floor.
    const openT = (x, y) => x >= 0 && y >= 0 && x < cols && y < rows && !isWall(x, y);
    const isStruct = (x, y) => { if (!isWall(x, y) || x < 0 || y < 0 || x >= cols || y >= rows) return false; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (openT(x + i, y + j)) return true; return false; };
    const KC = B.WallKit4.compose({ cols, rows, seed, atlas: kit, wall: isStruct, floor: openT });
    KC.shade(data, i => reg[i] === 0);                              // contact shadows only on the floor, before the walls go on top
    for (let i = 0; i < W * H; i++) if (KC.wall[i * 4 + 3] > 0) { data[i * 4] = KC.wall[i * 4]; data[i * 4 + 1] = KC.wall[i * 4 + 1]; data[i * 4 + 2] = KC.wall[i * 4 + 2]; data[i * 4 + 3] = 255; reg[i] = 1; }
    KC.lamps.forEach(l => lamps.push({ x: l.x / K, y: l.y / K, kind: 'amber' }));
    const pipes = [], pipeAt = new Int32Array(cols * rows).fill(-1);   // the pipe network was removed from the design (kept in the return value so callers keep working)
    // binary dilation helper (used by the pools)
    const dil = (src, rad) => { const t = new Uint8Array(W * H), o = new Uint8Array(W * H); for (let y = 0; y < H; y++) { let last = -1e9; for (let x = 0; x < W; x++) { if (src[y * W + x]) last = x; if (x - last <= rad) t[y * W + x] = 1; } last = 1e9; for (let x = W - 1; x >= 0; x--) { if (src[y * W + x]) last = x; if (last - x <= rad) t[y * W + x] = 1; } }
      for (let x = 0; x < W; x++) { let last = -1e9; for (let y = 0; y < H; y++) { if (t[y * W + x]) last = y; if (y - last <= rad) o[y * W + x] = 1; } last = 1e9; for (let y = H - 1; y >= 0; y--) { if (t[y * W + x]) last = y; if (last - y <= rad) o[y * W + x] = 1; } } return o; };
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
    // ------------------------------------------------------------ 5b. filth: nobody has cleaned down here. Broad damp stains, soot, old blood (splashes, drag marks) and grit, on open floor only
    {
      const dirt = (x, y, r, g, b, a) => { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= W || y >= H) return; const i = y * W + x; if (reg[i] === 0 && !poolM[i]) put(x, y, r, g, b, a); };
      const noise = (x, y, sc, s) => { const gx = Math.floor(x / sc), gy = Math.floor(y / sc), fx = x / sc - gx, fy = y / sc - gy, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), a = hash(gx, gy, s), b = hash(gx + 1, gy, s), c = hash(gx, gy + 1, s), d = hash(gx + 1, gy + 1, s); return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy; };
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (reg[i] !== 0 || poolM[i]) continue;
        const big = noise(x, y, 46, seed + 51) * 0.7 + noise(x, y, 13, seed + 52) * 0.3, rust = noise(x, y, 29, seed + 53), grit = hash(x, y, seed + 54);
        if (big > 0.52) dirt(x, y, 20, 15, 9, Math.min(0.55, (big - 0.52) * 2.4)); else if (rust > 0.64) dirt(x, y, 78, 46, 20, Math.min(0.3, (rust - 0.64) * 1.5));
        if (grit < 0.045) dirt(x, y, 12, 9, 7, 0.55); else if (grit > 0.988) dirt(x, y, 168, 150, 120, 0.35); }
      const splash = (cx, cy, rad, k) => { for (let y = -rad; y <= rad; y++) for (let x = -rad; x <= rad; x++) { const d = Math.hypot(x, y * 1.35) / rad + (noise(cx + x, cy + y, 4, seed + 55) - 0.5) * 0.9; if (d < 0.75) dirt(cx + x, cy + y, d < 0.4 ? 48 : 66, 6, 8, k); }
        for (let n = 0; n < rad * 2; n++) { const an = hash(cx, n, seed + 56) * 6.283, far = rad * (0.9 + hash(cy, n, seed + 57) * 1.4), px_ = cx + Math.cos(an) * far, py_ = cy + Math.sin(an) * far * 0.75, big = hash(n, cx, seed + 58) < 0.35; dirt(px_, py_, 62, 5, 8, k); if (big) { dirt(px_ + 1, py_, 62, 5, 8, k); dirt(px_, py_ + 1, 44, 3, 6, k); } } };
      for (let ty = 0; ty < rows; ty++) for (let tx = 0; tx < cols; tx++) {
        if (isWall(tx, ty)) continue; const h = hash(tx, ty, seed + 60), cx = tx * TP + Math.floor(hash(tx, ty, seed + 61) * TP), cy = ty * TP + Math.floor(hash(tx, ty, seed + 62) * TP);
        if (h < 0.035) splash(cx, cy, 6 + Math.floor(hash(tx, ty, seed + 63) * 9), 0.72);
        else if (h < 0.05) { const an = hash(tx, ty, seed + 64) * 6.283, len = 34 + Math.floor(hash(tx, ty, seed + 65) * 52); splash(cx, cy, 7, 0.7);            // something was dragged away
          for (let d = 0; d < len; d++) { const bx = cx + Math.cos(an) * d, by = cy + Math.sin(an) * d, fade = 0.62 * (1 - d / len); for (let o = -4; o <= 4; o++) if (hash(o, tx, seed + 66) < 0.65 && hash(bx | 0, by | 0, seed + 67) < 0.85) dirt(bx - Math.sin(an) * o, by + Math.cos(an) * o, 56, 5, 8, fade); } }
      }
    }
    // ------------------------------------------------------------ 6. infestation decals (floor level) and the pad bases
    (D.build(world, seed).decals || []).forEach(d => { const r = R[d.k]; if (!r) return; const fl = d.flip; blit(d.k, Math.round(d.x * K) + (d.ox || 0), Math.round(d.y * K) + (d.oy || 0), { flip: fl, alpha: d.a == null ? 1 : d.a }); });
    const pad = world.pad, sp = world.spawn; const rp = R.padOn, rd = R.deploy; blit('deploy', Math.round(sp.x * K - rd[2] / 2), Math.round(sp.y * K - rd[3] / 2)); blit('padOn', Math.round(pad.x * K - rp[2] / 2), Math.round(pad.y * K - rp[3] / 2));
    return { w: W, h: H, data, lamps, pools, poolMask: poolM, reg, pipes, pipeAt, poolAt: (lx, ly) => { const x = Math.round(lx * K), y = Math.round(ly * K); return x >= 0 && y >= 0 && x < W && y < H && poolM[y * W + x] === 1; } };
  }
  B.ExpeditionWorldArt = { build, hash };
})();
