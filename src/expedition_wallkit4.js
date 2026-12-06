/* Modular wall kit assembler (kit sheet 4). Pure function of a wall mask: any room shape or size gives the same architecture.
   Rules (all in tile space, 1 tile = 32 art px, wall thickness = 1 tile everywhere):
   - a wall tile with open ground to the SOUTH is a FACE tile (12 px cap lip + panel + skirting); every other wall tile is a flat SLAB tile
   - a face tile whose west / east neighbour is not itself a face tile gets a structural END POST on that side (joint with a side wall, or a doorway jamb)
   - a convex corner (both orthogonal neighbours open AND the diagonal open) is chamfered by removing a 5 px triangle
   - ONE outline (2 px, dilation of the open area over the structure) is drawn after assembly, so joints cannot double or break it
   compose(o) -> { wall: RGBA Uint8ClampedArray (alpha 0 = no structure), W, H, lamps, shade(under) } */
(function () {
  const B = window.BTK = window.BTK || {}, TP = 32, OUTC = [14, 11, 12], CH = 5;
  const hash = (a, b, c) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul((c | 0) + 1, 2246822519); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  function compose(o) {
    const cols = o.cols, rows = o.rows, W = cols * TP, H = rows * TP, A = o.atlas, R = B.WALLKIT4_ART, seed = o.seed | 0, wall = new Uint8Array(cols * rows), lamps = [];
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) wall[y * cols + x] = o.wall(x, y) ? 1 : 0;
    const isW = (x, y) => x >= 0 && y >= 0 && x < cols && y < rows && wall[y * cols + x] === 1, face = (x, y) => isW(x, y) && !isW(x, y + 1), floorAt = (x, y) => o.floor ? !!o.floor(x, y) : (x >= 0 && y >= 0 && x < cols && y < rows && !isW(x, y));   // 'inside' = looks onto playable floor
    const out = new Uint8ClampedArray(W * H * 4);
    const blit = (k, dx, dy) => { const r = R[k]; for (let v = 0; v < r[3]; v++) for (let u = 0; u < r[2]; u++) { const i = ((r[1] + v) * A.width + r[0] + u) * 4; if (A.data[i + 3] < 128) continue; const j = ((dy + v) * W + dx + u) * 4; out[j] = A.data[i]; out[j + 1] = A.data[i + 1]; out[j + 2] = A.data[i + 2]; out[j + 3] = 255; } };
    for (let ty = 0; ty < rows; ty++) for (let tx = 0; tx < cols; tx++) {
      if (!isW(tx, ty)) continue; const x0 = tx * TP, y0 = ty * TP, h = hash(tx >> 1, ty, seed + 3), g = hash(tx, ty, seed + 4);
      const inside = face(tx, ty) ? floorAt(tx, ty + 1) : (floorAt(tx - 1, ty) || floorAt(tx + 1, ty) || floorAt(tx, ty - 1));   // detail (vents, hazard stripes, hatches, lamps, cracks) only on walls that look onto the playable floor; the outside of the structure is plain panel + rivets
      if (face(tx, ty)) {
        blit('kF' + (!inside ? 0 : h < 0.56 ? 0 : h < 0.72 ? 1 : h < 0.8 ? 2 : 3), x0, y0);
        if (!face(tx - 1, ty)) blit('kPL', x0, y0); if (!face(tx + 1, ty)) blit('kPR', x0 + TP - 10, y0);
        if (inside && face(tx - 1, ty) && face(tx + 1, ty) && g > 0.8 && face(tx - 2, ty) && face(tx + 2, ty)) { const r = R.kLamp; blit('kLamp', x0 + ((TP - r[2]) >> 1), y0 + 4); lamps.push({ x: x0 + 16, y: y0 + 12 }); }
      } else blit(!inside ? 'kS0' : g < 0.08 ? 'kH' + (h < 0.5 ? 0 : h < 0.8 ? 1 : 2) : 'kS' + (h < 0.85 ? 0 : 1), x0, y0);
    }
    // chamfer every convex outer corner (both orthogonal neighbours and the diagonal are open)
    const cut = (x0, y0, sx, sy) => { for (let v = 0; v < CH; v++) for (let u = 0; u < CH - v; u++) { const x = sx < 0 ? x0 + u : x0 + TP - 1 - u, y = sy < 0 ? y0 + v : y0 + TP - 1 - v; out[(y * W + x) * 4 + 3] = 0; } };
    for (let ty = 0; ty < rows; ty++) for (let tx = 0; tx < cols; tx++) { if (!isW(tx, ty)) continue; const x0 = tx * TP, y0 = ty * TP;
      for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) if (!isW(tx + dx, ty) && !isW(tx, ty + dy) && !isW(tx + dx, ty + dy)) cut(x0, y0, dx, dy); }
    // one continuous outline: every structure pixel within 2 px (circular) of open ground
    const open = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) open[i] = out[i * 4 + 3] === 0 ? 1 : 0;
    const offs = []; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if ((dx || dy) && dx * dx + dy * dy <= 5) offs.push([dx, dy]);
    const mark = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (open[y * W + x]) continue; for (const [dx, dy] of offs) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= W || Y >= H || open[Y * W + X]) { mark[y * W + x] = 1; break; } } }
    for (let i = 0; i < W * H; i++) if (mark[i]) { out[i * 4] = OUTC[0]; out[i * 4 + 1] = OUTC[1]; out[i * 4 + 2] = OUTC[2]; }
    // raised-block bevel on the structure: a 1 px light edge just inside the outline on the sides that face the light (north / west), a darker one on the south / east sides
    { const tmp = new Uint8ClampedArray(out); const isO = (x, y) => x < 0 || y < 0 || x >= W || y >= H || open[y * W + x] === 1 || mark[y * W + x] === 1;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (open[i] || mark[i]) continue; const n = isO(x, y - 1), wv = isO(x - 1, y), s = isO(x, y + 1), e = isO(x + 1, y); let f = 1; if (n || wv) f = 1.22; else if (s || e) f = 0.8; if (f !== 1) for (let k = 0; k < 3; k++) tmp[i * 4 + k] = Math.max(0, Math.min(255, out[i * 4 + k] * f)); }
      out.set(tmp); }
    // contact shadow on the open ground south of every face (6 px) and beside side walls (3 px)
    const shade = under => { for (let x = 0; x < W; x++) { let last = -99; for (let y = 0; y < H; y++) { if (!open[y * W + x]) last = y; else { const d = y - last; if (d <= 7) { const f = d <= 2 ? 0.6 : d <= 4 ? 0.74 : 0.88, i = (y * W + x) * 4; under[i] *= f; under[i + 1] *= f; under[i + 2] *= f; } } } }
      for (let y = 0; y < H; y++) { let last = -99; for (let x = 0; x < W; x++) { if (!open[y * W + x]) last = x; else { const d = x - last; if (d <= 4) { const f = d <= 2 ? 0.8 : 0.92, i = (y * W + x) * 4; under[i] *= f; under[i + 1] *= f; under[i + 2] *= f; } } } last = 9999; for (let x = W - 1; x >= 0; x--) { if (!open[y * W + x]) last = x; else { const d = last - x; if (d <= 4) { const f = d <= 2 ? 0.8 : 0.92, i = (y * W + x) * 4; under[i] *= f; under[i + 1] *= f; under[i + 2] *= f; } } } } };
    return { wall: out, W, H, lamps, open, shade };
  }
  B.WallKit4 = { compose, TP };
})();
