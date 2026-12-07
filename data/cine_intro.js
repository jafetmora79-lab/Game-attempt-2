/* The new-campaign opening, about a minute, in the player's own words: the arena industry, the money running out, a lead from Mara, the organism,
   the experiment, the failure, and the first way into The Pit. No person is ever drawn: the camera is the researcher. The arena shot is two
   champions drawn from their own sheets; the mail text is the game's own (data/messages.js); three illustrations (assets/cine).
   One timeline: every picture and sound comes from the scene index and tick of src/cine.js. The sound lives in data/cine_intro_audio.js.
   Overlay coordinates are pixels of the 1536 x 1024 illustrations, so they stay on their object at any window size. */
(function () {
  const B = window.BTK, R = B.Render, C = B.Cine;
  const W = 480, H = 270, PX = 72, PY = 8, PW = 336, PH = 224, IW = 1536, IH = 1024, CAP = 241, INK = '#efe4cc';
  const ART = { discovery: 'assets/cine/cinematic_discovery.webp', experiment: 'assets/cine/cinematic_experiment.webp', containment: 'assets/cine/cinematic_containment.webp' };
  const clamp = v => v < 0 ? 0 : v > 1 ? 1 : v, ramp = (t, a, b) => clamp((t - a) / (b - a)), ease = u => u * u * (3 - 2 * u);
  const rnd = (a, b) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul((b | 0) + 11, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const rect = (ctx, col, x, y, w, h) => { ctx.fillStyle = col; ctx.fillRect(x, y, w, h); };
  const rgba = (rgb, a) => 'rgba(' + rgb + ',' + clamp(a).toFixed(3) + ')';
  const glow = (ctx, x, y, r, rgb, a) => { if (a <= 0) return; const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgba(rgb, a)); g.addColorStop(1, rgba(rgb, 0)); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); };
  const add = (ctx, fn) => { ctx.save(); ctx.globalCompositeOperation = 'lighter'; fn(); ctx.restore(); };

  // ---- masks cut from the illustration itself, so a light only touches the thing that glows (built once per picture)
  const MASKS = {};
  function mask(name, im, spots, test) {
    const key = name + ':' + test.name; if (MASKS[key]) return MASKS[key];
    return (MASKS[key] = spots.map(([cx, cy, rx, ry]) => {
      const x = cx - rx, y = cy - ry, c = document.createElement('canvas'); c.width = rx * 2; c.height = ry * 2; const g = c.getContext('2d');
      g.drawImage(im, x, y, rx * 2, ry * 2, 0, 0, rx * 2, ry * 2);
      const d = g.getImageData(0, 0, rx * 2, ry * 2), p = d.data;
      for (let j = 0; j < ry * 2; j++) for (let i = 0; i < rx * 2; i++) { const o = (j * rx * 2 + i) * 4, e = ((i - rx) / rx) ** 2 + ((j - ry) / ry) ** 2; if (e > 1 || !test(p[o], p[o + 1], p[o + 2])) p[o + 3] = 0; else p[o + 3] = Math.round(255 * Math.min(1, (1 - e) * 2.2)); }
      g.putImageData(d, 0, 0); return { c, x, y, cx, cy, r: Math.max(rx, ry) };
    }));
  }
  const yellow = (r, g, b) => r > 120 && g > 85 && b < 120 && g > r * 0.58;
  const red = (r, g, b) => r > 190 && g < 150 && b < 120;
  const pulse = (ctx, list, a, rgb) => add(ctx, () => list.forEach(m => { ctx.globalAlpha = clamp(a * 0.34); ctx.drawImage(m.c, m.x, m.y); ctx.globalAlpha = 1; glow(ctx, m.cx, m.cy, m.r * 1.7, rgb, a * 0.1); }));
  /** a heartbeat shape: a quick rise and a slow fall after each listed tick */
  const beats = (t, at) => at.reduce((v, b) => { const d = t - b; return d >= 0 && d < 40 ? Math.max(v, d < 7 ? d / 7 : 1 - (d - 7) / 33) : v; }, 0);

  // ---- the panel: one frame, one size, for every picture. The camera only pushes in a few percent.
  function panel(ctx, k, art, t, dur, focus, push, shake, overlay) {
    const im = C.img(ART[art]); rect(ctx, '#000000', PX - 3, PY - 3, PW + 6, PH + 6);
    if (im) {
      const z = 1 + push * (t / dur), S = PW / IW, dev = S * z * k;
      ctx.save(); ctx.beginPath(); ctx.rect(PX, PY, PW, PH); ctx.clip();
      ctx.translate(PX + (shake ? shake[0] : 0), PY + (shake ? shake[1] : 0)); ctx.scale(S * z, S * z); ctx.translate(-focus[0] * (1 - 1 / z), -focus[1] * (1 - 1 / z));
      ctx.imageSmoothingEnabled = dev < 0.75; if (ctx.imageSmoothingEnabled) ctx.imageSmoothingQuality = 'high';      // crisp at full size; filtered only when the window is small enough to drop pixels
      ctx.drawImage(im, 0, 0, IW, IH); ctx.imageSmoothingEnabled = false;
      if (overlay) overlay(ctx, im);
      ctx.restore();
    }
    frame(ctx);
  }
  function frame(ctx) {
    ctx.strokeStyle = '#4a241c'; ctx.lineWidth = 1; ctx.strokeRect(PX - 1.5, PY - 1.5, PW + 3, PH + 3);
    ctx.strokeStyle = '#1c0d0c'; ctx.strokeRect(PX - 3.5, PY - 3.5, PW + 7, PH + 7);
  }

  // ---- the industry: two champions squaring off in The Pit, as broadcast. Both emotes are frames the artist drew (no rigged sheets):
  // the Leech's victory rear-up and the Myceliarch's spore burst. Nothing fights, so nothing of the campaign is involved.
  const MID = 600, BURST = [[0, 14], [1, 10], [2, 16], [3, 8], [4, 8], [5, 10], [6, 30], [7, 14]], BURST_LEN = BURST.reduce((n, s) => n + s[1], 0);
  function burstFrame(t) { let u = t % BURST_LEN; for (const [frame, ticks] of BURST) { if (u < ticks) return frame; u -= ticks; } return 0; }
  const champion = (def, anim, frame, x, facing) => ({ def, anim, frame: () => frame, x, y: B.K.GROUND, ground: B.K.GROUND, lift: 0, facing, flash: 0 });
  function arena(ctx, t, dur) {
    const camX = Math.round(MID - 240 - 30 + 60 * ease(t / dur));      // a slow pass from left to right
    const leech = B.creatures.leechFirst, fungus = B.creatures.myceliarch, win = leech.anims.victory;
    rect(ctx, '#000000', PX - 3, PY - 3, PW + 6, PH + 6);
    ctx.save(); ctx.beginPath(); ctx.rect(PX, PY, PW, PH); ctx.clip();
    ctx.translate(240, PY + 22); ctx.scale(0.75, 0.75); ctx.translate(-240, 0);      // three quarters size (a whole number of screen pixels at 1080p), so both fit the panel
    R.arena(ctx, camX, 0, 5);
    ctx.save(); ctx.translate(-camX, 0);
    if (leech.sheets) R.fighter(ctx, champion(leech, 'victory', Math.floor(t / win.ticks) % win.frames, MID - 115, 1));
    if (fungus.sheets) R.fighter(ctx, champion(fungus, 'special1', burstFrame(t), MID + 105, -1));
    ctx.restore();
    R.arena(ctx, camX, 5, 7);
    ctx.restore();
    // broadcast furniture
    rect(ctx, 'rgba(8,3,5,0.78)', PX, PY, PW, 24);
    R.text(ctx, 'THE PIT  -  CHAMPIONSHIP BROADCAST', 240, PY + 3, '#f5b53a', { align: 'center' });
    if ((t >> 5) % 2 === 0) rect(ctx, '#ff3a2a', PX + 8, PY + 4, 4, 4);
    R.text(ctx, 'LIVE', PX + 15, PY + 3, '#ff8a6a');
    R.text(ctx, 'THE LEECH', PX + 8, PY + 14, INK); R.text(ctx, 'VS', 240, PY + 14, '#ff6a50', { align: 'center' }); R.text(ctx, 'THE MYCELIARCH', PX + PW - 8, PY + 14, INK, { align: 'right' });
    frame(ctx);
  }

  // ---- the laboratory and its mail, as the game draws them
  function room(ctx, game, cropX, cropY) {
    const L = B.Lab, was = L.power;
    ctx.save(); ctx.beginPath(); ctx.rect(PX, PY, PW, PH); ctx.clip(); ctx.translate(PX - cropX * 2, PY - cropY * 2); ctx.scale(2, 2); L.power = 1; L.drawScene(ctx, game, null); L.power = was; ctx.restore();      // an exact 2x crop
  }
  const mail = id => B.MESSAGES.find(m => m.id === id);
  /** one letter from the real inbox: sender's picture, name, address, subject and its short form */
  function letter(ctx, id, x, y, w, a) {
    const m = mail(id), S = B.SENDERS[m.from]; if (a <= 0) return;
    const body = m.cine.reduce((all, s) => all.concat(B.UI.wrapLines(s, w - 20)), []), h = 38 + body.length * 10;
    ctx.globalAlpha = a; const dy = Math.round((1 - ease(a)) * 10);
    rect(ctx, '#000000', x - 1, y + dy - 1, w + 2, h + 2); rect(ctx, '#20140f', x, y + dy, w, h); rect(ctx, m.col, x, y + dy, 2, h);
    B.MailUI.face(ctx, m.from, x + 8, y + dy + 5);
    R.text(ctx, S.short, x + 30, y + dy + 5, '#ffe9b8', { shadow: false }); R.text(ctx, S.email, x + w - 6, y + dy + 5, '#8a7a68', { align: 'right', shadow: false });
    R.text(ctx, m.title, x + 30, y + dy + 15, m.col, { shadow: false });
    body.forEach((s, i) => R.text(ctx, s, x + 10, y + dy + 30 + i * 10, INK, { shadow: false }));
    ctx.globalAlpha = 1;
  }
  function money(ctx, t, dur, k, game) {
    rect(ctx, '#000000', PX - 3, PY - 3, PW + 6, PH + 6);
    room(ctx, game, 312, 100);                                    // the desk and its terminal
    rect(ctx, 'rgba(6,3,8,0.74)', PX, PY, PW, PH);
    letter(ctx, 'termination', PX + 14, PY + 10, PW - 28, ramp(t, 14, 34));
    const row = (y, name, value, col, t0) => { const a = ramp(t, t0, t0 + 14); if (a <= 0) return; ctx.globalAlpha = a; rect(ctx, 'rgba(8,20,14,0.94)', PX + 14, y, PW - 28, 13); R.text(ctx, name, PX + 22, y + 3, '#8ac8a0', { shadow: false }); R.text(ctx, value, PX + PW - 22, y + 3, col, { align: 'right', shadow: false }); ctx.globalAlpha = 1; };
    row(PY + 80, 'LABORATORY FUNDS', '$0', '#ff6a5a', 60);      // the real starting balance
    row(PY + 95, 'RESEARCH FUNDING', 'WITHDRAWN', '#ff6a5a', 84);
    row(PY + 110, 'SPECIMEN 007', 'DISPOSAL PENDING', '#f5b53a', 108);
    letter(ctx, 'maraTip', PX + 14, PY + 134, PW - 28, ramp(t, 310, 334));
  }

  // ---- 1. the discovery: darkness, the torch clicks on, the thing in the wall
  const LENS = [165, 815], SACS1 = [[1080, 408, 100, 76], [925, 522, 100, 96]];
  let DARK = null;
  function discovery(ctx, t, dur, k) {
    panel(ctx, k, 'discovery', t, dur, [980, 500], 0.035, null, (g, im) => {
      pulse(g, mask('discovery', im, SACS1, yellow), 0.2 + 0.45 * beats(t, [80, 200]) + 0.95 * beats(t, [380]), '230,220,60');
      add(g, () => { for (let i = 0; i < 38; i++) {      // dust hanging in the beam
        const u = (rnd(i, 1) + t * (0.0005 + rnd(i, 2) * 0.0007)) % 1, spread = 30 + 190 * u;
        const x = LENS[0] + (860 - LENS[0]) * u + (rnd(i, 3) - 0.5) * spread + Math.sin(t * 0.02 + i) * 10, y = LENS[1] + (440 - LENS[1]) * u + (rnd(i, 4) - 0.5) * spread + t * 0.05;
        rect(g, rgba('255,214,140', 0.15 + 0.3 * Math.abs(Math.sin(t * 0.035 + i * 2))), Math.round(x / 4) * 4, Math.round(y / 4) * 4, rnd(i, 5) > 0.8 ? 8 : 4, 4);
      } });
      [[150, 640], [290, 1010], [430, 840]].forEach(([t0, x0], j) => { const d = t - t0; if (d < 0 || d > 70) return; for (let i = 0; i < 5; i++) rect(g, rgba('200,150,100', 0.8 - d / 90), Math.round((x0 + rnd(i, j) * 60) / 4) * 4, Math.round((70 + i * 22 + d * d * 0.09) / 4) * 4, 8, 8); });
    });
    // the torch: nothing, then a cone from the lens, then the whole picture
    const on = t < 46 ? 0 : t < 49 ? 0.7 : t < 53 ? 0.15 : 1, open = ease(ramp(t, 70, 190)), flick = 0.05 * rnd(t >> 3, 9);
    if (!DARK) { DARK = document.createElement('canvas'); DARK.width = PW; DARK.height = PH; }
    const g = DARK.getContext('2d'), s = PW / IW;
    g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, PW, PH); g.fillStyle = rgba('3,2,5', 1 - open * (1 - flick)); g.fillRect(0, 0, PW, PH);
    if (open < 1 && on > 0) {
      g.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 6; i++) { const w = 1 - i * 0.13; g.fillStyle = rgba('0,0,0', 0.24 * on); g.beginPath(); g.moveTo(LENS[0] * s, (LENS[1] - 70) * s); g.lineTo(1000 * s, (470 - 330 * w) * s); g.lineTo(1280 * s, 480 * s); g.lineTo(1000 * s, (480 + 300 * w) * s); g.lineTo(LENS[0] * s, (LENS[1] + 70) * s); g.fill(); }
      glow(g, 960 * s, 500 * s, 90, '0,0,0', 0.9 * on); glow(g, LENS[0] * s, LENS[1] * s, 34, '0,0,0', on);
    }
    ctx.drawImage(DARK, PX, PY);
  }

  // ---- 2. the experiment: the same organism on the table, the instruments watching it
  const SACS2 = [[803, 466, 78, 60], [682, 545, 76, 68]];
  const SCREENS2 = [[1062, 158, 260, 183], [1386, 158, 136, 178], [1204, 424, 124, 54]];
  function bars(g, x, y, w, h, n, t, col, seed) {
    const bw = Math.floor(w / n); for (let i = 0; i < n; i++) { const v = 0.25 + 0.75 * Math.abs(Math.sin(t * (0.021 + 0.007 * (i % 3)) + i * 1.9 + seed)); const bh = Math.round(h * v / 4) * 4; rect(g, col, x + i * bw, y + h - bh, bw - 4, bh); }
  }
  function experiment(ctx, t, dur, k) {
    const busy = ramp(t, 400, 480);
    panel(ctx, k, 'experiment', t, dur, [1300, 520], 0.03, null, (g, im) => {
      pulse(g, mask('experiment', im, SACS2, yellow), 0.15 + (0.35 + 0.4 * busy) * beats(t, [100, 210, 320, 420, 490, 548]), '230,220,60');
      g.save(); g.beginPath(); SCREENS2.forEach(r => g.rect(r[0], r[1], r[2], r[3])); g.clip();      // nothing leaves the glass of a screen
      rect(g, '#1c2408', 1243, 276, 76, 60); bars(g, 1246, 280, 70, 54, 5, t * (1 + busy * 2), '#c8cc2c', 1);
      rect(g, '#1c2408', 1392, 262, 64, 66); bars(g, 1394, 266, 60, 58, 5, t * (1 + busy * 2), '#c8cc2c', 4);
      SCREENS2.forEach(([x, y, w, h], i) => { rect(g, rgba('200,230,60', 0.1 + 0.05 * busy), x, y + ((t * 1.4 + i * 50) % h), w, 6); if (rnd((t >> 2) + i * 31, 3) > 0.94 - busy * 0.08) rect(g, 'rgba(0,0,0,0.28)', x, y, w, h); });
      for (let i = 0; i < 8; i++) { const yy = 168 + i * 20; if (((t >> 4) + i) % 8 === 0) rect(g, 'rgba(240,255,120,0.55)', 1472, yy, 38, 6); }      // a read head down the helix
      g.restore();
      add(g, () => {
        [1191, 1223, 1255, 1286].forEach((x, i) => { if (((t >> (busy > 0.5 ? 3 : 5)) + i * 3) % 7 < 3) glow(g, x, 519, 22, '255,170,40', 0.8); });
        if ((t >> 4) % (busy > 0.5 ? 2 : 4) === 0) glow(g, 1285, 390, 30, '255,80,40', 0.7);
        glow(g, 778, 152, 150, '255,190,90', 0.1 + 0.03 * Math.sin(t * 0.07) + (rnd(t >> 2, 5) > 0.96 ? 0.1 : 0));
        [[350, 190, 340], [493, 258, 352]].forEach(([x, top, bot], j) => { for (let i = 0; i < 5; i++) { const y = bot - ((t * (0.5 + 0.2 * i) + rnd(i, j) * 200) % (bot - top)); rect(g, 'rgba(255,240,150,0.55)', Math.round((x - 24 + rnd(i, j + 5) * 48) / 4) * 4, Math.round(y / 4) * 4, 4, 4); } });
      });
    });
  }

  // ---- 3. the reaction: pressure, alarms, the glass gives
  const SACS3 = [[803, 450, 80, 60], [672, 562, 78, 72]];
  const LAMPS = [[346, 162, 40, 56], [1208, 162, 40, 56], [778, 105, 60, 22], [778, 791, 52, 16]];
  // the cracks already painted on the glass, traced so a glint can run along them
  const CRACKS = [[[569, 190], [594, 236], [626, 267], [664, 301]], [[751, 191], [714, 247], [687, 279], [664, 301]], [[664, 301], [655, 329], [680, 369], [705, 411], [739, 440]], [[655, 329], [601, 351], [564, 370], [546, 401], [534, 440], [512, 479], [469, 508], [439, 483]],
    [[512, 479], [544, 522], [587, 547]], [[469, 508], [455, 558], [448, 597]], [[900, 554], [951, 597], [1000, 637], [1001, 661], [980, 729]], [[1000, 637], [1031, 608], [1076, 586], [1094, 574]], [[1001, 661], [1026, 704], [1051, 740]]];
  function crackGlint(g, line, u, a) {
    let total = 0; const segs = []; for (let i = 1; i < line.length; i++) { const l = Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]); segs.push(l); total += l; }
    let run = 0; for (let i = 1; i < line.length; i++) { const l = segs[i - 1]; for (let d = 0; d < l; d += 4) { const at = (run + d) / total; if (at > u) return; const p = d / l, head = clamp(1 - (u - at) * 5); rect(g, rgba('255,246,214', a * (0.35 + 0.65 * head)), Math.round((line[i - 1][0] + (line[i][0] - line[i - 1][0]) * p) / 4) * 4, Math.round((line[i - 1][1] + (line[i][1] - line[i - 1][1]) * p) / 4) * 4, 4 + (head > 0.5 ? 4 : 0), 4); } run += l; }
  }
  const FAIL = 480, BLACK = 504;
  function containment(ctx, t, dur, k) {
    if (t >= BLACK) { rect(ctx, '#000000', 0, 0, W, H); return; }
    const alarm = ramp(t, 180, 390), wave = 0.5 + 0.5 * Math.sin(t * (0.07 + alarm * 0.05));      // under one flash a second: a swell, never a strobe
    const press = ramp(t, 360, 390) * (t < FAIL ? 1 : 0), shake = press > 0 && t < 460 ? [Math.round((rnd(t, 1) - 0.5) * 2.4 * press * (1 - ramp(t, 420, 460))), Math.round((rnd(t, 2) - 0.5) * 2.4 * press * (1 - ramp(t, 420, 460)))] : null;
    panel(ctx, k, 'containment', t, dur, [768, 480], 0.035, shake, (g, im) => {
      pulse(g, mask('containment', im, SACS3, yellow), 0.2 + 0.75 * beats(t, [30, 82, 134, 186, 238, 280, 310, 338, 362, 384, 404, 422, 438, 452, 466]), '255,210,60');
      pulse(g, mask('containment', im, LAMPS, red), 0.15 + (0.5 + 0.9 * alarm) * wave, '255,50,30');
      add(g, () => { glow(g, 346, 162, 230, '255,40,20', 0.22 * alarm * wave); glow(g, 1208, 162, 230, '255,40,20', 0.22 * alarm * wave); glow(g, 780, 520, 330, '255,190,70', 0.07 * beats(t, [82, 186, 280, 384, 422, 452])); });
      // the readings come apart
      rect(g, '#2a0606', 636, 838, 146, 62);
      const trace = x => { const q = (x + t * 3) % 72, spike = q > 30 && q < 44 ? (q < 37 ? -22 : 20) : 0; return Math.round((868 + spike * (0.6 + alarm * 0.5) + (rnd((x + t * 3) >> 3, 7) - 0.5) * 30 * alarm) / 4) * 4; };
      for (let x = 0; x < 144; x += 4) { const y0 = trace(x), y1 = trace(x + 4); rect(g, '#ff4a30', 636 + x, Math.min(y0, y1), 4, Math.abs(y1 - y0) + 4); }      // one joined line, not dots
      bars(g, 1346, 440, 80, 40, 6, t * (1 + alarm * 3), '#e8281c', 2); bars(g, 1460, 438, 60, 36, 4, t * (1 + alarm * 3), '#e8281c', 5);
      rect(g, '#240606', 1456, 580, 66, 72); bars(g, 1458, 582, 64, 68, 4, t * (1 + alarm * 4), '#e8281c', 3);
      add(g, () => { glow(g, 861, 876, 52, '255,60,30', alarm * (wave > 0.5 ? 0.7 : 0.15)); [866, 894, 920].forEach((y, i) => glow(g, 987, y, 22, '255,70,40', ((t >> 4) + i) % 3 === 0 ? 0.8 * (0.3 + alarm) : 0)); });
      // glass under pressure: each crack answers with a glint, then they all hold bright until it fails
      CRACKS.forEach((line, i) => { const t0 = [352, 370, 382, 396, 412, 426, 364, 404, 440][i]; const d = t - t0; if (d < 0) return; add(g, () => crackGlint(g, line, d / 14, t > 464 ? 0.9 : clamp(1 - (d - 14) / 40) * 0.85 + 0.2)); });
    });
    if (t >= FAIL) {      // it gives way: one short white breath, the power drops
      const d = t - FAIL; rect(ctx, rgba('255,232,205', d < 3 ? 0.55 - d * 0.14 : 0), PX, PY, PW, PH); rect(ctx, rgba('0,0,0', d < 3 ? 0 : 0.35 + 0.65 * ramp(d, 3, 24) + (d > 9 && d < 14 ? 0.4 : 0)), PX, PY, PW, PH); frame(ctx);
    }
  }

  // ---- afterwards: the game's own laboratory, still standing. Red light dies away, 007 is in the tank, and a letter arrives
  function aftermath(ctx, t, dur, k, game) {
    rect(ctx, '#000000', PX - 3, PY - 3, PW + 6, PH + 6);
    room(ctx, game, 156, 104);                                    // around the containment tank
    const calm = ease(ramp(t, 20, 170)), wave = 0.5 + 0.5 * Math.sin(t * 0.055), cx = PX + (240 - 156) * 2, cy = PY + (150 - 104) * 2;
    ctx.save(); ctx.beginPath(); ctx.rect(PX, PY, PW, PH); ctx.clip();
    ctx.globalCompositeOperation = 'multiply'; rect(ctx, 'rgb(' + Math.round(130 + 40 * wave * (1 - calm) + 90 * calm) + ',' + Math.round(30 + 160 * calm) + ',' + Math.round(34 + 140 * calm) + ')', PX, PY, PW, PH); ctx.globalCompositeOperation = 'source-over';
    const g = ctx.createRadialGradient(cx, cy, 30, cx, cy, 200); g.addColorStop(0, 'rgba(2,0,2,0)'); g.addColorStop(1, rgba('2,0,2', 0.9 - 0.3 * calm)); ctx.fillStyle = g; ctx.fillRect(PX, PY, PW, PH);
    add(ctx, () => glow(ctx, cx, cy - 2, 34, '255,200,80', 0.4 * beats(t, [40, 100, 160, 260, 360])));      // the new thing in it, pulsing like the sacs did
    ctx.restore();
    letter(ctx, 'maraHello', PX + 14, PY + 138, PW - 28, ramp(t, 140, 164));
    frame(ctx);
  }

  // ---- 5. the title
  function title(ctx, t) {
    rect(ctx, '#050304', 0, 0, W, H);
    const A = B.TitleArt; if (!A) return;
    A.logo(ctx, 80, t, 80 + 320 * ease(ramp(t, 20, 120)));
    const lit = ease(ramp(t, 4, 44)); rect(ctx, rgba('5,3,4', 1 - lit), 0, 0, W, 180);
    add(ctx, () => glow(ctx, 240, 108, 170, '200,60,30', 0.1 * lit));
  }

  // ---- captions: the researcher remembering, in one place under the picture (each entry: text, from tick, to tick)
  function caption(ctx, s, t, t0, t1, y) {
    const a = Math.min(ramp(t, t0, t0 + 24), 1 - ramp(t, t1 - 20, t1)); if (a <= 0) return;
    const lines = B.UI.wrapLines(s, 330); ctx.globalAlpha = a;
    lines.forEach((ln, i) => R.text(ctx, ln, 240, y + i * 11 - (lines.length - 1) * 4, INK, { align: 'center', outline: true }));
    ctx.globalAlpha = 1;
  }

  const SCENES = [
    { dur: 570, fadeIn: 20, fadeOut: 16, art: arena,
      lines: [['We learned to rewrite life itself. Then we turned it into entertainment.', 14, 288], ['The arenas made fortunes. For those who could afford to compete.', 294, 570]],
      sfx: [{ t: 1, n: 'crowdBed' }, { t: 32, n: 'roar' }, { t: 56, n: 'cheer' }, { t: 270, n: 'roar' }, { t: 296, n: 'cheer' }, { t: 470, n: 'roar' }] },
    { dur: 630, fadeIn: 14, fadeOut: 12, art: money,
      lines: [['My funding was gone. My lab was falling apart.', 16, 306], ['One good fighter could change everything.', 382, 630]],
      sfx: [{ t: 1, n: 'office' }, { t: 14, n: 'mail' }, { t: 60, n: 'beep' }, { t: 84, n: 'beep' }, { t: 108, n: 'beep' }, { t: 310, n: 'mail' }] },
    { dur: 570, fadeIn: 0, fadeOut: 14, art: discovery,
      lines: [['Mara\'s tip led me beneath an abandoned excavation site.', 70, 310], ['It was a risk I couldn\'t afford not to take.', 316, 570]],
      sfx: [{ t: 1, n: 'mine' }, { t: 46, n: 'torch' }, { t: 80, n: 'pulse' }, { t: 150, n: 'stones' }, { t: 200, n: 'pulse' }, { t: 290, n: 'stones' }, { t: 380, n: 'surge' }, { t: 430, n: 'stones' }] },
    { dur: 570, fadeIn: 10, fadeOut: 10, art: experiment,
      lines: [['If I could breed it, I could compete.', 34, 300], ['If I could compete, I could survive.', 308, 570]],
      sfx: [{ t: 1, n: 'relay' }, { t: 3, n: 'labBed' }, { t: 90, n: 'beep' }, { t: 100, n: 'pulse' }, { t: 170, n: 'beep' }, { t: 210, n: 'pulse' }, { t: 270, n: 'beep' }, { t: 320, n: 'pulse' }, { t: 370, n: 'beep' }, { t: 420, n: 'pulse' }, { t: 432, n: 'beep' }, { t: 450, n: 'beep' }, { t: 490, n: 'pulse' }, { t: 504, n: 'beep' }, { t: 524, n: 'beep' }, { t: 548, n: 'pulse' }] },
    { dur: 540, fadeIn: 20, fadeOut: 0, art: containment,
      lines: [['But this organism was unlike anything the industry had ever seen.', 54, 492]],
      sfx: [{ t: 1, n: 'strainBed' }, { t: 30, n: 'pulse' }, { t: 60, n: 'beep' }, { t: 82, n: 'pulse' }, { t: 120, n: 'beep' }, { t: 134, n: 'pulse' }, { t: 180, n: 'beep' }, { t: 186, n: 'pulse' }, { t: 232, n: 'beep' }, { t: 250, n: 'stress' }, { t: 260, n: 'beep' }, { t: 280, n: 'surge' }, { t: 290, n: 'beep' }, { t: 316, n: 'beep' }, { t: 325, n: 'stress' }, { t: 336, n: 'beep' }, { t: 352, n: 'crack' }, { t: 356, n: 'beep' }, { t: 364, n: 'alarm' }, { t: 382, n: 'crack' }, { t: 412, n: 'crack' }, { t: 420, n: 'alarm' }, { t: 440, n: 'crack' }, { t: 454, n: 'stress' }, { t: FAIL, n: 'failure' }] },
    { dur: 480, fadeIn: 40, fadeOut: 20, art: aftermath,
      lines: [['The tank didn\'t hold. What I saved from it went into 007.', 30, 480]],
      sfx: [{ t: 8, n: 'aftermath' }, { t: 40, n: 'pulse' }, { t: 100, n: 'pulse' }, { t: 140, n: 'mail' }, { t: 160, n: 'pulse' }, { t: 260, n: 'pulse' }, { t: 360, n: 'pulse' }, { t: 450, n: 'hush' }] },
    { dur: 252, fadeIn: 0, fadeOut: 30, art: title, lines: [["CHAMPIONS AREN'T BORN. THEY'RE BRED.", 54, 252]], captionY: 158,
      sfx: [{ t: 4, n: 'reveal' }] }
  ];

  C.defs.intro = { id: 'intro', hires: true, ownAudio: true, preload: Object.values(ART), audio: C.introAudio, scenes: SCENES,
    load() { const d = B.creatures.myceliarch; if (R.loadOpponent && d && !d._loaded && !this.fetching) { this.fetching = true; R.loadOpponent(d).catch(() => {}).then(() => { this.fetching = false; }); } },      // its sheets are normally fetched only for its own match
    waiting() { return !!this.fetching; },
    draw(ctx, c, game, k) {
      const s = SCENES[c.i], t = c.t;
      rect(ctx, '#050304', 0, 0, W, H);
      s.art(ctx, t, s.dur, k, game, c);
      const dim = Math.max(s.fadeIn ? 1 - t / s.fadeIn : 0, s.fadeOut ? 1 - (s.dur - t) / s.fadeOut : 0);
      if (dim > 0) rect(ctx, rgba('0,0,0', dim), 0, 0, W, H);
      s.lines.forEach(([text, t0, t1]) => caption(ctx, text, t, t0, t1, s.captionY || CAP));
    } };
})();
