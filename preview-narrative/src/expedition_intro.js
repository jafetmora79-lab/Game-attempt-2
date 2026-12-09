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

  /** Vertically tiled metal panels move behind the fixed guide beams and suspension cables. Every fixture is mirrored about the shaft's centre line (x 241) so the picture sits square on the lift;
      the three levels share one layout and differ only in what has grown, frozen or burnt onto the same steelwork. */
  const MID = 241;
  function shaft(ctx, o, t) {
    const L = LOOK[o.level] || LOOK[1], s = travel(t), offset = (s * 0.48) % 170, nearOffset = (s * 0.62) % 170, lv = o.level;
    rect(ctx, '#05040a', 0, 0, W, H);
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();      // the wall runs edge to edge: no black bars either side of the lift
    const pair = (name, x, y, w, h) => { part(ctx, name, x, y, w, h); part(ctx, name, 2 * MID - x - w, y, w, h); };       // a fixture and its mirror image
    for (let row = -1; row < 3; row++) {
      const y = Math.round(row * 170 - offset), nearY = Math.round(row * 170 - nearOffset);
      for (let col = -2; col <= 6; col++) {
        const names = ['wall_plain', row % 2 ? 'wall_vent' : 'wall_light', 'wall_cracked', 'wall_plain'];
        part(ctx, names[((col % 4) + 4) % 4], 114 + col * 63, y, 64, 170);
      }
      pair('pipe_wall', 36, nearY + 30, 43, 73);       // outer pipe runs and lamps: the same on both sides of the shaft, on every level
      pair('amber_light', 34, nearY + 128, 45, 20);
    }
    part(ctx, 'beam', 105, -4, 42, 280); part(ctx, 'beam', 335, -4, 42, 280);
    part(ctx, 'rail', 139, -4, 23, 280); part(ctx, 'rail', 317, -4, 23, 280);
    // what the level has done to the steelwork: drawn ON the beams and rails (they move with the wall), never floating in the open shaft
    for (let row = -1; row < 3; row++) {
      const base = Math.round(row * 170 - nearOffset);
      for (let k = 0; k < 4; k++) {
        const side = k % 2, ex = side ? 334 : 148, dir = side ? 1 : -1, y0 = base + 8 + Math.floor(rnd(row + 11, k) * 120), len = 14 + Math.floor(rnd(row + 5, k + 9) * 26);
        if (lv === 1) {         // frost: rime crusting the inner edge of each beam
          for (let i = 0; i < len; i += 2) { const w = 1 + (rnd(row, k * 31 + i) < 0.4 ? 1 : 0); rect(ctx, 'rgba(215,242,255,0.75)', ex - (side ? 0 : w), y0 + i, w, 2); if (i % 6 === 0) rect(ctx, 'rgba(255,255,255,0.9)', ex + dir * (w + 0), y0 + i, 1, 1); }
        } else if (lv === 2) {  // a vein creeping down the beam, with a glowing bulb at its tip
          let x = ex + dir; for (let i = 0; i < len; i++) { x += Math.round(Math.sin(i * 0.5 + k) * 0.6) * 0; const wob = Math.round(Math.sin(i * 0.45 + k * 2 + row) * 1.2); rect(ctx, i % 5 === 0 ? '#8a3a6a' : '#4a1f3a', x + wob * dir, y0 + i, 2, 1); }
          rect(ctx, '#2a1020', x + dir * 2 - 1, y0 + len, 4, 4); rect(ctx, (t >> 4) % 2 ? '#b8f070' : '#7ab048', x + dir * 2, y0 + len + 1, 2, 2);
        } else {                // scorching: soot streaks and a thin glowing seam where the beam is hottest
          rect(ctx, 'rgba(8,4,3,0.55)', ex - (side ? 0 : 5), y0, 5, len); rect(ctx, 'rgba(255,' + (110 + Math.floor(40 * Math.sin(t * 0.06 + k + row))) + ',50,0.55)', ex + (side ? 1 : -1), y0 + 2, 1, len - 4);
        }
      }
    }
    if (lv === 3) for (const x of [146, 336]) rect(ctx, 'rgba(255,100,40,' + (0.25 + 0.12 * Math.sin(t * 0.07 + x)).toFixed(2) + ')', x, 0, 1, H);
    rect(ctx, 'rgba(2,3,10,0.54)', 160, 0, 157, H);
    { const gl = ctx.createLinearGradient(0, 0, 112, 0); gl.addColorStop(0, 'rgba(4,3,8,0.62)'); gl.addColorStop(1, 'rgba(4,3,8,0.18)'); ctx.fillStyle = gl; ctx.fillRect(0, 0, 112, H); const gr = ctx.createLinearGradient(368, 0, W, 0); gr.addColorStop(0, 'rgba(4,3,8,0.18)'); gr.addColorStop(1, 'rgba(4,3,8,0.62)'); ctx.fillStyle = gr; ctx.fillRect(368, 0, W - 368, H); }
    ctx.fillStyle = 'rgba(' + L.rgb + ',' + (lv === 1 ? 0.14 : 0.08) + ')'; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 14; i++) {      // a little drifting dust in the shaft: snow, spores or embers (always the same count and area)
      const x = 150 + rnd(i, 1) * 180, y = ((rnd(i, 2) * H + t * L.fall * (0.4 + rnd(i, 3))) % H + H) % H;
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
    plate(px, 96, pw, 58);
    R.text(ctx, 'LIFT 03', px + 19, 110, '#a8905a', { shadow: false }); R.text(ctx, 'DEPTH ' + Math.round(L.depth * s / 1500) + ' M', px + 19, 122, '#9cf0c4', { shadow: false });
    R.text(ctx, t < 118 ? 'DESCENDING' : 'ARRIVED', px + 19, 134, t < 118 ? ((t >> 3) % 2 ? '#f5b53a' : '#c8a050') : '#9cf0c4', { shadow: false });
    // level card
    const a = clamp((t - 22) / 14) * out;
    if (a > 0) {
      ctx.globalAlpha = a; plate(95, 6, 290, 55);
      R.text(ctx, 'LEVEL ' + o.level, W / 2, 18, '#a8905a', { align: 'center', shadow: false });
      big(ctx, o.name, W / 2, 28, '#f5b53a', 2);
      if (t > 40) R.text(ctx, L.line.slice(0, Math.floor((t - 40) * 1.2)), W / 2, 46, '#e8dcc0', { align: 'center', shadow: false });
    }
    // what waits below
    const b = clamp((t - 76) / 12) * out;
    if (b > 0) {
      ctx.globalAlpha = b; plate(100, 190, 280, 52);
      R.text(ctx, 'DANGER', W / 2 - 46, 203, '#a8905a', { shadow: false }); for (let i = 0; i < 5; i++) rect(ctx, i < o.danger && t > 80 + i * 5 ? '#ff5a40' : '#3a2224', W / 2 + i * 9, 204, 7, 7);
      R.text(ctx, o.boss ? 'IN THE LAIR: ' + o.boss : 'THE LAIR IS EMPTY', W / 2, 220, o.boss ? '#ff8a70' : '#a8905a', { align: 'center', shadow: false });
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
    const t = o.t, at = o.at || [W / 2, H / 2];
    /* the lift is always square in the middle of the picture, whatever the map: the drone's real spot on screen depends on how close it spawns to the edge of the map (the camera stops there).
       It slides to that spot only during the fade to black, so by the time the level is visible nothing has moved. */
    const k = clamp((t - I.SHUT + 10) / (I.LAND - I.SHUT)), cx = Math.round(MID + (at[0] - MID) * k), cy = Math.round(H / 2 + 1 + (at[1] - H / 2 - 1) * k);
    if (t < I.LAND) {
      shaft(ctx, o, t); platform(ctx, o, t, cx, cy, true); captions(ctx, o, t);
    } else world();
    const darkness = t < I.LAND ? clamp((t - I.SHUT) / (I.LAND - I.SHUT)) : 1 - clamp((t - I.LAND) / (I.LEN - I.LAND));
    if (darkness > 0) rect(ctx, 'rgba(0,0,0,' + darkness + ')', 0, 0, W, H);
  };
})();
