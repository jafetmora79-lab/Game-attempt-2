/* The arrival: before a run starts, the drone rides the lift down the shaft while the level introduces itself, the blast doors shut and open on the level, and the drone is set down.
   Screen px (480 x 270). Pure drawing from the intro's own tick counter: no state, no random(). src/expedition_ui.js holds the world still until it is over. */
(function () {
  const B = window.BTK, K = B.K, R = B.Render, I = B.ExpIntro = {};
  const W = K.W, H = K.H;
  I.SHUT = 150;          // tick at which the doors have met in front of the shaft
  I.LAND = 172;          // the doors are opening: the drone starts coming down
  I.LEN = 232;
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

  function shaft(ctx, o, t) {
    const L = LOOK[o.level] || LOOK[1], s = travel(t), speed = travel(t) - travel(t - 1), jolt = t > 116 && t < 126 ? (t % 2 ? 2 : -1) : 0;
    rect(ctx, '#05040a', 0, 0, W, H);
    rect(ctx, L.wall, 150, 0, 180, H);                                   // the far wall of the shaft, ribs sliding up past it
    for (let y = -((s * 0.6) % 36); y < H; y += 36) { rect(ctx, L.rib, 150, y, 180, 5); rect(ctx, '#07060a', 150, y + 5, 180, 2); rect(ctx, L.rib, 196, y + 7, 3, 29); rect(ctx, L.rib, 281, y + 7, 3, 29); }
    [136, 330].forEach((x, side) => {                                    // the two guide rails, with lamps that streak past
      rect(ctx, '#0b0809', x - 2, 0, 18, H); rect(ctx, '#4a3a30', x, 0, 14, H); rect(ctx, '#2a1f1a', x + 5, 0, 4, H);
      for (let y = -(s % 24); y < H; y += 24) { rect(ctx, '#8a6a48', x + 1, y, 3, 3); rect(ctx, '#8a6a48', x + 10, y + 12, 3, 3); }
      for (let y = -((s + side * 55) % 110); y < H + 30; y += 110) { const len = 6 + Math.min(26, speed); ctx.fillStyle = 'rgba(' + L.rgb + ',0.12)'; ctx.fillRect(x - 12, y - 6, 38, len + 12); rect(ctx, L.col, x + 4, y, 6, len); }
    });
    for (let i = 0; i < 46; i++) { const y = (((rnd(i, 2) * H + t * L.fall * (1 + rnd(i, 3)) - s * 0.15) % H) + H) % H, x = 152 + ((rnd(i, 1) * 176 + Math.sin(t / 23 + i) * 6) % 176); rect(ctx, L.bit, x, y, i % 5 ? 1 : 2, i % 5 ? 1 : 2); }
    const py = 186 + jolt;                                               // the platform, its cables and the drone riding it
    [178, 300].forEach(x => { rect(ctx, '#0b0809', x - 1, 0, 4, py); rect(ctx, '#6a5a4a', x, 0, 2, py); for (let y = -(s % 10); y < py; y += 10) rect(ctx, '#2a201a', x, y, 2, 3); });
    rect(ctx, '#0b0809', 168, py - 2, 144, 16); rect(ctx, '#5a463a', 170, py, 140, 6); rect(ctx, '#2f241e', 170, py + 6, 140, 6);
    for (let i = 0; i < 12; i++) rect(ctx, i % 2 ? '#14100f' : '#c89020', 170 + i * 11.7, py + 7, 12, 4);
    const m = o.sheet;
    if (m && m.im) { ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(216, py - 3, 48, 5); ctx.drawImage(m.im, 0, 4 * m.h, m.w, m.h, 240 - m.ax * 2, py - 2 - (m.ay + 12) * 2 + 4, m.w * 2, m.h * 2); }
    ctx.fillStyle = 'rgba(' + L.rgb + ',0.07)'; ctx.fillRect(150, 0, 180, H);
    // readouts
    R.text(ctx, 'LIFT 03', 14, 150, '#6a8a7a', { shadow: false }); R.text(ctx, 'DEPTH ' + Math.round(L.depth * s / 1500) + ' M', 14, 162, '#9affc4', { shadow: false });
    R.text(ctx, t < 118 ? 'DESCENDING' : 'ARRIVED', 14, 174, t < 118 ? ((t >> 3) % 2 ? '#f5b53a' : '#8a6a20') : '#6fd08c', { shadow: false });
    // the level introduces itself
    const a = clamp((t - 26) / 12);
    if (a > 0) {
      const slide = (1 - a) * 24;
      ctx.globalAlpha = a; ctx.fillStyle = 'rgba(4,3,6,0.86)'; ctx.fillRect(0, 66, W, 62); rect(ctx, L.col, 0, 66, W, 1); rect(ctx, L.col, 0, 127, W, 1);
      R.text(ctx, 'LEVEL ' + o.level, W / 2 - slide, 72, '#a89070', { align: 'center' });
      big(ctx, o.name, W / 2 + slide, 84, L.col, 3);
      if (t > 44) R.text(ctx, L.line.slice(0, Math.floor((t - 44) * 1.2)), W / 2, 113, '#e8dcc0', { align: 'center' });
      ctx.globalAlpha = 1;
    }
    if (t > 80) {
      ctx.fillStyle = 'rgba(4,3,6,0.86)'; ctx.fillRect(0, 215, W, 28);
      R.text(ctx, 'DANGER', 126, 220, '#a89070'); for (let i = 0; i < 5; i++) rect(ctx, i < o.danger && t > 84 + i * 5 ? '#ff5a40' : '#3a2224', 172 + i * 9, 221, 7, 7);
      R.text(ctx, o.boss ? 'IN THE LAIR: ' + o.boss : 'THE LAIR IS EMPTY', W / 2, 232, o.boss ? ((t >> 3) % 4 ? '#ff7a60' : '#ffd0c0') : '#8a7a68', { align: 'center' });
    }
  }

  /** two blast doors, shut = 1 .. open = 0 */
  function doors(ctx, shut, lamp) {
    const h = Math.round((H / 2 + 6) * shut); if (h <= 0) return;
    [[0, 1], [H - h, -1]].forEach(([y, way]) => {
      rect(ctx, '#17120f', 0, y, W, h); for (let x = 20; x < W; x += 60) { rect(ctx, '#2c231d', x, y, 40, h); rect(ctx, '#0d0a08', x + 40, y, 3, h); }
      const edge = way > 0 ? y + h - 14 : y; rect(ctx, '#0b0809', 0, edge - 2, W, 18); for (let x = -14; x < W; x += 24) { ctx.fillStyle = '#c89020'; ctx.beginPath(); ctx.moveTo(x, edge); ctx.lineTo(x + 12, edge); ctx.lineTo(x + 26, edge + 14); ctx.lineTo(x + 14, edge + 14); ctx.fill(); }
    });
    if (shut > 0.96) { rect(ctx, '#0b0809', W / 2 - 9, H / 2 - 9, 18, 18); rect(ctx, lamp, W / 2 - 5, H / 2 - 5, 10, 10); }
  }

  /** o = { t, level, name, danger, boss: name or '', sheet: { im, w, h, ax, ay } }. world() draws the level underneath once the doors move. */
  I.draw = function (ctx, o, world) {
    const t = o.t;
    if (t < I.SHUT) { shaft(ctx, o, t); doors(ctx, clamp((t - (I.SHUT - 14)) / 14), '#ff5a40'); }
    else {
      world(); const open = clamp((t - I.SHUT - 12) / 26); doors(ctx, 1 - open * open, t < I.SHUT + 12 ? '#ff5a40' : '#6fd08c');
      const a = clamp((t - I.LAND) / 10) * clamp((I.LEN - t) / 14); if (a > 0) { ctx.globalAlpha = a; big(ctx, o.name, W / 2, 40, (LOOK[o.level] || LOOK[1]).col, 2); ctx.globalAlpha = 1; }
    }
    if (t > 20 && t < I.SHUT - 14) R.text(ctx, 'PRESS ' + o.skipKey + ' TO SKIP', W - 10, H - 14, '#6a6058', { align: 'right' });
  };
})();
