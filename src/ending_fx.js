/* Ending cinematics: living backgrounds and ONE shared finish, so thirteen different paintings read as one film.
   B.EndingFX.scene(ctx, t, art)  - animated light and particles for one still (data below, 480x270 picture coordinates)
   B.EndingFX.grade(ctx, t, lin)  - the shared finish: one warm film cast + a per-lineage tint, a smooth vignette, grain
   Every light is a radial gradient that eases to ZERO alpha at its own radius, and is painted with additive blending, so no light ever shows a rectangular edge.
   Everything is a pure function of the scene tick t (60 Hz): nothing is stored, nothing drifts, a scene can be re-entered at any time. */
(function () {
  const B = window.BTK, W = 480, H = 270, TAU = Math.PI * 2;
  const frac = v => v - Math.floor(v), h = n => frac(Math.sin(n * 127.1 + 311.7) * 43758.5453);      // stable pseudo-random per particle
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /** a soft light: alpha falls off with a squared ease and reaches exactly 0 at r, so the square it is painted in never shows */
  function glow(ctx, x, y, r, rgb, a) {
    if (a <= 0.002) return; const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    for (let i = 0; i <= 10; i++) { const k = i / 10; g.addColorStop(k, 'rgba(' + rgb + ',' + (a * (1 - k) * (1 - k) * (1 - k * 0.15)).toFixed(4) + ')'); }
    g.addColorStop(1, 'rgba(' + rgb + ',0)'); ctx.fillStyle = g; ctx.fillRect(Math.floor(x - r), Math.floor(y - r), Math.ceil(r * 2) + 2, Math.ceil(r * 2) + 2);
  }
  const LIGHT = ctx => { ctx.globalCompositeOperation = 'lighter'; }, NORMAL = ctx => { ctx.globalCompositeOperation = 'source-over'; };
  const lvl = (mode, t, sp, ph) => mode === 'flicker' ? clamp(0.82 + 0.1 * Math.sin(t * sp * 7 + ph) + 0.08 * Math.sin(t * sp * 17.3 + ph * 2.1) + (h(Math.floor(t * sp * 3) + ph) < 0.07 ? -0.35 : 0), 0.25, 1.1)
    : mode === 'blink' ? (Math.sin(t * sp + ph) > 0.55 ? 1 : 0.18) : 0.78 + 0.22 * Math.sin(t * sp + ph);

  const E = {
    glow: (ctx, t, [x, y, r, rgb, a, sp, mode, ph]) => { LIGHT(ctx); glow(ctx, x, y, r, rgb, a * lvl(mode || 'pulse', t, sp || 0.04, ph || 0)); NORMAL(ctx); },
    /** tiny lit specks drifting through a region; dir -1 rises, 1 falls, 0 floats */
    motes: (ctx, t, [x0, y0, x1, y1, n, rgb, dir, sp]) => {
      LIGHT(ctx); const w = x1 - x0, hh = y1 - y0; sp = sp || 0.12;
      for (let i = 0; i < n; i++) { const ph = h(i * 3.1), life = frac(t * sp / hh * 3 + ph), y = dir < 0 ? y1 - life * hh : dir > 0 ? y0 + life * hh : y0 + h(i * 7.7) * hh + Math.sin(t * 0.01 + i) * 6;
        const x = x0 + h(i * 1.7) * w + Math.sin(t * 0.017 + i * 2.3) * 5, a = Math.sin(clamp(life, 0, 1) * Math.PI) * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 0.07 + i * 5)));
        ctx.fillStyle = 'rgba(' + rgb + ',' + (a * 0.7).toFixed(3) + ')'; ctx.fillRect(Math.round(x), Math.round(y), h(i * 9.1) < 0.2 ? 2 : 1, h(i * 9.1) < 0.2 ? 2 : 1); }
      NORMAL(ctx);
    },
    /** bubbles rising in a tank: a 1 px ring that wobbles sideways and a bright pixel on it */
    bubbles: (ctx, t, [x0, y0, x1, y1, n, rgb]) => {
      LIGHT(ctx); const hh = y1 - y0;
      for (let i = 0; i < n; i++) { const life = frac(t * (0.0035 + h(i * 2.2) * 0.004) + h(i)), y = y1 - life * hh, x = x0 + h(i * 4.4) * (x1 - x0) + Math.sin(t * 0.03 + i * 3) * 2.5, s = 1 + Math.floor(h(i * 6.6) * 3), a = Math.sin(life * Math.PI) * 0.5;
        ctx.fillStyle = 'rgba(' + rgb + ',' + a.toFixed(3) + ')'; ctx.fillRect(Math.round(x), Math.round(y), s, 1); ctx.fillRect(Math.round(x), Math.round(y) + s, s, 1); ctx.fillRect(Math.round(x) - 1, Math.round(y) + 1, 1, s - 1 > 0 ? s - 1 : 1); ctx.fillRect(Math.round(x) + s, Math.round(y) + 1, 1, s - 1 > 0 ? s - 1 : 1); }
      NORMAL(ctx);
    },
    /** soft rising puffs (smoke / steam): big, very faint radial blobs that grow and fade */
    steam: (ctx, t, [x, y, w, n, rgb, a, rise]) => {
      rise = rise || 46; for (let i = 0; i < n; i++) { const life = frac(t / 260 + i / n + h(i) * 0.3), px = x + (h(i * 5.5) - 0.5) * w + Math.sin(t * 0.012 + i * 2) * 5 * life + life * 7, py = y - life * rise, r = 9 + life * 20; glow(ctx, px, py, r, rgb, a * Math.sin(life * Math.PI) * 0.9); }
    },
    drip: (ctx, t, [x, y, len, rgb, period, ph]) => {
      period = period || 150; const k = ((t + (ph || 0)) % period) / period; if (k < 0.62) return; const q = (k - 0.62) / 0.38, yy = y + q * q * len;
      ctx.fillStyle = 'rgba(' + rgb + ',' + (0.85 - q * 0.5).toFixed(3) + ')'; ctx.fillRect(Math.round(x), Math.round(yy), 1, 2 + Math.round(q * 2)); if (q > 0.95) { LIGHT(ctx); glow(ctx, x, y + len, 7, rgb, 0.18); NORMAL(ctx); }
    },
    rain: (ctx, t, [x0, y0, x1, y1, n, rgb]) => {
      const hh = y1 - y0; ctx.fillStyle = 'rgba(' + rgb + ',0.32)'; for (let i = 0; i < n; i++) { const life = frac(t / 22 + h(i * 2.9)), x = x0 + h(i * 8.3) * (x1 - x0) - life * 5, y = y0 + life * hh; ctx.fillRect(Math.round(x), Math.round(y), 1, 3); }
    },
    /** colour-cycling light: amber -> red -> steel blue, a slow loop (the tank that is only a shape) */
    cycle: (ctx, t, [x, y, r, a]) => {
      const k = frac(t / 540) * 3, i = Math.floor(k), f = k - i, C = [[255, 170, 60], [255, 70, 50], [90, 150, 255]], c1 = C[i % 3], c2 = C[(i + 1) % 3], m = f * f * (3 - 2 * f), c = c1.map((v, j) => Math.round(v + (c2[j] - v) * m)).join(',');
      LIGHT(ctx); glow(ctx, x, y, r, c, a); glow(ctx, x, y, r * 0.55, c, a * 0.5); NORMAL(ctx);
    },
    /** a roaming alarm light: a very wide, faint red glow that sweeps the room */
    sweep: (ctx, t, [y, r, rgb, a, sp]) => { LIGHT(ctx); glow(ctx, 240 + 230 * Math.sin(t * (sp || 0.03)), y, r, rgb, a); NORMAL(ctx); },
    /** security camera: a slow rolling bar of brighter lines and a little interference */
    cam: (ctx, t) => {
      const y = ((t * 0.6) % (H + 60)) - 30; for (let i = -14; i < 14; i += 2) { const a = 0.06 * (1 - Math.abs(i) / 14); ctx.fillStyle = 'rgba(200,255,220,' + a.toFixed(3) + ')'; ctx.fillRect(0, Math.round(y + i), W, 1); }
      if (h(Math.floor(t / 7)) < 0.09) { const yy = Math.floor(h(Math.floor(t / 7) + 3) * H); ctx.fillStyle = 'rgba(220,255,230,0.10)'; ctx.fillRect(0, yy, W, 1 + Math.floor(h(t) * 2)); }
    },
    /** the whole picture breathes: a very gentle overall brightness swell (never a box: it is a full-frame wash) */
    breathe: (ctx, t, [rgb, a, sp]) => { LIGHT(ctx); ctx.fillStyle = 'rgba(' + rgb + ',' + (a * (0.5 + 0.5 * Math.sin(t * (sp || 0.02)))).toFixed(4) + ')'; ctx.fillRect(0, 0, W, H); NORMAL(ctx); }
  };

  const AMBER = '255,176,80', GOLD = '255,214,130', GREEN = '150,255,120', RED = '255,70,50', STEEL = '150,190,220', WHITE = '255,244,225';
  // ---------------------------------------------------------------------------------------------- per picture (coordinates inside the 480x270 art)
  const FX = {
    dev_1: [['glow', 235, 6, 130, AMBER, 0.20, 0.025, 'pulse'], ['glow', 235, 130, 70, AMBER, 0.10, 0.018, 'pulse', 2], ['motes', 150, 14, 300, 190, 34, AMBER, 0, 0.10], ['glow', 95, 8, 50, AMBER, 0.12, 0.03, 'flicker', 1], ['glow', 375, 8, 50, AMBER, 0.12, 0.03, 'flicker', 3]],
    dev_2: [['glow', 240, 120, 170, GREEN, 0.10, 0.025, 'pulse'], ['bubbles', 105, 30, 450, 205, 26, '190,255,150'], ['glow', 65, 40, 40, AMBER, 0.2, 0.03, 'flicker', 1], ['glow', 455, 40, 40, AMBER, 0.2, 0.03, 'flicker', 4]],
    dev_3: [['glow', 225, 120, 150, GREEN, 0.09, 0.025, 'pulse'], ['bubbles', 90, 35, 360, 190, 22, '190,255,150'], ['glow', 232, 215, 90, AMBER, 0.07, 0.02, 'pulse', 2]],
    dev_4: [['glow', 240, 130, 220, GREEN, 0.09, 0.02, 'pulse'], ['bubbles', 20, 30, 460, 235, 38, '190,255,150'], ['drip', 24, 20, 60, '170,255,120', 190, 0], ['drip', 232, 8, 70, '170,255,120', 230, 60]],
    nm_1: [['sweep', 50, 150, RED, 0.16, 0.03], ['glow', 240, 12, 90, RED, 0.34, 0.11, 'blink'], ['drip', 258, 120, 55, '170,255,80', 140, 0], ['drip', 300, 128, 50, '170,255,80', 190, 70], ['steam', 95, 24, 30, 3, '255,120,100', 0.07], ['steam', 385, 34, 30, 3, '255,120,100', 0.07], ['glow', 335, 200, 40, '190,255,100', 0.10, 0.03, 'pulse']],
    nm_2: [['glow', 340, 200, 60, '190,255,100', 0.10, 0.04, 'pulse'], ['drip', 262, 70, 50, '170,255,80', 160, 0], ['drip', 410, 90, 55, '170,255,80', 210, 90], ['cam']],
    nm_3: [['glow', 350, 85, 120, '255,170,80', 0.20, 0.02, 'pulse'], ['steam', 38, 58, 14, 3, '70,60,70', 0.10, 40], ['steam', 88, 56, 14, 3, '70,60,70', 0.10, 40], ['steam', 120, 52, 14, 3, '70,60,70', 0.10, 40], ['steam', 202, 235, 50, 3, '200,190,200', 0.06, 30], ['motes', 40, 60, 450, 250, 26, '255,190,120', 0, 0.08]],
    jug_0: [['glow', 240, 4, 120, GOLD, 0.20, 0.02, 'pulse'], ['motes', 165, 20, 270, 210, 36, GOLD, 0, 0.1], ['glow', 235, 175, 70, GOLD, 0.08, 0.018, 'pulse', 3]],
    jug_2: [['steam', 70, 75, 50, 4, '255,160,150', 0.13, 50], ['steam', 450, 75, 50, 4, '255,160,150', 0.13, 50], ['glow', 240, 150, 170, '255,60,40', 0.10, 0.05, 'flicker', 0], ['rain', 25, 125, 120, 175, 20, '235,240,255'], ['rain', 355, 100, 470, 160, 20, '235,240,255'], ['motes', 120, 120, 380, 200, 22, '255,235,225', 0, 0.2]],
    jug_3: [['steam', 28, 120, 30, 3, '230,190,170', 0.10, 40], ['steam', 455, 150, 30, 3, '230,190,170', 0.10, 40], ['glow', 395, 110, 70, '255,160,70', 0.16, 0.035, 'flicker', 5], ['drip', 52, 42, 60, '190,210,230', 150, 0], ['drip', 455, 55, 60, '190,210,230', 210, 80], ['motes', 60, 120, 440, 220, 18, '255,190,120', 0, 0.08]],
    true_1: [['glow', 240, 4, 120, GOLD, 0.18, 0.02, 'pulse'], ['glow', 110, 158, 70, GOLD, 0.16, 0.022, 'pulse', 0], ['glow', 240, 152, 70, GOLD, 0.16, 0.022, 'pulse', 2.1], ['glow', 372, 152, 70, GOLD, 0.16, 0.022, 'pulse', 4.2], ['glow', 240, 80, 80, GOLD, 0.10, 0.018, 'pulse', 1], ['motes', 20, 20, 460, 235, 46, GOLD, -1, 0.1]],
    true_2: [['glow', 175, 118, 80, AMBER, 0.14, 0.05, 'flicker', 0], ['glow', 295, 108, 80, RED, 0.12, 0.05, 'flicker', 2], ['glow', 415, 115, 80, STEEL, 0.13, 0.05, 'flicker', 4], ['glow', 222, 22, 70, AMBER, 0.14, 0.03, 'pulse'], ['rain', 245, 8, 468, 70, 38, '170,190,230'], ['steam', 375, 152, 4, 2, '230,220,210', 0.12, 20], ['motes', 20, 40, 460, 230, 18, AMBER, 0, 0.06]],
    true_3: [['cycle', 240, 58, 150, 0.17], ['glow', 100, 18, 50, AMBER, 0.2, 0.03, 'flicker', 1], ['glow', 380, 18, 50, AMBER, 0.2, 0.03, 'flicker', 4], ['motes', 120, 20, 360, 190, 26, '255,205,150', 0, 0.09]]
  };
  const GENERIC = { devourer: [['motes', 0, 0, 480, 270, 30, AMBER, -1, 0.07], ['breathe', AMBER, 0.02, 0.02]], nightmare: [['motes', 0, 0, 480, 270, 30, '255,110,90', -1, 0.07], ['breathe', RED, 0.02, 0.025]], juggernaut: [['motes', 0, 0, 480, 270, 30, STEEL, -1, 0.07], ['breathe', STEEL, 0.02, 0.02]], true: [['motes', 0, 0, 480, 270, 40, GOLD, -1, 0.07], ['breathe', GOLD, 0.02, 0.02]] };

  /** the shared finish. The cast is the same warm film stock for every ending; the tint only leans it toward the lineage. */
  const TINT = { devourer: '255,170,70', nightmare: '255,70,60', juggernaut: '120,170,210', true: '255,215,140' };
  function grade(ctx, t, lin) {
    ctx.fillStyle = 'rgba(255,176,90,0.055)'; ctx.fillRect(0, 0, W, H);                         // one warm film cast for all
    ctx.fillStyle = 'rgba(' + (TINT[lin] || TINT.true) + ',0.05)'; ctx.fillRect(0, 0, W, H);   // a lean toward the lineage
    const v = ctx.createRadialGradient(W / 2, H / 2 - 8, 110, W / 2, H / 2, 300); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(0.55, 'rgba(0,0,0,0.16)'); v.addColorStop(1, 'rgba(0,0,0,0.55)');
    ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);                                                 // a smooth vignette (no stepped rings)
    for (let i = 0; i < 46; i++) { const k = i * 7 + (t % 97) * 13; ctx.fillStyle = h(k * 1.3) < 0.5 ? 'rgba(255,236,205,0.07)' : 'rgba(0,0,0,0.12)'; ctx.fillRect(Math.floor(h(k) * W), Math.floor(h(k + 5.5) * H), 1, 1); }      // grain
    if (t % 420 > 414) { ctx.fillStyle = 'rgba(0,0,0,0.08)'; ctx.fillRect(0, 0, W, H); }          // a rare projector dip
  }
  function scene(ctx, t, art, lin) {
    const list = (art && FX[art]) || GENERIC[lin] || GENERIC.true;
    list.forEach(e => { const f = E[e[0]]; if (f) f(ctx, t, e.slice(1)); });
  }
  B.EndingFX = { scene, grade, FX, glow };
})();
