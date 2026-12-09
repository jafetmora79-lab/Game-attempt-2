/* The title screen: the Pit in the dark with the specimen waiting on one side and the worm on the other, a spotlight that swings between them,
   a forged-steel logo with blood on the B and the D, and the menu plates. Drawn from the tick counter: no random(). Screen px 480 x 270. */
(function () {
  const B = window.BTK, R = B.Render, A = B.TitleArt = {};
  const W = 480, H = 270, LEFT = 80, RIGHT = 400, BACK = 12;
  const rnd = (a, b) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul((b | 0) + 7, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const rect = (ctx, c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; return [c, g]; };
  const ease = u => u * u * (3 - 2 * u);
  /** where the light falls: it rests on one creature, swings across to the other, rests, swings back */
  A.spotX = t => { const p = t % 640; if (p < 190) return LEFT; if (p < 320) return LEFT + (RIGHT - LEFT) * ease((p - 190) / 130); if (p < 510) return RIGHT; return RIGHT + (LEFT - RIGHT) * ease((p - 510) / 130); };

  const SMALL = {};
  const shrink = (def, k) => { const sh = def.sheets.idle, key = def.name + k; if (!SMALL[key]) { const c = document.createElement('canvas'); c.width = Math.round(sh.width * k); c.height = Math.round(sh.height * k); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(sh, 0, 0, c.width, c.height); SMALL[key] = c; } return SMALL[key]; };
  function creature(ctx, def, x, ground, facing, t, k) {
    const sh = def && def.sheets && def.sheets.idle; if (!sh) return;
    const a = def.anims.idle, fi = Math.floor(t / (a.ticks || 6)) % a.frames, [cw, ch] = def.cell, [ax, ay] = def.anchor;
    rect(ctx, 'rgba(4,2,4,0.55)', x - def.shadow * k, ground, Math.round(def.shadow * k * 2), 2);
    ctx.save(); ctx.translate(Math.round(x), Math.round(ground)); if (facing !== def.nativeFacing) ctx.scale(-1, 1); if (k === 1) ctx.drawImage(sh, fi * cw, 0, cw, ch, -ax, -ay, cw, ch); else ctx.drawImage(shrink(def, k), fi * cw * k, 0, cw * k, ch * k, -ax * k, -ay * k, cw * k, ch * k); ctx.restore();
  }
  // ---- the light: a cone from above and the pool where it lands, both built from soft layers so no edge is hard
  const cone = (ctx, sx, tx, ty, half, style) => { ctx.fillStyle = style; ctx.beginPath(); ctx.moveTo(sx - 5, -30); ctx.lineTo(sx + 5, -30); ctx.lineTo(tx + half, ty); ctx.quadraticCurveTo(tx, ty + half * 0.3, tx - half, ty); ctx.closePath(); ctx.fill(); };
  const pool = (ctx, x, y, r, inner, outer) => { ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.3); const g = ctx.createRadialGradient(0, 0, r * 0.15, 0, 0, r); g.addColorStop(0, inner); g.addColorStop(1, outer); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill(); ctx.restore(); };
  let DARK = null;
  function light(ctx, t, ground) {
    const tx = A.spotX(t), sx = 240 + (tx - 240) * 0.2, ty = ground + 2;
    if (!DARK) DARK = canvas(W, H);
    const [c, g] = DARK;
    g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H); g.fillStyle = 'rgba(7,3,9,0.74)'; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 9; i++) cone(g, sx, tx, ty, 76 - i * 6, 'rgba(0,0,0,0.13)');
    pool(g, tx, ty, 96, 'rgba(0,0,0,0.85)', 'rgba(0,0,0,0)');
    ctx.drawImage(c, 0, 0);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 9; i++) cone(ctx, sx, tx, ty, 74 - i * 7, 'rgba(255,208,140,0.016)');
    pool(ctx, tx, ty, 84, 'rgba(255,196,110,0.2)', 'rgba(255,196,110,0)');
    for (let i = 0; i < 28; i++) {      // dust turning over in the beam
      const u = ((rnd(i, 1) + t * (0.0006 + rnd(i, 2) * 0.0008)) % 1), y = -10 + u * (ty + 10), half = 5 + 62 * u, x = sx + (tx - sx) * u + Math.sin(t * 0.012 + i * 2.1) * half * 0.7;
      rect(ctx, 'rgba(255,226,170,' + (0.18 + 0.2 * Math.sin(t * 0.05 + i)).toFixed(2) + ')', x, y, 1, 1);
    }
    ctx.restore();
  }
  A.back = function (ctx, game) {
    const t = game.t, m = game.title, f = m && m.fighters[0], ground = (f && f.ground) || 232;
    rect(ctx, '#07040a', 0, 0, W, H);
    if (m) { game.cam.snap(m.fighters); R.arena(ctx, game.cam.ix, 0, 5); }
    creature(ctx, B.creatures.stage1, LEFT, ground - BACK, 1, t, 1);
    creature(ctx, B.creatures.leechFirst, RIGHT, ground - BACK, -1, t + 20, 0.7);
    if (m) R.arena(ctx, game.cam.ix, 5, 7);
    light(ctx, t, ground - BACK);
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(6,2,6,0.7)'); g.addColorStop(0.35, 'rgba(6,2,6,0.15)'); g.addColorStop(0.75, 'rgba(6,2,6,0)'); g.addColorStop(1, 'rgba(6,2,6,0.75)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  };

  // ---- the logo
  const TEXT = 'BRED TO KILL', K = 3;
  let LOGO = null;
  function buildLogo() {
    const w = R.textW(TEXT, 'font_big') + 2, h = 22, [small, sg] = canvas(w, h);
    R.text(sg, TEXT, 1, 1, '#ffffff', { font: 'font_big', shadow: false });
    const px = sg.getImageData(0, 0, w, h).data, ink = (x, y) => x >= 0 && y >= 0 && x < w && y < h && px[(y * w + x) * 4 + 3] > 127;
    let top = h, bottom = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (ink(x, y)) { top = Math.min(top, y); bottom = Math.max(bottom, y); }
    const bw = w * K, bh = h * K, y0 = top * K, y1 = (bottom + 1) * K;
    const tint = style => { const [c, g] = canvas(bw, bh); g.drawImage(small, 0, 0, bw, bh); g.globalCompositeOperation = 'source-in'; g.fillStyle = style; g.fillRect(0, 0, bw, bh); return c; };
    // forged steel: bright shoulder, dull middle, a sharp horizon line, then a warm reflection off the floor
    const [probe, pg] = canvas(1, 1), steel = pg.createLinearGradient(0, y0, 0, y1);
    [[0, '#fffaf0'], [0.2, '#d9d3cc'], [0.46, '#8d8583'], [0.52, '#3f3638'], [0.56, '#f1e6d4'], [0.72, '#b9a690'], [0.9, '#7a5f4c'], [1, '#c8975a']].forEach(q => steel.addColorStop(q[0], q[1]));
    const face = tint(steel), fg = face.getContext('2d');
    fg.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < 150; i++) { const x = rnd(i, 21) * bw, y = y0 + rnd(i, 22) * (y1 - y0); fg.fillStyle = i % 2 ? 'rgba(255,255,255,0.28)' : 'rgba(20,10,10,0.25)'; fg.fillRect(Math.round(x), Math.round(y), 3 + Math.round(rnd(i, 23) * 9), 1); }      // brushed and scratched
    const edge = (dy, col) => { const [c, g] = canvas(bw, bh); g.drawImage(tint(col), 0, 0); g.globalCompositeOperation = 'destination-out'; g.drawImage(tint('#000000'), 0, dy); return c; };
    fg.drawImage(edge(2, '#ffffff'), 0, 0); fg.drawImage(edge(-2, '#2a1a18'), 0, 0);
    // blood thrown across the B and the D
    const letters = [[0, 'B'], [3, 'D']].map(([i, ch]) => ({ x0: (1 + R.textW(TEXT.slice(0, i), 'font_big')) * K, w: (R.textW(ch, 'font_big') - 1) * K, col0: 1 + R.textW(TEXT.slice(0, i), 'font_big'), cols: R.textW(ch, 'font_big') - 1 }));
    const blot = (x, y, r, col) => { fg.fillStyle = col; for (let j = -r; j <= r; j += 2) { const half = Math.round(Math.sqrt(r * r - j * j) / 2) * 2; fg.fillRect(Math.round(x - half), Math.round(y + j), half * 2 || 2, 2); } };
    letters.forEach((L, n) => {
      const cx = L.x0 + (n ? 5 : 4), cy = y0 + (y1 - y0) * (n ? 0.8 : 0.76);
      blot(cx, cy, 4, '#8e100e'); blot(cx + 4, cy + 4, 2, '#8e100e');
      for (let i = 0; i < 7; i++) blot(L.x0 + rnd(i, 31 + n) * L.w, y0 + (y1 - y0) * (0.45 + rnd(i, 41 + n) * 0.5), 1, '#a81512');
      fg.fillStyle = '#e05a48'; fg.fillRect(Math.round(cx - 2), Math.round(cy - 2), 2, 2);
      // where the drips hang: the lowest inked column nearest the splash, and one more further along
      const low = []; for (let c = L.col0; c < L.col0 + L.cols; c++) { let b = -1; for (let y = bottom; y >= top; y--) if (ink(c, y)) { b = y; break; } if (b >= bottom - 1) low.push([c * K, (b + 1) * K]); }
      const near = x => low.slice().sort((p, q) => Math.abs(p[0] - x) - Math.abs(q[0] - x))[0];
      L.drips = [near(cx), near(L.x0 + L.w * 0.65)].filter(Boolean).map((p, i) => ({ x: p[0], y: p[1], len: i ? 4 : n ? 7 : 9 }));
    });
    LOGO = { w: bw, h: bh, face, dark: tint('#08040a'), rust: tint('#5c100c'), shine: tint('#ffffff'), letters, y0, y1, probe };
    return LOGO;
  }
  /** The logo's forged-steel lettering for any short text (the ending rank letters): same font, gradient, brushed grain, edge light and dark outline, no blood. Centred on cx, top at y, k = pixel scale. Cached. */
  const STEEL = {};
  A.steel = function (ctx, text, cx, y, k) {
    k = k || 3; const key = text + '|' + k; let S = STEEL[key];
    if (!S) {
      const w = R.textW(text, 'font_big') + 2, h = 22, P = 6, [small, sg] = canvas(w, h);
      R.text(sg, text, 1, 1, '#ffffff', { font: 'font_big', shadow: false });
      const px = sg.getImageData(0, 0, w, h).data; let top = h, bottom = 0;
      for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) if (px[(yy * w + xx) * 4 + 3] > 127) { top = Math.min(top, yy); bottom = Math.max(bottom, yy); }
      const bw = w * k, bh = h * k, y0 = top * k, y1 = (bottom + 1) * k;
      const tint = style => { const [c, g] = canvas(bw, bh); g.drawImage(small, 0, 0, bw, bh); g.globalCompositeOperation = 'source-in'; g.fillStyle = style; g.fillRect(0, 0, bw, bh); return c; };
      const [probe, pg] = canvas(1, 1), steel = pg.createLinearGradient(0, y0, 0, y1);
      [[0, '#fffaf0'], [0.2, '#d9d3cc'], [0.46, '#8d8583'], [0.52, '#3f3638'], [0.56, '#f1e6d4'], [0.72, '#b9a690'], [0.9, '#7a5f4c'], [1, '#c8975a']].forEach(q => steel.addColorStop(q[0], q[1]));
      const face = tint(steel), fg = face.getContext('2d'); fg.globalCompositeOperation = 'source-atop';
      for (let i = 0; i < 60; i++) { const x = rnd(i, 21) * bw, yy = y0 + rnd(i, 22) * (y1 - y0); fg.fillStyle = i % 2 ? 'rgba(255,255,255,0.28)' : 'rgba(20,10,10,0.25)'; fg.fillRect(Math.round(x), Math.round(yy), 2 + Math.round(rnd(i, 23) * 6), 1); }
      const edge = (dy, col) => { const [c, g] = canvas(bw, bh); g.drawImage(tint(col), 0, 0); g.globalCompositeOperation = 'destination-out'; g.drawImage(tint('#000000'), 0, dy); return c; };
      fg.drawImage(edge(2, '#ffffff'), 0, 0); fg.drawImage(edge(-2, '#2a1a18'), 0, 0);
      const [c, g] = canvas(bw + P * 2, y1 - y0 + P * 2), dark = tint('#08040a'), rust = tint('#5c100c');
      for (let dy = 4; dy >= 1; dy--) g.drawImage(rust, P, P - y0 + dy);
      for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-2, -2], [2, -2]]) g.drawImage(dark, P + dx, P - y0 + dy);
      g.drawImage(face, P, P - y0);
      S = STEEL[key] = { c, w: c.width, h: c.height, P };
    }
    ctx.drawImage(S.c, Math.round(cx - S.w / 2), Math.round(y - S.P)); return S.h - S.P * 2;
  };
  /** y = top of the logo canvas; lx = where the spotlight is, so the glint travels with it */
  A.logo = function (ctx, y, t, lx) {
    const L = LOGO || buildLogo(), x = Math.round(W / 2 - L.w / 2);
    const g = ctx.createRadialGradient(W / 2, y + 34, 10, W / 2, y + 34, 200); g.addColorStop(0, 'rgba(180,30,20,' + (0.2 + 0.04 * Math.sin(t / 23)).toFixed(3) + ')'); g.addColorStop(1, 'rgba(180,30,20,0)'); ctx.fillStyle = g; ctx.fillRect(W / 2 - 200, y + 34 - 200, 400, 400);
    for (let dy = 5; dy >= 1; dy--) for (const dx of [-2, 2]) ctx.drawImage(L.dark, x + dx, y + dy + 2);
    for (let dy = 5; dy >= 1; dy--) ctx.drawImage(L.rust, x, y + dy);
    for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-2, -2], [2, -2]]) ctx.drawImage(L.dark, x + dx, y + dy);
    ctx.drawImage(L.face, x, y);
    const gx = x + ((lx - LEFT) / (RIGHT - LEFT)) * (L.w - 20);
    [[22, 0.18], [12, 0.24], [4, 0.45]].forEach(([half, a]) => { ctx.save(); ctx.beginPath(); ctx.moveTo(gx + 10 - half, y); ctx.lineTo(gx + 10 + half, y); ctx.lineTo(gx - 10 + half, y + L.h); ctx.lineTo(gx - 10 - half, y + L.h); ctx.closePath(); ctx.clip(); ctx.globalAlpha = a; ctx.drawImage(L.shine, x, y); ctx.restore(); });
    L.letters.forEach((letter, n) => letter.drips.forEach((d, i) => {
      const dx = x + d.x + 1, dy = y + d.y, len = d.len + Math.round(Math.sin(t / 40 + n * 2 + i * 3));
      rect(ctx, '#8e100e', dx, dy - 3, 2, len + 3); rect(ctx, '#a81512', dx - 1, dy + len - 1, 4, 3); rect(ctx, '#8e100e', dx, dy + len + 2, 2, 1); rect(ctx, '#f08070', dx, dy + len - 1, 1, 1);
      if (i === 0) { const p = (t + n * 97) % 210; if (p < 34) { const fy = dy + len + p * p * 0.012; rect(ctx, 'rgba(168,21,18,' + (1 - p / 34).toFixed(2) + ')', dx, fy + 3, 2, 3); } }
    }));
  };

  // ---- a word in the logo's forged-steel style (round countdown): K x scaled font_big, steel face, dark outline, rust extrusion
  const WORDS = {};
  function buildWord(text, K2, hot) {
    const w = R.textW(text, 'font_big') + 2, h = 22, [small, sg] = canvas(w, h);
    R.text(sg, text, 1, 1, '#ffffff', { font: 'font_big', shadow: false });
    const px = sg.getImageData(0, 0, w, h).data; let top = h, bottom = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (px[(y * w + x) * 4 + 3] > 127) { top = Math.min(top, y); bottom = Math.max(bottom, y); }
    const bw = w * K2, bh = h * K2, y0 = top * K2, y1 = (bottom + 1) * K2;
    const tint = style => { const [c, g] = canvas(bw, bh); g.drawImage(small, 0, 0, bw, bh); g.globalCompositeOperation = 'source-in'; g.fillStyle = style; g.fillRect(0, 0, bw, bh); return c; };
    const [probe, pg] = canvas(1, 1), steel = pg.createLinearGradient(0, y0, 0, y1);
    (hot ? [[0, '#fff2d0'], [0.2, '#ffc060'], [0.46, '#e0482a'], [0.52, '#5a140e'], [0.56, '#ffb070'], [0.72, '#d8602a'], [0.9, '#8a2214'], [1, '#d8803a']] : [[0, '#fffaf0'], [0.2, '#d9d3cc'], [0.46, '#8d8583'], [0.52, '#3f3638'], [0.56, '#f1e6d4'], [0.72, '#b9a690'], [0.9, '#7a5f4c'], [1, '#c8975a']]).forEach(q => steel.addColorStop(q[0], q[1]));
    const face = tint(steel), fg = face.getContext('2d'); fg.globalCompositeOperation = 'source-atop';
    const edge = (dy, col) => { const [c, g] = canvas(bw, bh); g.drawImage(tint(col), 0, 0); g.globalCompositeOperation = 'destination-out'; g.drawImage(tint('#000000'), 0, dy); return c; };
    fg.drawImage(edge(2, '#ffffff'), 0, 0); fg.drawImage(edge(-2, '#2a1a18'), 0, 0);
    return { w: bw, h: bh, face, dark: tint('#08040a'), rust: tint(hot ? '#6a1208' : '#5c100c'), y0, y1 };
  }
  A.word = function (ctx, text, cx, y, K2, hot) {
    const k = text + '|' + K2 + '|' + (hot ? 1 : 0), L = WORDS[k] || (WORDS[k] = buildWord(text, K2, hot)), x = Math.round(cx - L.w / 2);
    for (let dy = 4; dy >= 1; dy--) for (const dx of [-2, 2]) ctx.drawImage(L.dark, x + dx, y + dy + 2);
    for (let dy = 4; dy >= 1; dy--) ctx.drawImage(L.rust, x, y + dy);
    for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-2, -2], [2, -2]]) ctx.drawImage(L.dark, x + dx, y + dy);
    ctx.drawImage(L.face, x, y);
  };

  // ---- the menu plates
  A.button = function (ctx, x, y, w, h, label, sel, t) {
    rect(ctx, '#07040a', x - 1, y - 1, w + 2, h + 2);
    rect(ctx, sel ? '#f5b53a' : '#6e5a52', x, y, w, h);
    rect(ctx, sel ? '#8a5a14' : '#2c1e20', x + 1, y + h - 2, w - 2, 2);
    const g = ctx.createLinearGradient(0, y + 1, 0, y + h - 1); g.addColorStop(0, sel ? '#8c221a' : '#3c2c30'); g.addColorStop(1, sel ? '#420d0a' : '#1c1216'); ctx.fillStyle = g; ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
    rect(ctx, sel ? 'rgba(255,200,150,0.35)' : 'rgba(255,235,220,0.12)', x + 1, y + 1, w - 2, 1);
    [[3, 3], [w - 5, 3], [3, h - 5], [w - 5, h - 5]].forEach(([dx, dy]) => rect(ctx, sel ? '#ffd890' : '#8a7468', x + dx, y + dy, 2, 2));
    const ty = y + Math.floor((h - 7) / 2);
    R.text(ctx, label, x + w / 2, ty, sel ? '#fff0c0' : '#c8b096', { align: 'center' });
    if (sel) { const o = Math.round(Math.sin(t / 8)); R.text(ctx, '>', x + 9 + o, ty, '#ffb040'); R.text(ctx, '<', x + w - 14 - o, ty, '#ffb040'); }
  };
})();
