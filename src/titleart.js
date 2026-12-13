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
  /** the logo's arrival: the three words slam onto the screen one after another. Returns the shake, in px, for the frame that is drawn */
  const WORD_AT = [20, 34, 48], SLAM = 8;
  A.SETTLED = 62;
  A.shake = age => { for (const s of WORD_AT) { const k = age - s - SLAM; if (k >= 0 && k < 8) return Math.round((k % 2 ? -1 : 1) * 3 * (1 - k / 8)); } return 0; };
  let FULL = null;
  function fullLogo() {
    const L = LOGO || buildLogo(), [c, g] = canvas(L.w + 8, L.h + 12), x = 4, y = 3;
    for (let dy = 5; dy >= 1; dy--) for (const dx of [-2, 2]) g.drawImage(L.dark, x + dx, y + dy + 2);
    for (let dy = 5; dy >= 1; dy--) g.drawImage(L.rust, x, y + dy);
    for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-2, -2], [2, -2]]) g.drawImage(L.dark, x + dx, y + dy);
    g.drawImage(L.face, x, y);
    const at = s => R.textW(s, 'font_big') * K, words = [[0, at('BRED') + 4], [at('BRED '), at('BRED TO') + 4], [at('BRED TO '), L.w + 8]];
    return (FULL = { c, words });
  }
  // the logo in the blood lettering sits where the forged one did: same centre line
  const bloodAt = (BF, y) => { const L = LOGO || buildLogo(); return [Math.round(W / 2 - BF.w / 2), Math.round(y + (L.y0 + L.y1) / 2 - BF.h / 2)]; };
  A.logoIn = function (ctx, y, age) {
    const BF = B.BloodFont && B.BloodFont.word(TEXT, 'title');
    if (BF) {
      const [x0, top] = bloodAt(BF, y);
      BF.words.forEach(([a, b], i) => {
        const u = (age - WORD_AT[i]) / SLAM; if (u <= 0) return;
        const w = b - a, h = BF.h, cx = x0 + a + w / 2, cy = top + h / 2, k = u >= 1 ? 1 : 2.6 - 1.6 * u * u;
        ctx.globalAlpha = Math.min(1, u * 1.6); ctx.drawImage(BF.c, a, 0, w, h, Math.round(cx - w * k / 2), Math.round(cy - h * k / 2), Math.round(w * k), Math.round(h * k)); ctx.globalAlpha = 1;
        const hit = age - WORD_AT[i] - SLAM;
        if (hit >= 0 && hit < 10) {      // white-hot on impact, sparks thrown off the bottom edge
          ctx.globalAlpha = 0.85 * (1 - hit / 10); ctx.drawImage(BF.shine, a, 0, w, h, x0 + a, top, w, h); ctx.globalAlpha = 1;
          for (let n = 0; n < 14; n++) { const vx = (rnd(n, i) - 0.5) * 5, vy = -rnd(n, i + 9) * 3; rect(ctx, n % 3 ? '#ffb040' : '#fff0c0', cx + (rnd(n, i + 3) - 0.5) * w + vx * hit, top + h - 3 + vy * hit + 0.22 * hit * hit, 2, 1); }
        }
      });
      return;
    }
    const L = LOGO || buildLogo(), F = FULL || fullLogo(), x0 = Math.round(W / 2 - L.w / 2) - 4, top = y - 3;
    F.words.forEach(([a, b], i) => {
      const u = (age - WORD_AT[i]) / SLAM; if (u <= 0) return;
      const w = b - a, h = F.c.height, cx = x0 + a + w / 2, cy = top + h / 2, k = u >= 1 ? 1 : 2.6 - 1.6 * u * u;
      ctx.globalAlpha = Math.min(1, u * 1.6); ctx.drawImage(F.c, a, 0, w, h, Math.round(cx - w * k / 2), Math.round(cy - h * k / 2), Math.round(w * k), Math.round(h * k)); ctx.globalAlpha = 1;
      const hit = age - WORD_AT[i] - SLAM;
      if (hit >= 0 && hit < 10) {      // white-hot on impact, sparks thrown off the bottom edge
        ctx.save(); ctx.beginPath(); ctx.rect(x0 + a, top, w, h); ctx.clip(); ctx.globalAlpha = 0.85 * (1 - hit / 10); ctx.drawImage(L.shine, x0 + 4, y); ctx.restore();
        for (let n = 0; n < 14; n++) { const vx = (rnd(n, i) - 0.5) * 5, vy = -rnd(n, i + 9) * 3; rect(ctx, n % 3 ? '#ffb040' : '#fff0c0', cx + (rnd(n, i + 3) - 0.5) * w + vx * hit, y + L.y1 + vy * hit + 0.22 * hit * hit, 2, 1); }
      }
    });
  };
  /** y = top of the logo canvas; lx = where the spotlight is, so the glint travels with it; grow 0..1 = how far the blood has run */
  A.logo = function (ctx, y, t, lx, grow) {
    grow = grow == null ? 1 : grow;
    const L = LOGO || buildLogo(), x = Math.round(W / 2 - L.w / 2);
    const g = ctx.createRadialGradient(W / 2, y + 34, 10, W / 2, y + 34, 200); g.addColorStop(0, 'rgba(180,30,20,' + (0.2 + 0.04 * Math.sin(t / 23)).toFixed(3) + ')'); g.addColorStop(1, 'rgba(180,30,20,0)'); ctx.fillStyle = g; const BF = B.BloodFont && B.BloodFont.word(TEXT, 'title');
    ctx.fillRect(W / 2 - 200, y + 34 - 200, 400, 400);
    if (BF) {
      const [bx, by] = bloodAt(BF, y), gx = bx + ((lx - LEFT) / (RIGHT - LEFT)) * (BF.w - 20);
      ctx.drawImage(BF.c, bx, by);
      [[18, 0.12], [9, 0.18], [3, 0.3]].forEach(([half, a]) => { ctx.save(); ctx.beginPath(); ctx.moveTo(gx + 10 - half, by); ctx.lineTo(gx + 10 + half, by); ctx.lineTo(gx - 10 + half, by + BF.h); ctx.lineTo(gx - 10 - half, by + BF.h); ctx.closePath(); ctx.clip(); ctx.globalAlpha = a; ctx.drawImage(BF.shine, bx, by); ctx.restore(); });
      B.BloodFont.drips(ctx, BF, bx, by, t, grow);
      return;
    }
    for (let dy = 5; dy >= 1; dy--) for (const dx of [-2, 2]) ctx.drawImage(L.dark, x + dx, y + dy + 2);
    for (let dy = 5; dy >= 1; dy--) ctx.drawImage(L.rust, x, y + dy);
    for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-2, -2], [2, -2]]) ctx.drawImage(L.dark, x + dx, y + dy);
    ctx.drawImage(L.face, x, y);
    const gx = x + ((lx - LEFT) / (RIGHT - LEFT)) * (L.w - 20);
    [[22, 0.18], [12, 0.24], [4, 0.45]].forEach(([half, a]) => { ctx.save(); ctx.beginPath(); ctx.moveTo(gx + 10 - half, y); ctx.lineTo(gx + 10 + half, y); ctx.lineTo(gx - 10 + half, y + L.h); ctx.lineTo(gx - 10 - half, y + L.h); ctx.closePath(); ctx.clip(); ctx.globalAlpha = a; ctx.drawImage(L.shine, x, y); ctx.restore(); });
    L.letters.forEach((letter, n) => letter.drips.forEach((d, i) => {
      const dx = x + d.x + 1, dy = y + d.y, len = Math.round(d.len * grow) + Math.round(Math.sin(t / 40 + n * 2 + i * 3) * grow);
      rect(ctx, '#8e100e', dx, dy - 3, 2, len + 3); rect(ctx, '#a81512', dx - 1, dy + len - 1, 4, 3); rect(ctx, '#8e100e', dx, dy + len + 2, 2, 1); rect(ctx, '#f08070', dx, dy + len - 1, 1, 1);
      if (i === 0 && grow >= 1) { const p = (t + n * 97) % 210; if (p < 34) { const fy = dy + len + p * p * 0.012; rect(ctx, 'rgba(168,21,18,' + (1 - p / 34).toFixed(2) + ')', dx, fy + 3, 2, 3); } }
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

  // ---- the workstation comes alive: everything below moves the picture's own pixels or lights them; nothing new is painted over the art
  let PARTS = null;
  function buildParts(WS) {
    // the oscilloscope: lift the trace off its screen so it can run
    const wx = 30, wy = 161, ww = 40, wh = 23, [src, sg] = canvas(ww, wh); sg.drawImage(WS, wx, wy, ww, wh, 0, 0, ww, wh);
    const [back, bg] = canvas(ww, wh), [trace, tg] = canvas(ww, wh);
    try {
      const d = sg.getImageData(0, 0, ww, wh), p = d.data, b = bg.createImageData(ww, wh), l = tg.createImageData(ww, wh), lit = i => p[i + 1] > 62 && p[i] < p[i + 1] * 0.8;
      for (let y = 0; y < wh; y++) {
        let dull = (y * ww) * 4; for (let x = 0; x < ww; x++) { const i = (y * ww + x) * 4; if (!lit(i)) { dull = i; break; } }
        for (let x = 0; x < ww; x++) { const i = (y * ww + x) * 4, on = lit(i), from = on ? dull : i; for (let c = 0; c < 4; c++) { b.data[i + c] = p[from + c]; if (on) l.data[i + c] = p[i + c]; } }
      }
      bg.putImageData(b, 0, 0); tg.putImageData(l, 0, 0);
    } catch (e) { bg.drawImage(src, 0, 0); }
    const glow = col => { const [c, g] = canvas(64, 64), r = g.createRadialGradient(32, 32, 2, 32, 32, 32); r.addColorStop(0, 'rgba(' + col + ',0.9)'); r.addColorStop(1, 'rgba(' + col + ',0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return c; };
    return (PARTS = { wx, wy, ww, wh, back, trace, warm: glow('255,170,60'), green: glow('80,255,150'), red: glow('255,60,40') });
  }
  const shine = (ctx, img, x, y, r, a) => { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.max(0, Math.min(1, a)); ctx.drawImage(img, x - r, y - r, r * 2, r * 2); ctx.restore(); };
  /** redraw a patch of the picture over itself, added: the painted light gets brighter */
  const flare = (ctx, WS, x, y, w, h, a) => { if (a <= 0) return; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, a); ctx.drawImage(WS, x, y, w, h, x, y, w, h); ctx.restore(); };
  /** t = tick counter, typing = the operator is at the keys */
  A.machine = function (ctx, WS, t, typing) {
    const P = PARTS || buildParts(WS), wave = (k, off) => 0.5 + 0.5 * Math.sin(t / k + off);
    // the helix turns: one full twist of the painted strands (27 px) scrolls round inside the tube
    { const x = 37, w = 31, y0 = 74, h = 63, per = 27, base = 84, shift = Math.floor(t / 4) % per;
      for (let y = 0; y < h;) { const o = (y + shift) % per, n = Math.min(per - o, h - y); ctx.drawImage(WS, x, base + o, w, n, x, y0 + y, w, n); y += n; }
      shine(ctx, P.green, 52, 105, 30, 0.08 + 0.1 * wave(23, 0)); }
    // the oscilloscope trace runs
    { const s = Math.floor(t / 2) % P.ww; ctx.drawImage(P.back, P.wx, P.wy); ctx.drawImage(P.trace, s, 0, P.ww - s, P.wh, P.wx, P.wy, P.ww - s, P.wh); if (s) ctx.drawImage(P.trace, 0, 0, s, P.wh, P.wx + P.ww - s, P.wy, s, P.wh); }
    // the radar sweeps and picks something up
    { const cx = 430, cy = 110, a = t / 22; ctx.save(); ctx.beginPath(); ctx.rect(412, 95, 37, 31); ctx.clip(); ctx.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 9; k++) { ctx.fillStyle = 'rgba(90,255,130,' + (0.55 * (1 - k / 9)).toFixed(2) + ')'; for (let r = 2; r < 18; r++) ctx.fillRect(Math.round(cx + Math.cos(a - k * 0.07) * r), Math.round(cy + Math.sin(a - k * 0.07) * r), 1, 1); }
      const since = (((a - 5.6) % 6.2832) + 6.2832) % 6.2832; if (since < 2.4) { ctx.fillStyle = 'rgba(190,255,190,' + (1 - since / 2.4).toFixed(2) + ')'; ctx.fillRect(438, 102, 2, 2); } ctx.restore(); }
    // status lamps take turns
    { const on = Math.floor(t / 34) % 3; [[414, 141], [429, 141], [444, 141]].forEach(([x, y], i) => { if (i === on) shine(ctx, [P.green, P.warm, P.red][i], x, y, 11, 0.75); else { ctx.fillStyle = 'rgba(8,3,2,0.5)'; for (let j = -4; j <= 4; j++) { const half = Math.round(Math.sqrt(18 - j * j)); ctx.fillRect(x - half, y + j, half * 2, 1); } } }); }
    // hanging lamps breathe, and one stutters now and then
    const stutter = (t % 431 < 22 && (t >> 1) % 3 === 0) ? 0.1 : 1;
    shine(ctx, P.warm, 55, 34, 34, (0.26 + 0.09 * wave(31, 0)) * stutter); shine(ctx, P.warm, 453, 35, 34, 0.26 + 0.09 * wave(37, 2));
    if (stutter < 1) { ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(40, 30, 31, 9); }
    // tube lights, coil, the top strip and the console buttons
    flare(ctx, WS, 79, 88, 12, 36, 0.35 * wave(19, 0)); flare(ctx, WS, 389, 88, 12, 36, 0.35 * wave(19, 3.1)); flare(ctx, WS, 31, 96, 6, 22, 0.4 * wave(13, 1)); flare(ctx, WS, 68, 96, 6, 22, 0.4 * wave(13, 4));
    flare(ctx, WS, 464, 159, 13, 31, 0.15 + 0.5 * rnd(t >> 2, 9)); shine(ctx, P.warm, 470, 174, 16, 0.1 + 0.15 * rnd(t >> 2, 9));
    for (let i = 0; i < 3; i++) flare(ctx, WS, 222 + i * 14, 12, 14, 9, (Math.floor(t / 12) % 4 === i) ? 0.55 : 0.05);
    flare(ctx, WS, 86, 226, 24, 13, (t >> 5) % 2 ? 0.45 : 0); flare(ctx, WS, 374, 227, 26, 17, 0.3 * wave(11, 0));
    // bubbles in the sample tubes and jars
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    [[33, 201, 6, 15, '120,255,120'], [48, 201, 6, 15, '255,220,120'], [63, 201, 6, 15, '255,120,100'], [2, 73, 12, 20, '90,255,140'], [464, 68, 11, 24, '90,255,140']].forEach(([x, y, w, h, c], k) => {
      for (let i = 0; i < 3; i++) { const u = (rnd(k, i) + t * (0.006 + 0.004 * rnd(i, k + 5))) % 1; ctx.fillStyle = 'rgba(' + c + ',' + (0.75 * Math.sin(u * 3.1416)).toFixed(2) + ')'; ctx.fillRect(x + Math.floor(rnd(k + 3, i) * w + Math.sin(t / 9 + i) * 0.8), Math.round(y + h - u * h), 1, i === 0 ? 2 : 1); }
    });
    ctx.restore();
    // keys go down
    if (typing || t % 97 < 24) { const row = Math.floor(rnd(t >> 2, 3) * 4), kx = 124 - row * 2 + Math.floor(rnd(t >> 2, 4) * 15) * 10, ky = 226 + row * 6 - (row > 1 ? 1 : 0); ctx.drawImage(WS, kx, ky, 9, 4, kx, ky + 1, 9, 4); ctx.fillStyle = 'rgba(10,4,2,0.65)'; ctx.fillRect(kx, ky, 9, 1); }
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
