/* Cinematic sequencer: a tiny timeline player for canvas cutscenes (no video, no frameworks).
   A cinematic is data (data/cinematics.js): scenes[] each with
     dur      ticks (60 Hz)           fadeIn / fadeOut   ticks of black at the scene edges
     layers   [ {kind:'img'|'arena'|'lab'|'sprite'|'fn', ...} ]  drawn back to front inside the camera transform
     cam      { cx:[a,b], cy:[a,b], z:[a,b] }  camera centre and zoom, eased linearly across the scene (slow pan / slow zoom)
     text     [ {t0, t1, s, y, col, font, cps} ]  typed in, faded out at t1 (screen space, wrapped, centered)
     sfx      [ {t, n} ]  sound events fired once at scene tick t  (n is any B.sound / Audio.play name)
     top      optional fn(ctx,t,p,g) drawn above everything, screen space (reports, flashes)
   Any key or click skips the whole thing at once. Used for the new-campaign intro; the same player can run any other cinematic definition. */
(function () {
  const B = window.BTK, R = B.Render, K = B.K, G = B.Game.prototype, U = B.UI, C = B.Cine = { defs: {}, imgs: {} };
  const lerp = (a, b, p) => a + (b - a) * p, rng = (a, p) => Array.isArray(a) ? lerp(a[0], a[1], p) : (a == null ? 0 : a);
  C.img = function (path) {                                 // lazy, cached: scene art is only fetched when a cinematic that needs it plays
    let e = C.imgs[path]; if (!e) { e = C.imgs[path] = { im: null }; const im = new Image(); im.onload = () => { e.im = im; }; im.src = path + '?v=' + B.VERSION; } return e.im;
  };
  C.preload = d => d.scenes.forEach(s => { (s.layers || []).forEach(l => { if (l.src) C.img(l.src); }); (s.preload || []).forEach(C.img); });
  C.total = d => d.scenes.reduce((a, s) => a + s.dur, 0);
  G.beginCine = function (id, onDone) {
    const d = C.defs[id]; if (!d) { onDone && onDone(); return; } C.preload(d);
    this.cine = { id, def: d, i: 0, t: 0, done: false, onDone, fired: {}, gt: 0, skipT: -1 }; this.state = 'cine'; this.menuSel = 0;
  };
  G.skipCine = function () { const c = this.cine; if (!c || c.done) return; c.done = true; this.cine = null; if (c.onDone) c.onDone(true); };
  G.stepCine = function () {
    const c = this.cine; if (!c || c.done) return; const sc = c.def.scenes[c.i]; c.gt++;
    (sc.sfx || []).forEach((e, k) => { if (c.t === e.t) { if (e.n.indexOf('crowd:') === 0) B.Audio.crowd(e.n.slice(6)); else B.sound(e.n); } });
    if (++c.t >= sc.dur) { c.t = 0; c.i++; if (c.i >= c.def.scenes.length) { c.done = true; this.cine = null; if (c.onDone) c.onDone(false); } }
  };
  G.drawCine = function (ctx) {
    const c = this.cine; ctx.fillStyle = '#050304'; ctx.fillRect(0, 0, K.W, K.H); if (!c) return;
    const sc = c.def.scenes[c.i], t = c.t, p = t / sc.dur, cam = sc.cam || {}, z = rng(cam.z || 1, p), cx = rng(cam.cx == null ? 240 : cam.cx, p), cy = rng(cam.cy == null ? 135 : cam.cy, p);
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, K.W, K.H); ctx.clip();
    ctx.translate(K.W / 2, K.H / 2); ctx.scale(z, z); ctx.translate(-Math.round(cx), -Math.round(cy));
    (sc.layers || []).forEach(l => { if (l.from != null && t < l.from) return; if (l.to != null && t > l.to) return; const a = l.a == null ? 1 : rng(l.a, p); if (a <= 0) return; ctx.globalAlpha = a; this.cineLayer(ctx, l, t, p, c); ctx.globalAlpha = 1; });
    ctx.restore();
    if (sc.top) sc.top(ctx, t, p, this);
    if (c.def.cinema) C.cinema(ctx, c, sc, t);
    // typed text (screen space): wrapped, centered, fades out at t1
    (sc.text || []).forEach(x => {
      if (t < x.t0) return; const cps = x.cps || 0.9, shown = Math.min(x.s.length, Math.floor((t - x.t0) * cps)), out = x.t1 ? Math.max(0, Math.min(1, (x.t1 - t) / 24)) : 1; if (out <= 0) return;
      const full = U.wrapLines(x.s, x.w || 360); let used = 0; ctx.globalAlpha = out;
      full.forEach((ln, i) => { const part = ln.slice(0, Math.max(0, shown - used)); used += ln.length + 1; if (part) R.text(ctx, part, x.x == null ? 240 : x.x, (x.y || 214) + i * 12, x.col || '#e8dcc0', { align: x.align || 'center', outline: true, font: x.font }); });
      ctx.globalAlpha = 1;
    });
    const fi = sc.fadeIn == null ? 24 : sc.fadeIn, fo = sc.fadeOut == null ? 24 : sc.fadeOut, k = Math.max(t < fi ? 1 - t / fi : 0, sc.dur - t < fo ? 1 - (sc.dur - t) / fo : 0);
    if (k > 0) { ctx.fillStyle = 'rgba(0,0,0,' + Math.min(1, k) + ')'; ctx.fillRect(0, 0, K.W, K.H); }
    if (c.gt > 40) R.text(ctx, 'ANY KEY  SKIP', 474, 258, 'rgba(160,140,110,0.55)', { align: 'right', shadow: false });
  };
  /** film finish: letterbox bars slide in, a stepped vignette, grain, and a rare projector flicker */
  C.cinema = function (ctx, c, sc, t) {
    const bar = Math.round(20 * Math.min(1, c.gt / 60) * (sc.noBars ? 0 : 1));
    for (let i = 0; i < 5; i++) { ctx.strokeStyle = 'rgba(0,0,0,' + (0.05 + i * 0.035).toFixed(3) + ')'; ctx.lineWidth = 8; ctx.strokeRect(4 - i * 8 + 4, 4 - i * 8 + 4, K.W - 8 + i * 16 - 8, K.H - 8 + i * 16 - 8); }
    for (let i = 0; i < 70; i++) { ctx.fillStyle = Math.random() < 0.5 ? 'rgba(255,240,210,0.10)' : 'rgba(0,0,0,0.16)'; ctx.fillRect((Math.random() * K.W) | 0, (Math.random() * K.H) | 0, 1, 1); }
    if (c.gt % 331 > 326) { ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(0, 0, K.W, K.H); }
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, K.W, bar); ctx.fillRect(0, K.H - bar, K.W, bar);
  };
  G.cineLayer = function (ctx, l, t, p, c) {
    if (l.kind === 'img') { const im = C.img(l.src); if (im) ctx.drawImage(im, Math.round(rng(l.x, p)), Math.round(rng(l.y, p)), l.w || im.width, l.h || im.height); }
    else if (l.kind === 'arena') { R.arena(ctx, Math.round(rng(l.camX, p)), 0, 7); }
    else if (l.kind === 'lab') { B.Lab.power = rng(l.power, p); B.Lab.drawScene(ctx, this, null); B.Lab.power = 1; }
    else if (l.kind === 'sprite') {
      const d = l.def === 'stage' ? B.STAGES[B.Lab.stage ? B.Lab.stage() : 1] : B.creatures[l.def]; if (!d || !d.sheets) return;
      const an = d.anims[l.anim || 'idle'], sh = d.sheets[l.anim || 'idle'] || d.sheets.idle; if (!sh) return; const fi = Math.floor(c.gt / (an.ticks || 4)) % an.frames, [cw, ch] = d.cell, [ax, ay] = d.anchor, flip = (l.dir || 1) !== d.nativeFacing, x = Math.round(rng(l.x, p)), y = Math.round(rng(l.y, p));
      ctx.save(); ctx.translate(x, y); if (flip) ctx.scale(-1, 1); ctx.drawImage(sh, fi * cw, 0, cw, ch, -ax, -ay, cw, ch); ctx.restore();
    } else if (l.kind === 'fn') l.draw(ctx, t, p, this, c);
  };
  // reuse hook: the same player drives any definition in B.Cine.defs
  G.cinePlaying = function () { return this.state === 'cine'; };
})();
