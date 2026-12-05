/* Reusable pre-fight opponent introduction. Everything it shows comes from the championship entry (data/lab.js `intro`: round, name, text, style, art, bg),
   so the next opponent only needs data and two images. Cheap canvas effects only: no deformation of the artwork, no per-frame allocation.
   Timeline (60 Hz): 0-30 background fades in | 40-110 art slides in from the right | 110+ round, name, text and style are typed | 360 fight (any key or click skips). */
(function () {
  const B = window.BTK, R = B.Render, K = B.K, G = B.Game.prototype, U = B.UI, TOTAL = 360;
  const motes = []; for (let i = 0; i < 28; i++) motes.push({ x: (i * 97) % 480, y: (i * 61) % 270, s: 0.15 + (i % 5) * 0.05, a: 0.25 + (i % 4) * 0.12 });
  const ease = t => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
  G.beginIntro = function (entry) { this.intro = { entry, t: 0, done: false }; this.state = 'intro'; this.menuSel = 0; B.sound('door'); };
  G.skipIntro = function () { const i = this.intro; if (!i || i.done) return; i.done = true; (this.introSeen = this.introSeen || {})[i.entry.id] = true; this.launchFight(i.entry); };
  G.stepIntro = function () {
    const i = this.intro; if (!i || i.done) return; const it = i.entry.intro; if (it.arena) { if (it.kind === 'vesper') { if (i.t === 24) B.sound('pressure'); if (i.t === 100) { B.sound('spasm'); if (B.Arena && B.Arena.ready) B.Arena.event('hit', 3, 600); } if (i.t === 176) B.sound('screech'); } else { if (i.t === 50) B.sound('sacs'); if (i.t === 176) B.sound('screech'); if (i.t === 236) B.sound('sacs'); } }
    if (++i.t >= TOTAL) this.skipIntro();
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
    if (t > 20 && Math.floor(t / 30) % 2 === 0) T('Press any key or click to skip', 240, 258, '#8a7660', { align: 'center', shadow: false });
    if (t < 24) { ctx.fillStyle = `rgba(0,0,0,${1 - t / 24})`; ctx.fillRect(0, 0, K.W, K.H); } if (t > TOTAL - 20) { ctx.fillStyle = `rgba(0,0,0,${(t - (TOTAL - 20)) / 20})`; ctx.fillRect(0, 0, K.W, K.H); }
  };
  G.drawIntro = function (ctx) {
    const i = this.intro; if (!i) return; if (i.entry.intro.arena) return this.drawIntroArena(ctx); const t = i.t, it = i.entry.intro, bg = R.img[it.bg], art = R.img[it.art], T = (s, x, y, c, o) => R.text(ctx, s, x, y, c, o);
    ctx.fillStyle = '#0a0608'; ctx.fillRect(0, 0, K.W, K.H);
    const fade = Math.min(1, t / 30), drift = Math.round(-t * 0.02);          // background parallax: 7 px over the whole sequence
    ctx.globalAlpha = fade; if (bg) { ctx.drawImage(bg, drift, 0); ctx.drawImage(bg, bg.width - 1, 0, 1, bg.height, bg.width + drift, 0, -drift + 1, bg.height); } ctx.globalAlpha = 1;
    // light flicker on the lamp side, dark band on the text side
    const fl = 0.05 + 0.03 * Math.sin(t * 0.37) + (t % 53 < 2 ? 0.05 : 0); ctx.fillStyle = `rgba(255,160,50,${fl * fade})`; ctx.fillRect(250, 0, 230, 150);
    ctx.fillStyle = 'rgba(8,4,6,0.52)'; ctx.fillRect(0, 0, 232, K.H); ctx.fillStyle = 'rgba(8,4,6,0.28)'; ctx.fillRect(232, 0, 8, K.H);
    // the creature art slides in on a smooth curve, then keeps creeping left
    const fx = 480 - art.width - 8, slide = ease((t - 40) / 70), ax = Math.round(fx + (1 - slide) * (art.width + 30) - Math.max(0, t - 110) * 0.03), ay = 150 - (art.height >> 1) + 22;
    ctx.fillStyle = 'rgba(8,4,6,0.5)'; ctx.fillRect(ax + 28, ay + art.height - 8, art.width - 60, 6);          // floor contact shadow
    ctx.drawImage(art, ax, ay);
    // floating dust
    ctx.fillStyle = '#ffc060'; motes.forEach((m, k) => { const x = (m.x + t * m.s * 0.8) % 480, y = (m.y - t * m.s * 0.5 + 270 * 4) % 270; ctx.globalAlpha = m.a * fade * (0.6 + 0.4 * Math.sin(t * 0.05 + k)); ctx.fillRect(Math.round(x), Math.round(y), 1, 1); }); ctx.globalAlpha = 1;
    // text (typed, left half)
    const type = (s, t0, cps) => s.slice(0, Math.max(0, Math.floor((t - t0) * cps))), x0 = 22;
    T(type(it.round, 110, 0.9), x0, 58, '#b09a6a', { shadow: false });
    T(type(it.name, 140, 0.55), x0, 72, '#ffe08a', { font: 'font_big', outline: true });
    if (t > 140) { ctx.fillStyle = '#f5b53a'; ctx.fillRect(x0, 92, Math.min(190, (t - 140) * 3), 1); }
    const lines = U.wrapLines(it.text, 196), shown = type(it.text, 150, 1.9).length; let used = 0;
    lines.forEach((l, n) => { const part = l.slice(0, Math.max(0, shown - used)); used += l.length + 1; if (part) T(part, x0, 100 + n * 10, '#ece2c8', { shadow: false }); });
    if (t > 255) { T('FIGHTING STYLE', x0, 100 + lines.length * 10 + 12, '#b09a6a', { shadow: false }); T(type(it.style, 255, 0.6), x0, 100 + lines.length * 10 + 23, '#f5b53a'); }
    if (t > 20 && Math.floor(t / 30) % 2 === 0) T('Press any key or click to skip', 240, 258, '#8a7660', { align: 'center', shadow: false });
    if (t > TOTAL - 20) { ctx.fillStyle = `rgba(0,0,0,${(t - (TOTAL - 20)) / 20})`; ctx.fillRect(0, 0, K.W, K.H); }
  };
})();
