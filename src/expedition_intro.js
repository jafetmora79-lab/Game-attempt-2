/* The arrival: before a run starts, the drone rides the lift down the shaft while the level introduces itself; then the shaft walls slide apart around it onto the level.
   The drone is drawn at the very spot it will drive from, at its in-game size, so it never jumps or changes.
   Screen px (480 x 270). Pure drawing from the intro's own tick counter: no state, no random(). src/expedition_ui.js holds the world still until it is over. */
(function () {
  const B = window.BTK, K = B.K, R = B.Render, I = B.ExpIntro = {};
  const W = K.W, H = K.H;
  I.SHUT = 150;          // tick at which the shaft walls start to part
  I.LAND = 178;          // the level is mostly in view
  I.LEN = 206;
  const LOOK = [null,
    { rgb: '110,200,255', col: '#9ad8ff', wall: '#101a24', rib: '#22364a', line: 'THE FREEZERS FAILED. NOT EVERYTHING STAYED DEAD.', bit: '#d8f0ff', fall: 0.9, depth: 40 },
    { rgb: '170,110,230', col: '#d0a0ff', wall: '#181022', rib: '#33234a', line: 'SOMETHING DOWN HERE IS STILL LAYING EGGS.', bit: '#b8f070', fall: -0.5, depth: 95 },
    { rgb: '255,90,60', col: '#ff8a6a', wall: '#1c0e0c', rib: '#42201a', line: 'NOTHING IN THIS VAULT WAS MEANT TO LEAVE IT.', bit: '#ffb070', fall: -0.8, depth: 180 }];
  const rect = (ctx, c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  const rnd = (a, b) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul((b | 0) + 7, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const clamp = v => Math.max(0, Math.min(1, v));
  const big = (ctx, s, x, y, col, k) => { ctx.save(); ctx.translate(Math.round(x), Math.round(y)); ctx.scale(k, k); R.text(ctx, s, 0, 0, col, { align: 'center' }); ctx.restore(); };

  /** how far down the shaft the lift is (px of wall gone by): fast, then braking to a stop */
  const travel = t => { const p = clamp(t / 118); return 1500 * (1 - Math.pow(1 - p, 2.4)); };

  /** the shaft itself: far wall, guide rails, drifting bits (no platform, drone or text) */
  function shaft(ctx, o, t) {
    const L = LOOK[o.level] || LOOK[1], s = travel(t), speed = travel(t) - travel(t - 1);
    rect(ctx, '#05040a', 0, 0, W, H);
    rect(ctx, L.wall, 150, 0, 180, H);                                   // the far wall of the shaft, ribs sliding up past it
    for (let y = -((s * 0.6) % 36); y < H; y += 36) { rect(ctx, L.rib, 150, y, 180, 5); rect(ctx, '#07060a', 150, y + 5, 180, 2); rect(ctx, L.rib, 196, y + 7, 3, 29); rect(ctx, L.rib, 281, y + 7, 3, 29); }
    [136, 330].forEach((x, side) => {                                    // the two guide rails, with lamps that streak past
      rect(ctx, '#0b0809', x - 2, 0, 18, H); rect(ctx, '#4a3a30', x, 0, 14, H); rect(ctx, '#2a1f1a', x + 5, 0, 4, H);
      for (let y = -(s % 24); y < H; y += 24) { rect(ctx, '#8a6a48', x + 1, y, 3, 3); rect(ctx, '#8a6a48', x + 10, y + 12, 3, 3); }
      for (let y = -((s + side * 55) % 110); y < H + 30; y += 110) { const len = 6 + Math.min(26, speed); ctx.fillStyle = 'rgba(' + L.rgb + ',0.12)'; ctx.fillRect(x - 12, y - 6, 38, len + 12); rect(ctx, L.col, x + 4, y, 6, len); }
    });
    for (let i = 0; i < 46; i++) { const y = (((rnd(i, 2) * H + t * L.fall * (1 + rnd(i, 3)) - s * 0.15) % H) + H) % H, x = 152 + ((rnd(i, 1) * 176 + Math.sin(t / 23 + i) * 6) % 176); rect(ctx, L.bit, x, y, i % 5 ? 1 : 2, i % 5 ? 1 : 2); }
    ctx.fillStyle = 'rgba(' + L.rgb + ',0.07)'; ctx.fillRect(150, 0, 180, H);
  }

  /** the platform under the drone and the two cables it hangs from */
  function platform(ctx, o, t, cx, cy) {
    const s = travel(t), py = cy + 14;
    [cx - 46, cx + 44].forEach(x => { rect(ctx, '#0b0809', x - 1, 0, 4, py); rect(ctx, '#6a5a4a', x, 0, 2, py); for (let y = -(s % 10); y < py; y += 10) rect(ctx, '#2a201a', x, y, 2, 3); });
    rect(ctx, '#0b0809', cx - 56, py - 2, 112, 14); rect(ctx, '#5a463a', cx - 54, py, 108, 5); rect(ctx, '#2f241e', cx - 54, py + 5, 108, 5);
    for (let i = 0; i < 9; i++) rect(ctx, i % 2 ? '#14100f' : '#c89020', cx - 54 + i * 12, py + 6, 12, 3);
  }

  /** depth readout, the level's name and what is waiting. One band at the top, one at the bottom: neither touches the drone */
  function captions(ctx, o, t) {
    const L = LOOK[o.level] || LOOK[1], s = travel(t), out = clamp((I.SHUT - 8 - t) / 18); if (out <= 0) return;
    ctx.globalAlpha = out;
    R.text(ctx, 'LIFT 03', 14, 118, '#6a8a7a', { shadow: false }); R.text(ctx, 'DEPTH ' + Math.round(L.depth * s / 1500) + ' M', 14, 130, '#9affc4', { shadow: false });
    R.text(ctx, t < 118 ? 'DESCENDING' : 'ARRIVED', 14, 142, t < 118 ? ((t >> 3) % 2 ? '#f5b53a' : '#8a6a20') : '#6fd08c', { shadow: false });
    const a = clamp((t - 22) / 14) * out;
    if (a > 0) {
      ctx.globalAlpha = a; ctx.fillStyle = 'rgba(4,3,6,0.88)'; ctx.fillRect(0, 14, W, 62); rect(ctx, L.col, 0, 14, W, 1); rect(ctx, L.col, 0, 75, W, 1);
      R.text(ctx, 'LEVEL ' + o.level, W / 2, 21, '#a89070', { align: 'center' });
      big(ctx, o.name, W / 2, 33, L.col, 3);
      if (t > 40) R.text(ctx, L.line.slice(0, Math.floor((t - 40) * 1.2)), W / 2, 62, '#e8dcc0', { align: 'center' });
    }
    const b = clamp((t - 76) / 12) * out;
    if (b > 0) {
      ctx.globalAlpha = b; ctx.fillStyle = 'rgba(4,3,6,0.88)'; ctx.fillRect(0, 206, W, 40); rect(ctx, L.col, 0, 206, W, 1); rect(ctx, L.col, 0, 245, W, 1);
      R.text(ctx, 'DANGER', W / 2 - 46, 213, '#a89070'); for (let i = 0; i < 5; i++) rect(ctx, i < o.danger && t > 80 + i * 5 ? '#ff5a40' : '#3a2224', W / 2 + i * 9, 214, 7, 7);
      R.text(ctx, o.boss ? 'IN THE LAIR: ' + o.boss : 'THE LAIR IS EMPTY', W / 2, 230, o.boss ? '#ff8a70' : '#8a7a68', { align: 'center' });
      R.text(ctx, 'PRESS ' + o.skipKey + ' TO SKIP', W - 10, H - 14, '#6a6058', { align: 'right' });
    }
    ctx.globalAlpha = 1;
  }

  function drone(ctx, o, cx, cy) {
    const m = o.sheet; if (!m || !m.im) return;
    ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.ellipse(cx, cy + 4, 22, 11, 0, 0, 6.2832); ctx.fill();
    ctx.drawImage(m.im, 0, 4 * m.h, m.w, m.h, cx - m.ax, cy - m.ay, m.w, m.h);
    if (m.lights) m.lights(ctx, cx - m.ax, cy - m.ay);
  }

  /** o = { t, level, name, danger, boss: name or '', at: [x, y] of the drone, sheet: { im, w, h, ax, ay, lights } }. world() draws the level underneath once the walls part. */
  I.draw = function (ctx, o, world) {
    const t = o.t, at = o.at || [W / 2, H / 2], cx = at[0], jolt = t > 116 && t < 126 ? (t % 2 ? 2 : -1) : 0, cy = at[1] + jolt;
    if (t < I.SHUT) { shaft(ctx, o, t); platform(ctx, o, t, cx, cy); drone(ctx, o, cx, cy); captions(ctx, o, t); return; }
    world();
    const p = clamp((t - I.SHUT) / (I.LEN - I.SHUT - 8)), e = p * p * (3 - 2 * p), shift = Math.round(e * (W / 2 + 16));
    if (e < 1) [-1, 1].forEach(side => {                                  // the shaft splits down the middle and slides away
      ctx.save(); ctx.beginPath(); ctx.rect(side < 0 ? -shift : W / 2 + shift, 0, W / 2, H); ctx.clip(); ctx.translate(side * shift, 0); shaft(ctx, o, I.SHUT);
      if (shift > 0) { const x = side < 0 ? W / 2 - 6 : W / 2; rect(ctx, '#0b0809', x, 0, 6, H); for (let y = 0; y < H; y += 16) rect(ctx, '#c89020', x + 1, y, 4, 8); }
      ctx.restore();
    });
    ctx.globalAlpha = 1 - clamp(p * 1.6); if (ctx.globalAlpha > 0) platform(ctx, o, I.SHUT, cx, at[1]); ctx.globalAlpha = 1;
    drone(ctx, o, cx, at[1]);
  };
})();
