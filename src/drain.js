/* Sector 02 - Drainage Works: renderer, hazards and effects for data/drain_level.js (Phase 6A: environment only).
   The Hunt engine (src/hunt.js) is unchanged in behaviour: this file adds R.drainScene (picked by level.renderer === 'drain'), the loader for the drain art, and
   Hunt.prototype.stepHazards (contaminated water and timed steam vents). Everything on the gameplay plane scrolls at 1.00; far/mid/fg are painted strips. */
(function () {
  const B = window.BTK, K = B.K, R = B.Render, G = 236;
  B.drainSteamState = function (v, t) { const p = (t + v.phase) % 320; return p < 160 ? { s: 'idle', k: p / 160, p } : p < 220 ? { s: 'warn', k: (p - 160) / 60, p } : p < 270 ? { s: 'burst', k: (p - 220) / 50, p } : { s: 'cool', k: (p - 270) / 50, p }; };
  const STEAM_H = 66, STEAM_HW = 15, WATER_DMG = 3, WATER_EVERY = 30, STEAM_DMG = 6;
  // ------------------------------------------------------------------ art
  R.loadDrain = async function () {
    if (R.dr) return R.dr; const load = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('missing ' + src)); i.src = src + '?v=' + B.VERSION; });
    const [atlas, deep, mid, fg] = await Promise.all(['atlas', 'layer_deep', 'layer_mid', 'layer_fg'].map(n => load('assets/drain/' + n + '.png')));
    return (R.dr = { atlas, deep, mid, fg, cache: {}, ol: {} });
  };
  const N = () => B.drainAtlas.names;
  const spr = (ctx, n, x, y, flip) => { const r = N()[n]; if (!r) return; const a = R.dr.atlas; if (flip) { ctx.save(); ctx.translate(x + r[2], y); ctx.scale(-1, 1); ctx.drawImage(a, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]); ctx.restore(); } else ctx.drawImage(a, r[0], r[1], r[2], r[3], x, y, r[2], r[3]); };
  const part = (ctx, n, sx, sy, sw, sh, x, y, w, h) => { const r = N()[n]; ctx.drawImage(R.dr.atlas, r[0] + sx, r[1] + sy, sw, sh, x, y, w, h); };
  /** vertical stretch: the first `cap` rows and last `base` rows keep their size, the middle repeats (columns, pipes, posts) */
  const stretchV = (ctx, n, x, y0, y1, cap, base) => { const r = N()[n], h = y1 - y0; if (h <= cap + base) { part(ctx, n, 0, 0, r[2], r[3], x, y0, r[2], h); return; } part(ctx, n, 0, 0, r[2], cap, x, y0, r[2], cap); part(ctx, n, 0, r[3] - base, r[2], base, x, y1 - base, r[2], base); const mid = Math.max(2, Math.floor((r[3] - cap - base) / 2)); part(ctx, n, 0, cap + 2, r[2], mid, x, y0 + cap, r[2], h - cap - base); };
  const tileH = (ctx, n, x0, x1, y) => { const r = N()[n]; for (let x = x0; x < x1; x += r[2]) { const w = Math.min(r[2], x1 - x); part(ctx, n, 0, 0, w, r[3], x, y, w, r[3]); } };
  const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >> 13)) * 1274126177; return ((h ^ (h >> 16)) >>> 0) / 4294967295; };
  const cvs = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); const g = c.getContext('2d'); g.imageSmoothingEnabled = false; return [c, g]; };
  const outlined = (n, col) => { const k = n + col; if (R.dr.ol[k]) return R.dr.ol[k]; const r = N()[n], [c, g] = cvs(r[2] + 4, r[3] + 4); [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1]].forEach(([dx, dy]) => g.drawImage(R.dr.atlas, r[0], r[1], r[2], r[3], 2 + dx, 2 + dy, r[2], r[3])); g.globalCompositeOperation = 'source-in'; g.fillStyle = col; g.fillRect(0, 0, c.width, c.height); return (R.dr.ol[k] = c); };
  const glow = (ctx, x, y, rx, ry, rgb, a) => { for (let i = 3; i >= 1; i--) { ctx.fillStyle = `rgba(${rgb},${(a / 3).toFixed(3)})`; ctx.fillRect(Math.round(x - rx * i / 3), Math.round(y - ry * i / 3), Math.round(rx * 2 * i / 3), Math.round(ry * 2 * i / 3)); } };
  const strip = (ctx, im, f, cam, yOff, fy) => { const W = im.width, px = Math.round(cam.x * f), ox = -(((px % W) + W) % W), oy = Math.round(-cam.y * (fy != null ? fy : f)) + (yOff || 0); for (let x = ox; x < K.W; x += W) ctx.drawImage(im, x, oy); };
  const bricks = (g, x0, y0, w, h, seed) => { const names = ['wall_brick', 'wall_moss', 'wall_crack', 'wall_brick', 'wall_panel']; for (let row = 0, y = y0 + h; y > y0 - 64; row++, y -= 64) for (let x = x0, i = 0; x < x0 + w; i++) { const n = names[Math.floor(hash(seed + i * 7, row) * (row === 0 ? 4 : 4.99))], r = N()[n]; g.drawImage(R.dr.atlas, r[0], r[1], r[2], Math.min(64, r[3]), x, y - 64, r[2], Math.min(64, r[3])); x += r[2]; } };
  const platOf = (lv, id) => lv.platforms.find(p => p.id === id);
  const roomAt = (lv, x) => lv.rooms.find(r => x >= r.x0 && x < r.x1) || lv.rooms[lv.rooms.length - 1];

  // ------------------------------------------------------------------ cached architecture: back walls with openings, ceilings with vaults
  function wallCanvas(lv, i) {
    const c = R.dr.cache['w' + i]; if (c) return c; const w = lv.walls[i], W = w.x1 - w.x0, H = G - w.top, [cv, g] = cvs(W, H); bricks(g, 0, 0, W, H, i * 31);
    g.fillStyle = 'rgba(5,12,12,0.34)'; g.fillRect(0, 0, W, H);
    (lv.openings || []).forEach(o => { if (o.x0 < w.x0 || o.x1 > w.x1) return; const x = o.x0 - w.x0, y = o.y0 - w.top, ow = o.x1 - o.x0, oh = o.y1 - o.y0, rx = ow / 2, ry = o.arch ? Math.min(rx, 44) : 0;
      const path = () => { g.beginPath(); if (o.arch) { g.moveTo(x, y + oh); g.lineTo(x, y + ry); g.ellipse(x + rx, y + ry, rx, ry, 0, Math.PI, 0); g.lineTo(x + ow, y + oh); g.closePath(); } else g.rect(x, y, ow, oh); };
      g.globalCompositeOperation = 'destination-out'; path(); g.fillStyle = '#000'; g.fill(); g.globalCompositeOperation = 'source-over';
      g.lineWidth = 3; g.strokeStyle = '#6f6a52'; path(); g.stroke(); g.lineWidth = 1; g.strokeStyle = '#15201c'; g.beginPath(); if (o.arch) { g.ellipse(x + rx, y + ry, rx - 2, ry - 2, 0, Math.PI, 0); } else g.rect(x + 2, y + 2, ow - 4, oh - 4); g.stroke(); if (!o.arch) { g.fillStyle = '#6f6a52'; g.fillRect(x, y + oh - 1, ow, 4); } });
    return (R.dr.cache['w' + i] = cv);
  }
  function ceilCanvas(lv, i) {
    const c = R.dr.cache['c' + i]; if (c) return c; const r = lv.rooms[i], W = r.x1 - r.x0, top = -80, bottom = r.kind === 'vault' ? r.spring : r.ceil + 12, H = bottom - top, [cv, g] = cvs(W, H);
    g.save(); g.fillStyle = '#10181a'; g.fillRect(0, 0, W, H); bricks(g, 0, 0, W, r.kind === 'vault' ? H : r.ceil - top, i * 17 + 3); g.fillStyle = 'rgba(4,9,10,0.5)'; g.fillRect(0, 0, W, H);
    if (r.kind === 'vault') {
      const cols = lv.columns.filter(x => x >= r.x0 && x <= r.x1); for (let k = 0; k + 1 < cols.length; k++) { const a = cols[k] - r.x0, b = cols[k + 1] - r.x0, rx = (b - a) / 2 - 14, ry = r.spring - r.ceil, cx = (a + b) / 2, cy = r.spring - top;
        g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, Math.PI, 0); g.lineTo(cx + rx, H + 2); g.lineTo(cx - rx, H + 2); g.closePath(); g.fillStyle = '#000'; g.fill(); g.globalCompositeOperation = 'source-over';
        g.lineWidth = 4; g.strokeStyle = '#5d594a'; g.beginPath(); g.ellipse(cx, cy, rx + 1, ry + 1, 0, Math.PI, 0); g.stroke(); g.lineWidth = 1; g.strokeStyle = '#8d8768'; g.beginPath(); g.ellipse(cx, cy, rx + 3, ry + 3, 0, Math.PI, 0); g.stroke();
        for (let a2 = 0.12; a2 < 1; a2 += 0.11) { const ang = Math.PI + a2 * Math.PI, px = cx + Math.cos(ang) * (rx + 1), py = cy + Math.sin(ang) * (ry + 1), qx = cx + Math.cos(ang) * (rx + 4), qy = cy + Math.sin(ang) * (ry + 4); g.strokeStyle = '#1c231f'; g.beginPath(); g.moveTo(px, py); g.lineTo(qx, qy); g.stroke(); } }
    } else {
      g.fillStyle = '#0a1012'; g.fillRect(0, r.ceil - top - 3, W, 3); g.fillStyle = '#4b4a3d'; g.fillRect(0, r.ceil - top - 4, W, 1);
      for (let x = 24; x < W; x += 120) { g.fillStyle = '#1a2224'; g.fillRect(x, r.ceil - top, 10, 8); g.fillStyle = '#4b4a3d'; g.fillRect(x, r.ceil - top, 10, 1); g.fillStyle = '#05090a'; g.fillRect(x, r.ceil - top + 8, 10, 2); } }
    g.restore(); return (R.dr.cache['c' + i] = cv);
  }

  // ------------------------------------------------------------------ the scene
  R.drainScene = function (ctx, h, t, o) {
    o = o || {}; const lv = h.lv, cam = h.cam, cx = cam.ix, cy = cam.iy, P = lv.parallax, D = R.dr, vis = (x, w) => x + w >= cx - 6 && x <= cx + K.W + 6, L = R.hunt.layers;
    ctx.fillStyle = '#071311'; ctx.fillRect(0, 0, K.W, K.H);
    if (L[0]) { strip(ctx, D.deep, P.far, cam, 0); ctx.fillStyle = 'rgba(4,14,14,0.30)'; ctx.fillRect(0, 0, K.W, K.H); }
    if (L[1]) { strip(ctx, D.mid, P.mid, cam, 0); }
    if (!L[3]) { if (L[4]) strip(ctx, D.fg, P.fg, cam, 0); return; }
    const dr = h.dr || { ripples: [] };
    ctx.save(); ctx.translate(-cx, -cy);
    // --- ceilings and back walls (arches / openings cut through, so the painted halls scroll behind them)
    lv.rooms.forEach((r, i) => { if (!vis(r.x0, r.x1 - r.x0)) return; const c = ceilCanvas(lv, i); ctx.drawImage(c, r.x0, -80); });
    lv.walls.forEach((w, i) => { if (!vis(w.x0, w.x1 - w.x0)) return; ctx.drawImage(wallCanvas(lv, i), w.x0, w.top); });
    // reservoir / canal glow seen through the openings is the painted layer; give the filtration basins an animated surface behind their windows
    lv.openings.forEach(op => { if (op.basin && vis(op.x0, op.x1 - op.x0)) { ctx.fillStyle = 'rgba(2,14,12,0.7)'; ctx.fillRect(op.x0 + 3, op.y0 + 6, op.x1 - op.x0 - 6, op.y1 - op.y0 - 6); for (let y = op.y0 + 16; y < op.y1; y += 12) { ctx.fillStyle = 'rgba(120,200,170,0.10)'; ctx.fillRect(op.x0 + 3, y, op.x1 - op.x0 - 6, 1); } ctx.fillStyle = '#4b4a3d'; ctx.fillRect(op.x0 + 2, op.y1 - 6, op.x1 - op.x0 - 4, 3); } });
    lv.openings.forEach(op => { if (op.x0 >= 2500 && op.x1 <= 3320 && vis(op.x0, op.x1 - op.x0)) { ctx.fillStyle = 'rgba(40,150,120,0.16)'; ctx.fillRect(op.x0 + 2, op.y1 - 20, op.x1 - op.x0 - 4, 18); for (let x = op.x0 + 4; x < op.x1 - 4; x += 6) { ctx.fillStyle = `rgba(150,240,210,${(0.18 + 0.12 * Math.sin(t * 0.07 + x * 0.3)).toFixed(2)})`; ctx.fillRect(x, op.y1 - 20 + Math.round(Math.sin(t * 0.05 + x) * 1), 3, 1); } } });
    // --- structure: pipes, risers, columns, doorways
    lv.pipes.forEach(p => { if (!vis(p.x0, p.x1 - p.x0)) return; tileH(ctx, 'pipe_h', p.x0, p.x1, p.y); ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(p.x0, p.y + 18, p.x1 - p.x0, 2); for (let x = p.x0 + 60; x < p.x1 - 20; x += 130) { ctx.fillStyle = '#2a2218'; ctx.fillRect(x, p.y - 1, 4, 22); ctx.fillStyle = '#7a5f36'; ctx.fillRect(x, p.y - 1, 1, 22); } });
    lv.risers.forEach(q => { if (vis(q.x, 26)) stretchV(ctx, 'pipe_v', q.x, q.y0, q.y1, 10, 10); });
    lv.columns.forEach(x => { if (!vis(x - 20, 40)) return; const r = roomAt(lv, x - 1), y0 = r.kind === 'vault' ? r.spring - 4 : r.ceil; if (r.kind === 'vault' || x === lv.columns[0]) stretchV(ctx, 'column', x - 13, y0, G, 16, 14); });
    lv.doorways.forEach(d => { if (vis(d.x - 50, 100)) R.drainDoor(ctx, lv, d, t); });
    lv.fans.forEach(f => { if (!vis(f.x, 50)) return; ctx.fillStyle = '#04090a'; ctx.fillRect(f.x + 6, f.y + 6, 38, 37); const a = t * 0.22; for (let k = 0; k < 4; k++) { const an = a + k * Math.PI / 2; ctx.strokeStyle = 'rgba(90,110,100,0.9)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(f.x + 25, f.y + 25); ctx.lineTo(f.x + 25 + Math.cos(an) * 16, f.y + 25 + Math.sin(an) * 16); ctx.stroke(); } ctx.lineWidth = 1; spr(ctx, 'grate_round', f.x, f.y); });
    // --- props (back): machines, signs, lamps, chains
    lv.props.forEach(p => { if (p.at !== 'wall' || (p.s !== 'gauge' && p.s !== 'valve')) return; const r = N()[p.s]; if (!vis(p.x, r[2])) return; const run = lv.pipes.filter(q => p.x >= q.x0 && p.x <= q.x1 && q.y + 20 <= p.y).sort((a, b) => b.y - a.y)[0]; if (run) stretchV(ctx, 'pipe_v_small', p.x + Math.round(r[2] / 2) - 10, run.y + 16, p.y + 6, 8, 8); });     // instruments are tapped off the pipe run above them
    lv.props.forEach(p => { const r = N()[p.s]; if (!vis(p.x, r[2])) return; const y = R.drainPropY(lv, p); if (p.at === 'chain') { const rm = roomAt(lv, p.x); for (let yy = rm.ceil - 2; yy < y; yy += 34) spr(ctx, 'chain_a', p.x + Math.floor(r[2] / 2) - 3, yy); }
      if (p.extract) { ctx.globalAlpha = 0.5 + 0.4 * Math.sin(t * 0.09); ctx.drawImage(outlined(p.s, '#7cf0a4'), p.x - 2, y - 2); ctx.globalAlpha = 1; } spr(ctx, p.s, p.x, y); });
    lv.beacons.forEach(b => { if (vis(b.x - 12, 24)) spr(ctx, 'lamp_red', b.x - 9, b.y); });
    lv.ladders.forEach(Ld => { const l = h.ladders.find(q => q.id === Ld.id); if (!l || !vis(l.x - 14, 28)) return; ctx.save(); ctx.beginPath(); ctx.rect(l.x - 12, l.top - 3, 24, l.bottom - l.top + 3); ctx.clip(); for (let y = l.bottom; y > l.top - 84; y -= 84) spr(ctx, 'ladder', l.x - 12, y - 84); ctx.restore(); });
    // --- decks and bridges (with supports), then the floor
    h.platforms.forEach(p => { if (vis(p.x, p.w)) R.drainDeck(ctx, lv, h, p); });
    for (let x = Math.floor(cx / 36) * 36 - 36; x < cx + K.W + 36; x += 36) { if (x < 0 || x >= lv.width) continue; const i = x / 36, v = hash(i, 5), n = v < 0.34 ? 'floor_a' : v < 0.62 ? 'floor_b' : v < 0.8 ? 'floor_c' : v < 0.9 ? 'floor_moss' : 'grate_a'; part(ctx, n, 0, 0, Math.min(36, N()[n][2]), 26, x, G, Math.min(36, N()[n][2]), 26); }
    ctx.fillStyle = '#0a1311'; ctx.fillRect(cx - 4, G + 26, K.W + 8, 90); ctx.fillStyle = 'rgba(255,214,140,0.45)'; ctx.fillRect(cx - 4, G, K.W + 8, 1); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(cx - 4, G - 1, K.W + 8, 1);
    // --- water bodies behind the player, falls, vents
    (lv.hazards || []).forEach(z => { if (z.kind === 'water' && vis(z.x0, z.x1 - z.x0)) R.drainWater(ctx, z, t, cx, 'back'); });
    (lv.falls || []).forEach(f => { if (vis(f.x - 12, f.w + 24)) R.drainFall(ctx, f, t); });
    (dr.ripples || []).forEach(rp => { const k = rp.t / 26; if (k >= 1) return; ctx.fillStyle = `rgba(190,245,225,${(0.5 * (1 - k)).toFixed(2)})`; const rw = Math.round(3 + k * 11); ctx.fillRect(Math.round(rp.x - rw), rp.y, rw * 2, 1); });
    (lv.hazards || []).forEach(z => { if (z.kind === 'steam' && vis(z.x - 30, 60)) R.drainVent(ctx, z, t, 'back'); });
    R.drainLights(ctx, lv, t, vis);
    (o.world || []).forEach(fn => fn(ctx));
    // --- in front of the player: water surface, steam columns, mist
    (lv.hazards || []).forEach(z => { if (z.kind === 'water' && vis(z.x0, z.x1 - z.x0)) R.drainWater(ctx, z, t, cx, 'front'); if (z.kind === 'steam' && vis(z.x - 30, 60)) R.drainVent(ctx, z, t, 'front'); });
    for (let k = 0; k < 9; k++) { const sp = 0.18 + (k % 3) * 0.07, x = (((k * 340 - t * sp * (k % 2 ? 1 : -1)) % (lv.width + 400)) + lv.width + 400) % (lv.width + 400) - 200; if (x + 220 < cx || x - 220 > cx + K.W) continue; const a = 0.035 + 0.015 * Math.sin(t * 0.01 + k); glow(ctx, x, G - 20 - (k % 3) * 9, 200, 22, '170,225,205', a * 3); }
    ctx.restore();
    if (L[4]) { ctx.globalAlpha = 0.6; strip(ctx, D.fg, P.fg, cam, 0, 0.25); ctx.globalAlpha = 1; }          // sparse silhouettes: scroll 1.15 sideways, hardly move vertically so they never cover the walkways
    R.huntMotes(ctx, h);
    // --- screen: soft vignette, contaminated-water warning
    ctx.fillStyle = 'rgba(2,8,8,0.20)'; ctx.fillRect(0, 0, K.W, 6); ctx.fillRect(0, K.H - 8, K.W, 8);
    if (dr.inWater) { const a = 0.10 + 0.06 * Math.sin(t * 0.18); ctx.fillStyle = `rgba(30,180,90,${a.toFixed(3)})`; ctx.fillRect(0, 0, K.W, K.H); ctx.fillStyle = 'rgba(40,200,110,0.18)'; ctx.fillRect(0, 0, K.W, 3); ctx.fillRect(0, K.H - 3, K.W, 3); ctx.fillRect(0, 0, 3, K.H); ctx.fillRect(K.W - 3, 0, 3, K.H);
      if (Math.floor(t / 20) % 2 === 0) { const s = 'CONTAMINATED WATER', w = R.textW(s) + 14; ctx.fillStyle = 'rgba(6,16,10,0.85)'; ctx.fillRect(240 - w / 2, 108, w, 13); ctx.fillStyle = '#5ee08a'; ctx.fillRect(240 - w / 2, 108, w, 1); R.text(ctx, s, 240, 112, '#8cffb0', { align: 'center' }); } }
    if (dr.steamWarn) { const a = 0.08 + 0.05 * Math.sin(t * 0.5); ctx.fillStyle = `rgba(255,150,40,${a.toFixed(3)})`; ctx.fillRect(0, 0, K.W, 3); ctx.fillRect(0, K.H - 3, K.W, 3); }
  };
  R.drainPropY = function (lv, p) {
    const r = N()[p.s], at = p.at || 'floor'; if (at === 'floor') return G - r[3]; if (at === 'wall') return p.y; if (at === 'ceil') return roomAt(lv, p.x).ceil; if (at === 'chain') return roomAt(lv, p.x).ceil + 32;
    if (at.indexOf('deck:') === 0) { const d = platOf(lv, at.slice(5)); return G - d.h - r[3]; } return p.y;
  };
  // doorway: dark opening in the wall, flanking posts, hazard lintel; the final one has a raised floodgate housing
  R.drainDoor = function (ctx, lv, d, t) {
    const x = d.x, top = G - 84, k = d.kind || 'blast'; ctx.fillStyle = 'rgba(3,8,8,0.93)'; ctx.fillRect(x - 28, top, 56, 84); ctx.fillStyle = 'rgba(30,70,60,0.16)'; ctx.fillRect(x - 28, top, 56, 84);
    stretchV(ctx, 'column', x - 42, 30, G, 16, 14); stretchV(ctx, 'column', x + 16, 30, G, 16, 14);
    ctx.fillStyle = '#16201d'; ctx.fillRect(x - 30, top - 14, 60, 14); for (let i = 0; i < 60; i += 10) { ctx.fillStyle = (i / 10) % 2 ? '#d8a82c' : '#1a1612'; ctx.fillRect(x - 30 + i, top - 12, 8, 6); }
    if (k === 'grate') { part(ctx, 'gate_arch', 0, 0, 66, 36, x - 33, top - 22, 66, 36); for (let i = 0; i < 3; i++) spr(ctx, 'chain_a', x - 22 + i * 22, top - 14); ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(x - 28, top + 14, 56, 3); }                       // iron portcullis raised into its arch
    else if (k === 'blast') { for (const s of [-1, 1]) for (let y = 0; y < 84; y += 12) { ctx.fillStyle = (y / 12) % 2 ? '#d8a82c' : '#1a1612'; ctx.fillRect(s < 0 ? x - 28 : x + 25, top + y, 3, 6); } part(ctx, 'door_security', 0, 0, 60, 22, x - 30, top - 8, 60, 22); const fl = 0.5 + 0.5 * Math.sin(t * 0.1); glow(ctx, x - 36, top - 10, 7, 6, '255,60,40', 0.2 + 0.2 * fl); glow(ctx, x + 36, top - 10, 7, 6, '255,60,40', 0.2 + 0.2 * fl); }       // blast door retracted
    else if (k === 'airlock') { part(ctx, 'airlock', 0, 0, 84, 30, x - 42, top - 18, 84, 30); ctx.fillStyle = Math.floor(t / 40) % 2 ? '#6ff0a0' : '#2a6a48'; ctx.fillRect(x - 33, top - 4, 3, 3); ctx.fillRect(x + 30, top - 4, 3, 3); }
    else { part(ctx, 'floodgate', 0, 0, 81, 58, x - 40, top - 52, 81, 58); ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(x - 28, top + 4, 56, 3); const a = 0.4 + 0.4 * Math.sin(t * 0.12); glow(ctx, x, top - 22, 40, 10, '255,70,40', 0.10 * a); }
    if (d.label) { const w = R.textW(d.label) + 10, py = top - 36; ctx.fillStyle = '#071410'; ctx.fillRect(x - w / 2, py, w, 11); ctx.fillStyle = k === 'gate' ? '#e0584a' : '#d8a82c'; ctx.fillRect(x - w / 2, py, w, 1); ctx.fillRect(x - w / 2, py + 10, w, 1); R.text(ctx, d.label, x, py + 2, k === 'gate' ? '#ff9a8a' : '#f0d070', { align: 'center' }); }
  };
  // decks: bridges are stone slabs on arched piers, catwalks are grated plating on steel posts with a railing; broken ends crumble
  R.drainDeck = function (ctx, lv, h, p) {
    const top = p.top, x0 = p.x, x1 = p.x + p.w, base = p.baseY != null ? p.baseY : G, def = platOf(lv, p.id) || {};
    if (def.kind === 'bridge') {
      ctx.fillStyle = 'rgba(2,8,8,0.5)'; ctx.fillRect(x0 - 3, top + 8, p.w + 6, base - top - 4);                                   // dark gap behind the span so it separates from the wall
      ctx.save(); ctx.beginPath(); ctx.rect(x0 - 2, top - 2, p.w + 4, G - top + 6); ctx.clip(); tileH(ctx, 'arch_bridge', x0, x1, top);
      const bot = top + 34; if (G - bot > 2) { for (const px of [x0 + 3, x1 - 21]) { stretchV(ctx, 'wall_edge', px, bot - 2, G + 2, 6, 6); } }
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(x0, top + 2, p.w, 2); ctx.restore();
      ctx.fillStyle = '#6a4c28'; ctx.fillRect(x0 + 4, top - 12, p.w - 8, 1); for (let px = x0 + 4; px <= x1 - 6; px += 22) { ctx.fillStyle = '#2a1c10'; ctx.fillRect(px, top - 12, 2, 12); }       // rusty guard rail
      ctx.fillStyle = '#3d4a40'; ctx.fillRect(x0 - 2, top + 20, 4, 2); ctx.fillRect(x1 - 2, top + 26, 3, 3); ctx.fillRect(x0 - 4, top + 8, 2, 8);               // broken edges: chunks and bent rebar
    } else {
      const sp = base - top - 30; ctx.save(); ctx.beginPath(); ctx.rect(x0 - 2, top - 2, p.w + 4, base - top + 4); ctx.clip();
      if (sp > 4) { for (let px = x0 + 6; px < x1 - 5; px += Math.max(36, Math.min(70, Math.floor(p.w / Math.ceil(p.w / 70)))) ) { ctx.fillStyle = '#2a251c'; ctx.fillRect(px, top + 28, 4, sp + 4); ctx.fillStyle = '#6a5a3c'; ctx.fillRect(px, top + 28, 1, sp + 4); }
        ctx.strokeStyle = 'rgba(90,76,50,0.65)'; ctx.lineWidth = 1; for (let px = x0 + 6; px + 40 < x1 - 5; px += 70) { ctx.beginPath(); ctx.moveTo(px + 2, top + 30); ctx.lineTo(px + 42, base - 2); ctx.moveTo(px + 42, top + 30); ctx.lineTo(px + 2, base - 2); ctx.stroke(); } }
      ctx.restore(); tileH(ctx, 'truss_grate', x0, x1, top);
      if (p.h >= 84 || def.kind === 'catwalk' && p.h >= 56) { ctx.fillStyle = '#7a5a30'; ctx.fillRect(x0, top - 13, p.w, 1); ctx.fillStyle = '#2a1c10'; ctx.fillRect(x0, top - 12, p.w, 1); for (let px = x0; px <= x1 - 2; px += 26) { ctx.fillStyle = '#6a4c28'; ctx.fillRect(px, top - 13, 2, 13); } }
    }
    ctx.fillStyle = 'rgba(255,214,140,0.65)'; ctx.fillRect(p.x0 - 2, top, p.x1 - p.x0 + 4, 1);
  };
  // contaminated water: green-teal body, animated surface, flow streaks, drifting foam; `back` draws behind the player, `front` is the translucent surface over the legs
  R.drainWater = function (ctx, z, t, cx, pass) {
    const x0 = Math.max(z.x0, cx - 4), x1 = Math.min(z.x1, cx + K.W + 4), top = G - 12; if (x1 <= x0) return;
    if (pass === 'back') {
      ctx.fillStyle = 'rgba(5,36,28,0.97)'; ctx.fillRect(x0, top + 3, x1 - x0, 130); ctx.fillStyle = 'rgba(20,110,70,0.5)'; ctx.fillRect(x0, top + 3, x1 - x0, 7); ctx.fillStyle = 'rgba(2,18,16,0.55)'; ctx.fillRect(x0, top + 30, x1 - x0, 100);
      for (let x = Math.floor(x0 / 24) * 24; x < x1; x += 24) { const sh = 0.05 + 0.04 * Math.sin(t * 0.03 + x); ctx.fillStyle = `rgba(150,235,200,${sh.toFixed(3)})`; ctx.fillRect(x + Math.round(Math.sin(t * 0.04 + x) * 3), top + 12, 3, 44); }          // light reflected down into the channel
      for (const ex of [z.x0 - 14, z.x1 - 2]) { if (ex + 16 < x0 || ex > x1) continue; stretchV(ctx, 'wall_edge', ex, top - 8, G + 120, 6, 6); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(ex, top - 8, 16, 130); }          // stone quay walls: the water sits in a channel
      for (let x = Math.floor(x0 / 6) * 6; x < x1; x += 6) { const yy = top + Math.round(Math.sin(t * 0.06 + x * 0.21) * 1.4); ctx.fillStyle = 'rgba(70,190,120,0.9)'; ctx.fillRect(x, yy + 1, 6, 2); }
      for (let k = 0; k < 14; k++) { const sx = z.x0 + ((k * 53 - t * (0.7 + (k % 3) * 0.25)) % (z.x1 - z.x0) + (z.x1 - z.x0)) % (z.x1 - z.x0); if (sx < x0 || sx > x1) continue; ctx.fillStyle = 'rgba(160,240,190,0.55)'; ctx.fillRect(Math.round(sx), top + 6 + (k % 4) * 4, 7 + (k % 3) * 3, 1); }
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x0, G + 14, x1 - x0, 12);
    } else {
      ctx.fillStyle = 'rgba(30,150,95,0.30)'; ctx.fillRect(x0, top + 3, x1 - x0, G - top); ctx.fillStyle = 'rgba(190,255,215,0.55)'; for (let x = Math.floor(x0 / 10) * 10; x < x1; x += 10) { const yy = top + Math.round(Math.sin(t * 0.08 + x * 0.17) * 1.2); if (Math.sin(x * 12.9 + t * 0.04) > 0.1) ctx.fillRect(x, yy, 4, 1); }
      if (z.x0 >= cx - 40 && z.x0 <= cx + K.W) R.drainWarnPost(ctx, z.x0 - 5, t); if (z.x1 >= cx && z.x1 <= cx + K.W + 40) R.drainWarnPost(ctx, z.x1 + 1, t);
    }
  };
  R.drainWarnPost = function (ctx, x, t) { ctx.fillStyle = '#17120c'; ctx.fillRect(x, G - 22, 4, 22); for (let i = 0; i < 22; i += 6) { ctx.fillStyle = (i / 6) % 2 ? '#d8a82c' : '#17120c'; ctx.fillRect(x, G - 22 + i, 4, 3); } if (Math.floor(t / 30) % 2) { ctx.fillStyle = '#ff9a30'; ctx.fillRect(x + 1, G - 25, 2, 2); } };
  // outfall: animated falling water from a mouth, splash and ripples where it lands
  R.drainFall = function (ctx, f, t) {
    const hgt = f.to - f.y; if (hgt <= 0) return; for (let c = 0; c < f.w; c += 3) { const sp = 2.6 + (c % 5) * 0.4, gap = 9 + (c % 4); for (let y = ((t * sp + c * 7) % gap) - gap; y < hgt; y += gap) { const yy = f.y + y; if (yy < f.y) continue; ctx.fillStyle = c % 2 ? 'rgba(120,225,190,0.55)' : 'rgba(190,250,230,0.7)'; ctx.fillRect(f.x + c, yy, 1, Math.min(5, f.to - yy)); } }
    ctx.fillStyle = 'rgba(60,170,130,0.16)'; ctx.fillRect(f.x, f.y, f.w, hgt);
    for (let k = 0; k < 3; k++) { const ph = ((t * 0.7 + k * 13) % 26) / 26; ctx.fillStyle = `rgba(200,250,235,${(0.55 * (1 - ph)).toFixed(2)})`; const rw = Math.round(f.w / 2 + 2 + ph * 12); ctx.fillRect(Math.round(f.x + f.w / 2 - rw), f.to - 1, rw * 2, 1); }
    if (t % 3 === 0) { ctx.fillStyle = 'rgba(220,255,245,0.7)'; ctx.fillRect(f.x + Math.round(Math.random() * f.w), f.to - 3 - Math.round(Math.random() * 5), 1, 1); }
  };
  // steam vent: floor grate that warns (amber, hissing, short puffs) before it bursts (dense column), then cools
  R.drainVent = function (ctx, v, t, pass) {
    const st = B.drainSteamState(v, t); if (pass === 'back') {
      spr(ctx, 'grate_a', v.x - 19, G); const hot = st.s === 'warn' || st.s === 'burst'; ctx.fillStyle = '#17120c'; ctx.fillRect(v.x - 22, G - 2, 44, 2); for (let i = 0; i < 44; i += 8) { ctx.fillStyle = (i / 8) % 2 ? '#d8a82c' : '#17120c'; ctx.fillRect(v.x - 22 + i, G - 2, 4, 2); }
      if (hot) { const fl = st.s === 'burst' ? 1 : (Math.floor(t / 4) % 2 ? 1 : 0.4); ctx.fillStyle = `rgba(255,${st.s === 'burst' ? 200 : 150},60,${(0.5 * fl).toFixed(2)})`; ctx.fillRect(v.x - 14, G + 1, 28, 3); glow(ctx, v.x, G - 4, 20, 10, '255,160,60', 0.3 * fl); } return; }
    const puffs = st.s === 'burst' ? 22 : st.s === 'warn' ? 4 + Math.floor(st.k * 8) : st.s === 'cool' ? Math.round(8 * (1 - st.k)) : (st.p % 24 < 12 ? 2 : 0), H = st.s === 'burst' ? STEAM_H : st.s === 'warn' ? 14 + st.k * 12 : st.s === 'cool' ? 26 * (1 - st.k) + 6 : 9;
    for (let i = 0; i < puffs; i++) { const f = ((t * (st.s === 'burst' ? 0.05 : 0.025) + i / Math.max(1, puffs) + hash(i, v.x) * 0.2) % 1), y = G - 2 - f * H, sz = (st.s === 'burst' ? 6 : 3) + f * (st.s === 'burst' ? 9 : 5), x = v.x + Math.sin(f * 7 + i * 2.1 + t * 0.03) * (2 + f * (st.s === 'burst' ? 8 : 4)), a = (st.s === 'burst' ? 0.55 : 0.3) * (1 - f * 0.75);
      ctx.fillStyle = `rgba(230,244,238,${a.toFixed(2)})`; ctx.fillRect(Math.round(x - sz / 2), Math.round(y - sz / 2), Math.round(sz), Math.round(sz * 0.8)); }
    if (st.s === 'burst') { ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(v.x - 4, G - STEAM_H + 8, 8, STEAM_H - 8); }
  };
  // lamps and emergency lighting: flicker, warm pools, the rotating beacons, console glow
  R.drainLights = function (ctx, lv, t, vis) {
    lv.props.forEach((p, i) => { const r = N()[p.s]; if (!vis(p.x - 30, r[2] + 60)) return; const y = R.drainPropY(lv, p), x = p.x + r[2] / 2, yc = y + r[3] / 2;
      if (p.s === 'lamp_red') { const fl = 0.10 + 0.05 * Math.sin(t * 0.1 + i * 2) + (((t + i * 53) % 211) < 4 ? -0.07 : 0); ctx.fillStyle = `rgba(255,60,40,${Math.max(0, fl).toFixed(3)})`; ctx.fillRect(x - 14, yc - 10, 28, 22); ctx.fillRect(x - 24, yc - 14, 48, 30); }
      else if (p.s.indexOf('lamp_amber') === 0 || p.s === 'lamp_cage') { const fl = 0.07 + 0.03 * Math.sin(t * 0.06 + i); glow(ctx, x, yc + 4, 26, 18, '255,170,60', fl * 3); }
      else if (p.s === 'lamp_strip') glow(ctx, x, y + 14, 34, 16, '255,190,90', 0.13);
      else if (p.s === 'console') { const on = (t + i * 17) % 90 < 70; glow(ctx, x, y + 14, 18, 12, p.terminal ? '120,255,170' : '110,230,150', on ? 0.11 : 0.05); if (p.terminal && Math.floor(t / 30) % 2) { ctx.fillStyle = '#9cffbc'; ctx.fillRect(Math.round(x - 6), Math.round(y + 12), 3, 5); } } });
    lv.beacons.forEach(b => { if (!vis(b.x - 150, 300)) return; const a = t * 0.045, pulse = 0.5 + 0.5 * Math.sin(t * 0.045); for (const dir of [0, Math.PI]) { const an = a + dir; ctx.fillStyle = `rgba(255,50,30,${(0.10 + 0.08 * Math.max(0, Math.cos(an))).toFixed(3)})`; ctx.beginPath(); ctx.moveTo(b.x, b.y + 6); ctx.lineTo(b.x + Math.cos(an) * 120, b.y + 6 + Math.sin(an) * 50 - 30); ctx.lineTo(b.x + Math.cos(an) * 120, b.y + 6 + Math.sin(an) * 50 + 40); ctx.closePath(); ctx.fill(); } glow(ctx, b.x, b.y + 10, 16, 12, '255,60,40', 0.14 + 0.12 * pulse); });
    // extraction guidance: green chevrons on the floor, EXIT sign above the door
    lv.extract.forEach(e => { const p = lv.props.find(q => q.id === e.id); if (!p || !vis(p.x - 60, 200)) return; const r = N()[p.s], x = p.x + r[2] / 2, y = G - r[3];
      for (let k = 0; k < 3; k++) { const a = 0.3 + 0.55 * Math.max(0, Math.sin(t * 0.09 - k * 0.9)); ctx.fillStyle = `rgba(110,240,160,${a.toFixed(2)})`; const cxk = x - 44 - k * 11; ctx.fillRect(cxk, G - 5, 2, 2); ctx.fillRect(cxk + 2, G - 3, 2, 2); ctx.fillRect(cxk, G - 1, 2, 1); ctx.fillRect(cxk + 2, G - 7, 2, 2); }
      ctx.fillStyle = '#06140c'; ctx.fillRect(x - 17, y - 16, 34, 11); ctx.fillStyle = '#3ad87a'; ctx.fillRect(x - 17, y - 16, 34, 1); ctx.fillRect(x - 17, y - 6, 34, 1); R.text(ctx, 'EXIT', x, y - 14, '#8cffb4', { align: 'center' }); glow(ctx, x, y + 20, 34, 30, '90,240,150', 0.07 + 0.04 * Math.sin(t * 0.08)); });
  };

  // ------------------------------------------------------------------ hazards (engine side): contaminated water and steam vents. They hurt, they never knock the specimen out.
  B.Hunt.prototype.stepHazards = function () {
    const h = this, lv = h.lv, f = h.f, t = h.frame, D = h.dr = h.dr || { ripples: [], inWater: false, hurtT: 0, steamWarn: false, enter: -999 }; if (h.ko || f.state === 'ko') { D.inWater = false; return; }
    D.ripples = D.ripples.filter(r => ++r.t < 26);
    (lv.drips || []).forEach((d, i) => { if ((t + i * 37) % (70 + (i % 5) * 17) === 0 && Math.abs(d.x - h.cam.ix - 240) < 300) { const dist = h.floorAt({ x: d.x, y: d.y }) - d.y, life = Math.max(6, Math.round(Math.sqrt(2 * dist / 0.2))); h.particles.push({ x: d.x, y: d.y + 2, vx: 0, vy: 0.4, life, col: '#9fe6cf', s: 1 }); D.pend = D.pend || []; D.pend.push({ at: t + life, x: d.x, y: h.floorAt({ x: d.x, y: d.y }), snd: Math.abs(d.x - f.x) < 220 }); } });
    if (D.pend) D.pend = D.pend.filter(q => { if (t < q.at) return true; D.ripples.push({ x: q.x, y: q.y - 1, t: 0 }); if (q.snd && Math.random() < 0.5) h.sfx('drip'); return false; });
    // water: standing on the floor inside a water span
    const z = (lv.hazards || []).find(q => q.kind === 'water' && f.x >= q.x0 && f.x <= q.x1), low = f.y >= G - 3 && !h.climb;
    const was = D.inWater; D.inWater = !!(z && low);
    if (D.inWater) { if (!was) { h.sfx('splash'); D.ripples.push({ x: f.x, y: G - 11, t: 0 }); if (t - D.enter > 90) h.pop(f, 'CONTAMINATED', '#7be0a0'); D.enter = t; D.hurtT = WATER_EVERY - 8; }
      if (t % 9 === 0 && Math.abs(f.vx) > 0.3) D.ripples.push({ x: f.x - f.facing * 6, y: G - 11, t: 8 });
      if (++D.hurtT >= WATER_EVERY) { D.hurtT = 0; if (f.hp > 1) { f.hp = Math.max(1, f.hp - WATER_DMG); h.pop({ x: f.x, y: f.y }, '-' + WATER_DMG, '#7be0a0'); h.sfx('toxTick'); } } }
    // steam: the warn phase is the telegraph, the burst only hurts inside the column; one hit then the usual invulnerable window
    D.steamWarn = false;
    (lv.hazards || []).forEach(v => { if (v.kind !== 'steam') return; const st = B.drainSteamState(v, t), near = Math.abs(v.x - f.x) < 260;
      if (st.s === 'warn' && Math.abs(v.x - f.x) < 150) D.steamWarn = true;
      if (st.p === 160 && near) h.sfx('steamWarn'); if (st.p === 220 && near) { h.sfx('steamBurst'); if (Math.abs(v.x - f.x) < 140) h.shake(1); }
      if (st.s === 'burst' && Math.abs(f.x - v.x) < STEAM_HW && f.y > G - STEAM_H && f.y <= G + 1 && f.invuln <= 0 && f.state !== 'ko') {
        const dir = f.x >= v.x ? 1 : -1; this.climb = null; f.hp = Math.max(1, f.hp - STEAM_DMG); f.state = 'hit'; f.stun = 14; f.setAnim('hit'); f.vx = dir * 2.2; f.flash = 3; f.moveId = null; f.invuln = B.HUNT_CFG.invulnAfterHit; h.hitstop = 3; h.shake(2);
        h.pop(f, '-' + STEAM_DMG + ' SCALDED', '#ff9a30'); h.sfx('hit'); h.burst(f.x, f.y - 16, dir, 6, 'rgba(240,248,244,0.8)', 1); } });
  };
})();
