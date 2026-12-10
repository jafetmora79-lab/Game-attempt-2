/* The arrival: the drone rides the lift down the shaft, the landing door opens, then the image fades to black and back into the level.
   As the door opens the drone turns its back on the camera and rolls toward it; in the level it drives in, facing the same way, through the entrance door.
   Screen px (480 x 270). Pure drawing from the intro's own tick counter: no state, no random(). src/expedition_ui.js holds the world still until it is over. */
(function () {
  const B = window.BTK, K = B.K, R = B.Render, I = B.ExpIntro = {};
  const W = K.W, H = K.H;
  I.SHUT = 150;          // lift reaches the floor; fade out begins
  I.LAND = 170;          // fully black; gameplay fades in
  I.LEN = 190;
  I.START = 8;           // the brake releases
  I.STOP = 124;          // the lift is level with the landing
  const CRUISE = 40, BRAKE = 86, MOD = 136, LANDING = 8, DIST = MOD * LANDING;      // shaft sections are 136 px tall; the landing is the 9th, level with the lift exactly when it stops
  const LOOK = [null,
    { col: '#9ad8ff', line: 'THE FREEZERS FAILED. NOT EVERYTHING STAYED DEAD.', tint: '#96d2f0', bit: '#d8f0ff', fall: 0.5, depth: 40 },
    { col: '#d0a0ff', line: 'SOMETHING DOWN HERE IS STILL LAYING EGGS.', tint: '#a6b49c', bit: '#b8f070', fall: -0.3, depth: 95 },
    { col: '#ff8a6a', line: 'NOTHING IN THIS VAULT WAS MEANT TO LEAVE IT.', tint: '#aa747a', bit: '#ffb070', fall: -0.8, depth: 180 }];
  const rect = (ctx, c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  const rnd = (a, b) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul((b | 0) + 7, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const clamp = v => Math.max(0, Math.min(1, v));
  const big = (ctx, s, x, y, col, k) => { ctx.save(); ctx.translate(Math.round(x), Math.round(y)); ctx.scale(k, k); R.text(ctx, s, 0, 0, col, { align: 'center' }); ctx.restore(); };

  /** px of shaft gone by: the lift gathers speed, runs steadily, then brakes to a stop at the landing */
  const SPEED = DIST / ((CRUISE - I.START) / 2 + (BRAKE - CRUISE) + (I.STOP - BRAKE) / 2);
  const travel = I.travel = t => {
    if (t <= I.START) return 0;
    if (t < CRUISE) return SPEED * (t - I.START) * (t - I.START) / (2 * (CRUISE - I.START));
    if (t < BRAKE) return SPEED * ((CRUISE - I.START) / 2 + (t - CRUISE));
    if (t < I.STOP) return DIST - SPEED * (I.STOP - t) * (I.STOP - t) / (2 * (I.STOP - BRAKE));
    return DIST;
  };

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

  /* Every piece of the building is drawn at one scale (0.4 of its file, the scale of the lift deck; the small organic and scorch art is native pixel art and stays 1:1),
     composed once into 136 px sections, and all of it scrolls on the single offset travel(t). Columns from the centre line (x 240.5) outwards, mirrored left and right:
     recessed back wall 165..316, guide track on the deck's edge, rail panel 125..165, column 87..125, two wall panels -13..87 with a pipe run. */
  const MID = 241, AXIS = 481, S = 0.4;
  const clean = {}, sections = {};
  /** the part without its magenta extraction fringe (made once) */
  function src(name) {
    if (clean[name]) return clean[name];
    const im = art[name];
    try {
      const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
      const g = c.getContext('2d'); g.drawImage(im, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height), p = d.data;
      for (let i = 0; i < p.length; i += 4) {
        if (p[i] > 130 && p[i + 2] > 130 && p[i + 1] < p[i] * 0.45) p[i + 3] = 0;
        else if (!/organic|scorched/.test(name) && p[i + 2] > p[i + 1] * 1.05 && p[i] > p[i + 1] && p[i + 2] > p[i] * 0.68) { const gn = p[i + 1]; p[i] = gn + (p[i] - gn) * 0.12; p[i + 2] = gn + (p[i + 2] - gn) * 0.7; }      // the art's mauve cast reads as pink beside the cold walls: make it steel
        if (name === 'scorched_wall' && p[i] <= p[i + 2]) { if (p[i] + p[i + 1] + p[i + 2] < 140) { p[i] = p[i + 1] = p[i + 2] = 0; p[i + 3] = 170; } else p[i + 3] = 0; }      // keep only the rust and the cracks, not the tile they came on
      }
      g.putImageData(d, 0, 0);
      return (clean[name] = c);
    } catch (e) { return im; }      // headless or tainted: the original
  }
  const put = (g, name, x, y, w, h) => g.drawImage(src(name), x, y, w, h);
  const cut = (g, name, sx, sy, sw, sh, x, y, w, h) => g.drawImage(src(name), sx, sy, sw, sh, x, y, w, h);
  /** draw something on the left of the shaft and its mirror image on the right */
  function both(g, fn) { fn(g, 0); g.save(); g.translate(AXIS, 0); g.scale(-1, 1); fn(g, 1); g.restore(); }

  /** one 136 px section of shaft. kind: 0 lamps, 1 ventilation, 2 service bay, 3 reinforced joint, 4 the landing */
  function section(lv, kind) {
    const key = lv + ':' + kind; if (sections[key]) return sections[key];
    const L = LOOK[lv], c = document.createElement('canvas'); c.width = W; c.height = MOD;
    const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    rect(g, '#0b0911', 0, 0, W, MOD);
    // the structure: back wall, wall panels, columns, rail panels
    put(g, 'wall_plain', 165, 0, 50, MOD); put(g, 'wall_plain', 215, 0, 51, MOD); put(g, 'wall_plain', 266, 0, 50, MOD);
    both(g, () => {
      put(g, kind === 1 ? 'wall_vent' : 'wall_plain', -13, 0, 50, MOD);
      put(g, kind === 2 ? 'wall_cracked' : kind === 3 ? 'wall_light' : 'wall_plain', 37, 0, 50, MOD);
      put(g, 'beam', 87, 0, 38, MOD); put(g, 'rail', 125, 0, 40, MOD);
      for (let i = 0; i < 3; i++) { g.save(); g.translate(30, i * 45); g.rotate(Math.PI / 2); put(g, 'pipe_straight', 0, 0, i === 2 ? 46 : 45, 18); g.restore(); }      // an unbroken pipe run through every section
    });
    // equipment bolted to the wall panels
    if (kind === 1) { put(g, lv === 1 ? 'fan' : 'vent', 39, 42, 46, 42); put(g, 'vent', AXIS - 83, 42, 42, 42); }
    if (kind === 2) { put(g, 'terminal', 41, 42, 41, 45); put(g, 'hazard', AXIS - 79, 40, 34, 48); }
    if (kind === 3 || (lv === 3 && kind === 1)) both(g, () => put(g, 'cable_clamp', 91, 30, 30, 77));      // brackets clamping the column; the vault has twice as many
    if (lv === 3 && (kind === 0 || kind === 3)) both(g, () => put(g, 'hazard', 128, 44, 34, 48));
    // the level's climate stains the steel
    g.globalCompositeOperation = 'multiply'; rect(g, L.tint, 0, 0, W, MOD); g.globalCompositeOperation = 'source-over';
    if (lv === 2) {      // growth rooted at the joints of the columns
      const roots = (x, y, right) => cut(g, 'organic_roots', right ? 50 : 0, 0, 40, 35, x, y, 40, 35);
      const mass = (x, y) => cut(g, 'organic_growth', 0, 6, 22, 34, x, y, 22, 34);
      if (kind === 0) { roots(68, 66, false); roots(68, 100, true); mass(78, 88); roots(AXIS - 106, 8, true); }
      if (kind === 1) { mass(76, 100); roots(AXIS - 108, 40, false); roots(AXIS - 108, 74, true); }
      if (kind === 2) { roots(106, 0, true); roots(106, 34, false); mass(AXIS - 96, 100); }
      if (kind === 3) { roots(66, 100, true); mass(AXIS - 97, 4); roots(AXIS - 108, 12, false); }
    }
    if (lv === 3) {      // burnt patches inside the panel recesses
      const burn = (x, y, half) => cut(g, 'scorched_wall', half ? 32 : 0, 0, 32, 32, x, y, 32, 32);
      if (kind === 0) burn(46, 90, 0);
      if (kind === 2) { burn(AXIS - 78, 94, 1); burn(46, 4, 1); }
    }
    if (lv === 1 && kind !== 4) { g.fillStyle = 'rgba(215,242,255,0.5)'; for (let i = 0; i < 90; i++) { const x = (i % 2 ? 87 : AXIS - 89) + Math.floor(rnd(i, kind) * 3), y = Math.floor(rnd(i, kind + 20) * MOD); g.fillRect(x, y, 2, 1); } }      // rime along the columns
    // lamps stay bright: they light the steel rather than take its stain
    if (kind === 0 || (lv === 3 && kind === 3)) both(g, () => { if (lv === 3) put(g, 'door_light_red', 39, 58, 46, 17); else put(g, 'amber_light', 40, 58, 43, 18); });
    // depth: the back wall falls into shadow so the lift and the drone read; the far walls dim toward the edges
    rect(g, 'rgba(3,3,10,0.66)', 165, 0, 151, MOD);
    rect(g, 'rgba(3,3,10,0.34)', 125, 0, 40, MOD); rect(g, 'rgba(3,3,10,0.34)', 316, 0, 40, MOD);
    both(g, () => { rect(g, 'rgba(4,3,8,0.22)', 0, 0, 87, MOD); rect(g, 'rgba(4,3,8,0.22)', 0, 0, 37, MOD); });
    // the guide tracks the deck's shoes run on
    both(g, () => { cut(g, 'beam', 17, 55, 14, 170, 162, 0, 6, 68); cut(g, 'beam', 17, 55, 14, 170, 162, 68, 6, 68); });
    if (kind === 4) both(g, () => put(g, 'hazard', 168, 42, 24, 34));
    return (sections[key] = c);
  }

  /** the landing's blast door, set into the back wall of its section (y = that section's screen row) */
  function door(ctx, lv, y, t) {
    const open = clamp((t - I.STOP - 8) / 16), off = Math.round(37 * open), x0 = 204, w = 73;
    rect(ctx, '#020105', x0, y + 36, w, 78);
    if (open > 0) rect(ctx, lv === 1 ? 'rgba(110,200,255,0.10)' : lv === 2 ? 'rgba(160,230,110,0.09)' : 'rgba(255,90,60,0.12)', x0, y + 96, w, 18);
    ctx.save(); ctx.beginPath(); ctx.rect(x0, y + 36, w, 78); ctx.clip();      // the leaves slide into the wall behind the jambs
    put(ctx, 'door_left_panel', x0 - off, y + 36, 37, 78); put(ctx, 'door_right_panel', x0 + 37 + off, y + 36, 36, 78);
    ctx.restore();
    cut(ctx, 'door_left_frame', 15, 0, 23, 234, 195, y + 30, 9, 94);
    ctx.save(); ctx.translate(AXIS, 0); ctx.scale(-1, 1); cut(ctx, 'door_left_frame', 15, 0, 23, 234, 195, y + 30, 9, 94); ctx.restore();
    cut(ctx, 'door_top', 15, 30, 241, 56, 192, y + 15, 97, 22);
    put(ctx, t < I.STOP ? 'door_light_red' : 'door_light_amber', 214, y + 17, 53, 19);
    cut(ctx, 'door_track', 0, 0, 45, 59, 192, y + 112, 18, 24); cut(ctx, 'door_track', 117, 0, 45, 59, 271, y + 112, 18, 24);
    for (let x = 210; x < 271; x += 29) { const n = Math.min(29, 271 - x); cut(ctx, 'door_track', 45, 0, n / S, 59, x, y + 112, n, 24); }
    if (t < I.STOP + 8) put(ctx, 'door_lock', 226, y + 52, 29, 32);
  }

  function shaft(ctx, o, t) {
    const L = LOOK[o.level] || LOOK[1], lv = LOOK[o.level] ? o.level : 1, s = Math.round(travel(t));
    rect(ctx, '#05040a', 0, 0, W, H);
    if (!I.ready()) return;      // never cache a half-loaded shaft
    for (let n = Math.floor(s / MOD); n * MOD - s < H; n++) {
      const y = n * MOD - s;
      ctx.drawImage(section(lv, n === LANDING ? 4 : n % 4), 0, y);
      if (n === LANDING) door(ctx, lv, y, t);
    }
    for (let i = 0; i < 14; i++) {      // frost, spores or embers hanging in the shaft: they stream past while the lift moves
      const x = 150 + rnd(i, 1) * 180, y = ((rnd(i, 2) * H - s * (0.25 + 0.2 * rnd(i, 4)) + t * L.fall * (0.4 + rnd(i, 3))) % H + H) % H;
      rect(ctx, L.bit, x, y, 1, 1);
    }
  }

  /** The lift: deck, railing, guide shoes, both hoist ropes and the drone move as one piece. The deck is split so the drone stands on it, behind its front edge. */
  function platform(ctx, o, t, cx, cy, robot) {
    const impact = t >= I.STOP ? Math.max(0, 1 - (t - I.STOP) / 12) : 0;
    const shudder = t >= I.START - 3 && t < I.START + 5 ? 1 : t > I.START && t < I.STOP && t % 8 === 0 ? 1 : 0;
    const jolt = Math.round(impact * Math.sin((t - I.STOP) * 1.4) * 2.4 + shudder);
    const top = Math.round(cy - 62 + jolt), left = Math.round(cx - 76), ok = I.ready();
    if (ok) {
      [left - 15, left + 136].forEach(x => cut(ctx, 'cable_clamp', 0, 0, 76, 50, x, top + 46, 30, 20));      // guide shoes on the tracks
      cut(ctx, 'platform', 0, 0, 378, 84, left, top, 151, 34);
      cut(ctx, 'platform', 0, 84, 378, 56, left, top + 34, 151, 22);
      [['cable_left', left + 17], ['cable_right', left + 134]].forEach(([name, x]) => {      // each rope repeats up out of the picture and ends in its own fitting on a front corner block
        const end = top + 28;
        for (let y = end - 18; y > -18; y -= 18) cut(ctx, name, 13, 45, 30, 45, x - 6, y, 12, 18);
        cut(ctx, name, 0, 380, 58, 77, x - 11, end, 23, 31);
      });
    }
    if (robot) drone(ctx, o, cx, cy - 22 + jolt);
    if (ok) cut(ctx, 'platform', 0, 140, 378, 110, left, top + 56, 151, 44);
  }

  /** depth readout, the level's name and what is waiting. One band at the top, one at the bottom: neither touches the drone */
  function captions(ctx, o, t) {
    const L = LOOK[o.level] || LOOK[1], s = travel(t), out = clamp((I.SHUT - 8 - t) / 18); if (out <= 0) return;
    const U = B.UI, plate = (x, y, w, h) => { if (U && U.plateBox) U.plateBox(ctx, x, y, w, h); else { rect(ctx, '#1c1210', x, y, w, h); } };
    ctx.globalAlpha = out;
    // depth readout: a copper plate on the left wall
    const mw = Math.max(R.textW('DESCENDING'), R.textW('DEPTH 999 M')), pw = mw + 38, px = 8;
    plate(px, 96, pw, 58);
    R.text(ctx, 'LIFT 03', px + 19, 110, '#a8905a', { shadow: false }); R.text(ctx, 'DEPTH ' + Math.round(L.depth * s / DIST) + ' M', px + 19, 122, '#9cf0c4', { shadow: false });
    R.text(ctx, t < I.STOP ? 'DESCENDING' : 'ARRIVED', px + 19, 134, t < I.STOP ? ((t >> 3) % 2 ? '#f5b53a' : '#c8a050') : '#9cf0c4', { shadow: false });
    // level card
    const a = clamp((t - 22) / 14) * clamp((I.STOP - 6 - t) / 14) * out;      // gone before the landing rises into the same space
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
    const turn = o.t - I.STOP - 8, dir = turn < 0 ? 4 : turn < 12 ? [5, 6, 7][Math.floor(turn / 4)] : 0;      // south (facing us), round to north (facing the door)
    const roll = Math.max(0, o.t - I.STOP - 20), frame = roll ? 1 + (roll >> 2) % 4 : 0; cy -= Math.min(14, Math.round(roll * 0.6));
    ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.ellipse(cx, cy + 4, 22, 11, 0, 0, 6.2832); ctx.fill();
    ctx.drawImage(m.im, frame * m.w, dir * m.h, m.w, m.h, cx - m.ax, cy - m.ay, m.w, m.h);
    if (m.lights) m.lights(ctx, cx - m.ax, cy - m.ay, dir);
  }

  /** o = { t, level, name, danger, boss: name or '', sheet: { im, w, h, ax, ay, lights } }. */
  I.draw = function (ctx, o, world) {
    const t = o.t, cx = MID, cy = Math.round(H / 2 + 1);      // the lift is square in the middle of the picture
    if (t < I.LAND) {
      shaft(ctx, o, t); platform(ctx, o, t, cx, cy, true); captions(ctx, o, t);
    } else world();
    const darkness = t < I.LAND ? clamp((t - I.SHUT) / (I.LAND - I.SHUT)) : 1 - clamp((t - I.LAND) / (I.LEN - I.LAND));
    if (darkness > 0) rect(ctx, 'rgba(0,0,0,' + darkness + ')', 0, 0, W, H);
  };
})();
