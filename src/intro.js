/* Reusable pre-fight opponent introduction. Everything it shows comes from the championship entry (data/lab.js `intro`: round, name, text, style, art, bg),
   so the next opponent only needs data and two images. Cheap canvas effects only: no deformation of the artwork, no per-frame allocation.
   Timeline (60 Hz): 0-30 background fades in | 40-110 art slides in from the right | 110+ round, name, text and style are typed.
   The page then stays until the player presses NEXT (any key, click or button); a press while it is still typing only completes the text. */
(function () {
  const B = window.BTK, R = B.Render, K = B.K, G = B.Game.prototype, U = B.UI, TOTAL = 420;      // by TOTAL every line is on the page
  const motes = []; for (let i = 0; i < 28; i++) motes.push({ x: (i * 97) % 480, y: (i * 61) % 270, s: 0.15 + (i % 5) * 0.05, a: 0.25 + (i % 4) * 0.12 });
  const ease = t => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
  G.beginIntro = function (entry) { this.intro = { entry, t: 0, done: false }; this.state = 'intro'; this.menuSel = 0; B.sound('door'); };
  /** the NEXT button under the page; it blinks once everything has been written out */
  function nextButton(ctx, t) {
    if (t <= 20) return; const s = (B.Pad && B.Pad.active) ? '[' + B.Pad.name(B.Pad.ok) + ']  NEXT' : 'NEXT  >>', w = R.textW(s) + 20, lit = t >= TOTAL && Math.floor(t / 30) % 2 === 0;
    R.panel(ctx, (K.W - w) >> 1, 253, w, 16, lit ? 'sel' : undefined); R.text(ctx, s, K.W / 2, 258, lit ? '#ffe9b8' : '#c8b8a0', { align: 'center', shadow: false });
  }
  G.nextIntro = function () { const i = this.intro; if (!i || i.done) return; if (i.t < TOTAL) { i.t = TOTAL; B.sound('ui'); return; } B.sound('ok'); this.skipIntro(); };
  G.skipIntro = function () { const i = this.intro; if (!i || i.done) return; i.done = true; (this.introSeen = this.introSeen || {})[i.entry.id] = true; this.launchFight(i.entry); };
  G.stepIntro = function () {
    const i = this.intro; if (!i || i.done) return; const it = i.entry.intro; if (it.stage) { if (it.art) {} else if (it.kind === 'vesper') { if (i.t === 30) B.sound('pressure'); if (i.t === 110) B.sound('spasm'); if (i.t === 176) B.sound('screech'); } else { if (i.t === 40 || i.t === 150 || i.t === 250) B.sound('bubbles'); if (i.t === 90) B.sound('sacs'); } } else if (it.arena) { if (it.kind === 'vesper') { if (i.t === 24) B.sound('pressure'); if (i.t === 100) { B.sound('spasm'); if (B.Arena && B.Arena.ready) B.Arena.event('hit', 3, 600); } if (i.t === 176) B.sound('screech'); } else { if (i.t === 50) B.sound('sacs'); if (i.t === 176) B.sound('screech'); if (i.t === 236) B.sound('sacs'); } }
    i.t++;
  };
  /** an introduction staged INSIDE the opponent's arena (data/lab.js intro.arena): the arena lights come up and its tanks are already bubbling, the opponent fades in as an animated idle, swells its sacs,
      opens its jaw and screams, then the title and text appear. Every frame is a real animation frame of the creature (2x nearest-neighbour, no filtering). */
  G.drawIntroArena = function (ctx) {
    const i = this.intro, t = i.t, it = i.entry.intro, def = B.creatures[i.entry.creature], A = B.Arena, T = (s, x, y, c, o) => R.text(ctx, s, x, y, c, o);
    ctx.fillStyle = '#0a0608'; ctx.fillRect(0, 0, K.W, K.H); if (A && A.ready) A.draw(ctx, 360);
    const lights = ease(t / 70), V = it.kind === 'vesper'; ctx.fillStyle = `rgba(6,2,4,${(0.88 - lights * 0.62).toFixed(3)})`; ctx.fillRect(0, 0, K.W, K.H);        // the arena lights activate
    if (V) { ctx.fillStyle = `rgba(150,12,14,${(lights * (0.12 + 0.05 * Math.sin(t * 0.12) + (t > 100 && t < 130 ? 0.08 : 0))).toFixed(3)})`; ctx.fillRect(0, 0, K.W, K.H); }      // red containment lights intensify
    // the creature: idle until the sacs swell (t 150-176), jaw opens and screams (176-236), then settles
    const [cw, ch] = def.cell, [ax, ay] = def.anchor, Z = 2, fx = V ? 300 : 288, fy = 254;
    let sheet = def.sheets.idle, fr = Math.floor(t / 7) % 8;
    if (V) { if (t < 250) { sheet = def.sheets.intro; fr = t < 60 ? 0 : Math.min(5, Math.floor((t - 60) / 20)); } }      // wings tucked, then unfurled with the blades raised, then idle
    else if (t >= 150 && t < 250) { sheet = def.sheets.high; fr = t < 176 ? Math.min(3, Math.floor((t - 150) / 9)) : t < 232 ? 3 : t < 240 ? 4 : 5; if (t >= 232) { sheet = def.sheets.idle; fr = Math.floor(t / 7) % 8; } }
    const appear = ease((t - 56) / 60);
    if (appear > 0 && sheet) {
      ctx.fillStyle = 'rgba(8,4,6,0.5)'; ctx.fillRect(fx - 100, fy + 1, 200, 4); ctx.save(); ctx.imageSmoothingEnabled = false; ctx.globalAlpha = appear;
      if (t < 116) ctx.filter = `brightness(${(0.35 + appear * 0.65).toFixed(2)})`;
      ctx.drawImage(sheet, fr * cw, 0, cw, ch, fx - ax * Z, fy - ay * Z, cw * Z, ch * Z); ctx.restore();
    }
    // text side: dark band, then typed round / title / subtitle / text / style
    const band = ctx.createLinearGradient(0, 0, 250, 0); band.addColorStop(0, 'rgba(8,4,6,0.82)'); band.addColorStop(0.8, 'rgba(8,4,6,0.6)'); band.addColorStop(1, 'rgba(8,4,6,0)'); ctx.fillStyle = band; ctx.fillRect(0, 0, 250, K.H);
    const type = (s, t0, cps) => s.slice(0, Math.max(0, Math.floor((t - t0) * cps))), x0 = 22;
    T(type(it.round, 110, 0.9), x0, 40, '#b09a6a', { shadow: false });
    T(type(it.name, 130, 0.55), x0, 54, '#ffe08a', { font: 'font_big', outline: true });
    if (t > 130) { ctx.fillStyle = '#f5b53a'; ctx.fillRect(x0, 74, Math.min(190, (t - 130) * 3), 1); }
    if (it.sub) T(type(it.sub, 160, 0.6), x0, 80, '#d8b414', { shadow: false });
    const lines = U.wrapLines(it.text, 196), shown = type(it.text, 170, 1.9).length; let used = 0;
    lines.forEach((l, n) => { const part = l.slice(0, Math.max(0, shown - used)); used += l.length + 1; if (part) T(part, x0, 96 + n * 10, '#ece2c8', { shadow: false }); });
    if (t > 255) { T('FIGHTING STYLE', x0, 96 + lines.length * 10 + 12, '#b09a6a', { shadow: false }); T(type(it.style, 255, 0.6), x0, 96 + lines.length * 10 + 23, '#f5b53a'); }
    nextButton(ctx, t);
    if (t < 24) { ctx.fillStyle = `rgba(0,0,0,${1 - t / 24})`; ctx.fillRect(0, 0, K.W, K.H); }
  };

  /** PRESENTATION ROOM (data/lab.js intro.stage): an empty industrial room (it.bg) with the opponent's real animated idle at the right and everything else rendered here, never baked into the art:
      round, name, description, combat intelligence, signature abilities (the real move names) and star ratings (intro.ratings, stored in the opponent data). Creature at an integer 1x so no pixel is resampled. */
  const star = (ctx, x, y, on) => {      // 7x7 pixel star, filled amber or empty bronze outline
    const m = ['...#...', '...#...', '#######', '.#####.', '..###..', '.##.##.', '.#...#.']; ctx.fillStyle = on ? '#f5b53a' : '#4a3a2a';
    for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) if (m[r][c] === '#') ctx.fillRect(x + c, y + r, 1, 1);
    if (on) { ctx.fillStyle = '#ffe08a'; ctx.fillRect(x + 3, y + 1, 1, 2); }
  };
  B.Intro = { star };
  const ROWS = [['STRENGTH', 'str'], ['DEFENSE', 'def'], ['SPEED', 'spd'], ['DIFFICULTY', 'diff']];
  G.drawIntroStage = function (ctx) {
    const i = this.intro, t = i.t, it = i.entry.intro, def = B.creatures[i.entry.creature], bg = R.img[it.bg], V = it.kind === 'vesper', T = (s, x, y, c, o) => R.text(ctx, s, x, y, c, o);
    ctx.fillStyle = '#0a0608'; ctx.fillRect(0, 0, K.W, K.H); const fade = Math.min(1, t / 30); ctx.globalAlpha = fade; if (bg) ctx.drawImage(bg, 0, 0); ctx.globalAlpha = 1;
    // atmosphere (cheap): vesper = slow red light swell + drifting dust; spitter = bubbles rising inside the two yellow tanks + a faint lamp flicker
    if (V) { ctx.fillStyle = `rgba(150,10,12,${(0.05 + 0.04 * Math.sin(t * 0.05) + (t > 108 && t < 130 ? 0.07 : 0)) * fade})`; ctx.fillRect(0, 0, K.W, K.H); }
    else { ctx.fillStyle = `rgba(255,170,40,${(0.04 + 0.025 * Math.sin(t * 0.3) + (t % 61 < 2 ? 0.05 : 0)) * fade})`; ctx.fillRect(60, 0, 200, 150);
      [[8, 108, 14, 62], [472, 108, 14, 62]].forEach(([tx, ty, tw, th], k) => { for (let b = 0; b < 5; b++) { const ph = (t * (0.35 + b * 0.07) + b * 31 + k * 17) % th; ctx.fillStyle = 'rgba(230,240,120,0.7)'; ctx.fillRect(tx - (k ? tw : 0) + ((b * 5 + k * 3) % tw), ty + th - Math.round(ph), 1, b % 2 ? 2 : 1); } }); }
    ctx.fillStyle = 'rgba(8,4,6,0.34)'; ctx.fillRect(0, 0, 232, K.H);                           // local dark band behind the text only, never a global darkening
    const band = ctx.createLinearGradient(232, 0, 252, 0); band.addColorStop(0, 'rgba(8,4,6,0.34)'); band.addColorStop(1, 'rgba(8,4,6,0)'); ctx.fillStyle = band; ctx.fillRect(232, 0, 20, K.H);
    // the creature: real idle frames (vesper: its wings-folded -> unfurled 'intro' strip first). 1x, feet on the floor of the room, never clipped
    const art = it.art && R.img[it.art], [cw, ch] = def.cell, [ax, ay] = def.anchor, fx = V ? 372 : 366, fy = V ? 238 : 240, slide = ease((t - 30) / 60);
    let sheet = def.sheets.idle, fr = Math.floor(t / 7) % def.anims.idle.frames;
    if (V && def.sheets.intro && t < 190) { sheet = def.sheets.intro; fr = t < 60 ? 0 : Math.min(def.anims.intro.frames - 1, Math.floor((t - 60) / 22)); }
    if (art) { const x = Math.round(K.W - art.width - 8 + (1 - slide) * (art.width + 30)), y = 172 - (art.height >> 1); ctx.fillStyle = 'rgba(8,4,6,0.5)'; ctx.fillRect(x + 28, y + art.height - 8, art.width - 60, 6); ctx.drawImage(art, x, y); }      // a champion with its own painted portrait keeps it
    else if (slide > 0 && sheet) { ctx.fillStyle = 'rgba(8,4,6,0.55)'; ctx.fillRect(fx - 78, fy + 1, 156, 4); ctx.save(); ctx.imageSmoothingEnabled = false; ctx.globalAlpha = slide; const flip = def.nativeFacing === 1;      // the creature faces the information panel (left)
      ctx.translate(Math.round(fx + (1 - slide) * 40), fy); if (flip) ctx.scale(-1, 1); ctx.drawImage(sheet, fr * cw, 0, cw, ch, -ax, -ay, cw, ch); ctx.restore(); }
    const type = (s, t0, cps) => s.slice(0, Math.max(0, Math.floor((t - t0) * cps))), x0 = 16, wrap = (s, w, t0, cps, y, col) => { const L = String(s).split('\n').reduce((a, part) => a.concat(U.wrapLines(part, w)), []), shown = type(s, t0, cps).length; let used = 0; L.forEach((l, n) => { const part = l.slice(0, Math.max(0, shown - used)); used += l.length + 1; if (part) T(part, x0, y + n * 9, col, { shadow: false }); }); return y + L.length * 9; };
    T(type(it.round, 24, 1.0), x0, 12, '#b09a6a', { shadow: false });
    T(type(it.name, 40, 0.6), x0, 23, '#ffe08a', { font: 'font_big', outline: true });
    if (t > 40) { ctx.fillStyle = '#f5b53a'; ctx.fillRect(x0, 40, Math.min(196, (t - 40) * 4), 1); }
    if (it.sub) T(type(it.sub, 60, 0.7), x0, 44, '#d8b414', { shadow: false });
    // ONE layout for all eight: description and intelligence across the panel, then SIGNATURE ABILITIES and RATINGS as two top-to-bottom lists side by side
    const ab = it.abilities || [], wd = 224, lines = (s, w) => String(s).split('\n').reduce((a, part) => a.concat(U.wrapLines(part, w)), []), top = it.motto ? 67 : 58, yi = top + lines(it.desc, wd).length * 9 + 4, ya = yi + 10 + lines(it.intel, wd).length * 9 + 4, rx = x0 + 116;
    if (it.motto) T(type(it.motto, 66, 1.2), x0, 53, '#b09a6a', { shadow: false });
    wrap(it.desc, wd, 70, 2.2, top, '#ece2c8');
    if (t > 130) { T('WEAKNESS', x0, yi, '#b09a6a', { shadow: false }); wrap(it.intel, wd, 136, 2.2, yi + 10, '#c8e0c0'); }
    if (t > 200 && ab.length) { T('SIGNATURE ABILITIES', x0, ya, '#b09a6a', { shadow: false }); ab.forEach((a, n) => { const s = type(a, 206 + n * 10, 1.4); if (s) T(s, x0, ya + 10 + n * 9, '#f5b53a', { shadow: false }); }); }
    if (t > 250) ROWS.forEach(([lab, k], n) => { const yy = ya + 10 + n * 9, shown = Math.min(5, Math.floor((t - 250 - n * 10) / 6)); T(lab, rx, yy, '#b09a6a', { shadow: false }); for (let q = 0; q < Math.max(0, shown); q++) star(ctx, rx + 58 + q * 8, yy, q < i.entry.ratings[k]); });
    nextButton(ctx, t);
    if (t < 24) { ctx.fillStyle = `rgba(0,0,0,${1 - t / 24})`; ctx.fillRect(0, 0, K.W, K.H); }
  };
  G.drawIntro = function (ctx) {
    const i = this.intro; if (!i) return; if (i.entry.intro.stage) return this.drawIntroStage(ctx); if (i.entry.intro.arena) return this.drawIntroArena(ctx); const t = i.t, it = i.entry.intro, bg = R.img[it.bg], art = R.img[it.art], T = (s, x, y, c, o) => R.text(ctx, s, x, y, c, o);
    ctx.fillStyle = '#0a0608'; ctx.fillRect(0, 0, K.W, K.H);
    const fade = Math.min(1, t / 30), drift = Math.round(-Math.min(t, TOTAL) * 0.02);          // background parallax: 7 px over the whole sequence
    ctx.globalAlpha = fade; if (bg) { ctx.drawImage(bg, drift, 0); ctx.drawImage(bg, bg.width - 1, 0, 1, bg.height, bg.width + drift, 0, -drift + 1, bg.height); } ctx.globalAlpha = 1;
    // light flicker on the lamp side, dark band on the text side
    const fl = 0.05 + 0.03 * Math.sin(t * 0.37) + (t % 53 < 2 ? 0.05 : 0); ctx.fillStyle = `rgba(255,160,50,${fl * fade})`; ctx.fillRect(250, 0, 230, 150);
    ctx.fillStyle = 'rgba(8,4,6,0.52)'; ctx.fillRect(0, 0, 232, K.H); ctx.fillStyle = 'rgba(8,4,6,0.28)'; ctx.fillRect(232, 0, 8, K.H);
    // the creature art slides in on a smooth curve, then keeps creeping left
    const fx = 480 - art.width - 8, slide = ease((t - 40) / 70), ax = Math.round(fx + (1 - slide) * (art.width + 30) - Math.max(0, Math.min(t, TOTAL) - 110) * 0.03), ay = 150 - (art.height >> 1) + 22;
    ctx.fillStyle = 'rgba(8,4,6,0.5)'; ctx.fillRect(ax + 28, ay + art.height - 8, art.width - 60, 6);          // floor contact shadow
    ctx.drawImage(art, ax, ay);
    // floating dust
    ctx.fillStyle = '#ffc060'; motes.forEach((m, k) => { const x = (m.x + t * m.s * 0.8) % 480, y = (m.y - t * m.s * 0.5 + 270 * 4) % 270; ctx.globalAlpha = m.a * fade * (0.6 + 0.4 * Math.sin(t * 0.05 + k)); ctx.fillRect(Math.round(x), Math.round(y), 1, 1); }); ctx.globalAlpha = 1;
    // text (typed, left half)
    const type = (s, t0, cps) => s.slice(0, Math.max(0, Math.floor((t - t0) * cps))), x0 = 22;
    T(type(it.round, 110, 0.9), x0, 58, '#b09a6a', { shadow: false });
    T(type(it.name, 140, 0.55), x0, 72, '#ffe08a', { font: 'font_big', outline: true });
    if (t > 140) { ctx.fillStyle = '#f5b53a'; ctx.fillRect(x0, 92, Math.min(190, (t - 140) * 3), 1); }
    if (it.sub) T(type(it.sub, 150, 0.7), x0, 95, '#d8b414', { shadow: false });
    const txt = it.desc || it.text, y0 = it.sub ? 108 : 100, lines = U.wrapLines(txt, 196), shown = type(txt, 160, 1.9).length; let used = 0;
    lines.forEach((l, n) => { const part = l.slice(0, Math.max(0, shown - used)); used += l.length + 1; if (part) T(part, x0, y0 + n * 10, '#ece2c8', { shadow: false }); });
    let by = y0 + lines.length * 10 + 8;
    if (it.intel) { const il = U.wrapLines(it.intel, 196), n0 = 160 + Math.ceil(txt.length / 1.9) + 10; if (t > n0) { T('COMBAT INTELLIGENCE', x0, by, '#b09a6a', { shadow: false }); const sh = type(it.intel, n0 + 8, 1.9).length; let u2 = 0; il.forEach((l, n) => { const part = l.slice(0, Math.max(0, sh - u2)); u2 += l.length + 1; if (part) T(part, x0, by + 11 + n * 10, '#c8e0c0', { shadow: false }); }); } by += 12 + il.length * 10 + 6; }
    if (it.style && by < 238 && t > 330) { T('FIGHTING STYLE', x0, by, '#b09a6a', { shadow: false }); T(type(it.style, 330, 0.6), x0, by + 11, '#f5b53a'); }
    nextButton(ctx, t);
  };
})();
