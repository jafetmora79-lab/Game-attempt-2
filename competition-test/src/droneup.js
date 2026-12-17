/* THE DRONE REFIT, played in the lab when a new drone is built. The machine is physically rebuilt: two gantry arms pull the old plates off, bolt the new parts on one by one,
 * weld the seams, scan it and power it up. The drone is cut into regions: every pixel of the cell belongs to exactly one, so a region shows the old part, the stripped frame
 * or the new part and never two at once, and with every region new the picture IS the new drone's own sprite.
 * The scene is laid out on a 240x135 grid and painted at 2x, so the arms and the drone share one pixel size while moving in single screen pixels. Art: tools/build_dronebay.py.
 * It only draws: the purchase is already made and saved before it starts. A click or key skips to the end; the next one closes it. One timeline per upgrade lives in PLANS. */
(function () {
  const B = window.BTK = window.BTK || {};
  const D = B.DroneUp = {};

  // ---- the timelines (timeline ticks, played at SPEED to a game tick; positions are in the drone's own sprite cell) -----
  const SPEED = D.SPEED = 1.45;
  const T = D.T = { lamps: 18, enter: 36, retract: 422, scan: 416, scanEnd: 462, leave: 462, gone: 494, green: 512, spin: 550, done: 612 };
  /** one schedule for every upgrade; `o` says where that drone's parts are */
  const plan = (to, o) => ({
    from: to - 1, to, view: 3, grab: o.grab,      // (a job's own `xy` overrides the part's grab point)
    // later regions never take pixels an earlier one already has; what none of them takes is the chassis
    regions: o.regions.concat([['chassis', [[0, 0, 72, 70]]]]),
    remove: [{ arm: -1, part: 'side', at: 104 }, { arm: 1, part: 'front', at: 108 }, { arm: -1, part: 'tank', at: 288, xy: o.tank[0], lift: 4 }],      // the tank is swapped like a part: one arm lifts the old one out, the other brings the new one
    install: [{ arm: 1, part: 'front', at: 170, heavy: true }, { arm: -1, part: 'side', at: 192, heavy: true }, { arm: 1, part: 'claw', at: 216 }, { arm: -1, part: 'cell', at: 238 }, { arm: 1, part: 'shoulder', at: 262, heavy: true }, { arm: 1, part: 'tank', at: 322, xy: o.tank[1], lift: 4, heavy: true }],
    weld: o.welds.map((xy, i) => ({ arm: i % 2 ? 1 : -1, xy, at: [348, 352, 372, 376, 396, 400][i], reveal: ['hose', null, 'tracks', null, null, 'chassis'][i] })),      // left, right, in turn
    power: ['tank', 'cell', 'front'].map((part, i) => ({ part, at: 470 + i * 16, glow: o.glows[i] }))
  });
  const PLANS = D.PLANS = {
    2: plan(2, {
      regions: [['cell', [[8, 38, 18, 50]]], ['claw', [[39, 52, 60, 68]]], ['hose', [[8, 18, 18, 38]]], ['tank', [[18, 10, 37, 36], [35, 20, 49, 38]]], ['shoulder', [[49, 28, 58, 46]]], ['front', [[35, 38, 57, 52]]], ['side', [[19, 36, 35, 52]]], ['tracks', [[8, 50, 39, 68]]]],
      grab: { cell: [13, 39], claw: [48, 53], hose: [14, 24], shoulder: [53, 30], front: [45, 39], side: [27, 37] },      // where a torch holds each part
      tank: [[28, 22], [42, 26]],      // where the left arm holds the old tank, and the right arm the new one
      welds: [[14, 30], [44, 40], [24, 52], [46, 54], [26, 38], [40, 37]],
      glows: [[34, 25, 16, '90,255,140'], [13, 44, 11, '80,240,255'], [45, 44, 11, '80,240,255']]
    }),
    3: plan(3, {
      regions: [['cell', [[3, 36, 13, 50]]], ['claw', [[42, 52, 63, 68]]], ['hose', [[4, 16, 15, 36]]], ['tank', [[15, 8, 37, 36], [35, 16, 50, 38]]], ['shoulder', [[49, 26, 60, 46]]], ['front', [[35, 38, 62, 52]]], ['side', [[13, 36, 35, 52]]], ['tracks', [[4, 50, 42, 68]]]],
      grab: { cell: [8, 40], claw: [51, 54], hose: [10, 22], shoulder: [54, 29], front: [47, 40], side: [24, 38] },
      tank: [[28, 22], [42, 25]],
      welds: [[10, 28], [47, 41], [20, 53], [49, 55], [24, 39], [41, 38]],
      glows: [[33, 24, 19, '90,255,140'], [8, 44, 12, '80,240,255'], [47, 44, 12, '80,240,255']]
    })
  };
  D.supports = tier => !!PLANS[tier];
  const WELD = 14;

  /** what a region shows at tick t: 'old', 'bare' (stripped to the frame), 'dim' (fitted, not yet powered) or 'new' */
  D.stateAt = (plan, part, t) => {
    const ins = plan.install.find(j => j.part === part), weld = plan.weld.find(j => j.reveal === part), pow = plan.power.find(j => j.part === part), rem = plan.remove.find(j => j.part === part);
    const fitted = ins ? ins.at : weld ? weld.at + WELD - 2 : pow ? pow.at : Infinity;
    if (t >= fitted) return pow && t < pow.at ? 'dim' : 'new';
    return rem && t >= rem.at ? 'bare' : 'old';
  };

  // ---- the two arms: a path for each torch tip, built from the jobs --------------------------------------------------
  const CX = 120, FLOOR = 95, LEFT = CX - 36, TOP = FLOOR - 67;      // the drone's cell in the little canvas (row 67 = where the tracks stand)
  const at = c => [LEFT + c[0], TOP + c[1]];
  const ease = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
  function paths(plan) {
    const out = {};
    [-1, 1].forEach(side => {
      const off = [CX + side * 175, 64], keys = [[0, off], [T.enter, off]], carry = [];
      const jobs = [].concat(plan.remove.map(j => ['remove', j]), plan.install.map(j => ['install', j]), plan.weld.map(j => ['weld', j])).filter(x => x[1].arm === side).sort((a, b) => a[1].at - b[1].at);
      jobs.forEach(([kind, j], i) => {
        const hold = j.xy || plan.grab[j.part], g = at(hold), up = j.lift || 8, over = [g[0] + side * 5, g[1] - up], t = j.at;
        if (kind === 'remove') { keys.push([t - 20, over], [t - 6, g], [t, g], [t + 8, [g[0] + side * 7, g[1] - up - 1]], [t + 30, off]); carry.push({ part: j.part, hold, art: 'old', from: t, to: t + 30 }); }
        else if (kind === 'install') {
          keys.push([t - 22, off], [t - 8, over], [t, g], [t + 8, g]); carry.push({ part: j.part, hold, art: j.part, from: t - 22, to: t });
          const next = jobs[i + 1]; if (next && next[0] === 'install') keys.push([t + 22, off]); else keys.push([t + 14, over]);
        } else keys.push([t - 6, [g[0] + side * 3, g[1] - 5]], [t, g], [t + WELD, g]);
      });
      const rest = [CX + side * 50, 56];
      keys.push([T.retract, rest], [T.leave, rest], [T.gone, off]);
      keys.sort((a, b) => a[0] - b[0]);
      out[side] = { keys, carry, off };
    });
    return out;
  }
  /** the tip at time t: a smooth curve through the keys that keeps its speed through a passing point and comes to rest only where it holds or turns back */
  function slope(k, i, c) {
    if (i <= 0 || i >= k.length - 1) return 0;
    const l = (k[i][1][c] - k[i - 1][1][c]) / Math.max(1, k[i][0] - k[i - 1][0]), r = (k[i + 1][1][c] - k[i][1][c]) / Math.max(1, k[i + 1][0] - k[i][0]);
    return l * r <= 0 ? 0 : 2 * l * r / (l + r);      // never overshoots either neighbour
  }
  function tipAt(path, t) {
    const k = path.keys; if (t <= k[0][0]) return k[0][1].slice();
    for (let i = 1; i < k.length; i++) if (t <= k[i][0]) {
      const a = k[i - 1], b = k[i], h = Math.max(1, b[0] - a[0]), q = (t - a[0]) / h, q2 = q * q, q3 = q2 * q;
      return [0, 1].map(c => a[1][c] * (2 * q3 - 3 * q2 + 1) + slope(k, i - 1, c) * h * (q3 - 2 * q2 + q) + b[1][c] * (3 * q2 - 2 * q3) + slope(k, i, c) * h * (q3 - q2));
    }
    return k[k.length - 1][1].slice();
  }
  // ---- the art -------------------------------------------------------------------------------------------------------
  const M = {"rail":{"r":[0,0,181,11]},"shoulder":{"p":[9,12],"r":[182,0,18,18]},"upper":{"a":[3,5],"b":[44,5],"r":[201,0,48,14]},"fore":{"a":[3,3],"b":[34,3],"r":[0,19,37,6]},"joint":{"p":[5,5],"r":[38,19,10,11]},"torch":{"p":[6,3],"tip":[6,21],"r":[49,19,12,22]},"bench":{"p":[50,7],"r":[62,19,100,26]},"lampOff":{"r":[163,19,7,7]},"lampRed":{"r":[171,19,7,7]},"lampGreen":{"r":[179,19,7,7]},"spark1":{"p":[3,4],"r":[187,19,7,7]},"spark2":{"p":[7,8],"r":[195,19,16,16]},"spark3":{"p":[13,13],"r":[212,19,27,25]},"emitL":{"p":[12,7],"r":[240,19,12,13]},"beam":{"r":[0,46,17,3]},"emitR":{"p":[1,7],"r":[18,46,12,13]}};
  const RAIL_Y = 1, SHOULDER_Y = 22, UPPER = M.upper.b[0] - M.upper.a[0], FORE = M.fore.b[0] - M.fore.a[0], LEAN = 8, DROP = Math.sqrt(FORE * FORE - LEAN * LEAN), TOOL = M.torch.tip[1] - M.torch.p[1];
  /** the arm that puts its torch tip on (x, y), as the LEFT arm (the right one is its mirror): the forearm hangs at a fixed lean and the shoulder rides along the rail
   *  to wherever the upper arm's length asks, so no segment ever stretches or comes apart */
  D.solve = (x, y) => {
    const W = [x, y - TOOL], E = [W[0] - LEAN, W[1] - DROP], dy = E[1] - SHOULDER_Y, S = [E[0] - Math.sqrt(Math.max(0, UPPER * UPPER - dy * dy)), SHOULDER_Y];
    return { S, E, W, tip: [x, y] };
  };
  D.armAt = (plan, side, t) => { const p = tipAt((plan._paths || (plan._paths = paths(plan)))[side], t); return D.solve(side < 0 ? p[0] : CX * 2 - p[0], p[1]); };

  const ATLAS = 'assets/expedition/dronebay.png', ROOM = 'assets/expedition/dronebay_room.png';
  const sheetPath = tier => 'assets/expedition/' + B.EXPEDITION_ROBOT.tiers[tier - 1].img + '.png';
  const art = p => B.UI.lazy(p);
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').imageSmoothingEnabled = false; return c; };
  const cache = {};
  D.preload = to => { const p = PLANS[to]; if (!p) return; art(ATLAS); art(ROOM); art(sheetPath(p.from)); art(sheetPath(p.to)); };
  /** cut once, when the art has arrived: each region of both drones, plus its stripped, unpowered and flashing looks */
  function build(to) {
    if (cache[to]) return cache[to];
    const plan = PLANS[to], atlas = art(ATLAS), room = art(ROOM), a = art(sheetPath(plan.from)), b = art(sheetPath(plan.to));
    if (!atlas || !room || !a || !b) return null;
    const S = B.EXPEDITION_ROBOT, w = S.w, h = S.h, label = new Array(w * h);
    plan.regions.forEach(([n, rects]) => rects.forEach(([x0, y0, x1, y1]) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (!label[y * w + x]) label[y * w + x] = n; }));
    const cut = (im, name, wash) => {
      const c = canvas(w, h), g = c.getContext('2d'); g.drawImage(im, 0, plan.view * h, w, h, 0, 0, w, h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (label[y * w + x] !== name) g.clearRect(x, y, 1, 1);
      if (wash) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = wash; g.fillRect(0, 0, w, h); }
      return c;
    };
    const parts = {};
    plan.regions.forEach(([n]) => { parts[n] = { old: cut(a, n), bare: cut(a, n, 'rgba(10,7,12,0.74)'), dim: cut(b, n, 'rgba(8,10,16,0.5)'), new: cut(b, n), flash: cut(b, n, 'rgba(255,214,140,0.45)') }; });
    return (cache[to] = { plan, parts, room, atlas, a, b, scene: canvas(480, 270), drone: canvas(w, h), tint: canvas(w, h) });
  }

  // ---- playing it ----------------------------------------------------------------------------------------------------
  D.start = (from, to) => { D.preload(to); return { t: 0, t0: null, last: -1, from, to }; };
  D.press = ui => { const u = ui.droneUp; if (!u || u.t < 20) return; if (u.t < T.done) { u.t0 = ui.t - T.done / SPEED; u.t = T.done; u.last = T.done - 1; B.sound('ui'); } else if (u.t > T.done + 20) { ui.droneUp = null; B.sound('ui'); } };
  /** every sound sits on the action it belongs to */
  function cues(plan) {
    const c = [[2, 'power'], [T.lamps, 'beep'], [T.enter, 'rail'], [T.enter + 22, 'servoDown'], [T.retract - 4, 'servo'], [T.scan, 'scanbeam'], [T.scan + 24, 'scanbeam'], [T.leave, 'rail'], [T.green, 'upgrade'], [T.spin, 'servo'], [T.spin + 26, 'servoDown'], [T.done, 'ready']];
    plan.remove.forEach(j => c.push([j.at - 16, 'servoDown'], [j.at, 'unclamp'], [j.at + 8, 'rail']));
    plan.install.forEach(j => { c.push([j.at - 22, 'rail'], [j.at - 9, 'servoDown'], [j.at, 'clamp']); if (j.heavy) c.push([j.at, 'brace']); });
    plan.weld.forEach(j => c.push([j.at - 7, 'servo'], [j.at, 'weldzap'], [j.at + 7, 'weldzap']));
    plan.power.forEach(j => c.push([j.at, 'energize']));
    return c;
  }
  /* THE ROOM IS ALIVE: small marks over the painted background (assets/expedition/dronebay_room.png), a pure function of the clock */
  function roomLife(g, t) {
    const dot = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w || 1, h || 1); };
    const glow = (x, y, r, rgb, a) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(' + rgb + ',' + a + ')'); q.addColorStop(1, 'rgba(' + rgb + ',0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); };
    const wave = (v, k) => 0.5 + 0.5 * Math.sin(t * v + k), rnd = n => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
    // the helix turns on its monitor
    dot('#112b07', 19, 97, 20, 39);
    for (let y = 98; y < 134; y++) { const a = y * 0.22 - t * 0.06, x = Math.sin(a) * 7, front = Math.cos(a) > 0; if (y % 4 === 0) dot('#3f7a18', 29 - Math.abs(x), y, Math.abs(x) * 2 + 1); dot(front ? '#c8ff5a' : '#5f9a22', 29 + x, y, 2); dot(front ? '#5f9a22' : '#c8ff5a', 29 - x, y, 2); }
    // the trace scrolls across the second one
    dot('#112b07', 57, 119, 28, 17);
    for (let i = 0, last = null; i < 28; i++) { const n = Math.floor(t / 3) + i, spike = n % 9 === 0 ? -8 : n % 9 === 1 ? 6 : (rnd(n) - 0.5) * 4, y = Math.round(128 + spike); if (last != null) dot('#a8e840', 57 + i, Math.min(y, last), 1, Math.abs(y - last) + 1); last = y; }
    // lines run down the console screen, its buttons and the red cells pulse
    for (let i = 0; i < 4; i++) { const y = 153 + i * 2 + 1, w = 6 + Math.floor(rnd(Math.floor(t / 14) + i * 7) * 16); dot('rgba(30,70,10,0.75)', 24 + i, y, w); }
    glow(103, 186, 14, '255,70,30', 0.16 + 0.22 * wave(0.07, 0));
    [[423, 139], [430, 139], [426, 146]].forEach(([x, y], i) => { if ((Math.floor(t / 22) + i) % 3 === 0) { dot('#ffd060', x, y, 2, 2); glow(x + 1, y + 1, 6, '255,120,40', 0.4); } });
    // bubbles climb the three tubes, which breathe
    [[14, 34, 46, 73, '#efffb0', '190,255,60', 7], [47, 61, 68, 93, '#ffd0a0', '255,90,30', 5], [446, 478, 64, 148, '#f4ffc0', '170,255,60', 18]].forEach(([x0, x1, y0, y1, col, rgb, n], k) => {
      glow((x0 + x1) / 2, (y0 + y1) / 2, (y1 - y0) * 0.75, rgb, 0.07 + 0.09 * wave(0.04, k * 2));
      for (let i = 0; i < n; i++) { const sp = 0.25 + rnd(i + k * 31) * 0.45, h = y1 - y0, y = y1 - ((t * sp + rnd(i * 3 + k) * h) % h), x = x0 + 2 + rnd(i * 7 + k) * (x1 - x0 - 4) + Math.sin(y * 0.25 + i); dot(col, x, y, rnd(i + 5) < 0.3 ? 2 : 1, rnd(i + 5) < 0.3 ? 2 : 1); }
    });
    // the three lamps hum (now and then one stutters) and dust hangs in the middle cone
    [[91, 32], [240, 14], [389, 32]].forEach(([x, y], k) => { const off = (t + k * 137) % 410 < 6 && t % 4 < 2; glow(x, y + 4, 30, '255,185,80', off ? 0 : 0.13 + 0.05 * wave(0.11, k * 3)); if (off) glow(x, y, 16, '10,4,2', 0.7); });
    for (let i = 0; i < 22; i++) { const h = 110, y = 24 + ((t * (0.06 + rnd(i) * 0.1) + rnd(i + 40) * h) % h), spread = 8 + (y - 24) * 0.42, x = 240 + (rnd(i + 80) - 0.5) * 2 * spread + Math.sin(t * 0.02 + i) * 3; dot('rgba(255,220,150,' + (0.18 + 0.3 * wave(0.05, i)).toFixed(2) + ')', x, y); }
    // a slow leak of steam from the pipes on the right
    for (let i = 0; i < 7; i++) { const q = ((t + i * 13) % 180) / 90; if (q < 1) dot('rgba(215,205,195,' + (0.22 * (1 - q)).toFixed(2) + ')', 398 + q * 10 + Math.sin(i + t * 0.05) * 2, 126 - q * 34, q > 0.4 ? 3 : 2, q > 0.4 ? 3 : 2); }
  }
  D.draw = function (ctx, ui) {
    const u = ui.droneUp, R = B.Render, X = B.EXPEDITION, U = B.UI; if (!u) return;
    const A = build(u.to); if (!A) { ctx.fillStyle = '#0a0608'; ctx.fillRect(0, 0, 480, 270); return; }      // the clock starts once the art is here
    if (u.t0 == null) u.t0 = ui.t;
    const t = u.t = Math.max(0, (ui.t - u.t0) * SPEED + 1e-6), plan = A.plan, P = plan._paths || (plan._paths = paths(plan));
    if (t > u.last) { cues(plan).forEach(([at_, n]) => { if (at_ > u.last && at_ <= t) B.sound(n); }); u.last = t; }
    const g = A.scene.getContext('2d'), snap = v => Math.round(v * 2) / 2;      // the grid is 2 screen px; movement lands on single ones
    g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false;
    const piece = (n, x, y, w) => { const r = M[n].r; g.drawImage(A.atlas, r[0], r[1], w || r[2], r[3], snap(x), snap(y), w || r[2], r[3]); };
    const pin = (n, x, y, k) => piece(n, x - M[n][k || 'p'][0], y - M[n][k || 'p'][1]);
    const rect = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(snap(x), snap(y), w, h); };
    const glow = (x, y, r, rgb, a) => { if (a <= 0) return; const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(' + rgb + ',' + a + ')'); q.addColorStop(1, 'rgba(' + rgb + ',0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); };
    // the room and the gantry, which wakes up first
    g.drawImage(A.room, 0, 0); g.fillStyle = 'rgba(8,4,6,0.12)'; g.fillRect(0, 0, 480, 270);      // a shade down, so the drone stays the brightest thing
    roomLife(g, ui.t);
    g.setTransform(2, 0, 0, 2, 0, 0);
    piece('rail', CX - 90, RAIL_Y);
    [1, -1].forEach(m => { g.save(); if (m < 0) { g.translate(CX * 2, 0); g.scale(-1, 1); } const r = M.rail.r; for (let x = CX - 90 + 16 - 27; x > -27; x -= 27) g.drawImage(A.atlas, r[0] + 16, r[1], 27, r[3], x, RAIL_Y, 27, r[3]); g.restore(); });
    const wake = t < 14 ? 0 : t < 18 ? 0.8 : t < 22 ? 0.35 : ease((t - 20) / 12);
    if (wake < 1) rect('rgba(6,3,5,' + (0.62 * (1 - wake)).toFixed(2) + ')', 0, RAIL_Y, 240, M.rail.r[3]); else glow(CX, RAIL_Y + 6, 16, '255,190,80', 0.22);
    // the repair platform on its two pedestals (the shoulder clamp, turned over), lamps bolted to its corner blocks
    [-34, 34].forEach(dx => { g.save(); g.translate(CX + dx, FLOOR + 33); g.scale(1, -1); piece('shoulder', -9, 0); g.restore(); rect('rgba(0,0,0,0.45)', CX + dx - 11, FLOOR + 33, 22, 2); });
    pin('bench', CX, FLOOR);
    const lamp = t >= T.green ? 'lampGreen' : t >= T.lamps ? 'lampRed' : 'lampOff';
    [-46, 39].forEach(dx => { piece(lamp, CX + dx, FLOOR + 3); if (lamp !== 'lampOff') glow(CX + dx + 3.5, FLOOR + 6.5, 9, lamp === 'lampRed' ? '255,70,40' : '110,255,90', 0.35); });

    // the drone, region by region (a heavy part landing presses it down a pixel)
    const spinning = t >= T.spin && t < T.spin + 48, dip = plan.install.some(j => j.heavy && t >= j.at && t < j.at + 5) ? 1 : 0;
    rect('rgba(0,0,0,0.35)', CX - 22, FLOOR - 3, 44, 3);
    const S = B.EXPEDITION_ROBOT;
    if (t >= T.green) {      // whole again: the new drone's own sprite, which can turn to be looked over
      const dir = spinning ? (plan.view + 1 + Math.floor((t - T.spin) / 6)) % 8 : plan.view;
      g.drawImage(A.b, 0, dir * S.h, S.w, S.h, LEFT, TOP, S.w, S.h);
    } else {
      const d = A.drone.getContext('2d'); d.clearRect(0, 0, S.w, S.h);
      plan.regions.forEach(([n]) => {
        const weld = plan.weld.find(j => j.reveal === n);
        const lit = weld && t >= weld.at + WELD - 2 && t < weld.at + WELD + 3;      // power-up is shown by the module's own light, not a flash
        d.drawImage(A.parts[n][lit ? 'flash' : D.stateAt(plan, n, t)], 0, 0);
      });
      g.drawImage(A.drone, LEFT, TOP + dip);
    }
    plan.power.forEach(j => { if (t >= j.at && !spinning) { const c = at(j.glow); glow(c[0], c[1], j.glow[2], j.glow[3], t < j.at + 14 ? 0.55 - (t - j.at) * 0.025 : 0.16 + 0.04 * Math.sin(t / 11)); } });

    // the diagnostic scan: the two emitters ride up with the beam between them, lighting the machine they pass over
    if (t >= T.scan && t < T.scanEnd) {
      const k = ease((t - T.scan) / (T.scanEnd - T.scan - 4)), y = snap(FLOOR - 4 - 62 * k), row = Math.round(y) - TOP;
      const q = A.tint.getContext('2d'); q.globalCompositeOperation = 'source-over'; q.clearRect(0, 0, S.w, S.h);
      if (row < S.h) { q.drawImage(A.drone, 0, Math.max(0, row - 2), S.w, 7, 0, Math.max(0, row - 2), S.w, 7); q.globalCompositeOperation = 'source-atop'; q.fillStyle = 'rgba(90,255,230,0.7)'; q.fillRect(0, 0, S.w, S.h); g.drawImage(A.tint, LEFT, TOP); }
      glow(CX, y, 36, '90,240,220', 0.2);
      for (let x = CX - 36; x < CX + 36; x += M.beam.r[2]) piece('beam', x, y - 1, Math.min(M.beam.r[2], CX + 36 - x));
      pin('emitL', CX - 35, y); pin('emitR', CX + 35, y);
    }

    // the arms, and whatever they are carrying
    [-1, 1].forEach(side => {
      const tip = tipAt(P[side], t), c = P[side].carry.find(c => t >= c.from && t < c.to);
      if (c) { const gr = at(c.hold); g.drawImage(A.parts[c.part][c.art === 'old' ? 'old' : plan.power.some(j => j.part === c.part) ? 'dim' : 'new'], snap(LEFT + tip[0] - gr[0]), snap(TOP + tip[1] - gr[1])); }
      const a = D.armAt(plan, side, t);
      if (a.tip[0] < -20) return;
      g.save(); if (side > 0) { g.translate(CX * 2, 0); g.scale(-1, 1); }
      const limb = (n, p, q) => { g.save(); g.translate(snap(p[0]), snap(p[1])); g.rotate(Math.atan2(q[1] - p[1], q[0] - p[0])); pin(n, 0, 0, 'a'); g.restore(); };
      pin('shoulder', a.S[0], a.S[1]); limb('upper', a.S, a.E); limb('fore', a.E, a.W); pin('joint', a.S[0], a.S[1]); pin('joint', a.E[0], a.E[1]); pin('torch', a.W[0], a.W[1]);
      g.restore();
    });

    // contact effects, only where and while a torch touches
    plan.remove.forEach(j => { if (t >= j.at && t < j.at + 6) { const c = at(j.xy || plan.grab[j.part]); pin('spark1', c[0], c[1]); } });
    plan.install.forEach(j => { const k = t - j.at; if (k >= 0 && k < 9) { const c = at(j.xy || plan.grab[j.part]); pin(k < 4 ? 'spark2' : 'spark1', c[0], c[1]); if (j.heavy) { pin('spark1', c[0] - 7, c[1] + 6); pin('spark1', c[0] + 7, c[1] + 6); } } });
    plan.weld.forEach(j => {
      const k = t - j.at; if (k < 0 || k >= WELD) return; const c = at(j.xy);
      glow(c[0], c[1], 13, '255,190,90', 0.5); pin(['spark2', 'spark3', 'spark1', 'spark2'][(k >> 1) % 4], c[0], c[1]);
      for (let i = 0; i < 4; i++) { const q = ((k * 3 + i * 5) % 12) / 12, dx = (i - 1.5) * 9; rect(q < 0.5 ? '#fff0c0' : '#ff9a30', c[0] + dx * q, c[1] - 5 * q + 14 * q * q, 1, 1); }
    });

    ctx.imageSmoothingEnabled = false; ctx.drawImage(A.scene, 0, 0);

    // words stay in the corners, clear of the machine
    const from = X.drones[u.from], to = X.drones[u.to];
    const title = t >= T.green ? 'DRONE ' + to.name + ' ONLINE' : t >= T.scan ? 'DIAGNOSTIC' : t >= T.enter ? 'REFIT IN PROGRESS' : 'DRONE ' + from.name;
    R.text(ctx, title, 8, 256, t >= T.green ? '#ffe08a' : '#e8dcc0', { outline: true });
    if (t >= T.done) {
      const k = ease((t - T.done) / 14); ctx.save(); ctx.globalAlpha = k;
      [['HULL', 'hull'], ['BATTERY', 'battery'], ['CARGO', 'cargo']].forEach((s, i) => {
        const x = 374 + Math.round((1 - k) * 14), y = 92 + i * 38; U.plateBox(ctx, x, y, 96, 32);
        R.text(ctx, s[0], x + 48, y + 7, '#c9a878', { align: 'center', shadow: false }); R.text(ctx, from[s[1]] + ' > ' + to[s[1]], x + 48, y + 19, '#8ff0a8', { align: 'center', outline: true });
      });
      R.text(ctx, B.Pad && B.Pad.active ? B.Pad.hint('') + ' CONTINUE' : 'CLICK TO CONTINUE', 422, 214, (t >> 5) % 2 ? '#e8dcc0' : '#8a7a68', { align: 'center', outline: true }); ctx.restore();
    }
  };
})();
