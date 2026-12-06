/* The title screen's picture: the arena in the dark, the things from the three levels waiting on both sides of the menu, grubs crossing the floor,
   the drone's eye sweeping over them and blood running off the logo. Pure drawing from the tick counter: no state, no random(). Screen px 480 x 270. */
(function () {
  const B = window.BTK, A = B.TitleArt = {};
  const W = 480, H = 270;
  const rnd = (a, b) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul((b | 0) + 7, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const rect = (ctx, c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
  const glow = (ctx, x, y, r, rgb, a) => { const g = ctx.createRadialGradient(x, y, 1, x, y, r); g.addColorStop(0, 'rgba(' + rgb + ',' + a.toFixed(3) + ')'); g.addColorStop(1, 'rgba(' + rgb + ',0)'); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); };
  const img = path => B.Cine && B.Cine.img ? B.Cine.img(path) : null;
  const sheet = level => img('assets/expedition/monsters_l' + level + '.png');

  /** one monster frame, feet on y, doubled; flip = faces left (the side views face right) */
  function beast(ctx, level, who, pose, x, y, k, flip, a) {
    const M = B.EXPEDITION_MONSTERS, im = sheet(level), q = M && M[level] && M[level][who] && M[level][who][pose]; if (!im || !q || a <= 0) return;
    ctx.save(); ctx.globalAlpha = a; ctx.translate(Math.round(x), Math.round(y)); ctx.scale(flip ? -k : k, k); ctx.drawImage(im, q[0], q[1], q[2], q[3], -Math.round(q[2] / 2), -q[3], q[2], q[3]); ctx.restore();
  }
  // who waits on the sides, taking turns [level, light colour]; the two sides are always on different entries
  const TURNS = [[1, '90,220,240'], [2, '200,130,255'], [3, '255,170,90']];
  const TURN = 540;
  function flank(ctx, T, side) {
    const shifted = T + side * (TURN >> 1), n = (Math.floor(shifted / TURN) + side) % TURNS.length, at = shifted % TURN, [level, rgb] = TURNS[n];
    const a = Math.min(1, at / 45, (TURN - at) / 45), x = side ? 406 : 74, step = Math.max(0, 1 - at / 70), breathe = Math.round(Math.sin(T / 26 + side * 2) * 1.5);
    const walking = step > 0, pose = walking ? ((T >> 3) % 2 ? 'a3' : 'b3') : (at > TURN - 130 && at < TURN - 70 ? 'attack3' : 'a3');
    glow(ctx, x, 214, 96, rgb, 0.17 * a);
    ctx.fillStyle = 'rgba(0,0,0,' + (0.55 * a).toFixed(2) + ')'; ctx.fillRect(x - 62, 255, 124, 6);
    beast(ctx, level, 'boss', pose, x + (side ? 1 : -1) * step * 60, 260 + breathe, 2, !!side, a);
  }
  function grubs(ctx, T) {
    for (let i = 0; i < 4; i++) {
      const dir = i % 2 ? -1 : 1, speed = 0.22 + rnd(i, 4) * 0.2, span = W + 120, p = (rnd(i, 1) * span + T * speed) % span, x = dir > 0 ? p - 60 : W + 60 - p;
      beast(ctx, 1 + (i % 3), 'scavenger', (T >> 3) % 2 ? 'a' : 'b', x, 262 + (i % 3) * 2, 1, dir < 0, 0.9);
    }
  }
  /** the drone's scanning eye: a narrow beam from above that wanders across the floor */
  function beam(ctx, T) {
    const x = 240 + Math.sin(T / 170) * 200, a = 0.05 + 0.02 * Math.sin(T / 9);
    ctx.fillStyle = 'rgba(120,240,230,' + a.toFixed(3) + ')'; ctx.beginPath(); ctx.moveTo(240 - 3, -6); ctx.lineTo(240 + 3, -6); ctx.lineTo(x + 38, H); ctx.lineTo(x - 38, H); ctx.fill();
    for (let y = (T % 6); y < H; y += 6) { const u = y / H, cx = 240 + (x - 240) * u, hw = 3 + 35 * u; rect(ctx, 'rgba(150,255,240,0.07)', cx - hw, y, Math.round(hw * 2), 1); }
  }
  A.back = function (ctx, T) {
    rect(ctx, '#07040a', 0, 0, W, H);
    const bg = img('assets/ui/intro_vesper_bg.png');
    if (bg) { const z = 1.06 + Math.sin(T / 600) * 0.04, w = W * z, h = H * z; ctx.drawImage(bg, Math.round((W - w) / 2 + Math.sin(T / 410) * 6), Math.round((H - h) / 2), Math.round(w), Math.round(h)); }
    let g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(6,2,5,0.86)'); g.addColorStop(0.45, 'rgba(6,2,5,0.62)'); g.addColorStop(0.75, 'rgba(6,2,5,0.38)'); g.addColorStop(1, 'rgba(6,2,5,0.82)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    glow(ctx, 240, 48, 190, '190,28,20', 0.2 + 0.06 * Math.sin(T / 23) + 0.03 * Math.sin(T / 7.3));
    const bolt = T % 460; if (bolt < 3 || (bolt > 8 && bolt < 11)) rect(ctx, 'rgba(255,210,200,0.14)', 0, 0, W, H);
    beam(ctx, T);
    flank(ctx, T, 0); flank(ctx, T, 1);
    grubs(ctx, T);
    for (let i = 0; i < 34; i++) { const x = (i * 71 + T * (0.15 + (i % 5) * 0.06)) % W, y = (i * 53 - T * (0.1 + (i % 3) * 0.05) + 2700) % H; rect(ctx, 'rgba(255,170,100,' + (0.18 + 0.16 * Math.sin(T * 0.03 + i)).toFixed(2) + ')', x, y, 1, 1); }
    // the menu's own patch of dark, so the words always read
    g = ctx.createLinearGradient(120, 0, 360, 0); g.addColorStop(0, 'rgba(5,2,4,0)'); g.addColorStop(0.28, 'rgba(5,2,4,0.72)'); g.addColorStop(0.72, 'rgba(5,2,4,0.72)'); g.addColorStop(1, 'rgba(5,2,4,0)'); ctx.fillStyle = g; ctx.fillRect(120, 108, 240, 132);
  };
  /** blood running from under the logo's rule, and drops falling from it */
  A.drips = function (ctx, x, y, w, T) {
    for (let i = 0; i < 11; i++) {
      const dx = x + 14 + Math.round((i + rnd(i, 9) * 0.8) * (w - 28) / 11), len = 2 + Math.round(rnd(i, 11) * 5), period = 200 + Math.round(rnd(i, 12) * 220), p = (T + rnd(i, 13) * period) % period;
      const grow = Math.min(len, Math.round(p / period * len * 1.8));
      rect(ctx, '#8a1410', dx, y, 2, grow); rect(ctx, '#b82018', dx, y + grow, 2, 2);
    }
  };
})();
