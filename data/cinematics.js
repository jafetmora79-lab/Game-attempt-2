/* Cinematic definitions for src/cine.js. The new-campaign intro, about 44 seconds: the program is terminated, Voss, the discovery, the drone's three levels
   with what lives in them, The Pit and its fighters, the title. Existing art only. Any key skips it. */
(function () {
  const B = window.BTK, R = B.Render, S = 60;
  const sparks = (ctx, t, n, x0, y0, w) => { for (let i = 0; i < n; i++) { const ph = (t * 0.9 + i * 53) % 90; if (ph > 7) continue; const x = x0 + ((i * 97) % w), y = y0 + ph * 1.4 + (i % 3); ctx.fillStyle = ph < 3 ? '#fff0b0' : '#f58a2a'; ctx.fillRect(Math.round(x), Math.round(y), 1, ph < 3 ? 2 : 1); } };
  const dust = (ctx, t, n, a) => { for (let i = 0; i < n; i++) { const x = (i * 83 + t * (0.1 + (i % 4) * 0.05)) % 480, y = (i * 47 - t * (0.08 + (i % 3) * 0.04) + 2700) % 270; ctx.fillStyle = 'rgba(255,200,120,' + (a * (0.5 + 0.5 * Math.sin(t * 0.04 + i))) + ')'; ctx.fillRect(Math.round(x), Math.round(y), 1, 1); } };
  const dark = (ctx, a) => { ctx.fillStyle = 'rgba(4,3,6,' + a + ')'; ctx.fillRect(-40, -40, 560, 350); };
  const beam = (ctx, t, x, ph) => { const a = 0.05 + 0.035 * Math.sin(t * 0.03 + ph); ctx.fillStyle = 'rgba(255,170,70,' + a + ')'; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 70, 270); ctx.lineTo(x + 20, 270); ctx.lineTo(x - 14, 0); ctx.fill(); };
  const report = (ctx, t) => {                                     // diagnostic panel for scene 4
    const x = 300, y = 40, w = 164, h = 98, lines = [['SPECIMEN 007', '#9affc4'], ['Commercial viability:', '#a0b8a8'], ['Rejected.', '#ff6a5a'], ['Biological stability:', '#a0b8a8'], ['Unconfirmed.', '#f5b53a'], ['Disposal status:', '#a0b8a8'], ['Pending.', '#ff6a5a']];
    const a = Math.min(1, Math.max(0, (t - 40) / 20)); if (a <= 0) return; ctx.globalAlpha = a; ctx.fillStyle = 'rgba(6,20,14,0.92)'; ctx.fillRect(x, y, w, h); ctx.fillStyle = '#2f8a60'; ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y + h - 1, w, 1); ctx.fillRect(x, y, 1, h); ctx.fillRect(x + w - 1, y, 1, h);
    let used = 0; lines.forEach(([s, col], i) => { const t0 = 64 + i * 30, n = Math.max(0, Math.min(s.length, Math.floor((t - t0) * 0.8))); if (n) R.text(ctx, s.slice(0, n), x + 8, y + 8 + i * 12 + (i > 0 ? 2 : 0), col, { shadow: false }); });
    if (Math.floor(t / 20) % 2 && t > 270) { ctx.fillStyle = '#ff6a5a'; ctx.fillRect(x + w - 12, y + 6, 4, 4); } ctx.globalAlpha = 1;
  };
  // ---- cinematic extras
  const sweep = (ctx, t, x0, sp, ph) => { const x = x0 + Math.sin(t * sp + ph) * 90; ctx.fillStyle = 'rgba(255,225,170,0.055)'; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 90, 270); ctx.lineTo(x + 30, 270); ctx.lineTo(x - 10, 0); ctx.fill(); ctx.fillStyle = 'rgba(255,240,200,0.05)'; ctx.beginPath(); ctx.moveTo(x + 4, 0); ctx.lineTo(x + 60, 270); ctx.lineTo(x + 40, 270); ctx.lineTo(x, 0); ctx.fill(); };
  const lightning = (ctx, t, period, off) => { const k = (t + off) % period; if (k < 3) { ctx.fillStyle = 'rgba(210,225,255,' + (0.32 - k * 0.09) + ')'; ctx.fillRect(-40, -40, 560, 350); } else if (k > 8 && k < 10) { ctx.fillStyle = 'rgba(210,225,255,0.14)'; ctx.fillRect(-40, -40, 560, 350); } };
  const camFlashes = (ctx, t) => { for (let i = 0; i < 16; i++) { const ph = (t * 0.7 + i * 61) % 140; if (ph > 3) continue; const x = 20 + ((i * 137) % 420), y = 82 + ((i * 53) % 64); ctx.fillStyle = ph < 1.5 ? '#ffffff' : 'rgba(255,255,230,0.6)'; ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 1, 3); if (ph < 1.5) { ctx.fillStyle = 'rgba(255,255,230,0.12)'; ctx.fillRect(x - 12, y - 8, 24, 16); } } };
  const bootLog = (ctx, t) => {
    const L = [[100, '> AUXILIARY POWER ........ ONLINE', '#7affb0'], [190, '> COMPUTER TERMINAL ...... ONLINE', '#7affb0'], [270, '> GENETIC ANALYZER ....... ONLINE', '#7affb0'], [360, '> MEDICAL STATION ........ ONLINE', '#7affb0'], [440, '> CONTAINMENT ............ OCCUPIED', '#ffb040']];
    L.forEach(([t0, s, col], i) => { if (t < t0) return; const n = Math.min(s.length, Math.floor((t - t0) * 1.4)); R.text(ctx, s.slice(0, n), 14, 28 + i * 10, col, { shadow: false }); if (n < s.length && (t >> 2) % 2) { ctx.fillStyle = col; ctx.fillRect(14 + R.textW(s.slice(0, n)), 28 + i * 10, 4, 6); } });
  };
  const BEATS = [20, 145, 270, 335, 400];
  const ekg = (ctx, t) => {
    const v = tt => { let o = 0; BEATS.forEach(b => { const d = tt - b; if (d >= 0 && d < 3) o = Math.min(o, d * -4); else if (d >= 3 && d < 6) o = -12 + (d - 3) * 10; else if (d >= 6 && d < 9) o = 18 - (d - 6) * 6; else if (d >= 14 && d < 20) o -= 2; }); return o; };
    if (t < 10) return; ctx.fillStyle = 'rgba(4,14,10,0.7)'; ctx.fillRect(16, 30, 150, 44); ctx.fillStyle = 'rgba(80,200,140,0.25)'; ctx.fillRect(16, 52, 150, 1);
    for (let i = 0; i < 148; i++) { const tt = t - (147 - i) * 0.9, y = 52 + Math.round(v(tt) * 0.9); ctx.fillStyle = i > 140 ? '#ffffff' : '#7affb0'; ctx.globalAlpha = 0.3 + 0.7 * i / 148; ctx.fillRect(17 + i, y, 1, 1); } ctx.globalAlpha = 1;
    R.text(ctx, 'SPECIMEN 007  VITALS', 20, 33, '#7affb0', { shadow: false });
    BEATS.forEach(b => { const d = t - b; if (d >= 0 && d < 22) { ctx.fillStyle = 'rgba(190,20,20,' + (0.22 * (1 - d / 22)).toFixed(3) + ')'; ctx.fillRect(0, 0, K.W, K.H); } });
  };
  const title = (ctx, t) => {
    const s = 'BRED TO KILL', f = 'font_big', W = R.textW(s, f), x0 = Math.round(240 - W / 2); let x = x0;
    for (let i = 0; i < s.length; i++) { const t0 = 36 + i * 5, ch = s[i], w = R.textW(ch, f); if (t >= t0) { const age = t - t0, j = age < 9 ? Math.round((Math.sin(age * 9 + i) * (9 - age)) * 0.9) : 0, jx = age < 9 ? Math.round(Math.cos(age * 7 + i * 3) * (9 - age) * 0.5) : 0, sp = age < 18 ? 2 : 0;
      if (sp) { R.text(ctx, ch, x + jx - sp, 104 + j, 'rgba(255,60,60,0.8)', { font: f, shadow: false }); R.text(ctx, ch, x + jx + sp, 104 + j, 'rgba(60,220,255,0.7)', { font: f, shadow: false }); }
      R.text(ctx, ch, x + jx, 104 + j, '#f5b53a', { font: f, outline: true }); } x += w + 1; }
    const sw = (t - 36) * 5; if (sw > 0 && sw < 330) { ctx.fillStyle = 'rgba(255,230,170,0.25)'; ctx.fillRect(x0 - 10, 100, 6, 24); ctx.fillStyle = 'rgba(255,230,170,0.5)'; ctx.fillRect(x0 - 10 + Math.round(sw), 100, 1, 24); }
    if (t > 36 && t < 130 && t % 23 < 2) { ctx.fillStyle = 'rgba(245,181,58,0.35)'; ctx.fillRect(0, 100 + ((t * 7) % 24), K.W, 2); }
    const a = Math.min(1, Math.max(0, (t - 120) / 40)); if (a > 0) { ctx.globalAlpha = a; R.text(ctx, "CHAMPIONS AREN'T BORN. THEY'RE BRED.", 240, 136, '#c8b088', { align: 'center' }); ctx.globalAlpha = 1; }
    if (t > 36 + s.length * 5) { const g = (0.12 + 0.08 * Math.sin(t * 0.1)); ctx.fillStyle = 'rgba(245,181,58,' + g.toFixed(3) + ')'; ctx.fillRect(x0 - 30, 118, W + 60, 1); ctx.fillRect(x0 - 30, 98, W + 60, 1); }
  };
  // ---- opening story (docs: campaign narrative). Terminal text, Voss, Mara and the scientist's two lines are typed on screen; no voices, no extra art.
  const term = (ctx, t, lines, x, y) => {                          // green-phosphor terminal readout: [t0, text, colour]
    ctx.fillStyle = 'rgba(4,14,10,0.82)'; ctx.fillRect(x - 10, y - 10, 300, lines.length * 14 + 14); ctx.fillStyle = '#2f8a60'; ctx.fillRect(x - 10, y - 10, 300, 1); ctx.fillRect(x - 10, y + lines.length * 14 + 3, 300, 1);
    lines.forEach(([t0, s, col], i) => { if (t < t0) return; const n = Math.min(s.length, Math.floor((t - t0) * 0.9)); R.text(ctx, s.slice(0, n), x, y + i * 14, col, { shadow: false }); if (n < s.length && (t >> 2) % 2) { ctx.fillStyle = col; ctx.fillRect(x + R.textW(s.slice(0, n)) + 1, y + i * 14, 3, 6); } });
  };
  const monitor = (ctx, t) => {                                     // genetic monitor panel for the discovery scene
    const x = 280, y = 36, w = 184, h = 56, a = Math.min(1, Math.max(0, (t - 30) / 20)); if (a <= 0) return; ctx.globalAlpha = a; ctx.fillStyle = 'rgba(6,20,14,0.92)'; ctx.fillRect(x, y, w, h); ctx.fillStyle = '#2f8a60'; ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y + h - 1, w, 1);
    const L = [[60, 'GENETIC MONITOR', '#9affc4'], [110, 'UNEXPECTED ADAPTIVE', '#ffb040'], [150, 'RESPONSE DETECTED.', '#ffb040']]; L.forEach(([t0, s, col], i) => { const n = Math.max(0, Math.min(s.length, Math.floor((t - t0) * 0.8))); if (n) R.text(ctx, s.slice(0, n), x + 8, y + 8 + i * 12, col, { shadow: false }); });
    if (Math.floor(t / 20) % 2 && t > 200) { ctx.fillStyle = '#ffb040'; ctx.fillRect(x + w - 12, y + 6, 4, 4); } ctx.globalAlpha = 1;
  };
  const invite = (ctx, t) => term(ctx, t, [[30, 'CHAMPIONSHIP TERMINAL', '#9affc4'], [70, 'OPEN CHAMPIONSHIP QUALIFIERS', '#ffb040'], [120, 'UNREGISTERED SPECIMENS ACCEPTED', '#e8dcc0']], 90, 44);
  const opening = (ctx, t) => term(ctx, t, [[20, 'RESEARCH PROGRAM 007', '#9affc4'], [70, 'COMMERCIAL VIABILITY: FAILED', '#ff6a5a'], [125, 'FUNDING STATUS: TERMINATED', '#ff6a5a'], [190, 'REMAINING SPECIMEN SCHEDULED FOR DISPOSAL.', '#ffb040']], 90, 96);
  // ---- below ground: the drone's eye finds what lives in each level
  const BELOW = [
    { n: 1, name: 'COLD STORAGE', col: '#9ad8ff', rgb: '110,200,255', wall: '#0c141e', floor: '#121c26', rib: '#1c2e42', bit: '#d8f0ff', fall: 0.7 },
    { n: 2, name: 'INCUBATION WING', col: '#d0a0ff', rgb: '170,110,230', wall: '#130c1c', floor: '#1a1224', rib: '#2c1e40', bit: '#b8f070', fall: -0.4 },
    { n: 3, name: "VOSS'S VAULT", col: '#ff8a6a', rgb: '255,90,60', wall: '#170b0a', floor: '#201010', rib: '#3a1c16', bit: '#ffb070', fall: -0.6 }];
  const frameOf = (n, who, pose) => { const M = B.EXPEDITION_MONSTERS; return M && M[n] && M[n][who] && M[n][who][pose]; };
  const SHADE = {};
  /** a monster frame, feet on (x, y), doubled and facing the drone; lit 0..1 brings it out of the dark */
  function monster(ctx, n, who, pose, x, y, lit) {
    const im = B.Cine.img('assets/expedition/monsters_l' + n + '.png'), q = frameOf(n, who, pose); if (!im || !q) return;
    const k = n + who + pose; if (!SHADE[k]) { const c = document.createElement('canvas'); c.width = q[2]; c.height = q[3]; const g = c.getContext('2d'); g.drawImage(im, q[0], q[1], q[2], q[3], 0, 0, q[2], q[3]); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(3,2,6,0.92)'; g.fillRect(0, 0, q[2], q[3]); SHADE[k] = c; }
    ctx.save(); ctx.translate(Math.round(x), Math.round(y)); ctx.scale(-2, 2);
    ctx.drawImage(SHADE[k], -Math.round(q[2] / 2), -q[3]); if (lit > 0) { ctx.globalAlpha = Math.min(1, lit); ctx.drawImage(im, q[0], q[1], q[2], q[3], -Math.round(q[2] / 2), -q[3], q[2], q[3]); }
    ctx.restore();
  }
  function level(ctx, t, V) {
    const F = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
    F(V.wall, -40, -40, 560, 220); F(V.floor, -40, 180, 560, 130); F('#050306', -40, 178, 560, 4);
    for (let x = 12; x < 480; x += 74) { F(V.rib, x, 0, 8, 178); F('#06040a', x + 8, 0, 3, 178); F(V.rib, x + 8, 40, 66, 4); F(V.rib, x + 8, 112, 66, 3); }
    for (let i = 0; i < 6; i++) { F('rgba(0,0,0,0.3)', -40, 192 + i * i * 3 + i * 4, 560, 1); } for (let i = -6; i <= 6; i++) { ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.moveTo(240 + i * 34, 182); ctx.lineTo(240 + i * 96, 270); ctx.stroke(); }
    for (let i = 0; i < 40; i++) { const x = (i * 97 + t * 0.2 * (1 + i % 3)) % 480, y = (((i * 61 + t * V.fall * (1 + (i % 4) * 0.3)) % 270) + 270) % 270; F(V.bit, x, y, 1, 1); }
    const scan = Math.min(1, Math.max(0, (t - 26) / 56)), roll = Math.min(1, t / 40), dx = 44 + roll * 52, R0 = B.EXPEDITION_ROBOT, drone = B.Cine.img('assets/expedition/robot.png');
    const lx = dx + 26, ly = 190, reach = 400, sweep = 214 - scan * 52 + Math.sin(t * 0.09) * 14;
    if (t > 26) { ctx.fillStyle = 'rgba(150,250,240,0.13)'; ctx.beginPath(); ctx.moveTo(lx, ly - 2); ctx.lineTo(reach, sweep - 34); ctx.lineTo(reach, sweep + 30); ctx.lineTo(lx, ly + 2); ctx.fill(); ctx.strokeStyle = 'rgba(190,255,245,0.35)'; ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(reach, sweep); ctx.stroke(); }
    const charge = t > 128, jolt = charge && t < 150 ? ((t % 4) - 2) * 2 : 0, bx = 356 - (charge ? Math.min(34, (t - 128) * 4) : 0) + jolt;
    F('rgba(0,0,0,0.5)', bx - 68, 220, 136, 7);
    monster(ctx, V.n, 'boss', charge ? 'attack3' : 'a3', bx, 224 + Math.round(Math.sin(t / 20)), scan * scan);
    monster(ctx, V.n, 'predator', (t >> 4) % 2 ? 'a' : 'b', 452 - Math.min(60, t * 0.5), 196, scan - 0.35);
    for (let i = 0; i < 3; i++) monster(ctx, V.n, 'scavenger', (t >> 3) % 2 ? 'a' : 'b', 470 - ((t * (1.1 + i * 0.35) + i * 90) % 560), 202 + i * 5, 0.7);
    if (drone && R0) { F('rgba(0,0,0,0.5)', dx - 36, 218, 72, 6); ctx.drawImage(drone, ((t >> 4) % 2 && t < 40 ? 1 : 0) * R0.w, 2 * R0.h, R0.w, R0.h, Math.round(dx - R0.ax * 2), 222 - R0.ay * 2, R0.w * 2, R0.h * 2); }
    const g = ctx.createRadialGradient(bx, 180, 4, bx, 180, 130); g.addColorStop(0, 'rgba(' + V.rgb + ',' + (0.2 * scan).toFixed(3) + ')'); g.addColorStop(1, 'rgba(' + V.rgb + ',0)'); ctx.fillStyle = g; ctx.fillRect(bx - 130, 50, 260, 260);
    if (charge && t < 134) F('rgba(255,235,220,0.4)', -40, -40, 560, 350);
  }
  const levelCard = V => (ctx, t) => {
    if (t < 14) return; const a = Math.min(1, (t - 14) / 10), s = V.name; ctx.globalAlpha = a;
    R.text(ctx, 'LEVEL ' + V.n, 24 - (1 - a) * 20, 30, '#a89070', { outline: true });
    ctx.save(); ctx.translate(Math.round(24 - (1 - a) * 20), 42); ctx.scale(2, 2); R.text(ctx, s, 0, 0, V.col, { outline: true }); ctx.restore(); ctx.globalAlpha = 1;
  };
  const below = (V, line, extra) => ({ dur: Math.round(3.5 * S), fadeIn: 10, fadeOut: 8, cam: { cx: [232, 248], cy: 135, z: [1.0, 1.05] }, layers: [{ kind: 'fn', draw: (ctx, t) => level(ctx, t, V) }],
    preload: ['assets/expedition/robot.png', 'assets/expedition/monsters_l' + V.n + '.png'], top: levelCard(V), text: [{ t0: 34, s: line, y: 232, w: 440, col: '#e8dcc0', cps: 0.9 }],
    sfx: [{ t: 0, n: 'cineDrone' }, { t: 26, n: 'buzz' }, { t: 128, n: 'cineHit' }, { t: 130, n: 'growl' }].concat(extra || []) });
  // ---- The Pit's fighters, one slam at a time
  const FIGHTERS = ['leech', 'spitter', 'butcher', 'vesper', 'bastion', 'ravager', 'myceliarch', 'sovereign'], SLAM = 196, GAP = 15;
  const lineup = (ctx, t) => {
    if (t < SLAM - 12) return invite(ctx, t);
    ctx.fillStyle = 'rgba(4,2,4,' + Math.min(0.7, (t - SLAM + 12) / 20).toFixed(2) + ')'; ctx.fillRect(0, 0, 480, 270);
    FIGHTERS.forEach((k, i) => {
      const age = t - SLAM - i * GAP; if (age < 0) return; const im = B.Cine.img('assets/ui/portrait_' + k + '_big.png'), x = 90 + (i % 4) * 76, y = 48 + Math.floor(i / 4) * 80, drop = Math.max(0, 8 - age) * 3;
      ctx.fillStyle = '#0a0406'; ctx.fillRect(x - 3, y - 3 - drop, 78 - 8, 70); ctx.fillStyle = age < 5 ? '#ffd0b0' : '#8a1410'; ctx.fillRect(x - 2, y - 2 - drop, 68, 68); ctx.fillStyle = '#18080a'; ctx.fillRect(x, y - drop, 64, 64);
      if (im) ctx.drawImage(im, x, y - drop);
      R.text(ctx, 'FIGHT 0' + (i + 1), x + 32, y + 67, '#c8a070', { align: 'center' });
    });
  };
  B.Cine.defs.intro = { id: 'intro', cinema: true, scenes: [
    // 1. research termination: black screen, machinery ambience, one terminal
    { dur: 5 * S, fadeIn: 30, noBars: true, cam: { z: 1 }, layers: [{ kind: 'fn', draw: (ctx, t) => { ctx.fillStyle = '#050304'; ctx.fillRect(-40, -40, 560, 350); } }],
      top: opening, sfx: [{ t: 0, n: 'cineDrone' }, { t: 20, n: 'buzz' }, { t: 70, n: 'cineGlitch' }, { t: 125, n: 'cineGlitch' }, { t: 190, n: 'alarm' }] },
    // 2. the laboratory: Voss's message, 007 almost insignificant among the machinery
    { dur: Math.round(6.5 * S), cam: { cx: [330, 200], cy: 135, z: [1.7, 1.45] },
      layers: [{ kind: 'lab', power: [0.04, 1] }, { kind: 'fn', draw: (ctx, t) => { dust(ctx, t, 30, 0.35); if (t > 90 && t < 360 && t % 37 < 3) { ctx.fillStyle = 'rgba(190,255,225,0.10)'; ctx.fillRect(-40, -40, 560, 350); } } }],
      top: bootLog,
      text: [{ t0: 70, t1: 380, s: 'VOSS', y: 220, w: 400, col: '#ff8a6a' }, { t0: 80, t1: 385, s: '"Your funding has been withdrawn. The facility will be reclaimed. Dispose of the remaining specimen."', y: 231, w: 400, cps: 0.8 }],
      sfx: [{ t: 40, n: 'buzz' }, { t: 100, n: 'power' }, { t: 100, n: 'cineGlitch' }, { t: 190, n: 'power' }, { t: 270, n: 'power' }, { t: 330, n: 'tank' }, { t: 380, n: 'heartbeat' }] },
    // 3. the discovery: the eye moves, the monitor registers an unexpected response
    { dur: 7 * S, cam: { cx: [260, 222], cy: [130, 120], z: [1.25, 2.1] },
      layers: [{ kind: 'lab', power: 1 }, { kind: 'fn', draw: (ctx, t) => { if (t > 330 && t % 40 < 5) { ctx.fillStyle = 'rgba(160,20,20,0.12)'; ctx.fillRect(100, 20, 300, 230); } } }],
      top: (ctx, t) => { monitor(ctx, t); ekg(ctx, t); },
      text: [{ t0: 250, t1: 400, s: '"You\'re not defective. You just haven\'t had a chance."', y: 232, w: 400, col: '#ffe08a' }],
      sfx: [{ t: 20, n: 'heartbeat' }, { t: 80, n: 'tank' }, { t: 145, n: 'heartbeat' }, { t: 210, n: 'bubbles' }, { t: 270, n: 'heartbeat' }, { t: 335, n: 'heartbeat' }, { t: 400, n: 'heartbeat' }, { t: 390, n: 'cineRise' }] },
    // 4-6. it has to eat: the drone goes down, and the three levels show what waits there
    below(BELOW[0], 'It has to eat. The food is below.'),
    below(BELOW[1], 'So is everything Voss threw away.'),
    below(BELOW[2], 'Send the drone. Bring it back.'),
    // 7. the money: the championship terminal, Mara, the fighters, the answer
    { dur: 9 * S, cam: { cx: [200, 285], cy: [140, 130], z: [1.18, 1.0] },
      layers: [{ kind: 'img', src: 'assets/ui/intro_bg.png', x: 0, y: 0 }, { kind: 'fn', draw: (ctx, t) => { dark(ctx, 0.5); sparks(ctx, t, 6, 90, 70, 300); dust(ctx, t, 30, 0.4); } }],
      preload: FIGHTERS.map(k => 'assets/ui/portrait_' + k + '_big.png'), top: lineup,
      text: [{ t0: 50, t1: 190, s: 'MARA', y: 220, w: 400, col: '#f5b53a' }, { t0: 58, t1: 196, s: '"Fights pay. If that thing survives them, so do you."', y: 231, w: 400, cps: 0.9 }, { t0: 340, t1: 525, s: '"Then we\'ll make sure it survives."', y: 232, w: 400, col: '#ffe08a' }],
      sfx: [{ t: 0, n: 'cineDrone' }, { t: 30, n: 'buzz' }, { t: 70, n: 'cineGlitch' }].concat(FIGHTERS.map((k, i) => ({ t: SLAM + i * GAP, n: 'cineHit' }))).concat([{ t: 380, n: 'cineRise' }]) },
    { dur: 6 * S, fadeIn: 20, fadeOut: 50, noBars: true, cam: { z: 1 }, layers: [{ kind: 'fn', draw: (ctx, t) => { ctx.fillStyle = '#050304'; ctx.fillRect(-40, -40, 560, 350); } }],
      top: title,
      sfx: [{ t: 0, n: 'cineRise' }, { t: 36, n: 'cineHit' }, { t: 41, n: 'cineGlitch' }, { t: 46, n: 'cineGlitch' }, { t: 91, n: 'evoReady' }] }
  ] };
  // ---- campaign ending (plays once, after a legitimate victory over the final championship opponent; also previewable from the developer room). One cinematic for all three lineages:
  // only the closing line and the summary change. Everything on the summary is a recorded save value.
  const LIN = { juggernaut: ['JUGGERNAUT', 'It endured everything they built.'], devourer: ['DEVOURER', 'It took what it needed and became more.'], nightmare: ['NIGHTMARE', 'It never stood still long enough to be caught.'] };
  const lin = () => LIN[(B.Save && B.Save.data && B.Save.data.lineage) || 'devourer'] || LIN.devourer;
  const summary = (ctx, t) => {
    const d = (B.Save && B.Save.data) || {}, x = 110, y = 52, w = 260, a = Math.min(1, Math.max(0, (t - 20) / 30)); if (a <= 0) return; ctx.globalAlpha = a; ctx.fillStyle = 'rgba(6,20,14,0.92)'; ctx.fillRect(x, y, w, 150); ctx.fillStyle = '#2f8a60'; ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y + 149, w, 1);
    R.text(ctx, 'CAMPAIGN SUMMARY', 240, y + 8, '#9affc4', { align: 'center', shadow: false });
    const rows = [['Lineage', lin()[0]], ['Final evolution', 'Stage ' + ['', 'I', 'II', 'III', 'IV', 'V', 'VI'][d.stage || 1]], ['Championship victories', String(d.wins || 0)], ['Total defeats', String(d.losses || 0)], ['Highest combo', d.bestCombo ? d.bestCombo + ' hits' : '-'], ['Opponents defeated', String((d.beaten || []).length)]];
    rows.forEach(([k, v], i) => { if (t < 40 + i * 16) return; const yy = y + 26 + i * 16; R.text(ctx, k, x + 14, yy, '#a0b8a8', { shadow: false }); R.text(ctx, v, x + w - 14, yy, '#f5e0a0', { align: 'right', shadow: false }); });
    ctx.globalAlpha = 1;
  };
  const closing = (ctx, t) => {
    const a = k => Math.min(1, Math.max(0, (t - k) / 30)); ctx.globalAlpha = a(20); R.text(ctx, 'They engineered their champions.', 240, 96, '#c8b088', { align: 'center' }); ctx.globalAlpha = a(100); R.text(ctx, 'You raised yours.', 240, 112, '#ffe08a', { align: 'center' });
    ctx.globalAlpha = a(190); R.text(ctx, 'BRED TO KILL', 240, 140, '#f5b53a', { font: 'font_big', align: 'center', outline: true }); ctx.globalAlpha = 1;
  };
  const dim = ctx => { ctx.fillStyle = '#050304'; ctx.fillRect(-40, -40, 560, 350); };
  B.Cine.defs.ending = { id: 'ending', cinema: true, scenes: [
    { dur: 5 * S, fadeIn: 30, noBars: true, cam: { z: 1 }, layers: [{ kind: 'fn', draw: (ctx, t) => dim(ctx) }],
      top: (ctx, t) => { const a = Math.min(1, t / 40); ctx.globalAlpha = a; R.text(ctx, 'CHAMPIONSHIP COMPLETE', 240, 108, '#ffb040', { font: 'font_big', align: 'center', outline: true }); if (t > 80) { ctx.globalAlpha = Math.min(1, (t - 80) / 30); R.text(ctx, 'SPECIMEN 007 - CHAMPION', 240, 130, '#e8dcc0', { align: 'center' }); } ctx.globalAlpha = 1; },
      sfx: [{ t: 0, n: 'cineDrone' }, { t: 20, n: 'cineHit' }, { t: 80, n: 'evoReady' }] },
    { dur: 6 * S, noBars: true, cam: { z: 1 }, layers: [{ kind: 'fn', draw: (ctx, t) => dim(ctx) }],
      text: [{ t0: 20, t1: 190, s: 'VOSS', y: 110, w: 400, col: '#ff8a6a' }, { t0: 30, t1: 190, s: '"Your specimen has exceeded every projected biological limit."', y: 122, w: 400, cps: 0.8 }, { t0: 230, t1: 340, s: '"I was wrong."', y: 122, w: 400, col: '#ffe08a', cps: 0.5 }],
      sfx: [{ t: 30, n: 'msg' }, { t: 230, n: 'cineRise' }] },
    { dur: 8 * S, cam: { cx: [260, 222], cy: [130, 120], z: [1.25, 1.9] }, layers: [{ kind: 'lab', power: 1 }, { kind: 'fn', draw: (ctx, t) => { dust(ctx, t, 24, 0.3); } }],
      top: (ctx, t) => { if (t > 150) { ctx.globalAlpha = Math.min(1, (t - 150) / 30); R.text(ctx, lin()[1], 240, 218, '#c8b088', { align: 'center', outline: true }); } if (t > 260) { ctx.globalAlpha = Math.min(1, (t - 260) / 30); R.text(ctx, '"Not bad for a failed experiment."', 240, 232, '#ffe08a', { align: 'center', outline: true }); } ctx.globalAlpha = 1; },
      sfx: [{ t: 10, n: 'tank' }, { t: 60, n: 'heartbeat' }, { t: 200, n: 'heartbeat' }, { t: 330, n: 'bubbles' }] },
    { dur: 6 * S, noBars: true, cam: { z: 1 }, layers: [{ kind: 'fn', draw: (ctx, t) => dim(ctx) }], top: summary, sfx: [{ t: 20, n: 'msg' }] },
    { dur: 7 * S, fadeOut: 60, noBars: true, cam: { z: 1 }, layers: [{ kind: 'fn', draw: (ctx, t) => dim(ctx) }], top: closing, sfx: [{ t: 20, n: 'cineRise' }, { t: 190, n: 'cineHit' }, { t: 195, n: 'cineGlitch' }] }
  ] };
})();
