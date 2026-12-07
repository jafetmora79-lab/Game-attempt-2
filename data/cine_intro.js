/* The new-campaign opening, about a minute, in the player's own words: the arena industry, the money running out, a lead from Mara, the organism,
   the experiment, the failure, and the first way into The Pit. No person is ever drawn: the camera is the researcher. The arena shot is two
   champions drawn from their own sheets; the mail text is the game's own (data/messages.js); three illustrations (assets/cine).
   One timeline: every picture and sound comes from the scene index and tick of src/cine.js. The sound lives in data/cine_intro_audio.js.
   Overlay coordinates are pixels of the 1536 x 1024 illustrations, so they stay on their object at any window size. */
(function () {
  const B = window.BTK, R = B.Render, C = B.Cine;
  const W = 480, H = 270, PX = 0, PY = 24, PW = 480, PH = 216, IW = 1536, IH = 1024, CAP = 251, INK = '#efe4cc';      // widescreen: a 24 px bar above, a 30 px caption bar below
  const ART = { discovery: 'assets/cine/cinematic_discovery.webp', experiment: 'assets/cine/cinematic_experiment.webp', containment: 'assets/cine/cinematic_containment.webp', hatch: 'assets/cine/specimen_hatch.webp', mailMonitor: 'assets/cine/industrial_mail_monitor.png' };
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

  // ---- the camera over an illustration: from and to are [x, y, zoom] in art pixels, eased over the shot. It never shows past the picture's edge
  function panel(ctx, k, art, t, dur, from, to, shake, overlay) {
    const im = C.img(ART[art]); rect(ctx, '#000000', PX, PY, PW, PH); if (!im) return;
    const u = ease(clamp(t / dur)), at = i => from[i] + (to[i] - from[i]) * u, z = at(2), S = PW / IW * z, hw = PW / 2 / S, hh = PH / 2 / S;
    const cx = Math.max(hw, Math.min(IW - hw, at(0))), cy = Math.max(hh, Math.min(IH - hh, at(1)));
    ctx.save(); ctx.beginPath(); ctx.rect(PX, PY, PW, PH); ctx.clip();
    ctx.translate(PX + PW / 2 + (shake ? shake[0] : 0), PY + PH / 2 + (shake ? shake[1] : 0)); ctx.scale(S, S); ctx.translate(-cx, -cy);
    ctx.imageSmoothingEnabled = S * k < 0.75; if (ctx.imageSmoothingEnabled) ctx.imageSmoothingQuality = 'high';      // crisp at full size; filtered only when the window is small enough to drop pixels
    ctx.drawImage(im, 0, 0, IW, IH); ctx.imageSmoothingEnabled = false;
    if (overlay) overlay(ctx, im);
    ctx.restore();
  }
  /** an anamorphic streak across a bright light */
  const streak = (g, x, y, len, rgb, a) => { if (a <= 0) return; for (let i = 0; i < 3; i++) rect(g, rgba(rgb, a * (0.5 - i * 0.14)), x - len * (0.35 + i * 0.32), y - 2, len * (0.7 + i * 0.64), 4); };
  /** film finish over every picture: darkened corners, grain, and a place card typed into the top bar */
  let VIG = null;
  function finish(ctx, gt) {
    if (!VIG) { VIG = ctx.createRadialGradient(240, PY + PH / 2, 110, 240, PY + PH / 2, 285); VIG.addColorStop(0, 'rgba(0,0,0,0)'); VIG.addColorStop(1, 'rgba(0,0,0,0.62)'); }
    ctx.fillStyle = VIG; ctx.fillRect(PX, PY, PW, PH);
    for (let i = 0; i < 90; i++) rect(ctx, i % 2 ? 'rgba(255,240,210,0.09)' : 'rgba(0,0,0,0.17)', Math.floor(rnd(i, gt >> 1) * W), PY + Math.floor(rnd(i + 311, gt >> 1) * PH), 1, 1);
  }
  function bars2(ctx, place, t) {
    rect(ctx, '#000000', 0, 0, W, PY); rect(ctx, '#000000', 0, PY + PH, W, H - PY - PH);
    rect(ctx, 'rgba(120,70,40,0.35)', 0, PY - 1, W, 1); rect(ctx, 'rgba(120,70,40,0.35)', 0, PY + PH, W, 1);
    if (!place) return; const n = Math.max(0, Math.floor((t - 24) / 3)), s = place.slice(0, n); if (!s) return;
    rect(ctx, '#f5b53a', 10, 9, 2, 7); R.text(ctx, s, 17, 9, '#c8a878', { shadow: false });
    if (n < place.length || (t >> 4) % 2 === 0 && t < 24 + place.length * 3 + 60) rect(ctx, '#c8a878', 18 + R.textW(s), 9, 3, 7);
  }
  // ---- a short exchange in The Pit, using the champions' actual attack and hit sheets.
  const MID = 600;
  // A separate real match drives the televised fight. Its health is held open for the length of the shot.
  let pitMatch = null, pitAI = null;
  function stepBroadcast() {
    if (!B.Match || !B.AI) return;
    if (!pitMatch) {
      pitMatch = new B.Match(B.creatures.leechFirst, B.creatures.myceliarch,
        { timer: 999, infiniteHp: [true, true], noReady: true });
      pitMatch.phase = 'fight';
      pitMatch.fighters[0].x = MID - 130;
      pitMatch.fighters[1].x = MID + 130;
      pitMatch.fighters.forEach(f => { f.state = 'idle'; });
      pitAI = [new B.AI(pitMatch, 0, 'normal'), new B.AI(pitMatch, 1, 'normal')];
    }
    pitMatch.step(pitAI[0].input(), pitAI[1].input());
  }
  // one steady wide shot, seen on somebody's television: the broadcast is drawn to its own canvas and then shown as a tube picture
  const TV = { x: 22, y: PY + 5, w: 436, h: 206 };
  let FEED = null;
  function broadcast(t, dur) {
    if (!FEED) { FEED = document.createElement('canvas'); FEED.width = W; FEED.height = H; }
    const g = FEED.getContext('2d'); g.imageSmoothingEnabled = false;
    const camX = Math.round(MID - 240), leech = B.creatures.leechFirst, fungus = B.creatures.myceliarch;
    g.fillStyle = '#000000'; g.fillRect(0, 0, W, H);
    g.save(); g.translate(240, PY + PH / 2); g.translate(-240, -142);
    R.arena(g, camX, 0, 5);
    g.save(); g.translate(-camX, 0);
    if (pitMatch && leech.sheets && fungus.sheets) {
      pitMatch.fighters.forEach(f => R.fighter(g, f));
      R.fx(g, pitMatch);
    }
    g.restore();
    R.arena(g, camX, 5, 7);
    g.restore();
    return FEED;
  }
  const rounded = (ctx, x, y, w, h, r) => { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); };
  function arena(ctx, t, dur) {
    const feed = broadcast(t, dur), { x, y, w, h } = TV;
    rect(ctx, '#050304', PX, PY, PW, PH);
    ctx.fillStyle = '#1b1412'; rounded(ctx, x - 12, y - 4, w + 24, h + 8, 16); ctx.fill();              // the set
    ctx.fillStyle = '#34261f'; rounded(ctx, x - 5, y - 2, w + 10, h + 4, 20); ctx.fill();
    ctx.save(); rounded(ctx, x, y, w, h, 18); ctx.clip();
    const flick = 0.94 + 0.06 * rnd(t >> 1, 3), tear = rnd(t >> 3, 21) > 0.9 ? Math.floor(rnd(t >> 3, 22) * (PH - 12)) : -1;
    ctx.globalAlpha = flick; ctx.drawImage(feed, PX, PY, PW, PH, x, y, w, h);
    ctx.globalAlpha = 0.22; ctx.drawImage(feed, PX, PY, PW, PH, x + 2, y, w, h); ctx.globalAlpha = 1;      // a weak aerial: a ghost image beside the picture
    if (tear >= 0) ctx.drawImage(feed, PX, PY + tear, PW, 10, x + (rnd(t, 23) > 0.5 ? 7 : -7), y + Math.round(tear * h / PH), w, 10);
    rect(ctx, 'rgba(60,110,150,0.10)', x, y, w, h);                                                     // the cold cast of the tube
    for (let yy = y; yy < y + h; yy += 3) rect(ctx, 'rgba(0,0,0,0.34)', x, yy, w, 1);                   // scanlines
    const band = y + ((t * 0.9) % (h + 60)) - 30; rect(ctx, 'rgba(220,235,255,0.05)', x, band, w, 30); rect(ctx, 'rgba(220,235,255,0.06)', x, band + 10, w, 10);
    for (let i = 0; i < 160; i++) rect(ctx, i % 2 ? 'rgba(235,245,255,0.20)' : 'rgba(0,0,0,0.30)', x + Math.floor(rnd(i, t) * w), y + Math.floor(rnd(i + 97, t) * h), 2, 1);
    const v = ctx.createRadialGradient(x + w / 2, y + h / 2, h * 0.45, x + w / 2, y + h / 2, w * 0.62); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.75)'); ctx.fillStyle = v; ctx.fillRect(x, y, w, h);
    const gl = ctx.createLinearGradient(x, y, x + w * 0.45, y + h * 0.7); gl.addColorStop(0, 'rgba(255,255,255,0.09)'); gl.addColorStop(0.5, 'rgba(255,255,255,0.02)'); gl.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = gl; ctx.fillRect(x, y, w, h);      // glare on the glass
    // the broadcast's own titles, at full sharpness so they can be read through the filter
    rect(ctx, 'rgba(8,3,5,0.82)', x, y, w, 27);
    R.text(ctx, 'THE PIT  -  CHAMPIONSHIP BROADCAST', 240, y + 5, '#f5b53a', { align: 'center' });
    if ((t >> 5) % 2 === 0) rect(ctx, '#ff3a2a', x + 16, y + 6, 4, 4);
    R.text(ctx, 'LIVE', x + 23, y + 5, '#ff8a6a');
    R.text(ctx, 'THE LEECH', x + 16, y + 16, INK); R.text(ctx, 'VS', 240, y + 16, '#ff6a50', { align: 'center' }); R.text(ctx, 'THE MYCELIARCH', x + w - 16, y + 16, INK, { align: 'right' });
    ctx.restore();
    ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.lineWidth = 2; rounded(ctx, x, y, w, h, 18); ctx.stroke();
    rect(ctx, '#7affb0', x + w + 7, y + h - 8, 2, 2);
  }

  // ---- the laboratory and its mail, as the game draws them
  function room(ctx, game, cropX, cropY, def) {
    const L = B.Lab, was = L.power;
    ctx.save(); ctx.beginPath(); ctx.rect(PX, PY, PW, PH); ctx.clip(); ctx.translate(PX - cropX * 2, PY - cropY * 2); ctx.scale(2, 2); L.power = 1; L.drawScene(ctx, game, null, def); L.power = was; ctx.restore();      // an exact 2x crop
  }
  const mail = id => B.MESSAGES.find(m => m.id === id);
  const MARA_NOTICE = 520, MARA_OPEN = 544;
  /** All mail UI is clipped to the flat inner glass, leaving the original metal frame untouched. */
  function money(ctx, t, dur, k, game) {
    rect(ctx, '#130b0d', PX, PY, PW, PH);
    const im = C.img(ART.mailMonitor); if (!im) return;
    const scale = Math.min(PW / im.width, PH / im.height), dw = Math.round(im.width * scale), dh = Math.round(im.height * scale), dx = Math.round(PX + (PW - dw) / 2), dy = Math.round(PY + (PH - dh) / 2);
    ctx.imageSmoothingEnabled = false; ctx.drawImage(im, dx, dy, dw, dh);
    // The physical glass begins near (220,155) and ends near (1425,760) in the 1647x955 source.
    // These conservative insets keep every glyph clear of the rounded bezel at all canvas sizes.
    const sx = Math.round(dx + im.width * scale * 0.135), sy = Math.round(dy + im.height * scale * 0.17), sw = Math.round(im.width * scale * 0.73), sh = Math.round(im.height * scale * 0.62);
    ctx.save(); ctx.beginPath(); ctx.rect(sx, sy, sw, sh); ctx.clip();
    const ink = '#b7dfb8', muted = '#77a184', amber = '#f5b53a', alarm = '#ff7660';
    const brightness = 0.05 + 0.03 * Math.sin(t * 0.045);
    rect(ctx, 'rgba(9,39,24,' + brightness + ')', sx, sy, sw, sh);
    for (let y = sy + 1; y < sy + sh; y += 3) rect(ctx, 'rgba(4,16,10,0.16)', sx, y, sw, 1);
    for (let i = 0; i < 6; i++) { const x = sx + 3 + Math.floor(rnd(i, t >> 3) * (sw - 6)), y = sy + 3 + Math.floor(rnd(i + 20, t >> 3) * (sh - 6)); rect(ctx, 'rgba(145,230,170,0.12)', x, y, 1, 1); }
    const on = t >= 16 && !(t < 12 && (t >> 1) % 2);
    if (!on) { if (t >= 4) rect(ctx, '#6daa83', sx + 12, sy + sh / 2, sw - 24, 1); ctx.restore(); return; }
    const text = (s, x, y, col, opts) => R.text(ctx, s, x, y, col || ink, Object.assign({ shadow: false }, opts));
    text('LABORATORY MAIL SYSTEM', sx + 6, sy + 5, ink);
    text('INBOX ' + (t >= MARA_NOTICE ? '02' : t >= 14 ? '01' : '00') + '   UNREAD ' + (t >= MARA_NOTICE && t < MARA_OPEN ? '01' : '00'), sx + sw - 6, sy + 15, muted, { align: 'right' });
    rect(ctx, '#355943', sx + 5, sy + 25, sw - 10, 1);
    const mara = t >= MARA_OPEN, incoming = t >= 14 && t < 34 || t >= MARA_NOTICE && t < MARA_OPEN;
    if (incoming) { rect(ctx, '#26442c', sx + 5, sy + 28, sw - 10, 13); text('> INCOMING MESSAGE  [' + (t >= MARA_NOTICE ? 'MARA' : 'DR. VOSS') + ']', sx + 9, sy + 31, amber); }
    if (t >= 34 && !(t >= MARA_NOTICE && t < MARA_OPEN)) {
      const m = mail(mara ? 'maraTip' : 'termination'), sender = B.SENDERS[m.from], body = m.cine.flatMap(s => B.UI.wrapLines(s, sw - 16));
      B.MailUI.face(ctx, m.from, sx + 7, sy + 31, 18);
      text(sender.short, sx + 31, sy + 31, '#e2f2d7');
      text(sender.role || sender.email, sx + 31, sy + 41, muted);
      text(m.title, sx + 7, sy + 54, m.col);
      rect(ctx, '#355943', sx + 6, sy + 65, sw - 12, 1);
      body.forEach((line, i) => text(line, sx + 7, sy + 69 + i * 9, ink));
      if ((t >> 4) % 2 === 0) rect(ctx, ink, sx + 7 + Math.min(sw - 17, R.textW(body[body.length - 1] || '')), sy + 69 + (body.length - 1) * 9, 3, 7);
    }
    const status = (i, label, value, color, at) => { if (t < 34) return; const y = sy + sh - 29 + i * 9, changed = t >= at; rect(ctx, 'rgba(6,21,13,0.82)', sx + 5, y - 1, sw - 10, 9); text(label, sx + 8, y, muted); text(changed ? value : '--', sx + sw - 8, y, changed ? color : muted, { align: 'right' }); if (changed && t < at + 12 && (t >> 2) % 2 === 0) rect(ctx, color, sx + sw - 4, y + 2, 2, 2); };
    if (!mara) { status(0, 'LABORATORY FUNDS', '$0', alarm, 60); status(1, 'RESEARCH FUNDING', 'TERMINATED', alarm, 84); status(2, 'SPECIMEN 007', 'DISPOSAL PENDING', amber, 108); }
    ctx.restore();
  }

  // ---- 1. the discovery: darkness, the torch clicks on, the thing in the wall
  const LENS = [165, 815], SACS1 = [[1080, 408, 100, 76], [925, 522, 100, 96]];
  let DARK = null;
  function discovery(ctx, t, dur, k) {
    panel(ctx, k, 'discovery', t, dur, [520, 700, 1.4], [960, 480, 1.55], null, (g, im) => {
      pulse(g, mask('discovery', im, SACS1, yellow), 0.2 + 0.45 * beats(t, [80, 200, 640, 760, 1000]) + 0.95 * beats(t, [380, 880]), '230,220,60');
      add(g, () => { for (let i = 0; i < 38; i++) {      // dust hanging in the beam
        const u = (rnd(i, 1) + t * (0.0005 + rnd(i, 2) * 0.0007)) % 1, spread = 30 + 190 * u;
        const x = LENS[0] + (860 - LENS[0]) * u + (rnd(i, 3) - 0.5) * spread + Math.sin(t * 0.02 + i) * 10, y = LENS[1] + (440 - LENS[1]) * u + (rnd(i, 4) - 0.5) * spread + t * 0.05;
        rect(g, rgba('255,214,140', 0.15 + 0.3 * Math.abs(Math.sin(t * 0.035 + i * 2))), Math.round(x / 4) * 4, Math.round(y / 4) * 4, rnd(i, 5) > 0.8 ? 8 : 4, 4);
      } });
      [[150, 640], [290, 1010], [430, 840]].forEach(([t0, x0], j) => { const d = t - t0; if (d < 0 || d > 70) return; for (let i = 0; i < 5; i++) rect(g, rgba('200,150,100', 0.8 - d / 90), Math.round((x0 + rnd(i, j) * 60) / 4) * 4, Math.round((70 + i * 22 + d * d * 0.09) / 4) * 4, 8, 8); });
      // the torch: nothing, then a cone from the lens, then the whole picture (drawn in the picture's own space, so it follows the camera)
      const on = t < 46 ? 0 : t < 49 ? 0.7 : t < 53 ? 0.15 : 1, open = ease(ramp(t, 70, 190)), flick = 0.05 * rnd(t >> 3, 9), s = 0.25;
      if (!DARK) { DARK = document.createElement('canvas'); DARK.width = IW * s; DARK.height = IH * s; }
      const d = DARK.getContext('2d');
      d.globalCompositeOperation = 'source-over'; d.clearRect(0, 0, DARK.width, DARK.height); d.fillStyle = rgba('3,2,5', 1 - open * (1 - flick)); d.fillRect(0, 0, DARK.width, DARK.height);
      if (open < 1 && on > 0) {
        d.globalCompositeOperation = 'destination-out';
        for (let i = 0; i < 6; i++) { const w = 1 - i * 0.13; d.fillStyle = rgba('0,0,0', 0.24 * on); d.beginPath(); d.moveTo(LENS[0] * s, (LENS[1] - 70) * s); d.lineTo(1000 * s, (470 - 330 * w) * s); d.lineTo(1280 * s, 480 * s); d.lineTo(1000 * s, (480 + 300 * w) * s); d.lineTo(LENS[0] * s, (LENS[1] + 70) * s); d.fill(); }
        glow(d, 960 * s, 500 * s, 104, '0,0,0', 0.9 * on); glow(d, LENS[0] * s, LENS[1] * s, 40, '0,0,0', on);
      }
      g.drawImage(DARK, 0, 0, IW, IH);
      add(g, () => streak(g, LENS[0] + 20, LENS[1], 420, '255,214,150', 0.5 * on * (1 - open * 0.7)));
    });
  }

  // ---- 2. the experiment: the same organism on the table, the instruments watching it
  const SACS2 = [[803, 466, 78, 60], [682, 545, 76, 68]];
  const SCREENS2 = [[1062, 158, 260, 183], [1386, 158, 136, 178], [1204, 424, 124, 54]];
  function bars(g, x, y, w, h, n, t, col, seed) {
    const bw = Math.floor(w / n); for (let i = 0; i < n; i++) { const v = 0.25 + 0.75 * Math.abs(Math.sin(t * (0.021 + 0.007 * (i % 3)) + i * 1.9 + seed)); const bh = Math.round(h * v / 4) * 4; rect(g, col, x + i * bw, y + h - bh, bw - 4, bh); }
  }
  function experiment(ctx, t, dur, k) {
    const busy = ramp(t, 400, 480);
    panel(ctx, k, 'experiment', t, dur, [1250, 400, 1.5], [760, 500, 1.35], null, (g, im) => {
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
        streak(g, 778, 152, 520, '255,200,120', 0.22);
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
    panel(ctx, k, 'containment', t, dur, [768, 500, 1.04], [740, 440, 1.42], shake, (g, im) => {
      pulse(g, mask('containment', im, SACS3, yellow), 0.2 + 0.75 * beats(t, [30, 82, 134, 186, 238, 280, 310, 338, 362, 384, 404, 422, 438, 452, 466]), '255,210,60');
      pulse(g, mask('containment', im, LAMPS, red), 0.15 + (0.5 + 0.9 * alarm) * wave, '255,50,30');
      add(g, () => { streak(g, 346, 162, 460, '255,70,40', 0.4 * alarm * wave); streak(g, 1208, 162, 460, '255,70,40', 0.4 * alarm * wave); glow(g, 346, 162, 230, '255,40,20', 0.22 * alarm * wave); glow(g, 1208, 162, 230, '255,40,20', 0.22 * alarm * wave); glow(g, 780, 520, 330, '255,190,70', 0.07 * beats(t, [82, 186, 280, 384, 422, 452])); });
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
      const d = t - FAIL; rect(ctx, rgba('255,232,205', d < 3 ? 0.55 - d * 0.14 : 0), PX, PY, PW, PH); rect(ctx, rgba('0,0,0', d < 3 ? 0 : 0.35 + 0.65 * ramp(d, 3, 24) + (d > 9 && d < 14 ? 0.4 : 0)), PX, PY, PW, PH);
    }
  }

  // ---- afterwards: the game's own laboratory, still standing. Red light dies away, 007 is in the tank, and a letter arrives
  /* 007 waking in its tank (tools/build_hatch.py: 12 columns of 125 x 100 frames, twice the lab's pixel density): a closed ball that unfolds its limbs and opens its eye.
     The sheet is used only for the unfolding (its first three rows; the first row's last two frames run ahead of where the second starts). On a twitch it hands over to the
     game's own stage I sprite, so what stands in the tank at the end is exactly the creature the player gets (the sheet's finished body is missing its lower middle tentacle). */
  const UNFOLD = Array.from({ length: 36 }, (_, i) => i).filter(i => i !== 10 && i !== 11), HATCH_AT = 40, HATCH_TICKS = 9, FORMED = HATCH_AT + UNFOLD.length * HATCH_TICKS, SWAP = 12;
  /** drawn around the creature's middle: the unfolding frames, crossing over into the real idle animation */
  function specimen(g, t, sheet) {
    const real = B.STAGES[1], u = ramp(t, FORMED - SWAP / 2, FORMED + SWAP / 2);
    if (u < 1) { const i = UNFOLD[Math.max(0, Math.min(UNFOLD.length - 1, Math.floor((t - HATCH_AT) / HATCH_TICKS)))]; g.drawImage(sheet, (i % 12) * 125, Math.floor(i / 12) * 100, 125, 100, -31, -21.5, 62.5, 50); }
    if (u > 0 && real.sheets) { const a = real.anims.idle, fi = Math.floor(t / (a.ticks || 4)) % a.frames, [cw, ch] = real.cell, was = g.globalAlpha; g.globalAlpha = was * u; g.drawImage(real.sheets.idle, fi * cw, 0, cw, ch, -66, -42, cw, ch); g.globalAlpha = was; }
  }
  /* it hangs almost still in the liquid, and now and then it twitches: a sharp little jerk that dies out in a sixth of a second. Most fall on the heartbeats, a few come between.
     [tick, direction, strength]. Offsets are whole screen pixels (half a lab pixel). */
  const LIFT = 17, half = v => Math.round(v * 2) / 2;
  const TWITCH = [[100, 1, 0.7], [160, -1, 1], [186, 1, 0.6], [260, -1, 1], [342, 1, 1], [346, -1, 1], [374, -1, 0.7], [560, -1, 0.8], [720, 1, 0.8], [734, 1, 0.5], [880, -1, 0.6], [1030, 1, 0.7]];
  const JERK = [1, -0.7, 0.45, -0.2, 0.1];
  function drift(t) {
    const q = TWITCH.find(e => t >= e[0] && t < e[0] + JERK.length * 2), j = q ? JERK[(t - q[0]) >> 1] * q[1] * q[2] : 0;
    return { x: half(j * 2), y: half(Math.sin(t * 0.045) * 1.2 - Math.abs(j)), rock: j * 0.09 };
  }
  /* while it changes the picture turns wrong: a sick cast, the room closing in around the tank with each heartbeat, red blooms on the twitches, a doubled image,
     torn lines and grain. It all lets go once the creature has formed. */
  const dread = t => ramp(t, HATCH_AT - 20, HATCH_AT + 50) * (1 - ramp(t, FORMED + 8, FORMED + 62));
  function creep(ctx, t, cx, cy) {
    const w = dread(t); if (w <= 0) return;
    const beat = Math.pow(Math.max(0, Math.sin(t * 0.105)), 6), jolt = TWITCH.some(e => t >= e[0] && t < e[0] + 7) ? 1 : 0, cv = ctx.canvas;
    ctx.save(); ctx.beginPath(); ctx.rect(PX, PY, PW, PH); ctx.clip();
    if (cv) {      // a second image sliding off the first, and lines torn sideways on a jolt
      const s = cv.width / W, slip = Math.round(2 + 2 * Math.sin(t * 0.07) + 4 * jolt);
      ctx.globalAlpha = 0.17 * w; ctx.drawImage(cv, PX * s, PY * s, PW * s, PH * s, PX + slip, PY, PW, PH); ctx.drawImage(cv, PX * s, PY * s, PW * s, PH * s, PX - slip, PY + 1, PW, PH); ctx.globalAlpha = 1;
      for (let i = 0; i < 2 + 4 * jolt; i++) { if (!jolt && rnd(t >> 3, i + 40) < 0.7) continue; const y = PY + Math.floor(rnd(t >> 2, i + 41) * (PH - 8)), h = 2 + Math.floor(rnd(t >> 2, i + 42) * 5); ctx.drawImage(cv, PX * s, y * s, PW * s, h * s, PX + Math.round((rnd(t >> 2, i + 43) - 0.5) * 14), y, PW, h); }
    }
    ctx.globalCompositeOperation = 'multiply'; rect(ctx, 'rgb(255,' + Math.round(255 - 8 * w - 60 * jolt * w) + ',' + Math.round(255 - 55 * w) + ')', PX, PY, PW, PH); ctx.globalCompositeOperation = 'source-over';
    const v = ctx.createRadialGradient(cx, cy, 52 - 10 * beat, cx, cy, 250 - 45 * beat); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(0.55, rgba('6,0,2', 0.16 * w)); v.addColorStop(1, rgba('4,0,1', 0.68 * w)); ctx.fillStyle = v; ctx.fillRect(PX, PY, PW, PH);
    rect(ctx, rgba('150,0,10', (0.09 * beat + 0.12 * jolt) * w), PX, PY, PW, PH);
    if (rnd(t >> 2, 77) > 0.88) rect(ctx, rgba('0,0,0', 0.18 * w), PX, PY, PW, PH);      // the power dips
    for (let y = PY; y < PY + PH; y += 3) rect(ctx, rgba('0,0,0', 0.18 * w), PX, y, PW, 1);
    for (let i = 0; i < 220; i++) rect(ctx, i % 3 ? rgba('0,0,0', 0.4 * w) : rgba('210,255,190', 0.16 * w), PX + Math.floor(rnd(i, t >> 1) * PW), PY + Math.floor(rnd(i + 131, t >> 1) * PH), 2, 1);
    ctx.restore();
  }
  function aftermath(ctx, t, dur, k, game) {
    const sheet = C.img(ART.hatch), m = drift(t);
    room(ctx, game, 120, 96, sheet ? (g, cx, base) => { g.save(); g.translate(cx + m.x, base - LIFT - 20 + m.y); g.rotate(m.rock); specimen(g, t, sheet); g.restore(); } : undefined);      // around the containment tank
    const calm = ease(ramp(t, 20, 170)), wave = 0.5 + 0.5 * Math.sin(t * 0.055), cx = PX + (240 - 120) * 2, cy = PY + (150 - 96) * 2;
    ctx.save(); ctx.beginPath(); ctx.rect(PX, PY, PW, PH); ctx.clip();
    ctx.globalCompositeOperation = 'multiply'; rect(ctx, 'rgb(' + Math.round(130 + 40 * wave * (1 - calm) + 90 * calm) + ',' + Math.round(30 + 160 * calm) + ',' + Math.round(34 + 140 * calm) + ')', PX, PY, PW, PH); ctx.globalCompositeOperation = 'source-over';
    const g = ctx.createRadialGradient(cx, cy, 30, cx, cy, 200); g.addColorStop(0, 'rgba(2,0,2,0)'); g.addColorStop(1, rgba('2,0,2', 0.9 - 0.3 * calm)); ctx.fillStyle = g; ctx.fillRect(PX, PY, PW, PH);
    add(ctx, () => glow(ctx, cx + m.x * 2, cy - 2 - LIFT * 2 + m.y * 2, 34, '255,200,80', 0.4 * beats(t, [40, 100, 160, 260, 360, 560, 720, 880, 1030])));      // the new thing in it, pulsing like the sacs did
    ctx.restore();
    creep(ctx, t, cx + m.x * 2, cy - LIFT * 2 + m.y * 2);
    letter(ctx, 'maraHello', COL, PY + 145, CW, ramp(t, 450, 474));      // low enough to leave the creature in view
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
    let w = 440, lines = B.UI.wrapLines(s, w); while (lines.length > 1 && B.UI.wrapLines(s, w - 10).length === lines.length) lines = B.UI.wrapLines(s, w -= 10);      // two even lines, never one lone word
    ctx.globalAlpha = a;
    lines.forEach((ln, i) => R.text(ctx, ln, 240, y + i * 11 - (lines.length - 1) * 4, INK, { align: 'center', outline: true }));
    ctx.globalAlpha = 1;
  }

  const SCENES = [
    { dur: 830, fadeIn: 20, fadeOut: 16, art: arena, place: 'THE PIT  /  FIGHT NIGHT', off: true,
      lines: [['Humanity learned to rewrite the very fabric of life. It wasn\'t long before someone found a way to profit from it.', 10, 410], ['Engineered creatures became the stars of a new bloodsport. Millions watched. Fortunes were made. And laboratories competed to breed the perfect killer.', 416, 830]],
      sfx: [{ t: 1, n: 'crowdBed' }, { t: 32, n: 'roar' }, { t: 56, n: 'cheer' }, { t: 250, n: 'roar' }, { t: 416, n: 'cheer' }, { t: 580, n: 'roar' }, { t: 730, n: 'cheer' }] },
    { dur: 1070, fadeIn: 14, fadeOut: 12, art: money, place: 'MY LABORATORY  /  A BACK ROOM',
      lines: [['I spent years developing Specimen 007. But my research produced nothing worth selling, and my investors finally lost patience.', 16, 426], ['Without funding, I was days away from losing everything. That\'s when Mara, a fight promoter from the Pit, contacted me.', 440, 890]],
      sfx: [{ t: 1, n: 'office' }, { t: 14, n: 'mail' }, { t: 60, n: 'beep' }, { t: 84, n: 'beep' }, { t: 108, n: 'beep' }, { t: MARA_NOTICE, n: 'mail' }] },
    { dur: 1000, fadeIn: 0, fadeOut: 14, art: discovery, place: 'OLD EXCAVATION  /  LOWEST SHAFT',
      lines: [['I had spent my career creating life in a laboratory. Now I was digging through abandoned mines, hoping to save what little I had left.', 48, 516], ['What I found down there was unlike anything I had ever studied. It was alive, growing and adapting without any human intervention.', 524, 996]],
      sfx: [{ t: 1, n: 'mine' }, { t: 46, n: 'torch' }, { t: 80, n: 'pulse' }, { t: 150, n: 'stones' }, { t: 200, n: 'pulse' }, { t: 290, n: 'stones' }, { t: 380, n: 'surge' }, { t: 430, n: 'stones' }, { t: 640, n: 'pulse' }, { t: 700, n: 'stones' }, { t: 760, n: 'pulse' }, { t: 880, n: 'surge' }, { t: 940, n: 'stones' }, { t: 975, n: 'pulse' }] },
    { dur: 480, fadeIn: 10, fadeOut: 10, art: (ctx, t, dur, k) => experiment(ctx, t * 570 / 480, 570, k), place: 'MY LABORATORY  /  THAT NIGHT',
      lines: [['If I could harness its regenerative properties, I could finish 007. A successful fighter would pay my debts and keep my laboratory alive.', 14, 478]],
      sfx: [{ t: 1, n: 'relay' }, { t: 3, n: 'labBed' }, { t: 76, n: 'beep' }, { t: 84, n: 'pulse' }, { t: 143, n: 'beep' }, { t: 177, n: 'pulse' }, { t: 227, n: 'beep' }, { t: 269, n: 'pulse' }, { t: 312, n: 'beep' }, { t: 354, n: 'pulse' }, { t: 364, n: 'beep' }, { t: 379, n: 'beep' }, { t: 413, n: 'pulse' }, { t: 424, n: 'beep' }, { t: 441, n: 'beep' }, { t: 461, n: 'pulse' }] },
    { dur: 450, fadeIn: 20, fadeOut: 0, art: (ctx, t, dur, k) => containment(ctx, t + 90, dur + 90, k), place: 'CONTAINMENT  /  HOUR SIX',
      lines: [['The organism mutated at an impossible rate. Within hours, it had outgrown its containment chamber. I barely managed to extract a viable genetic sample.', 2, 450]],
      sfx: [{ t: 1, n: 'strainBed' }, { t: 30, n: 'beep' }, { t: 44, n: 'pulse' }, { t: 90, n: 'beep' }, { t: 96, n: 'pulse' }, { t: 142, n: 'beep' }, { t: 160, n: 'stress' }, { t: 170, n: 'beep' }, { t: 190, n: 'surge' }, { t: 200, n: 'beep' }, { t: 226, n: 'beep' }, { t: 235, n: 'stress' }, { t: 246, n: 'beep' }, { t: 262, n: 'crack' }, { t: 266, n: 'beep' }, { t: 274, n: 'alarm' }, { t: 292, n: 'crack' }, { t: 322, n: 'crack' }, { t: 330, n: 'alarm' }, { t: 350, n: 'crack' }, { t: 364, n: 'stress' }, { t: FAIL - 90, n: 'failure' }] },
    { dur: 1100, fadeIn: 40, fadeOut: 20, art: aftermath, place: 'MY LABORATORY  /  MORNING',
      lines: [['I introduced the recovered genetic material into Specimen 007. After years of failed experiments, it finally began to evolve.', 30, 430], ['I didn\'t need to create the perfect organism anymore. I needed to create a winner.', 770, 1090]],
      sfx: [{ t: 8, n: 'aftermath' }, { t: 40, n: 'pulse' }, { t: 100, n: 'pulse' }, { t: 160, n: 'pulse' }, { t: 260, n: 'pulse' }, { t: 360, n: 'pulse' }, { t: 450, n: 'mail' }, { t: 560, n: 'pulse' }, { t: 720, n: 'pulse' }, { t: 850, n: 'pulse' }, { t: 980, n: 'pulse' }, { t: 1070, n: 'hush' }] },
    { dur: 162, fadeIn: 0, fadeOut: 24, art: title, lines: [["CHAMPIONS AREN'T BORN. THEY'RE BRED.", 22, 162]], captionY: 158,
      sfx: [{ t: 4, n: 'reveal' }] }
  ];

  // Trim 1.5 seconds from every shot, with captions and cues kept in sync.
  SCENES.forEach((scene, index) => {
    const oldDur = scene.dur;
    scene.dur -= index === 0 ? 400 : 90;
    const scale = scene.dur / oldDur;
    scene.lines = scene.lines.map(([text, from, to]) => [text, Math.round(from * scale), Math.min(scene.dur, Math.round(to * scale))]);
    scene.sfx = scene.sfx.map(cue => ({ ...cue, t: Math.min(scene.dur - 1, Math.round(cue.t * scale)) }));
    if (index === 0) scene.lines = [
      ['Engineered creatures fight for fortunes in the Pit.', 18, 195],
      ['Every laboratory wanted to breed the next champion.', 205, 420]
    ];
    if (index === 4) scene.lines = [['The organism mutated within hours. Its chamber failed. I saved one viable sample.', 20, scene.dur - 8]];
    if (index === 0) scene.art = (ctx, t, dur) => arena(ctx, t / scale, oldDur);
    if (index === 1) scene.art = (ctx, t, dur, k, game) => money(ctx, t / scale, oldDur, k, game);
    if (index === 3) scene.art = (ctx, t, dur, k) => experiment(ctx, t / scale * 570 / 480, 570, k);
    if (index === 2) scene.art = (ctx, t, dur, k) => discovery(ctx, t / scale, oldDur, k);
    if (index === 4) scene.art = (ctx, t, dur, k) => containment(ctx, t / scale + 90, oldDur + 90, k);
    if (index === 5) scene.art = (ctx, t, dur, k, game) => aftermath(ctx, t / scale, oldDur, k, game);
  });

  C.defs.intro = { id: 'intro', hires: true, ownAudio: true, preload: Object.values(ART), audio: C.introAudio, scenes: SCENES,
    load() { pitMatch = null; pitAI = null; if (typeof Image !== 'undefined') C.img('assets/ui/mail_faces.png'); const d = B.creatures.myceliarch;      // (the letters' pictures, fetched early)
       if (R.loadOpponent && d && !d._loaded && !this.fetching) { this.fetching = true; R.loadOpponent(d).catch(() => {}).then(() => { this.fetching = false; }); } },      // its sheets are normally fetched only for its own match
    waiting() { return !!this.fetching; },
    tick(c) { if (c.i === 0) stepBroadcast(); },
    draw(ctx, c, game, k) {
      const s = SCENES[c.i], t = c.t;
      rect(ctx, '#050304', 0, 0, W, H);
      s.art(ctx, t, s.dur, k, game, c);
      const wide = s.art !== title; if (wide) finish(ctx, c.gt);
      if (s.off && t > s.dur - 22) {      // the broadcast is switched off: the picture folds into a line
        const u = ramp(t, s.dur - 22, s.dur - 8), h = Math.round(PH / 2 * ease(u));
        rect(ctx, '#000000', 0, PY, W, h); rect(ctx, '#000000', 0, PY + PH - h, W, h);
        if (u >= 1) { const w = Math.round(W * (1 - ramp(t, s.dur - 8, s.dur))); rect(ctx, '#fff4e0', 240 - w / 2, PY + PH / 2 - 1, w, 2); }
      }
      const dim = Math.max(s.fadeIn ? 1 - t / s.fadeIn : 0, s.fadeOut ? 1 - (s.dur - t) / s.fadeOut : 0);
      if (dim > 0 && !(s.off && t > s.dur - 22)) rect(ctx, rgba('0,0,0', dim), 0, 0, W, H);
      if (wide) bars2(ctx, s.place, t);
      s.lines.forEach(([text, t0, t1]) => caption(ctx, text, t, t0, t1, s.captionY || CAP));
    } };
})();
