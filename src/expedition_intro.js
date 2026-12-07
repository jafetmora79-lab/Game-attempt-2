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
      im.src = 'assets/expedition/cinematic/parts/' + name + '.png?v=' + (B.VERSION || 1);
      art[name] = im;
    });
  };
  I.ready = () => PARTS.every(name => !art[name] || (art[name].complete !== false && (art[name].naturalWidth || art[name].width)));
  function part(ctx, name, x, y, w, h) {
    const im = art[name];
    if (im && im.complete && im.naturalWidth) ctx.drawImage(im, Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  /** Vertically tiled metal panels move behind the fixed guide beams and suspension cables. */
  function shaft(ctx, o, t) {
    const L = LOOK[o.level] || LOOK[1], s = travel(t), offset = (s * 0.48) % 170, nearOffset = (s * 0.62) % 170;
    rect(ctx, '#05040a', 0, 0, W, H);
    ctx.save(); ctx.beginPath(); ctx.rect(112, 0, 256, H); ctx.clip();
    for (let row = -1; row < 3; row++) {
      const y = Math.round(row * 170 - offset), nearY = Math.round(row * 170 - nearOffset);
      ['wall_plain', row % 2 ? 'wall_vent' : 'wall_light', 'wall_cracked', 'wall_plain'].forEach((name, col) =>
        part(ctx, name, 114 + col * 63, y, 64, 170));
      part(ctx, 'vent', 179, nearY + 45, 32, 32);
      part(ctx, 'pipe_wall', 119, nearY + 25, 43, 73);
      part(ctx, 'amber_light', 290, nearY + 105, 45, 20);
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
    ctx.fillStyle = 'rgba(' + L.rgb + ',' + (o.level === 1 ? 0.18 : 0.09) + ')'; ctx.fillRect(113, 0, 255, H);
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
    [leftCable, rightCable].forEach(x => part(ctx, 'cable_clamp', x - 4, top + 39, 18, 29));
    if (robot) drone(ctx, o, cx, cy - 12 + jolt);
    if (im && im.complete && im.naturalWidth)
      ctx.drawImage(im, 0, 156, 378, 94, left, top + rear + deck, width, front);
  }

  /** depth readout, the level's name and what is waiting. One band at the top, one at the bottom: neither touches the drone */
  function captions(ctx, o, t) {
    const L = LOOK[o.level] || LOOK[1], s = travel(t), out = clamp((I.SHUT - 8 - t) / 18); if (out <= 0) return;
    ctx.globalAlpha = out;
    R.text(ctx, 'LIFT 03', 14, 118, '#6a8a7a', { shadow: false }); R.text(ctx, 'DEPTH ' + Math.round(L.depth * s / 1500) + ' M', 14, 130, '#9affc4', { shadow: false });
    R.text(ctx, t < 118 ? 'DESCENDING' : 'ARRIVED', 14, 142, t < 118 ? ((t >> 3) % 2 ? '#f5b53a' : '#8a6a20') : '#6fd08c', { shadow: false });
    const a = clamp((t - 22) / 14) * out;
    if (a > 0) {
      ctx.globalAlpha = a; ctx.fillStyle = 'rgba(4,3,6,0.88)'; ctx.fillRect(0, 14, W, 58); rect(ctx, L.col, 0, 14, W, 1); rect(ctx, L.col, 0, 71, W, 1);
      R.text(ctx, 'LEVEL ' + o.level, W / 2, 21, '#a89070', { align: 'center' });
      big(ctx, o.name, W / 2, 33, L.col, 3);
      if (t > 40) R.text(ctx, L.line.slice(0, Math.floor((t - 40) * 1.2)), W / 2, 58, '#e8dcc0', { align: 'center' });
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
  /** The outer frame stays fixed while the heavy leaves slide behind its aperture. */
  let doorLayer = null;
  function door(ctx, t) {
    const x = 137, y = 8, w = 206, h = 250;
    const unlock = clamp((t - I.SHUT - 12) / 12);
    const opening = clamp((t - I.SHUT - 25) / 18);
    const ease = opening * opening * (3 - 2 * opening);
    const pull = Math.round(ease * 76);
    if (!doorLayer) { doorLayer = document.createElement('canvas'); doorLayer.width = W; doorLayer.height = H; }
    const g = doorLayer.getContext('2d'); g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, W, H);
    rect(g, '#09080e', 0, 0, W, H);
    for (let row = -1; row < 2; row++) {
      const yy = row * 170;
      part(g, 'wall_plain', 0, yy, 68, 170);
      part(g, 'wall_vent', 68, yy, 69, 170);
      part(g, 'wall_vent', 343, yy, 69, 170);
      part(g, 'wall_plain', 412, yy, 68, 170);
    }
    rect(g, 'rgba(3,3,8,0.42)', 0, 0, W, H);
    g.clearRect(x + 30, y + 64, 146, 178);
    g.save(); g.beginPath(); g.rect(x + 30, y + 64, 146, 178); g.clip();
    part(g, 'door_left_panel', x + 30 - pull, y + 64, 73, 178);
    part(g, 'door_right_panel', x + 103 + pull, y + 64, 73, 178);
    g.restore();
    part(g, 'door_left_frame', x, y + 56, 31, 191);
    part(g, 'door_right_frame', x + w - 31, y + 56, 31, 191);
    part(g, 'door_top', x, y, w, 70);
    part(g, 'door_track', x + 31, y + 238, 145, 21);
    if (unlock < 1) {
      part(g, 'door_light_red', x + 86, y + 27, 34, 13);
      part(g, 'door_lock', x + 93, y + 108 - Math.round(unlock * 20), 20, 25);
      part(g, 'door_lock', x + 93, y + 174 + Math.round(unlock * 20), 20, 25);
    }
    const exit = clamp((t - 194) / (I.LEN - 194));
    const slide = Math.round(exit * (W / 2 + 12));
    ctx.drawImage(doorLayer, 0, 0, W / 2, H, -slide, 0, W / 2, H);
    ctx.drawImage(doorLayer, W / 2, 0, W / 2, H, W / 2 + slide, 0, W / 2, H);
  }

  I.draw = function (ctx, o, world) {
    const t = o.t, at = o.at || [W / 2, H / 2], cx = at[0], cy = at[1];
    if (t < I.SHUT) { shaft(ctx, o, t); platform(ctx, o, t, cx, cy, true); captions(ctx, o, t); return; }
    world();
    if (t < I.LEN) door(ctx, t);
  };
})();
