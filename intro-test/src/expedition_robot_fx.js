/* The drone's moving parts, drawn over its sprite: its lights (lens shine, blue cells, lamps, sample tank), the pixel scan beam from its eye that it works with
   (the claw's pinch is two extra frames of the sprite sheet) and the extraction beam. Coordinates are logical world px (the world is drawn at 2x, so 0.5 is one screen pixel). Everything is a function of the tick counter: no state, no random(). */
(function () {
  const B = window.BTK, F = B.RobotFX = {};
  const rect = (ctx, c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x * 2) / 2, Math.round(y * 2) / 2, w, h); };
  const rnd = (a, b) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul((b | 0) + 7, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  /** additive soft light: a few stacked translucent discs */
  function glow(ctx, x, y, r, rgb, a) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 3; i++) { ctx.fillStyle = 'rgba(' + rgb + ',' + (a / 3) + ')'; ctx.beginPath(); ctx.arc(x, y, r * (1 - i * 0.3), 0, 6.2832); ctx.fill(); } ctx.restore(); }

  /** the lights of one view. v = { lens, cells, lamps, tank } in sprite px, (dx, dy) = where the sprite's top-left was drawn. o = { tier, low, pulse, drawing } */
  F.lights = function (ctx, v, dx, dy, t, o) {
    const X = x => dx + x / 2, Y = y => dy + y / 2;
    if (v.tank) {                                              // the sample tank: a green glow with bubbles, brighter while something is being drawn into it
      const x = X(v.tank[0]), y = Y(v.tank[1]), k = o.drawing ? 1 : 0;
      glow(ctx, x, y, 8 + k * 3, '90,255,90', 0.1 + 0.16 * k + 0.03 * Math.sin(t / 17));
      for (let i = 0; i < 3 + k * 3; i++) { const p = ((t * (k ? 0.045 : 0.018)) + rnd(i, 3)) % 1; rect(ctx, 'rgba(215,255,200,' + (0.9 * (1 - p)) + ')', x - 4 + rnd(i, 5) * 8, y + 2.5 - p * 5, 0.5, 0.5); }
    }
    (v.cells || []).forEach(([cx, cy, h], i) => {              // the blue cells: they breathe, and a bright charge climbs each one
      const x = X(cx), y = Y(cy), H = h / 2, strong = o.tier >= 3 ? 1 : 0.6, beat = 0.5 + 0.5 * Math.sin(t / 13 + i * 2.1);
      glow(ctx, x, y, H * 0.9 + 2 * strong, '60,200,255', (0.16 + 0.2 * beat) * strong);
      const p = ((t / 46) + i * 0.5) % 1; ctx.save(); ctx.globalCompositeOperation = 'lighter'; rect(ctx, 'rgba(200,255,255,' + (0.95 * strong) + ')', x - 1, y + H / 2 - p * H, 2, 1); rect(ctx, 'rgba(90,220,255,0.5)', x - 1, y + H / 2 - p * H + 1, 2, 1); ctx.restore();
      if (o.tier >= 3 && (t + i * 53) % 140 < 8) for (let k = 0; k < 4; k++) rect(ctx, '#d8ffff', x + (rnd(t >> 1, k + i) - 0.5) * 6, y - H / 2 + k * (H / 4) + rnd(t >> 1, k) , 0.5, 0.5);
    });
    (v.lamps || []).forEach(([cx, cy], i) => { if (((t >> 4) + i) % 3 === 0) return; const x = X(cx), y = Y(cy); glow(ctx, x, y, 2.5, '90,230,255', 0.35); rect(ctx, '#d0ffff', x - 0.5, y - 0.5, 1, 1); });
    if (v.lens) {                                              // the eye: a halo, a hot centre, a glint that slides across it and now and then a flare
      const x = X(v.lens[0]), y = Y(v.lens[1]), r = Math.max(1.5, v.lens[2] / 2), bad = o.low && (t >> 3) % 2, rgb = bad ? '255,90,60' : '80,240,255', flash = o.pulse > 0 ? o.pulse / 22 : 0;
      glow(ctx, x, y, r * 3.2 + flash * 12, rgb, 0.26 + 0.07 * Math.sin(t / 11) + flash * 0.5);
      glow(ctx, x, y, r, bad ? '255,170,120' : '200,255,255', 0.5);
      rect(ctx, '#ffffff', x - r * 0.55, y - r * 0.55, 1, 1);
      const ph = t % 150;
      if (ph < 20) rect(ctx, 'rgba(255,255,255,0.9)', x - r + (ph / 20) * r * 2, y - r * 0.2, 0.5, 1.5);
      else if (ph < 34) { const a = 1 - (ph - 20) / 14, len = r * 2.2 * a; ctx.save(); ctx.globalCompositeOperation = 'lighter'; rect(ctx, 'rgba(200,255,255,' + (a * 0.7) + ')', x - len, y, len * 2, 0.5); rect(ctx, 'rgba(200,255,255,' + (a * 0.45) + ')', x, y - len * 0.5, 0.5, len); ctx.restore(); }
    }
  };

  /** which beam a target calls for: the boss is cut (needs the saw), everything else is scanned */
  F.toolFor = (target, saw) => !target ? null : target.type === 'boss' ? (saw ? 'cut' : null) : 'scan';
  /** the work beam: a cone of pixel particles that lifts off the thing's own shape (never a box around it) and narrows into the drone's eye.
      eye is logical px; sil = { edge: [[x, y]], body: [[x, y]] } = the thing's outline and inside, logical px; ext 0..1 = how far the beam has reached; prog = the job's progress; col = colour of what is extracted */
  F.scan = function (ctx, kind, eye, sil, t, ext, prog, col) {
    if (!sil || !sil.edge.length) return;
    const cut = kind === 'cut', rgb = cut ? '255,80,55' : '90,235,255', edge = sil.edge, body = sil.body.length ? sil.body : sil.edge, big = body.length > 2400;
    const pick = (list, a, b) => list[Math.min(list.length - 1, (rnd(a, b) * list.length) | 0)];
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0, n = big ? 190 : 110; i < n; i++) {           // light drawn out of the thing: it lifts off the rim and narrows into the eye, so the cone keeps the thing's shape
      const clock = t * (0.022 + rnd(i, 1) * 0.018) + rnd(i, 2), p = clock % 1, lap = clock | 0;
      if (p > ext) continue;
      const q = pick(i % 4 ? edge : body, i + 11, lap), x = q[0] + (eye.x - q[0]) * p, y = q[1] + (eye.y - q[1]) * p, s = p < 0.3 ? 1 : 0.5;
      rect(ctx, 'rgba(' + rgb + ',' + (0.92 - 0.55 * p).toFixed(2) + ')', x, y, s, s);
      if (p < 0.07 && i % 4) rect(ctx, 'rgba(255,255,255,0.85)', q[0], q[1], 0.5, 0.5);
    }
    ctx.restore();
    if (ext >= 1) {
      const n = 6 + Math.round(16 * Math.min(1, prog)), c = col || (cut ? '#c01c20' : '#bff8ff');
      for (let i = 0; i < n; i++) {                             // extracted pixels: they lift off the thing and stream back into the eye
        const clock = t * (0.018 + rnd(i, 4) * 0.012) + rnd(i, 7), p = clock % 1, e = p * p, q = pick(body, i + 31, clock | 0);
        const d = Math.hypot(eye.x - q[0], eye.y - q[1]) || 1, arc = Math.sin(p * 3.1416) * (rnd(i, 11) - 0.5) * 9;
        const x = q[0] + (eye.x - q[0]) * e - (eye.y - q[1]) / d * arc, y = q[1] + (eye.y - q[1]) * e + (eye.x - q[0]) / d * arc, s = p < 0.6 ? 1 : 0.5;
        rect(ctx, 'rgba(5,3,5,0.6)', x + 0.5, y + 0.5, s, s); rect(ctx, c, x, y, s, s);
      }
    }
    if (cut && ext >= 1) {                                      // the cutting point on the rim: sparks and blood
      let h = edge[0], best = 1e9; for (let i = 0; i < edge.length; i += 5) { const d = Math.hypot(edge[i][0] - eye.x, edge[i][1] - eye.y); if (d < best) { best = d; h = edge[i]; } }
      const back = Math.atan2(eye.y - h[1], eye.x - h[0]);
      for (let i = 0; i < 12; i++) { const p = ((t + i * 3) % 12) / 12, a = back + (rnd(i, (t + i * 3) / 12) - 0.5) * 2.6, s = 6 + rnd(i, 9) * 13; rect(ctx, p < 0.35 ? '#fff3c0' : p < 0.7 ? '#ffb030' : '#c04010', h[0] + Math.cos(a) * s * p, h[1] + Math.sin(a) * s * p + 7 * p * p, 1, 1); }
      for (let i = 0; i < 10; i++) { const p = ((t + i * 5) % 22) / 22, a = rnd(i, 21) * 6.2832, s = 5 + rnd(i, 22) * 12; rect(ctx, i % 3 ? '#8a0e14' : '#c01c20', h[0] + Math.cos(a) * s * p, h[1] + Math.sin(a) * s * p * 0.6 - 9 * p + 16 * p * p, 1, 1); }
      glow(ctx, h[0], h[1], 9, '255,150,60', 0.3 + 0.2 * rnd(t, 2));
    }
    glow(ctx, eye.x, eye.y, 6 + Math.sin(t / 3), rgb, 0.45); rect(ctx, '#ffffff', eye.x - 1, eye.y - 1, 1.5, 1.5);
  };

  /** the extraction beam around the drone. k = how charged it is (0..1) */
  F.beam = function (ctx, x, y, t, k) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) { const w = (13 - i * 3.5) * (0.6 + 0.4 * k); ctx.fillStyle = 'rgba(70,210,230,' + (0.05 + 0.09 * k) + ')'; ctx.fillRect(x - w, y - 80, w * 2, 82); }
    ctx.strokeStyle = 'rgba(140,250,255,' + (0.18 + 0.4 * k) + ')'; ctx.lineWidth = 1;
    for (let i = 0; i < 3; i++) { const p = ((t / 34) + i / 3) % 1, rx = 20 - 9 * p; ctx.beginPath(); ctx.ellipse(x, y + 2 - p * 34 * k, rx, rx * 0.45, 0, 0, 6.2832); ctx.stroke(); }
    ctx.restore();
    for (let i = 0; i < 4 + Math.round(22 * k); i++) { const p = ((t * 0.02 * (1 + rnd(i, 1))) + rnd(i, 2)) % 1; rect(ctx, 'rgba(200,255,255,' + (1 - p) + ')', x + (rnd(i, 3) - 0.5) * 26 * (1 - p * 0.5), y + 3 - p * 52, 0.5 + (i % 3 ? 0 : 0.5), 1 + (i % 4 ? 0 : 1)); }
    glow(ctx, x, y, 16 + 8 * k, '90,230,240', 0.12 + 0.28 * k);
  };
})();
