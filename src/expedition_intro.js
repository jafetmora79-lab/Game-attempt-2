/* The arrival: the drone rides the lift down the shaft, then the image fades to black and back into the level.
   The drone is drawn at its in-game position and size, so it never jumps or changes.
   Screen px (480 x 270). Pure drawing from the intro's own tick counter: no state, no random(). src/expedition_ui.js holds the world still until it is over. */
(function () {
  const B = window.BTK, K = B.K, R = B.Render, I = B.ExpIntro = {};
  const W = K.W, H = K.H;
  I.SHUT = 150;          // lift reaches the floor; fade out begins
  I.LAND = 170;          // fully black; gameplay fades in
  I.LEN = 190;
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

  const PARTS = ['wall_plain', 'wall_light', 'wall_vent', 'wall_cracked', 'beam', 'rail',
    'wall_side', 'pipe_wall', 'platform', 'cable_left', 'cable_right', 'vent', 'fan',
    'terminal', 'hazard', 'pipe_elbow', 'pipe_straight', 'amber_light', 'cable_clamp',
    'railing', 'door_top', 'door_left_frame', 'door_right_frame', 'door_left_panel',
    'door_right_panel', 'door_lock', 'door_light_amber', 'door_light_red', 'door_track',
    'organic_growth', 'organic_roots', 'scorched_wall', 'emergency_pipe'];
  const art = {};
  I.preload = function () {
    if (typeof Image === 'undefined') return;
    PARTS.forEach(name => {
      if (art[name]) return;
      const im = new Image();
      art[name] = im;
      im.src = 'assets/expedition/cinematic/parts/' + name + '.png?v=' + (B.VERSION || 1);
      im._decoded = false;
      const loaded = im.decode ? im.decode() : new Promise((resolve, reject) => { im.onload = resolve; im.onerror = reject; });
      loaded.then(() => { im._decoded = true; }).catch(() => { im._failed = true; });
    });
  };
  I.ready = () => PARTS.every(name => art[name] && art[name]._decoded);
  I.failed = () => PARTS.some(name => art[name] && art[name]._failed);
  function part(ctx, name, x, y, w, h) {
    const im = art[name];
    if (im && im.complete && im.naturalWidth) ctx.drawImage(im, Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  /** Vertically tiled metal panels move behind the fixed guide beams and suspension cables. */
  function shaft(ctx, o, t) {
    const L = LOOK[o.level] || LOOK[1], s = travel(t), offset = (s * 0.48) % 170, nearOffset = (s * 0.62) % 170;
    rect(ctx, '#05040a', 0, 0, W, H);
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();      // the wall runs edge to edge: no black bars either side of the lift
    for (let row = -1; row < 3; row++) {
      const y = Math.round(row * 170 - offset), nearY = Math.round(row * 170 - nearOffset);
      for (let col = -2; col <= 6; col++) {
        const names = ['wall_plain', row % 2 ? 'wall_vent' : 'wall_light', 'wall_cracked', 'wall_plain'];
        part(ctx, names[((col % 4) + 4) % 4], 114 + col * 63, y, 64, 170);
      }
      part(ctx, 'vent', 179, nearY + 45, 32, 32);
      part(ctx, 'pipe_wall', 119, nearY + 25, 43, 73);
      part(ctx, 'amber_light', 290, nearY + 105, 45, 20);
      part(ctx, 'pipe_wall', 30, nearY + 40, 43, 73); part(ctx, 'vent', 410, nearY + 70, 32, 32); part(ctx, 'amber_light', 30, nearY + 140, 45, 20); part(ctx, 'pipe_wall', 400, nearY - 40, 43, 73);
      if (o.level === 1) {
        rect(ctx, 'rgba(160,225,255,0.22)', 115, y + 145, 250, 2);
        rect(ctx, 'rgba(200,245,255,0.25)', 121, y + 17, 28, 2);
      } else if (o.level === 2) {
        part(ctx, 'organic_growth', 298, y + 70, 35, 43);
        part(ctx, 'organic_roots', 167, y + 122, 70, 29);
      } else {
        part(ctx, 'scorched_wall', 174, y + 48, 64, 32);
        part(ctx, 'emergency_pipe', 297, y + 111, 50, 40);
      }
    }
    part(ctx, 'beam', 105, -4, 42, 280); part(ctx, 'beam', 335, -4, 42, 280);
    part(ctx, 'rail', 139, -4, 23, 280); part(ctx, 'rail', 317, -4, 23, 280);
    if (o.level === 1) {
      rect(ctx, 'rgba(175,230,255,0.35)', 142, 188, 16, 2);
      rect(ctx, 'rgba(175,230,255,0.35)', 319, 214, 17, 2);
    } else if (o.level === 2) {
      part(ctx, 'organic_growth', 116, 178, 25, 40);
      part(ctx, 'organic_roots', 318, 193, 48, 22);
    } else {
      part(ctx, 'scorched_wall', 117, 186, 45, 29);
      part(ctx, 'emergency_pipe', 320, 176, 47, 42);
      part(ctx, 'door_light_red', 339, 228, 26, 10);
    }
    rect(ctx, 'rgba(2,3,10,0.54)', 160, 0, 157, H);
    { const gl = ctx.createLinearGradient(0, 0, 112, 0); gl.addColorStop(0, 'rgba(4,3,8,0.62)'); gl.addColorStop(1, 'rgba(4,3,8,0.18)'); ctx.fillStyle = gl; ctx.fillRect(0, 0, 112, H); const gr = ctx.createLinearGradient(368, 0, W, 0); gr.addColorStop(0, 'rgba(4,3,8,0.18)'); gr.addColorStop(1, 'rgba(4,3,8,0.62)'); ctx.fillStyle = gr; ctx.fillRect(368, 0, W - 368, H); }      // the outer walls sit back in the dark
    ctx.fillStyle = 'rgba(' + L.rgb + ',' + (o.level === 1 ? 0.14 : 0.08) + ')'; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < (o.level === 1 ? 34 : 19); i++) {
      const x = 125 + rnd(i, 1) * 230;
      const y = ((rnd(i, 2) * H + t * L.fall * (0.4 + rnd(i, 3))) % H + H) % H;
      rect(ctx, L.bit, x, y, 1, 1);
    }
    ctx.restore();
  }

  /** The platform is split into rear railing, deck and foreground skirt so the robot stands on it. */
  function platform(ctx, o, t, cx, cy, robot) {
    const impact = t >= 118 ? Math.max(0, 1 - (t - 118) / 12) : 0;
    const vibration = t < 118 ? (t % 6 === 0 ? 1 : 0) : 0;
    const jolt = Math.round(impact * Math.sin((t - 118) * 1.5) * 2 + vibration);
    const top = Math.round(cy - 62 + jolt), left = Math.round(cx - 76);
    const width = 151, rear = 34, deck = 29, front = 38;
    const im = art.platform;
    const leftCable = left + 24, rightCable = left + width - 34;
    [leftCable, rightCable].forEach((x, i) =>
      part(ctx, i ? 'cable_right' : 'cable_left', x, -3, 10, top + 57));
    if (im && im.complete && im.naturalWidth) {
      ctx.drawImage(im, 0, 0, 378, 84, left, top, width, rear);
      ctx.drawImage(im, 0, 84, 378, 72, left, top + rear, width, deck);
    }
    if (robot) drone(ctx, o, cx, cy - 12 + jolt);
    if (im && im.complete && im.naturalWidth)
      ctx.drawImage(im, 0, 156, 378, 94, left, top + rear + deck, width, front);
  }

  /** depth readout, the level's name and what is waiting. One band at the top, one at the bottom: neither touches the drone */
  function captions(ctx, o, t) {
    const L = LOOK[o.level] || LOOK[1], s = travel(t), out = clamp((I.SHUT - 8 - t) / 18); if (out <= 0) return;
    const U = B.UI, plate = (x, y, w, h) => { if (U && U.plateBox) U.plateBox(ctx, x, y, w, h); else { rect(ctx, '#1c1210', x, y, w, h); } };
    ctx.globalAlpha = out;
    // depth readout: a copper plate on the left wall
    const mw = Math.max(R.textW('DESCENDING'), R.textW('DEPTH 999 M')), pw = mw + 38, px = 8;
    plate(px, 108, pw, 58);
    R.text(ctx, 'LIFT 03', px + 19, 122, '#a8905a', { shadow: false }); R.text(ctx, 'DEPTH ' + Math.round(L.depth * s / 1500) + ' M', px + 19, 134, '#9cf0c4', { shadow: false });
    R.text(ctx, t < 118 ? 'DESCENDING' : 'ARRIVED', px + 19, 146, t < 118 ? ((t >> 3) % 2 ? '#f5b53a' : '#c8a050') : '#9cf0c4', { shadow: false });
    // level card
    const a = clamp((t - 22) / 14) * out;
    if (a > 0) {
      ctx.globalAlpha = a; plate(95, 8, 290, 58);
      R.text(ctx, 'LEVEL ' + o.level, W / 2, 20, '#a8905a', { align: 'center', shadow: false });
      big(ctx, o.name, W / 2, 30, '#f5b53a', 2);
      if (t > 40) R.text(ctx, L.line.slice(0, Math.floor((t - 40) * 1.2)), W / 2, 50, '#e8dcc0', { align: 'center', shadow: false });
    }
    // what waits below
    const b = clamp((t - 76) / 12) * out;
    if (b > 0) {
      ctx.globalAlpha = b; plate(100, 202, 280, 50);
      R.text(ctx, 'DANGER', W / 2 - 46, 214, '#a8905a', { shadow: false }); for (let i = 0; i < 5; i++) rect(ctx, i < o.danger && t > 80 + i * 5 ? '#ff5a40' : '#3a2224', W / 2 + i * 9, 215, 7, 7);
      R.text(ctx, o.boss ? 'IN THE LAIR: ' + o.boss : 'THE LAIR IS EMPTY', W / 2, 230, o.boss ? '#ff8a70' : '#a8905a', { align: 'center', shadow: false });
      R.text(ctx, 'PRESS ' + o.skipKey + ' TO SKIP', W - 10, H - 12, '#e8dcc0', { align: 'right' });
    }
    ctx.globalAlpha = 1;
  }

  function drone(ctx, o, cx, cy) {
    const m = o.sheet; if (!m || !m.im) return;
    ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.ellipse(cx, cy + 4, 22, 11, 0, 0, 6.2832); ctx.fill();
    ctx.drawImage(m.im, 0, 4 * m.h, m.w, m.h, cx - m.ax, cy - m.ay, m.w, m.h);
    if (m.lights) m.lights(ctx, cx - m.ax, cy - m.ay);
  }

  /** o = { t, level, name, danger, boss: name or '', at: [x, y] of the drone, sheet: { im, w, h, ax, ay, lights } }. */
  I.draw = function (ctx, o, world) {
    const t = o.t, at = o.at || [W / 2, H / 2], cx = at[0], cy = at[1];
    if (t < I.LAND) {
      shaft(ctx, o, t); platform(ctx, o, t, cx, cy, true); captions(ctx, o, t);
    } else world();
    const darkness = t < I.LAND ? clamp((t - I.SHUT) / (I.LAND - I.SHUT)) : 1 - clamp((t - I.LAND) / (I.LEN - I.LAND));
    if (darkness > 0) rect(ctx, 'rgba(0,0,0,' + darkness + ')', 0, 0, W, H);
  };
})();
