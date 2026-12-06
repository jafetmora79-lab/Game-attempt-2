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
  /** the scanned box per target type: width, height above the ground point */
  F.BOX = { node: [20, 20], scavenger: [20, 18], boss: [46, 38], relay: [30, 36], cell: [18, 28], code: [22, 20] };

  /** the work beam: a dithered cone of square pixels from the eye, a scan line sweeping the thing, corner brackets, and what it takes flying back as pixels.
      eye and foot are logical px; box = [w, h]; ext 0..1 = how far the beam has reached; prog = the job's progress; col = colour of what is extracted */
  F.scan = function (ctx, kind, eye, foot, box, t, ext, prog, col) {
    const cut = kind === 'cut', rgb = cut ? '255,70,50' : '80,235,255', w = box[0], h = box[1], tx = foot.x, ty = foot.y - h / 2;
    const dx = tx - eye.x, dy = ty - eye.y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d, reach = Math.max(0, d - Math.min(w, h) * 0.2), wide = Math.min(w, h) * 0.45;
    const px = (c, x, y, sw, sh) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), sw || 1, sh || 1); };
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let s = 2; s <= reach * ext; s++) {                    // the cone, one pixel column at a time
      const half = 0.6 + wide * s / (reach || 1), cx = eye.x + ux * s, cy = eye.y + uy * s, band = ((s - t * 0.8) % 7 + 7) % 7 < 1.5;
      for (let k = -Math.round(half); k <= Math.round(half); k++) {
        const x = Math.round(cx - uy * k), y = Math.round(cy + ux * k), edge = Math.abs(k) >= Math.round(half);
        if (!edge && !band && ((x + y + (t >> 2)) & 1)) continue;
        px('rgba(' + rgb + ',' + (edge ? 0.55 : band ? 0.34 : 0.16) + ')', x, y);
      }
    }
    if (ext >= 1) {
      const x0 = Math.round(foot.x - w / 2), y0 = Math.round(foot.y - h), sweep = Math.round((0.5 - 0.5 * Math.cos(t / 8)) * (h - 1)), up = Math.sin(t / 8) > 0 ? -1 : 1;
      px('rgba(' + rgb + ',0.95)', x0, y0 + sweep, w, 1); px('rgba(255,255,255,0.9)', x0 + ((t * 2) % w), y0 + sweep, 2, 1);
      for (let i = 1; i <= 3; i++) { const yy = y0 + sweep + up * i; if (yy >= y0 && yy < y0 + h) for (let x = x0 + (i & 1); x < x0 + w; x += 1 + i) px('rgba(' + rgb + ',' + (0.4 - i * 0.1) + ')', x, yy); }
      const in_ = (t >> 3) % 2;                                    // brackets that breathe in and out by one pixel
      [[x0 - 2 + in_, y0 - 2 + in_, 1, 1], [x0 + w + 1 - in_, y0 - 2 + in_, -1, 1], [x0 - 2 + in_, y0 + h + 1 - in_, 1, -1], [x0 + w + 1 - in_, y0 + h + 1 - in_, -1, -1]].forEach(([x, y, a, b]) => { px('rgba(' + rgb + ',0.95)', a > 0 ? x : x - 3, y, 4, 1); px('rgba(' + rgb + ',0.95)', x, b > 0 ? y : y - 3, 1, 4); });
    }
    ctx.restore();
    if (ext < 1) return;
    const n = 5 + Math.round(11 * Math.min(1, prog)), c = col || (cut ? '#c01c20' : '#bff8ff');
    for (let i = 0; i < n; i++) {                               // extracted pixels: they lift off the thing and stream back into the eye
      const clock = t * (0.018 + rnd(i, 4) * 0.012) + rnd(i, 7), p = clock % 1, lap = clock | 0, e = p * p;
      const sx = foot.x + (rnd(i, lap) - 0.5) * w * 0.8, sy = foot.y - rnd(i + 31, lap) * h * 0.9, arc = Math.sin(p * 3.1416) * (rnd(i, 11) - 0.5) * 12;
      const x = sx + (eye.x - sx) * e - uy * arc, y = sy + (eye.y - sy) * e + ux * arc, big = p < 0.6 ? 2 : 1;
      px('rgba(5,3,5,0.6)', x + 1, y + 1, big, big); px(c, x, y, big, big);
    }
    if (cut) {                                                  // the cutting point: sparks and blood
      const hx = foot.x - ux * w * 0.28, hy = foot.y - h / 2 - uy * h * 0.28 + Math.sin(t / 5) * h * 0.2;
      for (let i = 0; i < 12; i++) { const p = ((t + i * 3) % 12) / 12, a = Math.atan2(uy, ux) + 3.1416 + (rnd(i, (t + i * 3) / 12) - 0.5) * 2.6, s = 6 + rnd(i, 9) * 13; px(p < 0.35 ? '#fff3c0' : p < 0.7 ? '#ffb030' : '#c04010', hx + Math.cos(a) * s * p, hy + Math.sin(a) * s * p + 7 * p * p, 1, 1); }
      for (let i = 0; i < 10; i++) { const p = ((t + i * 5) % 22) / 22, a = rnd(i, 21) * 6.2832, s = 5 + rnd(i, 22) * 12; px(i % 3 ? '#8a0e14' : '#c01c20', hx + Math.cos(a) * s * p, hy + Math.sin(a) * s * p * 0.6 - 9 * p + 16 * p * p, 1, 1); }
      glow(ctx, hx, hy, 9, '255,150,60', 0.3 + 0.2 * rnd(t, 2));
    }
    glow(ctx, eye.x, eye.y, 6 + Math.sin(t / 3), rgb, 0.45); px('#ffffff', eye.x - 1, eye.y - 1, 2, 2);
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
