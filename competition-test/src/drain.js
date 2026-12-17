/* Sector 02 - Drainage Works: renderer, hazards and effects for data/drain_level.js (architectural rebuild, geo 2).
   NOTHING here knows a global ground height. Every floor tile, support, pier, door, prop, vent, fall and water edge is resolved from the local geometry
   (B.drainGeo: terrain profile, basins, decks, foundations, rooms), which is the same geometry the Hunt engine collides with and the hazards read.
   Static architecture is painted once into three world-sized canvases (BACK: walls, machinery, pipes, ceilings, doors, supports / TERRAIN / DECKS) and sliced per frame;
   water, falls, steam, lights and the player are dynamic. The painted mid layer is deliberately NOT used (see docs/DRAINAGE_WORKS_LAYOUT.md: its source art is missing). */
(function () {
  const B = window.BTK, K = B.K, R = B.Render, S = B.drainGeo;
  B.drainSteamState = function (v, t) { const p = (t + v.phase) % 320; return p < 160 ? { s: 'idle', k: p / 160, p } : p < 220 ? { s: 'warn', k: (p - 160) / 60, p } : p < 270 ? { s: 'burst', k: (p - 220) / 50, p } : { s: 'cool', k: (p - 270) / 50, p }; };
  const STEAM_H = 56, STEAM_HW = 15, WATER_DMG = 3, WATER_EVERY = 30, STEAM_DMG = 6, TOP = -80, BOT = 340, CH = BOT - TOP;
  const N = () => B.drainAtlas.names;
  R.loadDrain = async function () {
    if (R.dr) return R.dr; const load = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('missing ' + src)); i.src = src + '?v=' + B.VERSION; });
    const [atlas, deep, fg] = await Promise.all(['atlas', 'layer_deep', 'layer_fg'].map(n => load('assets/drain/' + n + '.png')));
    return (R.dr = { atlas, deep, fg, cache: {}, tint: {}, ol: {} });
  };
  const cvs = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); const g = c.getContext('2d'); g.imageSmoothingEnabled = false; return [c, g]; };
  const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >> 13)) * 1274126177; return ((h ^ (h >> 16)) >>> 0) / 4294967295; };
  const spr = (g, n, x, y, flip) => { const r = N()[n]; if (!r) return; const a = R.dr.atlas; x = Math.round(x); y = Math.round(y); if (flip) { g.save(); g.translate(x + r[2], y); g.scale(-1, 1); g.drawImage(a, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]); g.restore(); } else g.drawImage(a, r[0], r[1], r[2], r[3], x, y, r[2], r[3]); };
  const part = (g, n, sx, sy, sw, sh, x, y) => { const r = N()[n]; g.drawImage(R.dr.atlas, r[0] + sx, r[1] + sy, sw, sh, Math.round(x), Math.round(y), sw, sh); };
  /** vertical run: the first `cap` rows and last `base` rows keep their size; the body (rows bs..bs+bh of the sprite) REPEATS 1:1 in between, never stretched */
  const stretchV = (g, n, x, y0, y1, cap, base, bs, bh) => { const r = N()[n], h = Math.round(y1 - y0); if (h <= 0) return; if (h <= cap + base) { part(g, n, 0, 0, r[2], h, x, y0); return; }
    g.save(); g.beginPath(); g.rect(Math.round(x), Math.round(y0), r[2], h); g.clip(); part(g, n, 0, 0, r[2], cap, x, y0); part(g, n, 0, r[3] - base, r[2], base, x, y0 + h - base);
    for (let y = y0 + cap, e = y0 + h - base; y < e; y += bh) part(g, n, 0, bs, r[2], Math.min(bh, Math.ceil(e - y)), x, y); g.restore(); };
  const tileH = (g, n, x0, x1, y, fromRight) => { const r = N()[n]; g.save(); g.beginPath(); g.rect(Math.round(x0), Math.round(y), Math.round(x1 - x0), r[3]); g.clip(); if (fromRight) for (let x = x1 - r[2]; x > x0 - r[2]; x -= r[2]) part(g, n, 0, 0, r[2], r[3], x, y); else for (let x = x0; x < x1; x += r[2]) part(g, n, 0, 0, r[2], r[3], x, y); g.restore(); };
  const MASK = { outlet_fall: [[41, 21, 29, 24]], outlet_big: [[13, 52, 40, 20]] };      // painted water + foam baked into the supplied outlet sprites: erased, the water is procedural
  const tinted = (n, a) => { const k = n + '|' + a, T = R.dr.tint; if (T[k]) return T[k]; const r = N()[n], [c, g] = cvs(r[2], r[3]); g.drawImage(R.dr.atlas, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]); (MASK[n] || []).forEach(m => g.clearRect(m[0], m[1], m[2], m[3])); g.globalCompositeOperation = 'source-atop'; g.fillStyle = `rgba(4,10,12,${a})`; g.fillRect(0, 0, r[2], r[3]); return (T[k] = c); };
  const sprT = (g, n, x, y, a, flip) => { const r = N()[n], c = tinted(n, a); x = Math.round(x); y = Math.round(y); if (flip) { g.save(); g.translate(x + r[2], y); g.scale(-1, 1); g.drawImage(c, 0, 0); g.restore(); } else g.drawImage(c, x, y); };
  /** a soft elliptical light pool (radial falloff, no rectangles). a = centre alpha; `add` blends additively so it lights what is under it instead of tinting it */
  /** the mounting plate a hanging lamp's chain is bolted to, so nothing hangs from bare wall */
  const flange = (g, x, y) => { g.fillStyle = '#080b0c'; g.fillRect(x - 8, y - 1, 16, 4); g.fillStyle = '#4a5148'; g.fillRect(x - 8, y - 1, 16, 1); g.fillStyle = '#2b312c'; g.fillRect(x - 7, y, 14, 2); g.fillStyle = '#6a7266'; g.fillRect(x - 6, y, 1, 1); g.fillRect(x + 5, y, 1, 1); };
  const glow = (ctx, x, y, rx, ry, rgb, a, add) => { ctx.save(); if (add) ctx.globalCompositeOperation = 'lighter'; ctx.translate(x, y); ctx.scale(1, ry / rx); const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx); g.addColorStop(0, `rgba(${rgb},${a.toFixed(3)})`); g.addColorStop(0.4, `rgba(${rgb},${(a * 0.45).toFixed(3)})`); g.addColorStop(1, `rgba(${rgb},0)`); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, rx, 0, 6.2832); ctx.fill(); ctx.restore(); };
  const FL = ['floor_a', 'floor_b', 'floor_c', 'floor_a', 'floor_moss'], WALL = { brick: ['wall_brick', 'wall_moss', 'wall_crack', 'wall_brick'], panel: ['wall_panel'], mixed: ['wall_brick', 'wall_panel', 'wall_moss', 'wall_brick'] };
  const gy = (lv, x) => S.terrainY(lv, x);

  // ------------------------------------------------------------------ BACK: everything behind the walking plane (painted once)
  function backCanvas(lv) {
    const [c, g] = cvs(lv.width, CH); g.translate(0, -TOP); const A = N();
    // 1. coursed back walls: rows are locked to a global 64-px grid, running bond, one material per room; the grid is the same in every room so joints line up across doorways
    lv.rooms.forEach((r, ri) => { g.save(); g.beginPath(); g.rect(r.x0, TOP, r.x1 - r.x0, CH); g.clip(); const names = WALL[r.wall] || WALL.brick;
      for (let row = -4, y = lv.levels.F - 64 * 5; y < BOT; row++, y += 64) { let x = r.x0 - Math.floor(hash(row, ri) * 40) - (row & 1) * 28; for (let i = 0; x < r.x1; i++) { const n = names[Math.floor(hash(i + ri * 50, row) * names.length)], q = A[n]; g.drawImage(R.dr.atlas, q[0], q[1], q[2], 64, x, y, q[2], 64); const tone = hash(i + ri * 50, row + 77); if (tone < 0.35) { g.fillStyle = `rgba(0,0,0,${(0.08 + tone * 0.4).toFixed(2)})`; g.fillRect(x, y, q[2], 64); } else if (tone > 0.9) { g.fillStyle = 'rgba(200,190,150,0.05)'; g.fillRect(x, y, q[2], 64); } x += q[2]; } }
      g.fillStyle = 'rgba(4,10,12,0.50)'; g.fillRect(r.x0, TOP, r.x1 - r.x0, CH);
      wallLife(g, lv, r, ri); g.restore(); });
    // 2. openings cut through the wall: the deep painted hall shows through them; stone trim on the arch
    (lv.openings || []).forEach(o => { const ow = o.x1 - o.x0, oh = o.y1 - o.y0, rx = ow / 2, ry = o.arch ? Math.min(rx, 44) : 0, path = (i) => { g.beginPath(); if (o.arch) { g.moveTo(o.x0 + i, o.y1); g.lineTo(o.x0 + i, o.y0 + ry); g.ellipse(o.x0 + rx, o.y0 + ry, rx - i, ry - i, 0, Math.PI, 0); g.lineTo(o.x1 - i, o.y1); g.closePath(); } else g.rect(o.x0 + i, o.y0 + i, ow - 2 * i, oh - 2 * i); };
      g.globalCompositeOperation = 'destination-out'; path(0); g.fillStyle = '#000'; g.fill(); g.globalCompositeOperation = 'source-over'; g.lineWidth = 4; g.strokeStyle = '#4d4a3c'; path(-1); g.stroke(); g.lineWidth = 1; g.strokeStyle = '#7d775c'; path(-3); g.stroke();
      g.fillStyle = '#4d4a3c'; g.fillRect(o.x0 - 3, o.y1, ow + 6, 5); g.fillStyle = '#7d775c'; g.fillRect(o.x0 - 3, o.y1, ow + 6, 1); });
    // 3. pilasters carry the vault: real pillars from the ceiling to the ground at their own x
    (lv.pilasters || []).forEach(p => { const r = S.room(lv, p.x), by = gy(lv, p.x) + 8; stretchV(g, 'pillar', p.x - 20, r.ceil - 4, by, 22, 18, 30, 40); g.fillStyle = 'rgba(4,10,12,0.35)'; g.fillRect(p.x - 20, r.ceil - 4, 40, by - r.ceil + 4); });
    // 4. rear plinths (concrete, set back from the walking plane) and the machinery on them, then every other prop that belongs to the wall / ceiling
    const apron = (lv.foundations || []);
    apron.forEach(f => { const w = f.x1 - f.x0, h = gy(lv, f.x0) - f.y; g.save(); g.beginPath(); g.rect(f.x0, f.y, w, h + 2); g.clip(); for (let row = 0, y = f.y; y < f.y + h; row++, y += 24) for (let x = f.x0 - (row & 1) * 12; x < f.x1; x += 24) part(g, 'stone_block', 0, 0, 24, 24, x, y); g.fillStyle = 'rgba(4,10,12,0.42)'; g.fillRect(f.x0, f.y, w, h + 2); g.restore(); g.fillStyle = '#8d8062'; g.fillRect(f.x0 - 2, f.y - 2, w + 4, 3); g.fillStyle = '#2a251c'; g.fillRect(f.x0 - 2, f.y + 1, w + 4, 2); });
    (lv.filters || []).forEach(f => { filterTank(g, f); }); (lv.filters || []).length && (() => { const fs = lv.filters, x0 = fs[0].x + 6, x1 = fs[fs.length - 1].x + fs[fs.length - 1].w - 6, hy = fs[0].y - 12; stretchV(g, 'pipe_v_small', x0 - 10, S.room(lv, x0).ceil - 4, hy + 8, 6, 8, 12, 24); stretchV(g, 'pipe_v_small', x1 - 10, S.room(lv, x1).ceil - 4, hy + 8, 6, 8, 12, 24); tileH(g, 'pipe_h', x0 - 10, x1 + 10, hy - 10, true); g.fillStyle = 'rgba(4,10,12,0.3)'; g.fillRect(x0 - 10, hy - 10, x1 - x0 + 20, 20); fs.forEach(f => { g.fillStyle = '#241c12'; g.fillRect(f.x + f.w / 2 - 6, hy + 8, 12, f.y - hy - 6); g.fillStyle = '#7a5f36'; g.fillRect(f.x + f.w / 2 - 6, hy + 8, 2, f.y - hy - 6); }); })();
    // 5. pipe network: every run has an origin (a wall / bulkhead / level edge) and a destination (spout, machine or level edge); drops are tapped off with a tee
    pipes(g, lv);
    lv.props.forEach(p => { const at = p.at || 'floor', q = A[p.s]; if (!q || p.extract || p.s.indexOf('lamp') === 0) return; const y = S.propY(lv, p, A);
      if (at === 'wall' && (p.s === 'outlet_fall' || p.s === 'outlet_big')) { sprT(g, p.s, p.x, y, 0.15, p.flip); return; }
      sprT(g, p.s, p.x, y, at.indexOf('plinth') === 0 ? 0.30 : 0.18, p.flip); });
    // 6. ceilings: solid mass above each ceiling line, hiding the pipe ends that run into it; slab lip
    lv.rooms.forEach(r => { const w = r.x1 - r.x0, cl = r.ceil;
      g.fillStyle = '#0b1013'; g.fillRect(r.x0, TOP, w, cl - TOP);
      for (let row = 0, y = cl - 30; y > TOP - 30; y -= 30, row++) { g.fillStyle = '#11191d'; g.fillRect(r.x0, y, w, 1); for (let x = r.x0 + ((row & 1) ? 56 : 0); x < r.x1; x += 112) { g.fillStyle = '#0f171b'; g.fillRect(x, y, 1, 30); } }
      g.fillStyle = '#1b2220'; g.fillRect(r.x0, cl - 12, w, 12); g.fillStyle = '#3c443d'; g.fillRect(r.x0, cl - 12, w, 1); g.fillStyle = '#2a312c'; g.fillRect(r.x0, cl - 7, w, 1); g.fillStyle = '#080b0c'; g.fillRect(r.x0, cl - 1, w, 1);
      for (let x = r.x0 + 12; x < r.x1 - 6; x += 24) { g.fillStyle = '#070a0b'; g.fillRect(x, cl - 10, 2, 2); g.fillStyle = '#566057'; g.fillRect(x, cl - 11, 2, 1); }
      const gr = g.createLinearGradient(0, cl, 0, cl + 18); gr.addColorStop(0, 'rgba(0,0,0,0.42)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(r.x0, cl, w, 18);
      for (let x = r.x0 + 40; x < r.x1 - 20; x += 150) { g.fillStyle = '#1a2224'; g.fillRect(x, cl, 10, 7); g.fillStyle = '#4b4a3d'; g.fillRect(x, cl, 10, 1); } });
    // 7. doorway bulkheads: a masonry partition above the door, flanking pillars, a dark opening and the door housing
    lv.doors.forEach(d => door(g, lv, d));
    // 9. hanging lamps: chain from the ceiling to the fitting
    lv.props.forEach(p => { if (p.at !== 'chain') return; const q = N()[p.s], r = S.room(lv, p.x), y = S.propY(lv, p, N()); for (let yy = r.ceil - 2; yy < y; yy += 36) spr(g, 'chain_a', p.x + Math.floor(q[2] / 2) - 3, yy); flange(g, p.x + Math.floor(q[2] / 2), r.ceil - 1); sprT(g, p.s, p.x, y, 0.05); });
    lv.props.forEach(p => { if (p.at !== 'ceil' && !(p.at === 'wall' && p.s.indexOf('lamp') === 0)) return; sprT(g, p.s, p.x, S.propY(lv, p, N()), 0.05); });
    return c;
  }

  // breaks the repetition of the upper wall: a string course that splits it into tiers, recessed panels, stains running down from the ceiling, sagging cable runs
  function wallLife(g, lv, r, ri) {
    if (r.wall === 'panel') return; const cy = r.ceil, W = r.x1 - r.x0;
    // large soft tonal drifts
    for (let i = 0; i < 6; i++) { const bx = r.x0 + hash(i, ri + 11) * W, bw = 140 + hash(i, ri + 5) * 220, dark = i % 2 === 0; const gr = g.createLinearGradient(bx - bw / 2, 0, bx + bw / 2, 0); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.5, dark ? 'rgba(0,0,0,0.22)' : 'rgba(120,130,110,0.07)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(bx - bw / 2, Math.max(cy, TOP), bw, 340 - Math.max(cy, TOP)); }
    // string course (a stone ledge) between the upper and lower tiers
    const sc = ri === 1 ? 108 : 100; g.fillStyle = '#51503f'; g.fillRect(r.x0, sc, W, 4); g.fillStyle = '#85806a'; g.fillRect(r.x0, sc, W, 1); g.fillStyle = 'rgba(0,0,0,0.38)'; g.fillRect(r.x0, sc + 4, W, 3);
    // recessed panels in the upper tier
    if (ri !== 1) for (let x = r.x0 + 52 + (ri * 23) % 40; x + 100 < r.x1 - 40; x += 150 + (ri % 2) * 20) { const y0 = cy + 12, y1 = sc - 10; if (y1 - y0 < 24) continue; g.fillStyle = 'rgba(0,0,0,0.20)'; g.fillRect(x, y0, 100, y1 - y0); g.fillStyle = 'rgba(0,0,0,0.38)'; g.fillRect(x, y0, 100, 2); g.fillRect(x, y0, 2, y1 - y0); g.fillStyle = 'rgba(150,145,115,0.14)'; g.fillRect(x, y1 - 1, 100, 1); g.fillRect(x + 99, y0, 1, y1 - y0); }
    // seepage stains from the ceiling
    for (let x = r.x0 + 20; x < r.x1 - 10; x += 60 + Math.floor(hash(x, ri) * 90)) { const len = 24 + Math.floor(hash(x, 3) * 60), w = 3 + Math.floor(hash(x, 4) * 6); const gr = g.createLinearGradient(0, cy, 0, cy + len); gr.addColorStop(0, 'rgba(6,26,20,0.45)'); gr.addColorStop(1, 'rgba(6,26,20,0)'); g.fillStyle = gr; g.fillRect(x, cy, w, len); }
    // two sagging cable runs on the machine and filtration halls
    if (ri === 2 || ri === 3) for (let k = 0; k < 2; k++) { const xa = r.x0 + 70 + k * Math.floor(W * 0.45), xb = xa + 150, ya = cy + 22 + k * 8; g.strokeStyle = '#16120c'; g.lineWidth = 3; g.beginPath(); g.moveTo(xa, ya); g.quadraticCurveTo((xa + xb) / 2, ya + 22, xb, ya); g.stroke(); g.strokeStyle = 'rgba(120,96,56,0.55)'; g.lineWidth = 1; g.beginPath(); g.moveTo(xa, ya - 1); g.quadraticCurveTo((xa + xb) / 2, ya + 21, xb, ya - 1); g.stroke(); g.fillStyle = '#2a2218'; g.fillRect(xa - 2, ya - 3, 5, 6); g.fillRect(xb - 2, ya - 3, 5, 6); }
  }
  // filtration bank: tall steel media tanks with banding, domes, a header pipe fed from the ceiling and sight windows (animated part: R.drainFilters)
  function filterTank(g, f) {
    const x = f.x, y = f.y, w = f.w, h = f.h; const gr = g.createLinearGradient(x, 0, x + w, 0); gr.addColorStop(0, '#2a3033'); gr.addColorStop(0.3, '#566066'); gr.addColorStop(0.55, '#3b4448'); gr.addColorStop(1, '#1b2124'); g.fillStyle = gr; g.fillRect(x, y + 6, w, h - 12);
    g.fillStyle = '#2d3539'; g.fillRect(x + 3, y, w - 6, 8); g.fillStyle = '#6b767b'; g.fillRect(x + 4, y, w - 8, 1); g.fillStyle = '#2d3539'; g.fillRect(x + 5, y + h - 8, w - 10, 8); g.fillStyle = '#12181a'; g.fillRect(x + 8, y + h - 3, w - 16, 3);
    for (const by of [y + 14, y + 58, y + h - 18]) { g.fillStyle = '#1b2124'; g.fillRect(x - 1, by, w + 2, 5); g.fillStyle = '#7a8a8e'; g.fillRect(x - 1, by, w + 2, 1); for (let rx = x + 4; rx < x + w - 3; rx += 8) { g.fillStyle = '#9aa7aa'; g.fillRect(rx, by + 2, 1, 1); } }
    g.fillStyle = '#10181a'; g.fillRect(x + 9, y + 19, w - 18, 38); g.fillStyle = '#6a7478'; g.fillRect(x + 8, y + 18, w - 16, 1); g.fillRect(x + 8, y + 57, w - 16, 1); g.fillRect(x + 8, y + 18, 1, 40); g.fillRect(x + w - 9, y + 18, 1, 40);
    g.fillStyle = 'rgba(4,10,12,0.25)'; g.fillRect(x - 1, y, w + 2, h);
  }
  // SUPPORTS: piers and posts under bridges and gantries. A separate canvas so they draw IN FRONT of the outfalls (water runs behind the bridge architecture) but under the water body.
  function supportCanvas(lv) {
    const [c, g] = cvs(lv.width, CH); g.translate(0, -TOP);
    lv.platforms.forEach(p => { if (p.y0 != null) return; (p.piers || []).forEach(px => { const by = gy(lv, px) + 6, ty = p.y + (p.kind === 'bridge' ? 20 : 14); if (p.kind === 'bridge') { stretchV(g, 'pillar', px - 20, ty, by, 8, 18, 30, 40); g.fillStyle = 'rgba(4,10,12,0.3)'; g.fillRect(px - 20, ty, 40, by - ty); } else { stretchV(g, 'column', px - 13, ty, by, 12, 14, 28, 16); g.fillStyle = 'rgba(4,10,12,0.2)'; g.fillRect(px - 13, ty, 26, by - ty); } }); });
    return c;
  }
  function pipes(g, lv) {
    const runs = lv.pipes.filter(p => p.t === 'run'), byId = {}; runs.forEach(p => byId[p.id] = p);
    runs.forEach(p => { tileH(g, 'pipe_h', p.x0, p.x1, p.y - 10, true); g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(p.x0, p.y + 10, p.x1 - p.x0, 2);
      for (let x = p.x0 + 50; x < p.x1 - 30; x += 140) { g.fillStyle = '#241c12'; g.fillRect(x, p.y - 12, 5, 24); g.fillStyle = '#7a5f36'; g.fillRect(x, p.y - 12, 1, 24); }          // wall clamps
      g.fillStyle = 'rgba(4,10,12,0.28)'; g.fillRect(p.x0, p.y - 10, p.x1 - p.x0, 20); });
    // every run that feeds a spout ends in a corner and a riser that meets the spout's foot flange (no butt joints, no stubs)
    runs.forEach(p => { if (!p.to || p.to.indexOf('spout:') !== 0) return; const sp = lv.props.find(q => q.id === p.to.slice(6)); if (!sp) return; const r = N().pipe_elbow_d, W = N().outlet_fall[2], flip = !!sp.flip, xf = sp.x + (flip ? W - 16 : 16), fb = sp.y + 42, yc = p.y;
      g.save(); g.translate(xf, yc + 8); g.scale(flip ? -1 : 1, -1); g.drawImage(R.dr.atlas, r[0], r[1], r[2], 26, -19, 0, r[2], 26);                 // bend (sprite rows 0..26, flipped so the arm runs along the pipe and the stem rises)
      const top = yc - 18, h = top - fb; if (h > 0) { g.restore(); g.save(); g.translate(xf, 0); const sx = r[0] + 12, sw = 15; g.drawImage(R.dr.atlas, sx, r[1] + 34, sw, 10, -7.5, fb, sw, h + 1); }
      g.restore(); });
    lv.pipes.forEach(p => { if (p.t !== 'drop') return; const run = byId[p.run], y0 = run.y - 10; stretchV(g, 'pipe_v_small', p.x - 10, run.y, p.y1, 6, 8, 12, 24); spr(g, 'pipe_tee_b', p.x - 22, run.y - 14); g.fillStyle = 'rgba(4,10,12,0.28)'; g.fillRect(p.x - 10, run.y, 20, p.y1 - run.y); });
  }
  function door(g, lv, d) {
    const x = d.x, fy = gy(lv, x), top = fy - 86, ceilMin = Math.min(...lv.rooms.filter(r => r.x0 === d.x || r.x1 === d.x).map(r => r.ceil)), hw = 30; const names = WALL.panel;
    g.save(); g.beginPath(); g.rect(x - 70, ceilMin - 2, 140, top - ceilMin + 4); g.clip(); for (let row = 0, y = top - 64; y > ceilMin - 64; row++, y -= 64) for (let xx = x - 70 - (row & 1) * 30, i = 0; xx < x + 70; i++) { part(g, 'wall_panel', 0, 0, 62, 64, xx, y); xx += 62; } g.fillStyle = 'rgba(2,6,8,0.45)'; g.fillRect(x - 70, ceilMin - 2, 140, top - ceilMin + 4); g.restore();
    [x - 70, x + 30].forEach(px => { stretchV(g, 'pillar', px, ceilMin - 2, fy + 4, 22, 18, 30, 40); g.fillStyle = 'rgba(4,10,12,0.25)'; g.fillRect(px, ceilMin - 2, 40, fy - ceilMin + 6); });
    { const gr = g.createLinearGradient(0, top, 0, fy); gr.addColorStop(0, '#05090a'); gr.addColorStop(0.6, '#0a1417'); gr.addColorStop(1, '#10201f'); g.fillStyle = gr; g.fillRect(x - hw, top, hw * 2, fy - top);
      g.fillStyle = 'rgba(90,150,130,0.10)'; g.fillRect(x - 12, top + 18, 24, fy - top - 18); g.fillStyle = 'rgba(150,210,180,0.10)'; g.fillRect(x - 5, top + 30, 10, fy - top - 30);      // far end of the corridor
      g.fillStyle = '#0b1214'; g.fillRect(x - hw, fy - 6, hw * 2, 6); g.fillStyle = 'rgba(120,170,150,0.16)'; g.fillRect(x - hw, fy - 6, hw * 2, 1);
      if (d.kind !== 'grate') for (const sd of [-1, 1]) { const lx = sd < 0 ? x - hw : x + hw - 13; g.fillStyle = '#34372f'; g.fillRect(lx, top, 13, fy - top); g.fillStyle = '#4e5247'; g.fillRect(sd < 0 ? lx : lx + 12, top, 1, fy - top); g.fillStyle = '#23261f'; g.fillRect(sd < 0 ? lx + 12 : lx, top, 1, fy - top);
        for (let yy = top + 8; yy < fy - 12; yy += 18) { g.fillStyle = '#1b1d17'; g.fillRect(lx + 2, yy, 9, 5); g.fillStyle = '#5a5e52'; g.fillRect(lx + 2, yy, 9, 1); }
        for (let yy = fy - 14; yy < fy; yy += 4) { g.fillStyle = (yy - fy) % 8 ? '#c89a28' : '#17120c'; g.fillRect(lx + 1, yy, 11, 2); } } } g.fillStyle = '#2d2a20'; g.fillRect(x - hw - 2, top - 3, hw * 2 + 4, 3);
    const k = d.kind;
    if (k === 'grate') { part(g, 'gate_arch', 0, 0, 66, 34, x - 33, top - 22); for (let i = 0; i < 3; i++) spr(g, 'chain_a', x - 22 + i * 22, top - 10); }
    else if (k === 'blast') part(g, 'door_security', 0, 0, 60, 24, x - 30, top - 8);
    else if (k === 'airlock') part(g, 'airlock', 0, 0, 84, 30, x - 42, top - 18);
    else part(g, 'floodgate', 0, 0, 81, 56, x - 40, top - 50);
    for (const s of [-1, 1]) for (let y = 0; y < 86; y += 12) { g.fillStyle = (y / 12) % 2 ? '#c89a28' : '#17120c'; g.fillRect(s < 0 ? x - hw - 4 : x + hw + 1, top + y, 3, 6); }          // hazard posts
  }

  // ------------------------------------------------------------------ TERRAIN: the ground profile, slice by slice (ramps and banks included)
  function terrainCanvas(lv) {
    const [c, g] = cvs(lv.width, CH); g.translate(0, -TOP);
    for (let x = 0; x < lv.width; x++) { const y = Math.round(gy(lv, x)), seg = S.seg(lv, x), stone = seg.k === 'bank' || seg.k === 'basin', cell = Math.floor(x / 38), n = stone ? 'stone_block' : FL[Math.floor(hash(cell, 3) * FL.length)], r = N()[n], tw = r[2], th = Math.min(r[3], 26);
      g.drawImage(R.dr.atlas, r[0] + (x % tw), r[1], 1, th, x, y, 1, th);
      if (stone) for (let yy = y + th; yy < BOT; yy += 24) g.drawImage(R.dr.atlas, r[0] + (x % tw), r[1], 1, 24, x, yy, 1, 24); }
    // dark mass under the surface band, deepening downwards
    for (let x = 0; x < lv.width; x += 2) { const y = Math.round(gy(lv, x)); const seg = S.seg(lv, x); if (seg.k === 'bank' || seg.k === 'basin') { g.fillStyle = 'rgba(2,8,8,0.35)'; g.fillRect(x, y, 2, BOT - y); } else { g.fillStyle = '#0a1210'; g.fillRect(x, y + 26, 2, BOT - y - 26); } }
    // vertical faces (quay walls): dressed stone block, with a coping stone on top
    for (let i = 1; i < lv.terrain.length; i++) { const a = lv.terrain[i - 1], b = lv.terrain[i]; if (Math.abs(a.y1 - b.y0) < 2) continue; const top = Math.min(a.y1, b.y0), bot = Math.max(a.y1, b.y0), x = b.x0, left = a.y1 > b.y0;   // left side lower: the face belongs to the right-hand ledge
      const fx = left ? x - 24 : x; for (let row = 0, y = top; y < bot; row++, y += 24) part(g, 'stone_block', 0, 0, 24, Math.min(24, bot - y), fx + ((row & 1) ? 0 : 0), y); g.fillStyle = 'rgba(2,8,8,0.4)'; g.fillRect(fx, top, 24, bot - top); g.fillStyle = '#8d8062'; g.fillRect(fx, top, 24, 2); g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(left ? x - 1 : x, top, 1, bot - top); }
    // service-bank edge stripe and floor hazard markings at the basin lips
    lv.basins.forEach(b => { const w = S.waterSpan(lv, b); if (!w) return; for (const ex of [w.x0, w.x1]) { const y = Math.round(gy(lv, ex < b.x0 + 5 ? b.x0 : b.x1)); } });
    return c;
  }

  // ------------------------------------------------------------------ DECKS: bridges, gantries, stair flights, ladders (in front of the water, behind the player)
  function deckCanvas(lv) {
    const [c, g] = cvs(lv.width, CH); g.translate(0, -TOP);
    lv.platforms.forEach(p => {
      if (p.kind === 'bridge') { const y = p.y; g.save(); g.beginPath(); g.rect(p.x, y - 16, p.w, 60); g.clip(); tileH(g, 'arch_bridge', p.x, p.x + p.w, y); g.restore(); g.save(); g.beginPath(); g.rect(p.x, y + 21, p.w, 20); g.clip(); g.clearRect(p.x, y + 21, p.w, 20); g.restore(); (p.piers || []).forEach(px => { part(g, 'arch_bridge', 0, 21, 20, 13, Math.max(p.x, px - 20), y + 21); part(g, 'arch_bridge', 41, 21, 20, 13, Math.min(p.x + p.w - 20, px), y + 21); }); g.fillStyle = 'rgba(4,10,12,0.12)'; g.fillRect(p.x, y, p.w, 21);
        g.fillStyle = 'rgba(255,214,140,0.55)'; g.fillRect(p.x, y, p.w, 1);
        g.fillStyle = '#5a4020'; for (let px = p.x + 8; px < p.x + p.w - 8; px += 30) if (hash(px, 11) > 0.28) { g.fillStyle = '#2a1c10'; g.fillRect(px, y - 12, 2, 12); g.fillStyle = '#6a4c28'; g.fillRect(px, y - 12, 1, 12); }
        g.fillStyle = '#6a4c28'; g.fillRect(p.x + 8, y - 12, p.w - 16, 1);
        g.fillStyle = '#3d4a40'; g.fillRect(p.x - 2, y + 20, 4, 3); g.fillRect(p.x + p.w - 3, y + 26, 4, 3); g.fillStyle = '#6a4c28'; g.fillRect(p.x - 5, y + 6, 2, 9); g.fillRect(p.x + p.w + 2, y - 4, 2, 11); }
      else if (p.kind === 'gantry') { g.save(); g.beginPath(); g.rect(p.x, p.y - 22, p.w, 64); g.clip(); const r = N().catwalk_big; for (let x = p.x; x < p.x + p.w; x += r[2]) g.drawImage(R.dr.atlas, r[0], r[1], r[2], 40, Math.round(x), p.y - 20, r[2], 40); g.restore(); g.fillStyle = 'rgba(255,214,140,0.6)'; g.fillRect(p.x, p.y, p.w, 1); }
      else { const hiX = p.y0 < p.y1 ? p.x : p.x + p.w, hiY = Math.min(p.y0, p.y1), flip = !!p.flip; const r = N().stairs, sx = flip ? p.x + p.w + 14 - r[2] : p.x - 14; spr(g, 'stairs', sx, hiY - 24, flip); }
    });
    lv.ladders.forEach(l => { g.save(); g.beginPath(); g.rect(l.x - 12, l.y1 - 3, 24, l.y0 - l.y1 + 3); g.clip(); for (let y = l.y0; y > l.y1 - 84; y -= 84) spr(g, 'ladder', l.x - 12, y - 84); g.restore(); });
    return c;
  }
  const slice = (ctx, cv, cx, cy) => ctx.drawImage(cv, Math.max(0, cx), cy - TOP, K.W, K.H, Math.max(0, cx), cy, K.W, K.H);

  // ------------------------------------------------------------------ the scene
  R.drainScene = function (ctx, h, t, o) {
    o = o || {}; const lv = h.lv, cam = h.cam, cx = cam.ix, cy = cam.iy, P = lv.parallax, D = R.dr, vis = (x, w) => x + w >= cx - 6 && x <= cx + K.W + 6, L = R.hunt.layers, C = D.cache;
    if (!C.back) { C.back = backCanvas(lv); C.sup = supportCanvas(lv); C.terrain = terrainCanvas(lv); C.decks = deckCanvas(lv); }
    ctx.fillStyle = '#04090a'; ctx.fillRect(0, 0, K.W, K.H);
    if (L[0]) { const W = D.deep.width, px = Math.round(cx * P.far), ox = -(((px % W) + W) % W), oy = Math.round(-cy * P.far * 0.5) + 6; for (let x = ox; x < K.W; x += W) ctx.drawImage(D.deep, x, oy); ctx.fillStyle = 'rgba(2,8,10,0.45)'; ctx.fillRect(0, 0, K.W, K.H); }
    if (!L[3]) return;
    const dr = h.dr || { ripples: [] }; ctx.save(); ctx.translate(-cx, -cy);
    ctx.drawImage(C.back, cx, cy - TOP, K.W, K.H, cx, cy, K.W, K.H);
    ctx.drawImage(C.terrain, cx, cy - TOP, K.W, K.H, cx, cy, K.W, K.H);
    lv.fans.forEach(f => { if (!vis(f.x, 50)) return; ctx.fillStyle = '#04090a'; ctx.fillRect(f.x + 6, f.y + 6, 38, 37); const a = t * 0.22; for (let k = 0; k < 4; k++) { const an = a + k * Math.PI / 2; ctx.strokeStyle = 'rgba(90,110,100,0.9)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(f.x + 25, f.y + 25); ctx.lineTo(f.x + 25 + Math.cos(an) * 16, f.y + 25 + Math.sin(an) * 16); ctx.stroke(); } ctx.lineWidth = 1; spr(ctx, 'grate_round', f.x, f.y); });
    lv.hazards.forEach(z => { if (z.kind === 'steam' && vis(z.x - 30, 60)) R.drainVent(ctx, z, t, 'back'); });
    lv.basins.forEach(b => { const w = S.waterSpan(lv, b); if (w && vis(w.x0, w.x1 - w.x0)) R.drainBasinGlow(ctx, lv, b, w, t, cx); });
    // canal order: wall + outlets (BACK) -> falling water (body) -> bridge supports -> water body -> impact effects -> bridge/gantry decks -> specimen
    lv.falls.forEach(f => { if (vis(f.x - 20, f.w + 40)) R.drainFallBody(ctx, lv, f, t); });
    ctx.drawImage(C.sup, cx, cy - TOP, K.W, K.H, cx, cy, K.W, K.H);
    lv.basins.forEach(b => { const w = S.waterSpan(lv, b); if (w && vis(w.x0, w.x1 - w.x0)) R.drainWater(ctx, lv, b, w, t, cx, 'back'); });
    R.drainFilters(ctx, lv, t, vis);
    lv.falls.forEach(f => { if (vis(f.x - 40, f.w + 80)) R.drainFallImpact(ctx, lv, f, t); });
    ctx.drawImage(C.decks, cx, cy - TOP, K.W, K.H, cx, cy, K.W, K.H);
    if (B.drainDebug) lv.falls.forEach(f => R.drainFallDebug(ctx, lv, f, t));
    (dr.ripples || []).forEach(rp => { const k = rp.t / 26; if (k >= 1) return; ctx.fillStyle = `rgba(190,235,220,${(0.5 * (1 - k)).toFixed(2)})`; const rw = Math.round(3 + k * 11); ctx.fillRect(Math.round(rp.x - rw), rp.y, rw * 2, 1); });
    R.drainLights(ctx, lv, t, vis);
    (o.world || []).forEach(fn => fn(ctx));
    lv.basins.forEach(b => { const w = S.waterSpan(lv, b); if (w && vis(w.x0, w.x1 - w.x0)) R.drainWater(ctx, lv, b, w, t, cx, 'front'); });
    lv.hazards.forEach(z => { if (z.kind === 'steam' && vis(z.x - 30, 60)) R.drainVent(ctx, z, t, 'front'); });
    ctx.restore();
    if (L[4]) { ctx.save(); ctx.globalAlpha = 0.5; const W = D.fg.width, px = Math.round(cx * P.fg), ox = -(((px % W) + W) % W), oy = Math.round(-cy * 0.25); ctx.beginPath(); ctx.rect(0, 0, K.W, 46); ctx.rect(0, K.H - 30, K.W, 30); ctx.clip(); for (let x = ox; x < K.W; x += W) ctx.drawImage(D.fg, x, oy); ctx.restore(); }   // sparse silhouettes only in the top and bottom bands: they can never cover the fight
    R.huntMotes(ctx, h);
    ctx.fillStyle = 'rgba(2,8,8,0.20)'; ctx.fillRect(0, 0, K.W, 6); ctx.fillRect(0, K.H - 8, K.W, 8);
    if (dr.inWater) { const a = dr.waterK || 0; if (a > 0) { const g = ctx.createRadialGradient(dr.sx, dr.sy, 6, dr.sx, dr.sy, 70); g.addColorStop(0, `rgba(60,200,120,${(0.22 * a).toFixed(3)})`); g.addColorStop(1, 'rgba(60,200,120,0)'); ctx.fillStyle = g; ctx.fillRect(dr.sx - 70, dr.sy - 70, 140, 140); } }
    if (dr.tag) { const s = dr.tag, w = R.textW(s) + 10; ctx.fillStyle = 'rgba(6,16,10,0.85)'; ctx.fillRect(K.W - w - 6, 236, w, 11); ctx.fillStyle = dr.tagCol; ctx.fillRect(K.W - w - 6, 236, 2, 11); R.text(ctx, s, K.W - w + 2, 238, dr.tagCol); }
    if (dr.steamWarn) { const a = 0.06 + 0.04 * Math.sin(t * 0.5); ctx.fillStyle = `rgba(255,150,40,${a.toFixed(3)})`; ctx.fillRect(0, 0, K.W, 2); ctx.fillRect(0, K.H - 2, K.W, 2); }
  };
  // ------------------------------------------------------------------ water: basin body, moving surface, reflections, foam, debris
  const mix = (n, a, b) => a + (b - a) * n;
  R.drainWater = function (ctx, lv, b, w, t, cx, pass) {
    const x0 = Math.max(w.x0, cx - 4), x1 = Math.min(w.x1, cx + K.W + 4), sy = b.surface; if (x1 <= x0) return;
    const fl = lv.falls.filter(f => f.basin === b.id).map(f => S.fallGeom(lv, f));
    const wave = x => { let v = Math.sin(t * 0.045 + x * 0.09) * 0.9 + Math.sin(t * 0.027 - x * 0.043) * 0.9 + Math.sin(t * 0.08 + x * 0.21) * 0.35 + Math.sin(t * 0.02 + x * 0.02) * 0.6; for (const g of fl) { const d = Math.abs(x - g.emit.x), k = 1 - d / (40 + 20 * g.vol); if (k > 0) v += g.vol * 1.3 * k * Math.sin(d * 0.5 - t * 0.3); } return v; };
    if (pass === 'back') {
      for (let x = Math.floor(x0 / 2) * 2; x < x1; x += 2) { const d = gy(lv, x) - sy; ctx.fillStyle = 'rgba(14,62,60,0.94)'; ctx.fillRect(x, sy, 2, d); ctx.fillStyle = 'rgba(6,34,36,0.55)'; ctx.fillRect(x, sy + 9, 2, Math.max(0, d - 9)); ctx.fillStyle = 'rgba(40,110,104,0.45)'; ctx.fillRect(x, sy, 2, Math.min(5, d)); }
      // reflections of the hanging lamps and the filter windows: broken vertical smears that wobble with the surface
      lv.props.forEach(p => { if (p.at !== 'chain' || p.x < w.x0 - 30 || p.x > w.x1 + 30) return; const lx = p.x + 9; if (lx < x0 - 10 || lx > x1 + 10) return; for (let y = 3; y < 26; y += 3) { const a = 0.20 * (1 - y / 28) * (0.7 + 0.3 * Math.sin(t * 0.07 + y)); ctx.fillStyle = `rgba(255,176,70,${a.toFixed(3)})`; ctx.fillRect(Math.round(lx - 3 + Math.sin(t * 0.06 + y * 0.9) * 2), sy + y, 6 - (y > 14 ? 2 : 0), 2); } });
      (lv.filters || []).forEach(f => { for (const fx of [f.x + f.w / 2]) { if (fx < w.x0 || fx > w.x1 || fx < x0 - 20 || fx > x1 + 20) continue; for (let y = 3; y < 22; y += 3) { ctx.fillStyle = `rgba(110,210,190,${(0.14 * (1 - y / 26)).toFixed(3)})`; ctx.fillRect(Math.round(fx - 8 + Math.sin(t * 0.05 + y) * 2), sy + y, 16, 2); } } });
      // surface: a lit crest line that rises and falls, with a darker trough under it
      for (let x = Math.floor(x0 / 2) * 2; x < x1; x += 2) { const o = Math.round(wave(x) * 0.8); ctx.fillStyle = 'rgba(20,86,80,0.9)'; ctx.fillRect(x, sy + o + 1, 2, 2); ctx.fillStyle = (Math.sin(x * 0.31 + t * 0.06) > 0.2) ? 'rgba(150,215,196,0.85)' : 'rgba(72,160,140,0.9)'; ctx.fillRect(x, sy + o, 2, 1); }
      for (let k = 0; k < 14; k++) { const sx = w.x0 + ((k * 61 - t * (0.35 + (k % 3) * 0.18)) % (w.x1 - w.x0) + (w.x1 - w.x0)) % (w.x1 - w.x0); if (sx < x0 || sx > x1) continue; ctx.fillStyle = 'rgba(110,190,176,0.28)'; ctx.fillRect(Math.round(sx), sy + 4 + (k % 4) * 4, 6 + (k % 3) * 3, 1); }
      // floating debris: planks, a bottle, a scrap of tarp. Slow drift, bobbing with the surface. Pure dressing: it never collides or hurts.
      for (let k = 0; k < 5; k++) { const span = w.x1 - w.x0 - 40, px = w.x0 + 20 + ((hash(k, b.x0) * span + t * (0.10 + (k % 3) * 0.04)) % span); if (px < x0 - 12 || px > x1 + 12) continue; const o = Math.round(wave(px) * 0.8), kind = k % 3; if (kind === 0) { ctx.fillStyle = '#2a1f14'; ctx.fillRect(Math.round(px), sy + o - 1, 11, 2); ctx.fillStyle = '#5a452a'; ctx.fillRect(Math.round(px), sy + o - 1, 11, 1); } else if (kind === 1) { ctx.fillStyle = '#3a2b1a'; ctx.fillRect(Math.round(px), sy + o - 2, 7, 3); ctx.fillStyle = '#7a5f36'; ctx.fillRect(Math.round(px) + 1, sy + o - 2, 5, 1); } else { ctx.fillStyle = '#2f4a44'; ctx.fillRect(Math.round(px), sy + o - 1, 6, 2); ctx.fillStyle = '#6a8f84'; ctx.fillRect(Math.round(px) + 1, sy + o - 1, 3, 1); } }
    } else {
      for (let x = Math.floor(x0 / 2) * 2; x < x1; x += 2) { const d = Math.min(gy(lv, x) - sy, 40); ctx.fillStyle = 'rgba(18,74,70,0.52)'; ctx.fillRect(x, sy + 2, 2, Math.min(d, 8)); if (d > 8) { ctx.fillStyle = 'rgba(14,62,60,0.36)'; ctx.fillRect(x, sy + 10, 2, d - 8); } }
      ctx.fillStyle = 'rgba(176,228,212,0.5)'; for (let x = Math.floor(x0 / 10) * 10; x < x1; x += 10) { const yy = sy + 1 + Math.round(wave(x) * 0.6); if (Math.sin(x * 12.9 + t * 0.04) > 0.1) ctx.fillRect(x, yy, 4, 1); }
    }
  };
  // ------------------------------------------------------------------ outfalls. Two passes so the bridge architecture can sit between them:
  //   body   (behind the supports and decks): the falling water from the outlet mouth to the basin surface, one continuous animation
  //   impact (after the water body, before the decks): foam, splash, bubbles, ripples, mist, all anchored on S.fallGeom(f).emit = the basin surface
  const FW = { dark: 'rgba(28,84,84,', mid: 'rgba(66,136,126,', hi: 'rgba(176,222,208,' };
  R.drainFallBody = function (ctx, lv, f, t) {
    const G = S.fallGeom(lv, f), hgt = G.surface - G.outlet.y; if (hgt <= 0) return; const big = G.vol > 1, seed = hash(f.x, 7) * 100, grow = big ? 7 : 3.5, cx = G.outlet.x, w = f.w, sp = lv.props.find(q => q.id === f.id);
    // large circular culvert: water collects along the lower interior edge of the opening and spills over the lip
    if (big && sp) { const ccx = sp.x + 30, ccy = sp.y + 28, rx = 24, ry = 22;        // pool along the lower interior edge: clipped to the opening, curved meniscus, flow lines converging on the lip
      ctx.save(); ctx.beginPath(); ctx.ellipse(ccx, ccy, rx - 1, ry - 1, 0, 0, Math.PI * 2); ctx.clip();
      for (let x = -rx; x < rx; x++) { const u = x / rx, top = Math.round(sp.y + 39 + u * u * 4 + Math.sin(t * 0.09 + x * 0.5) * 0.7); ctx.fillStyle = FW.dark + '0.82)'; ctx.fillRect(ccx + x, top, 1, sp.y + 52 - top); ctx.fillStyle = FW.hi + (0.35 + 0.25 * Math.sin(t * 0.12 + x * 0.6)).toFixed(2) + ')'; ctx.fillRect(ccx + x, top, 1, 1); ctx.fillStyle = FW.mid + '0.3)'; ctx.fillRect(ccx + x, top + 1, 1, 2); }
      for (let i = -4; i <= 4; i++) { const ph = (t * 0.035 + hash(i, 3)) % 1, y0 = sp.y + 42 + ph * 8, x0 = ccx + i * 4.6 * (1 - ph * 0.5); ctx.fillStyle = FW.mid + (0.55 * (1 - ph)).toFixed(2) + ')'; ctx.fillRect(Math.round(x0), Math.round(y0), 1, 2); }
      ctx.restore(); }
    const half = k => w / 2 + grow * Math.pow(k, 0.8) / 2;
    for (let y = 0; y < hgt; y++) { const k = y / hgt, turb = 1 + 2.2 * Math.max(0, (y - (hgt - 18)) / 18), wv = Math.sin(y * 0.045 + seed + t * 0.02) * 0.9, n1 = (Math.sin((y - t * 2.3) * 0.37 + seed) * 0.8 + Math.sin((y - t * 3.4) * 0.91 + seed * 2) * 0.5) * turb, n2 = (Math.sin((y - t * 2.7) * 0.33 + seed * 3) * 0.8 + Math.sin((y - t * 3.9) * 0.83) * 0.5) * turb;
      const m = Math.min(1, y / 26), ez = 1 - (1 - m) * (1 - m), hk = big ? 13.5 + (half(k) - 13.5) * ez : half(k), l = Math.round(cx - hk - wv * 1.3 + n1), r = Math.round(cx + hk + wv * 1.3 + n2), yy = G.outlet.y + y; if (r <= l) continue;
      ctx.fillStyle = FW.dark + (0.70 - 0.08 * k).toFixed(2) + ')'; ctx.fillRect(l, yy, r - l, 1);                                        // continuous darker translucent body
      const mix = 0.22 + 0.16 * Math.sin((y - t * 2.2) * 0.13 + seed); if (r - l > 7) { ctx.fillStyle = FW.mid + mix.toFixed(2) + ')'; ctx.fillRect(l + 2, yy, r - l - 5, 1); }
      if (((y + Math.floor(t * 0.5) * 0 + Math.round(seed)) % 5) !== 0 || n1 > 0) { ctx.fillStyle = FW.hi + (0.55 + 0.2 * Math.sin(y * 0.5 + t * 0.2)).toFixed(2) + ')'; ctx.fillRect(l, yy, 1, 1); }       // lit left edge, broken
      ctx.fillStyle = 'rgba(14,52,56,0.85)'; ctx.fillRect(r - 1, yy, 1, 1); if (n2 > 0.6) ctx.fillRect(r, yy, 1, 1);                                 // shaded right edge, irregular
      if (y < 20) { ctx.fillStyle = FW.hi + ((big ? 0.16 : 0.38) * (1 - y / 20)).toFixed(2) + ')'; ctx.fillRect(l + 1, yy, Math.max(1, r - l - 2), 1); } }                          // brighter right at the outlet
    if (big) for (let y = 0; y < 3; y++) { ctx.fillStyle = FW.hi + (0.45 - y * 0.12).toFixed(2) + ')'; ctx.fillRect(Math.round(cx - 12 + Math.sin(t * 0.1 + y) + y), G.outlet.y + y, 24 - 2 * y, 1); }       // water rolling over the lip
    // streaks: each falls on its own accelerating curve (slow at the mouth, fast near the surface), with its own width, length, speed and phase: no belt, no uniform dots
    const ns = big ? 12 : 6;
    for (let i = 0; i < ns; i++) { const rate = 0.011 + hash(i, f.x + 2) * 0.016, ph = hash(i, f.x + 9), p0 = (t * rate + ph) % 1, yc = hgt * Math.pow(p0, 1.55), len = Math.round((3 + hash(i, 5) * 7) * (0.6 + p0 * 1.6)), sw = (i % 4 === 0 ? 2 : 1), kk = yc / hgt, off = (hash(i, 11) - 0.5) * 0.8;
      const xx = Math.round(cx + off * 2 * half(kk) - sw / 2), top = Math.max(0, Math.round(yc - len)), bot = Math.min(hgt, Math.round(yc)); if (bot <= top) continue;
      const kind = i % 3; ctx.fillStyle = kind === 0 ? FW.hi + '0.72)' : kind === 1 ? FW.mid + '0.62)' : 'rgba(12,46,50,0.55)'; ctx.fillRect(xx, G.outlet.y + top, sw, bot - top); if (kind === 0) { ctx.fillStyle = 'rgba(224,244,236,0.55)'; ctx.fillRect(xx, G.outlet.y + bot - 2, sw, 2); } }
    // the pipe's rim covers the first rows of the stream, so the water leaves the INSIDE of the mouth and never overlaps the exterior metal
    if (sp && sp.s === 'outlet_fall') { ctx.save(); ctx.beginPath(); ctx.rect(f.x - 4, G.outlet.y - 14, w + 8, 17); ctx.clip(); sprT(ctx, sp.s, sp.x, sp.y, 0.15, sp.flip); ctx.restore(); }
  };
  R.drainFallImpact = function (ctx, lv, f, t) {
    const G = S.fallGeom(lv, f), sy = G.surface, cx = G.emit.x, V = G.vol, w = f.w;
    // turbulent foam: small flecks that are born at the impact and drift outwards along the surface while fading (never a standing white block)
    for (let i = 0; i < Math.round(10 * V); i++) { const ph = ((t * 0.012 + hash(i, f.x) * 3) % 1), dir = i % 2 ? 1 : -1, x = cx + dir * (hash(i, 3) * w * 0.5 + ph * (14 + 20 * V) * (0.5 + hash(i, 6))), y = sy - 1 + (i % 2) - (ph < 0.15 ? 1 : 0); ctx.fillStyle = `rgba(214,238,228,${(0.75 * (1 - ph) * (1 - ph)).toFixed(2)})`; ctx.fillRect(Math.round(x), y, 2 + (i % 3 === 0 ? 1 : 0), 1 + (i % 4 === 0 ? 1 : 0)); }
    // splash: ballistic droplets thrown up from the surface that fall back to it under gravity
    for (let i = 0; i < Math.round(7 * V); i++) { const T = 22 + (i % 5) * 6, tau = (t + i * 7) % T, vy = -(1.0 + hash(i, f.x + 1) * 0.9) * Math.sqrt(V), vx = (hash(i, f.x + 2) - 0.5) * 1.0 * V, g = 0.085, y = sy + vy * tau + 0.5 * g * tau * tau; if (y > sy) continue; ctx.fillStyle = tau < 3 ? 'rgba(236,250,244,0.9)' : 'rgba(190,228,216,0.8)'; ctx.fillRect(Math.round(cx + vx * tau), Math.round(y), 1 + (V > 1 && i % 2 ? 1 : 0), 1); }
    // ripples: expanding thin ellipses on the surface plane, centred on the ripple origin
    for (let k = 0; k < 3; k++) { const ph = ((t * 0.5 + k * 19) % 56) / 56, rx = w / 2 + 3 + ph * (14 + 22 * V); ctx.strokeStyle = `rgba(176,222,208,${(0.55 * (1 - ph)).toFixed(2)})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(G.ripple.x, G.ripple.y + 1, rx, 1.4 + ph * 1.6, 0, 0, Math.PI * 2); ctx.stroke(); }
    // bubbles rising from the plunge zone
    for (let i = 0; i < Math.round(5 * V); i++) { const ph = ((t * 0.02 + hash(i, f.x + 4)) % 1), bx = cx + (hash(i, 8) - 0.5) * (w + 8) + Math.sin(ph * 9 + i) * 2, by = sy + 18 - ph * 17; ctx.fillStyle = `rgba(170,215,205,${(0.55 * Math.min(1, ph * 4) * (1 - ph * 0.5)).toFixed(2)})`; ctx.fillRect(Math.round(bx), Math.round(by), 1, 1); if (i % 3 === 0) ctx.fillRect(Math.round(bx) + 1, Math.round(by) - 1, 1, 1); }
    // mist: only for the large culvert, a few soft drifting puffs
    if (V > 1) for (let i = 0; i < 5; i++) { const ph = ((t * 0.008 + i * 0.2) % 1); glow(ctx, cx + Math.sin(i * 2.3 + t * 0.015) * 14, sy - 5 - ph * 26, 14 + ph * 10, 3 + ph * 4, '190,220,214', 0.12 * (1 - ph)); }
  };
  R.drainFallDebug = function (ctx, lv, f, t) {
    const G = S.fallGeom(lv, f), pt = (x, y, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x) - 3, Math.round(y), 7, 1); ctx.fillRect(Math.round(x), Math.round(y) - 3, 1, 7); };
    ctx.fillStyle = 'rgba(255,255,0,0.55)'; ctx.fillRect(Math.round(G.outlet.x), G.outlet.y, 1, G.surface - G.outlet.y); ctx.fillStyle = 'rgba(0,255,255,0.8)'; ctx.fillRect(Math.round(G.outlet.x) - 30, G.surface, 60, 1);
    ctx.fillStyle = 'rgba(255,120,0,0.8)'; ctx.fillRect(Math.round(G.outlet.x) - 20, G.bottom, 40, 1); pt(G.outlet.x, G.outlet.y, '#ff3030'); pt(G.emit.x, G.emit.y, '#ff40ff'); pt(G.ripple.x + 6, G.ripple.y, '#40ff40');
    R.text(ctx, f.id + ' outlet y' + G.outlet.y, G.outlet.x + 6, G.outlet.y - 8, '#ff8080', { shadow: true }); R.text(ctx, 'end/emit/ripple y' + G.surface, G.outlet.x + 8, G.surface - 12, '#ff90ff', { shadow: true }); R.text(ctx, 'bottom y' + G.bottom, G.outlet.x + 8, G.bottom - 9, '#ffb060', { shadow: true });
  };
  // basin glow: soft teal light cast by the water onto the wall above it, slowly shimmering
  R.drainBasinGlow = function (ctx, lv, b, w, t, cx) {
    const x0 = Math.max(w.x0, cx - 4), x1 = Math.min(w.x1, cx + K.W + 4); for (let x = Math.floor(x0 / 8) * 8; x < x1; x += 8) { const sh = 0.5 + 0.5 * Math.sin(t * 0.03 + x * 0.05); for (let i = 0; i < 4; i++) { ctx.fillStyle = `rgba(70,190,170,${((0.030 + 0.020 * sh) * (4 - i) / 4).toFixed(3)})`; ctx.fillRect(x, b.surface - 12 - i * 14, 8, 14); } }
  };
  // filtration bank (the animated half): media bubbling in the sight windows, status lights
  R.drainFilters = function (ctx, lv, t, vis) {
    (lv.filters || []).forEach((f, i) => { if (!vis(f.x, f.w)) return; const wx = f.x + 10, wy = f.y + 20, ww = f.w - 20, wh = 36;
      ctx.fillStyle = '#071a1a'; ctx.fillRect(wx, wy, ww, wh); const lvl = wy + 8 + Math.round(Math.sin(t * 0.03 + i * 2) * 2); ctx.fillStyle = 'rgba(46,160,140,0.55)'; ctx.fillRect(wx, lvl, ww, wy + wh - lvl); ctx.fillStyle = 'rgba(150,230,210,0.7)'; ctx.fillRect(wx, lvl, ww, 1);
      for (let k = 0; k < 7; k++) { const ph = ((t * (0.6 + (k % 3) * 0.2) + k * 13 + i * 7) % 40) / 40, bx = wx + 3 + ((k * 7 + i * 3) % (ww - 6)), by = wy + wh - ph * (wh - 8); ctx.fillStyle = `rgba(210,245,235,${(0.6 * (1 - ph * 0.7)).toFixed(2)})`; ctx.fillRect(bx, Math.round(by), 1 + (k % 2), 1 + (k % 2)); }
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(wx, wy, ww, 2); ctx.fillStyle = 'rgba(190,240,230,0.18)'; ctx.fillRect(wx + 2, wy + 3, 2, wh - 6);
      const on = (t + i * 40) % 120 < 90; ctx.fillStyle = on ? '#6fd89a' : '#245a38'; ctx.fillRect(f.x + f.w - 10, f.y + 8, 3, 3); ctx.fillStyle = Math.floor(t / 45 + i) % 2 ? '#e0a030' : '#5a3a10'; ctx.fillRect(f.x + f.w - 15, f.y + 8, 3, 3); glow(ctx, f.x + f.w / 2, wy + wh / 2, f.w * 0.9, 26, '70,200,180', 0.05 + 0.02 * Math.sin(t * 0.06 + i)); });
  };
  // steam vent: floor grate that warns (amber, hissing, short puffs) before it bursts (dense column), then cools. y comes from the vent's own floor.
  R.drainVent = function (ctx, v, t, pass) {
    const st = B.drainSteamState(v, t), y = v.y; if (pass === 'back') {
      spr(ctx, 'grate_a', v.x - 19, y); const hot = st.s === 'warn' || st.s === 'burst'; ctx.fillStyle = '#17120c'; ctx.fillRect(v.x - 22, y - 2, 44, 2); for (let i = 0; i < 44; i += 8) { ctx.fillStyle = (i / 8) % 2 ? '#c89a28' : '#17120c'; ctx.fillRect(v.x - 22 + i, y - 2, 4, 2); }
      if (hot) { const fl = st.s === 'burst' ? 1 : (Math.floor(t / 4) % 2 ? 1 : 0.4); ctx.fillStyle = `rgba(255,${st.s === 'burst' ? 200 : 150},60,${(0.5 * fl).toFixed(2)})`; ctx.fillRect(v.x - 14, y + 1, 28, 3); glow(ctx, v.x, y - 4, 20, 10, '255,160,60', 0.3 * fl); } return; }
    const puffs = st.s === 'burst' ? 20 : st.s === 'warn' ? 4 + Math.floor(st.k * 8) : st.s === 'cool' ? Math.round(8 * (1 - st.k)) : (st.p % 24 < 12 ? 2 : 0), H = st.s === 'burst' ? STEAM_H : st.s === 'warn' ? 12 + st.k * 12 : st.s === 'cool' ? 24 * (1 - st.k) + 6 : 9;
    for (let i = 0; i < puffs; i++) { const f = ((t * (st.s === 'burst' ? 0.05 : 0.025) + i / Math.max(1, puffs) + hash(i, v.x) * 0.2) % 1), py = y - 2 - f * H, sz = (st.s === 'burst' ? 6 : 3) + f * (st.s === 'burst' ? 9 : 5), x = v.x + Math.sin(f * 7 + i * 2.1 + t * 0.03) * (2 + f * (st.s === 'burst' ? 8 : 4)), a = (st.s === 'burst' ? 0.55 : 0.3) * (1 - f * 0.75);
      ctx.fillStyle = `rgba(230,244,238,${a.toFixed(2)})`; ctx.fillRect(Math.round(x - sz / 2), Math.round(py - sz / 2), Math.round(sz), Math.round(sz * 0.8)); }
    if (st.s === 'burst') { ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fillRect(v.x - 4, y - STEAM_H + 8, 8, STEAM_H - 8); }
  };
  // local lighting: lamp pools, emergency beacons, console glow, extraction guidance. Each light is a small local pool, there is no full-screen tint.
  R.drainLights = function (ctx, lv, t, vis) {
    lv.props.forEach((p, i) => { const r = N()[p.s]; if (!vis(p.x - 30, r[2] + 60)) return; const y = S.propY(lv, p, N()), x = p.x + r[2] / 2, yc = y + r[3] / 2;
      if (p.s === 'lamp_red') { const fl = 0.30 + 0.12 * Math.sin(t * 0.1 + i * 2) + (((t + i * 53) % 211) < 4 ? -0.2 : 0); glow(ctx, x, yc, 50, 38, '255,50,36', Math.max(0, fl), true); glow(ctx, x, yc, 12, 10, '255,140,110', Math.max(0, fl) * 0.8, true); }
      else if (p.s.indexOf('lamp_amber') === 0 || p.s === 'lamp_cage') { const fl = 1 + 0.07 * Math.sin(t * 0.06 + i) + 0.03 * Math.sin(t * 0.23 + i * 3); glow(ctx, x, yc + 2, 74, 62, '255,150,50', 0.30 * fl, true); glow(ctx, x, yc + 1, 30, 26, '255,200,110', 0.34 * fl, true); glow(ctx, x, yc, 11, 10, '255,236,170', 0.5 * fl, true); }
      else if (p.s === 'lamp_strip') glow(ctx, x, y + 14, 62, 30, '255,190,90', 0.30, true);
      else if (p.s === 'console') { const on = (t + i * 17) % 90 < 70; glow(ctx, x, y + 14, 18, 12, p.terminal ? '120,255,170' : '110,230,150', on ? 0.11 : 0.05); } });
    lv.beacons.forEach(b => { if (!vis(b.x - 150, 300)) return; const a = t * 0.045, pulse = 0.5 + 0.5 * Math.sin(t * 0.045); flange(ctx, b.x, S.room(lv, b.x).ceil - 1); for (let yy = S.room(lv, b.x).ceil - 2; yy < b.y - 4; yy += 36) spr(ctx, 'chain_a', b.x - 3, yy); spr(ctx, 'lamp_red', b.x - 9, b.y - 4); for (const dir of [0, Math.PI]) { const an = a + dir; ctx.fillStyle = `rgba(255,50,30,${(0.08 + 0.06 * Math.max(0, Math.cos(an))).toFixed(3)})`; ctx.beginPath(); ctx.moveTo(b.x, b.y + 6); ctx.lineTo(b.x + Math.cos(an) * 100, b.y + 6 + Math.sin(an) * 40 - 26); ctx.lineTo(b.x + Math.cos(an) * 100, b.y + 6 + Math.sin(an) * 40 + 34); ctx.closePath(); ctx.fill(); } glow(ctx, b.x, b.y + 10, 16, 12, '255,60,40', 0.14 + 0.12 * pulse); });
    lv.extract.forEach(e => { const p = lv.props.find(q => q.id === e.id); if (!p || !vis(p.x - 60, 200)) return; const r = N()[p.s], x = p.x + r[2] / 2, fy = gy(lv, x), y = fy - r[3];
      ctx.globalAlpha = 0.9; spr(ctx, p.s, p.x, y); ctx.globalAlpha = 1;
      for (let k = 0; k < 3; k++) { const a = 0.3 + 0.55 * Math.max(0, Math.sin(t * 0.09 - k * 0.9)); ctx.fillStyle = `rgba(110,240,160,${a.toFixed(2)})`; const cxk = x - 54 - k * 11; ctx.fillRect(cxk, fy - 5, 2, 2); ctx.fillRect(cxk + 2, fy - 3, 2, 2); ctx.fillRect(cxk, fy - 1, 2, 1); ctx.fillRect(cxk + 2, fy - 7, 2, 2); }
      ctx.fillStyle = '#06140c'; ctx.fillRect(x - 17, y - 14, 34, 11); ctx.fillStyle = '#3ad87a'; ctx.fillRect(x - 17, y - 14, 34, 1); ctx.fillRect(x - 17, y - 4, 34, 1); R.text(ctx, 'EXIT', x, y - 12, '#8cffb4', { align: 'center' }); glow(ctx, x, y + 24, 34, 30, '90,240,150', 0.07 + 0.04 * Math.sin(t * 0.08)); });
  };

  // ------------------------------------------------------------------ hazards (engine side): contaminated water (read from the basin), timed steam vents. They hurt, they never knock the specimen out.
  B.Hunt.prototype.stepHazards = function () {
    const h = this, lv = h.lv, f = h.f, t = h.frame, D = h.dr = h.dr || { ripples: [], inWater: false, hurtT: 0, steamWarn: false, enter: -999, waterK: 0 }; if (h.ko || f.state === 'ko') { D.inWater = false; D.tag = null; return; }
    D.ripples = D.ripples.filter(r => ++r.t < 26); D.sx = Math.round(f.x - h.cam.ix); D.sy = Math.round(f.y - 20 - h.cam.iy);
    (lv.drips || []).forEach((d, i) => { if ((t + i * 37) % (70 + (i % 5) * 17) === 0 && Math.abs(d.x - h.cam.ix - 240) < 300) { const fy = h.floorAt({ x: d.x, y: d.y }), wt = S.waterAt(lv, d.x), onWater = !!wt && fy >= wt.surface - 1, land = onWater ? wt.surface : fy, dist = land - d.y, life = Math.max(6, Math.round(Math.sqrt(2 * dist / 0.2))); h.particles.push({ x: d.x, y: d.y + 2, vx: 0, vy: 0.4, life, col: '#9fe6cf', s: 1 }); D.pend = D.pend || []; D.pend.push({ at: t + life, x: d.x, y: land, water: onWater, snd: Math.abs(d.x - f.x) < 220 }); } });
    if (D.pend) D.pend = D.pend.filter(q => { if (t < q.at) return true; if (q.water) D.ripples.push({ x: q.x, y: q.y - 1, t: 0 }); if (q.snd && Math.random() < 0.5) h.sfx('drip'); return false; });
    // water: wading = standing on the ground below the basin surface; that is exactly where the water is drawn
    const z = S.waterAt(lv, f.x), low = z && f.y > z.surface + 5 && !h.climb, was = D.inWater; D.inWater = !!low;
    D.waterK = Math.max(0, Math.min(1, (D.waterK || 0) + (D.inWater ? 0.1 : -0.08)));
    if (D.inWater) { if (!was) { h.sfx('splash'); D.ripples.push({ x: f.x, y: z.surface, t: 0 }); h.burst(f.x, z.surface - 2, f.vx >= 0 ? 1 : -1, 9, 'rgba(196,232,222,0.85)', 1); if (t - D.enter > 90) h.pop(f, 'CONTAMINATED', '#7be0a0'); D.enter = t; D.hurtT = WATER_EVERY - 8; }
      if (t % 9 === 0 && Math.abs(f.vx) > 0.3) D.ripples.push({ x: f.x - f.facing * 6, y: z.surface, t: 8 });
      if (++D.hurtT >= WATER_EVERY) { D.hurtT = 0; if (f.hp > 1) { f.hp = Math.max(1, f.hp - WATER_DMG); h.pop({ x: f.x, y: f.y }, '-' + WATER_DMG, '#7be0a0'); h.sfx('toxTick'); } } }
    // compact hazard tag, top right (never in the centre of the fight)
    D.tag = D.inWater ? 'CONTAMINATED' : null; D.tagCol = '#8cffb0';
    // steam: the warn phase is the telegraph, the burst only hurts inside the column
    D.steamWarn = false;
    (lv.hazards || []).forEach(v => { if (v.kind !== 'steam') return; const st = B.drainSteamState(v, t), near = Math.abs(v.x - f.x) < 260;
      if (st.s === 'warn' && Math.abs(v.x - f.x) < 150) D.steamWarn = true;
      if (st.p === 160 && near) h.sfx('steamWarn'); if (st.p === 220 && near) { h.sfx('steamBurst'); if (Math.abs(v.x - f.x) < 140) h.shake(1); }
      if (st.s === 'burst' && Math.abs(f.x - v.x) < STEAM_HW && f.y > v.y - STEAM_H && f.y <= v.y + 1 && f.invuln <= 0 && f.state !== 'ko') {
        const dir = f.x >= v.x ? 1 : -1; h.climb = null; f.hp = Math.max(1, f.hp - STEAM_DMG); f.state = 'hit'; f.stun = 14; f.setAnim('hit'); f.vx = dir * 2.2; f.flash = 3; f.moveId = null; f.invuln = B.HUNT_CFG.invulnAfterHit; h.hitstop = 3; h.shake(2);
        h.pop(f, '-' + STEAM_DMG + ' SCALDED', '#ff9a30'); h.sfx('hit'); h.burst(f.x, f.y - 16, dir, 6, 'rgba(240,248,244,0.8)', 1); } });
  };
})();
