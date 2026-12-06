/* The drone's moving parts, drawn over its sprite: its lights (lens shine, blue cells, lamps, sample tank), the tool arm it works with (sample probe, bone saw, data jack, grabber)
   and the extraction beam. Coordinates are logical world px (the world is drawn at 2x, so 0.5 is one screen pixel). Everything is a function of the tick counter: no state, no random(). */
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

  /** a jointed pixel line: dark outline, then the metal, then a highlight */
  function strut(ctx, a, b) {
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) * 2));
    [['#0e090a', 3, 0], ['#8a6a34', 2, 0], ['#d8b060', 0.5, -0.5]].forEach(([c, w, up]) => { for (let i = 0; i <= n; i++) rect(ctx, c, a.x + (b.x - a.x) * i / n - w / 2, a.y + (b.y - a.y) * i / n - w / 2 + up, w, w); });
  }
  const joint = (ctx, p) => { rect(ctx, '#0e090a', p.x - 2, p.y - 2, 4, 4); rect(ctx, '#9aa4ae', p.x - 1, p.y - 1, 2, 2); };
  const along = (pts, p) => { const L = []; let sum = 0; for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); L.push(d); sum += d; } let q = p * sum; for (let i = 0; i < L.length; i++) { if (q <= L[i] || i === L.length - 1) { const k = L[i] ? Math.min(1, q / L[i]) : 0; return { x: pts[i].x + (pts[i + 1].x - pts[i].x) * k, y: pts[i].y + (pts[i + 1].y - pts[i].y) * k }; } q -= L[i]; } return pts[0]; };

  /** which tool a target calls for */
  F.toolFor = (target, saw) => !target ? null : target.type === 'boss' ? (saw ? 'saw' : null) : target.type === 'relay' || target.type === 'code' ? 'jack' : target.type === 'cell' ? 'grab' : 'probe';

  /** the arm reaching from the drone (mount) to what it works on (aim). ext 0..1 = how far it has unfolded, prog = the job's progress */
  F.tool = function (ctx, kind, mount, aim, t, ext, prog, tank, col) {
    const dx = aim.x - mount.x, dy = aim.y - mount.y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
    const shake = kind === 'saw' ? (rnd(t, 1) - 0.5) * 1.5 : 0, jab = kind === 'probe' ? (t % 18 < 7 ? 2.5 : 0) : 0;
    const tip = { x: mount.x + dx * ext + ux * jab + shake, y: mount.y + dy * ext + uy * jab + shake };
    const elbow = { x: (mount.x + tip.x) / 2, y: (mount.y + tip.y) / 2 - 11 * ext - 1 };
    strut(ctx, mount, elbow); strut(ctx, elbow, tip); joint(ctx, mount); joint(ctx, elbow);
    if (kind === 'saw') {
      const R = 5, spin = t * 0.9;
      rect(ctx, '#0e090a', tip.x - 3.5, tip.y - 4.5, 7, 4); rect(ctx, '#a8781c', tip.x - 2.5, tip.y - 3.5, 5, 2.5);
      ctx.fillStyle = '#0e090a'; ctx.beginPath(); ctx.arc(tip.x, tip.y, R + 0.8, 0, 6.2832); ctx.fill(); ctx.fillStyle = '#b8c0c8'; ctx.beginPath(); ctx.arc(tip.x, tip.y, R, 0, 6.2832); ctx.fill(); ctx.fillStyle = '#6a7078'; ctx.beginPath(); ctx.arc(tip.x, tip.y, R * 0.55, 0, 6.2832); ctx.fill();
      for (let i = 0; i < 8; i++) { const a = spin + i * 0.7854; rect(ctx, '#e8eef4', tip.x + Math.cos(a) * (R + 0.7) - 0.5, tip.y + Math.sin(a) * (R + 0.7) - 0.5, 1, 1); rect(ctx, i % 2 ? '#8a1014' : '#d8e0e8', tip.x + Math.cos(a) * R * 0.75 - 0.5, tip.y + Math.sin(a) * R * 0.75 - 0.5, 1, 1); }
      rect(ctx, '#2a2428', tip.x - 1, tip.y - 1, 2, 2);
      if (ext >= 1) {
        for (let i = 0; i < 12; i++) { const p = ((t + i * 3) % 12) / 12, a = Math.atan2(uy, ux) + 3.1416 + (rnd(i, (t + i * 3) / 12) - 0.5) * 2.6, s = 6 + rnd(i, 9) * 13; rect(ctx, p < 0.35 ? '#fff3c0' : p < 0.7 ? '#ffb030' : '#c04010', tip.x + ux * R + Math.cos(a) * s * p, tip.y + uy * R + Math.sin(a) * s * p + 7 * p * p, p < 0.5 ? 1 : 0.5, p < 0.5 ? 1 : 0.5); }
        for (let i = 0; i < 10; i++) { const p = ((t + i * 5) % 22) / 22, a = rnd(i, 21) * 6.2832, s = 5 + rnd(i, 22) * 12; rect(ctx, i % 3 ? '#8a0e14' : '#c01c20', tip.x + ux * R + Math.cos(a) * s * p, tip.y + uy * R + Math.sin(a) * s * p * 0.6 - 9 * p + 16 * p * p, 1, 1); }
        glow(ctx, tip.x + ux * R, tip.y + uy * R, 9, '255,170,60', 0.28 + 0.2 * rnd(t, 2));
      }
    } else if (kind === 'probe') {
      const bx = tip.x - ux * 5, by = tip.y - uy * 5;
      strut(ctx, { x: bx, y: by }, tip);
      rect(ctx, '#0e090a', bx - 2.5, by - 3.5, 5, 7); rect(ctx, '#7ac8c0', bx - 1.5, by - 2.5, 3, 5); rect(ctx, col || '#b02830', bx - 1.5, by + 2.5 - 5 * prog, 3, 5 * prog); rect(ctx, '#e8ffff', bx - 1.5, by - 2.5, 0.5, 4);
      for (let i = 0; i < 5; i++) { const n = i / 5, p = { x: tip.x + ux * i * 0.7, y: tip.y + uy * i * 0.7 }; rect(ctx, n < 0.8 ? '#e8eef4' : '#8a929a', p.x - 0.25, p.y - 0.25, 0.75, 0.75); }
      if (ext >= 1) {
        const path = [tip, elbow, mount, tank || mount];
        for (let i = 0; i < 4; i++) { const p = along(path, ((t / 40) + i / 4) % 1); glow(ctx, p.x, p.y, 2.5, '140,255,140', 0.4); rect(ctx, col || '#9aff9a', p.x - 0.5, p.y - 0.5, 1.5, 1.5); }
        if (t % 18 < 7) for (let i = 0; i < 4; i++) rect(ctx, '#a81820', tip.x + (rnd(i, t >> 2) - 0.5) * 9, tip.y + (rnd(i + 9, t >> 2) - 0.5) * 6, 1, 1);
      }
    } else if (kind === 'jack') {
      rect(ctx, '#0e090a', tip.x - 2.5, tip.y - 2.5, 5, 5); rect(ctx, '#5a6a70', tip.x - 1.5, tip.y - 1.5, 3, 3); rect(ctx, (t >> 2) % 2 ? '#d8ffff' : '#40c8e0', tip.x - 0.5, tip.y - 0.5, 1, 1);
      if (ext >= 1) { const path = [mount, elbow, tip]; for (let i = 0; i < 3; i++) { const p = along(path, ((t / 24) + i / 3) % 1); glow(ctx, p.x, p.y, 3, '80,230,255', 0.55); rect(ctx, '#e0ffff', p.x - 0.5, p.y - 0.5, 1, 1); }
        for (let i = 0; i < 4; i++) rect(ctx, '#c0f8ff', tip.x + (rnd(i, t >> 2) - 0.5) * 10, tip.y + (rnd(i + 5, t >> 2) - 0.5) * 10, 0.5, 0.5); }
    } else {                                                   // grab: two fingers closing on the thing
      const open = 3.5 * (1 - prog), px = -uy, py = ux;
      [1, -1].forEach(s => { const a = { x: tip.x + px * s * (1.5 + open), y: tip.y + py * s * (1.5 + open) }; strut(ctx, tip, a); strut(ctx, a, { x: a.x + ux * 3, y: a.y + uy * 3 }); });
      joint(ctx, tip);
    }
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
