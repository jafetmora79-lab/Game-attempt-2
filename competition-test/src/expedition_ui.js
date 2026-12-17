/* REMOTE EXPEDITION (prototype): the screens around the simulation in src/expedition.js - input mapping, camera, placeholder drawing, HUD, pause menu, result screen, and the ONE call that banks cargo
   into the laboratory (Expedition.settle, success only). Everything is drawn with plain rectangles: no art is required and none of the fighting sprites is touched.
   Controls reuse the player's existing key bindings: move = the left / right / jump / crouch keys (and the arrow keys), harvest and extract = INTERACT (E), pulse = BLOCK. */
(function () {
  const B = window.BTK, K = B.K, R = B.Render, In = B.Input, X = B.EXPEDITION, E = B.Expedition, G = B.Game.prototype, T = X.tile, TOXIC = E.TILE.TOXIC;
  const W = K.W, H = K.H, TL = E.TILE, RW = X.room.w, RH = X.room.h;
  /* Art was authored at 2 source pixels per world pixel. Camera zoom is independent
     so widening the view shrinks props and creatures together; HUD stays fixed. */
  const ART_SCALE = 2, ZOOM = X.zoom || 2, VW = W / ZOOM, VH = H / ZOOM;
  /* expedition art atlas (assets/expedition/atlas.png, rectangles in data/expedition_art.js). Everything falls back to the rectangle placeholders until it is loaded. */
  /* one art set per level: the same names and (except for level 2's neural node) the same rectangles, so only the images change */
  const SETS = [null, { atlas: 'atlas', kit: 'wallkit4', r: B.EXPEDITION_ART || {} }, { atlas: 'atlas_l2', kit: 'wallkit4_l2', r: B.EXPEDITION_ART_L2 || B.EXPEDITION_ART || {} }, { atlas: 'atlas_l3', kit: 'wallkit4_l3', r: B.EXPEDITION_ART_L3 || B.EXPEDITION_ART || {} }].map(s => s && { art: { im: null, ok: false, r: s.r, rects: s.r, file: s.atlas }, kit: { im: null, ok: false, file: s.kit } });
  let ART = SETS[1].art, KIT = SETS[1].kit;
  function loadImg(o) { if (o.im || typeof Image === 'undefined') return; const i = o.im = new Image(); i.src = 'assets/expedition/' + o.file + '.png?v=' + (B.VERSION || 1); const loaded = i.decode ? i.decode() : new Promise((resolve, reject) => { i.onload = resolve; i.onerror = reject; }); loaded.then(() => { o.ok = true; }).catch(() => { o.failed = true; }); }
  function loadArt(level) { const s = SETS[level] || SETS[1]; ART = s.art; KIT = s.kit; if (!Object.keys(ART.r).length) return; loadImg(KIT); loadImg(ART); }
  /* the relay and battery sheet (tools/build_exped_props.py): relays 50x50 on row 0 (off, 4 throw frames, running), battery cells 36x36 on row 1 */
  const PROPS = { im: null, ok: false, file: 'props' };
  const DOORS = { im: null, ok: false, file: 'doors' };      // tools/build_exped_doors.py: a row per level
  /** frame (sx, sy, size) of the prop sheet with its floor point at (x, y) */
  /* cargo icons and the bodies tissue is cut from (tools/build_art_sheet.py); order = ITEMS */
  const ITEMS = ['biomass', 'muscle', 'bone', 'genetic', 'sample', 'scrap'], UIART = {};
  function uiArt(n) { if (typeof Image === 'undefined') return null; let o = UIART[n]; if (!o) { o = UIART[n] = new Image(); o.src = 'assets/ui/' + n + '.png?v=' + (B.VERSION || 1); } return o.complete && o.width ? o : null; }
  /** one cargo icon (set: items 32, world 20, hud 11), top-left at x,y; a coloured square until the art is in */
  function item(ctx, set, kind, x, y, s) { const im = uiArt('cargo_' + set), i = ITEMS.indexOf(kind); if (im) ctx.drawImage(im, i * s, 0, s, s, x, y, s, s); else { ctx.fillStyle = X.resources[kind].col; ctx.fillRect(x + 2, y + 2, s - 4, s - 4); } }
  const prop = (ctx, sx, sy, s, x, y) => { ctx.drawImage(PROPS.im, sx, sy, s, s, Math.round((x - s / ART_SCALE / 2) * ZOOM) / ZOOM, Math.round((y - (s - 2) / ART_SCALE) * ZOOM) / ZOOM, s / ART_SCALE, s / ART_SCALE); };
  /* the drone sheets (assets/expedition/robot*.png, one per tier): 8 direction rows x 7 frames (0 = idle, 1-4 = driving, 5-6 = the claw), one anchor pixel = the centre of the track footprint */
  const RB = { im: null, ok: false, tier: 1, sheets: {}, m: B.EXPEDITION_ROBOT || null, order: ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'] };
  function loadRobot(tier) {
    if (!RB.m || typeof Image === 'undefined') return; RB.tier = tier = RB.m.tiers[tier - 1] ? tier : 1;
    let s = RB.sheets[tier]; if (!s) { s = RB.sheets[tier] = { im: new Image(), ok: false }; s.im.src = 'assets/expedition/' + RB.m.tiers[tier - 1].img + '.png?v=' + (B.VERSION || 1); const loaded = s.im.decode ? s.im.decode() : new Promise((resolve, reject) => { s.im.onload = resolve; s.im.onerror = reject; }); loaded.then(() => { s.ok = true; if (RB.tier === tier) { RB.im = s.im; RB.ok = true; } }).catch(() => { s.failed = true; }); }
    RB.im = s.im; RB.ok = s.ok;
  }
  /** screen-space direction -> sheet row. 0 = north (up), clockwise in 45 degree steps. Hysteresis: the current sector only changes once the heading is clearly (>= 29 deg, not 22.5) inside another one. */
  const DIR_HYST = 29 * Math.PI / 180;
  function pickDir(cur, vx, vy) { const a = Math.atan2(vx, -vy), sector = (((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8); if (cur == null) return sector; let d = a - cur * Math.PI / 4; d = Math.atan2(Math.sin(d), Math.cos(d)); return Math.abs(d) > DIR_HYST ? sector : cur; }
  G.preloadExpeditionAssets = function () {
    if (B.ExpIntro) B.ExpIntro.preload();
    const tier = B.Lab.drone().tier, set = SETS[tier] || SETS[1]; loadImg(set.art); loadImg(set.kit); loadMonsters(tier);
    loadImg(PROPS); loadImg(DOORS);
    ['cargo_items', 'cargo_world', 'cargo_hud', 'harvest_bodies'].forEach(uiArt);
    if (RB.m) loadRobot(tier);
    this.prepareExpLayers();
  };
  const F = B.RobotFX, OUTRO = 54;
  const BOT_STRIDE = 4;   // logical px of real travel per driving frame (the cycle has 4 frames)
  const D = B.ExpeditionDecor;
  const hash = (a, b, c) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul((c | 0) + 1, 2246822519); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  /** draw atlas sprite `k` with its bottom-centre at (x, y) (logical px, snapped to screen pixels); tiles use anchor 'tl' */
  function spr(ctx, k, x, y, o) { o = o || {}; const r = ART.r[k]; if (!r) return; const w = r[2] / ART_SCALE, h = r[3] / ART_SCALE, dx = Math.round((o.tl ? x : x - w / 2) * ZOOM) / ZOOM, dy = Math.round((o.tl ? y : y - h) * ZOOM) / ZOOM; if (o.flip) { ctx.save(); ctx.translate(dx + w, dy); ctx.scale(-1, 1); ctx.drawImage(ART.im, r[0], r[1], r[2], r[3], 0, 0, w, h); ctx.restore(); } else ctx.drawImage(ART.im, r[0], r[1], r[2], r[3], dx, dy, w, h); }
  const C = { hull: '#d8483a', bat: '#f0b030', cargo: '#58a0d8', pulse: '#6fe0e0', ok: '#6fd08c', warn: '#ffe08a', dim: '#a89070', txt: '#e8dcc0', bad: '#ff6a5a' };
  const FLOOR_TINT = { entrance: ['#1b2630', '#1e2933'], resource: ['#23221c', '#262520'], standard: ['#202228', '#23252c'], hazard: ['#1c2820', '#1f2c24'], hostile: ['#2a1f20', '#2e2324'], extraction: ['#2b2618', '#2f2a1b'] };
  const key = a => In.label(a).replace(/Shift(Left|Right)/g, 'SHIFT');
  /* BOSS LOOT IN WORDS: after a sector's first kill only X.repeatPay of the boss loot reaches the lab (rounded down, per material), so the screen says what will really arrive */
  const keptShare = level => ((((B.Save && B.Save.data) || {}).expedition || {}).cleared || {})[level] ? X.repeatPay : 1;
  const lootWords = list => Object.keys(list).filter(k => list[k] > 0).map(k => '+' + list[k] + ' ' + B.MATERIALS[k].short).join(' ');
  /** what a cut adds to the banked haul: `have` = the trophy before the cut, `add` = what the cut puts on it */
  const cutGain = (run, have, add) => { const f = keptShare(run.world.level), out = {}; Object.keys(add).forEach(k => { out[k] = Math.floor(((have[k] || 0) + add[k]) * f) - Math.floor((have[k] || 0) * f); }); return lootWords(out); };
  const cutWords = run => 'CUT ' + (run.boss.def.plates - run.boss.plates) + ' OF ' + run.boss.def.plates + ': ' + (lastCut(run) || 'NOTHING EXTRA');
  /** the same for the plate that has just come off (the trophy already holds it) */
  const lastCut = run => { const add = run.boss.def.plate, before = {}; Object.keys(add).forEach(k => { before[k] = (run.trophy[k] || 0) - add[k]; }); return cutGain(run, before, add); };
  const mm = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  const rect = (ctx, c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
  const box = (ctx, x, y, w, h) => { const U = B.UI; if (U && U.plateBox) U.plateBox(ctx, x, y, w, h); else R.panel(ctx, x, y, w, h); };      // HUD boxes share the lab's metal plate; text keeps about 10 px from its edge
  const bar = (ctx, x, y, w, h, f, col, back) => { if (SIL) return; rect(ctx, '#0a0608', x - 1, y - 1, w + 2, h + 2); rect(ctx, back || '#2a2224', x, y, w, h); rect(ctx, col, x, y, Math.max(0, Math.round(w * Math.max(0, Math.min(1, f)))), h); };

  // ------------------------------------------------------------------ starting and finishing
  /** start an expedition from the laboratory (or from the URL / dev room with a fixed seed). Nothing is saved until it ends. */
  G.startExpedition = function (o) {
    o = o || {}; const level = X.levels[o.level] ? o.level : 1, lab = B.Lab && this.S() ? B.Lab : null, dr = lab ? lab.drone() : { tier: 1, saw: true }, T1 = X.drones[dr.tier], home = !lab || lab.bossHome(level);
    const tut = !!(B.Tutorial && this.S() && o.seed == null && level === 1 && B.Tutorial.active(this.S()) && !this.S().tut.f.extracted); if (tut) o.seed = 4242;
    const D = X.descent, tutOn = !!(B.Tutorial && this.S() && B.Tutorial.active(this.S())); if (!o.chain && lab && !tut && !tutOn && D && D.enabled && !o.single) { if (o.seed == null) o.seed = Math.floor(Math.random() * 2147483647); o.chain = E.newChain(level, o.seed, dr.tier); }
    const chain = o.chain || null, floor = o.floor || 1, cleared = !!(lab && ((this.S().expedition || {}).cleared || {})[level]), bossFloor = chain ? chain.floors : 1, relayHere = home && chain && floor < bossFloor && floor <= ((X.levels[level].lock || {}).relays || 0) ? 1 : 0;      // the boss waits on the last floor; the lair's relays are spread over the floors above it
    if (o.short) this.expHoldFrame = null;      // between floors the wait is plain black, never the old laboratory frame
    if (o.intro && !o.short && this.canvas && typeof document !== 'undefined') { const cv = document.createElement('canvas'); cv.width = this.canvas.width; cv.height = this.canvas.height; cv.getContext('2d').drawImage(this.canvas, 0, 0); this.expHoldFrame = cv; }
    const run = this.exp = new E({ seed: o.seed, level, noEnemies: o.noEnemies, tutorial: tut, robot: lab ? lab.droneStats() : { hull: T1.hull, battery: T1.battery, cargo: T1.cargo }, saw: dr.saw, extractor: dr.tissue, locks: true, cells: true, relayHere, noBoss: !home || (!!chain && floor !== bossFloor), chain, floor, carry: o.carry });
    run.on('sfx', n => { if (!this.muteSfx) B.sound(n); }); run.on('harvest', a => { if (B.Tutorial && this.S() && B.Tutorial.active(this.S())) B.Tutorial.mark(this.S(), 'collected'); this.expMsg('+' + a.units + ' ' + X.resources[a.kind].name, X.resources[a.kind].col); });
    run.on('full', e => this.openBag(e.target)); run.on('hit', () => { this.expShake = 8; this.pulseTip(run); }); run.on('weak', () => this.expMsg('BATTERY TOO LOW FOR A PULSE', C.bad)); run.on('boss', e => { if (e === 'wake') { if (!run.introDone) { run.introDone = true; this.expBoss = { t: 0, from: { x: this.expCam.x, y: this.expCam.y } }; } this.expMsg('IT IS AWAKE. MAKE IT CHARGE INTO SOMETHING.', C.bad); } else if (e === 'last') { this.expShake = 10; this.expMsgs = []; this.expMsg(cutWords(run), C.ok); this.expMsg('IT HAS ONE CHARGE LEFT. STEP ASIDE!', C.bad); } else if (e === 'slam') { this.expShake = 14; this.expMsg('STUNNED! CUT IT NOW', C.warn); } else if (e === 'plate') this.expMsg(cutWords(run), C.ok); else if (e === 'egg') this.expMsg('SHE LAID AN EGG. PULSE IT BEFORE IT HATCHES.', C.bad); else if (e === 'dead') { this.expShake = 26; this.expMsgs = []; { const add = run.boss.def.core, before = {}; Object.keys(add).forEach(k => { before[k] = (run.trophy[k] || 0) - add[k]; }); const got = cutGain(run, before, add); if (got) this.expMsg('CORE: ' + got, C.ok); this.expMsg('IT IS DOWN. GET IT ALL HOME.', C.ok); } } else if (e === 'chill') this.expMsg('THE COLD EATS THE BATTERY IN HERE.', C.warn); else if (e === 'double') this.expMsg('OVERLOADED. IT CHARGES TWICE NOW.', C.bad); }); run.on('lure', e => { if (e === 'drop') this.expMsg('DECOY DOWN. ' + run.lures + ' LEFT.', C.pulse); else if (e === 'end') this.expMsg('THE DECOY WENT QUIET', C.dim); });
    run.on('alert', () => { if (!this.muteSfx) B.sound('growl'); }); run.on('scare', () => { this.expShake = 26; this.scareT = 40; });
    run.on('lock', e => { const k = run.lock; if (e === 'trap') { this.expMsg('THE DOORS SEAL BEHIND YOU. IT ENDS HERE.', C.bad); return; } if (e === 'relay') { const n = run.relaysAll(), of = k ? k.relays : ((X.levels[run.world.level].lock || {}).relays || 1); this.expMsg('RELAY ' + n + ' OF ' + of + ' ONLINE.' + (k ? ' THE NOISE CARRIES.' : n < of ? ' THE OTHER IS ON FLOOR ' + (run.floor + 1) + '.' : ' THE LIFT IS FREE.'), C.warn); } else if (e === 'cell') this.expMsg('BATTERY CELL +' + X.cells.charge, C.ok); else if (e === 'code') this.expMsg('DOOR CODE TAKEN', C.ok); else if (e === 'egg') this.expMsg('EGG CRACKED. BATTERY +' + run.boss.def.eggs.yolk, C.ok); else if (e === 'cache') this.expMsg('TRAPPED! EVERYTHING NEARBY IS COMING.', C.bad); else if (e === 'open') this.expMsg('THE LAIR IS OPEN', C.ok); else if (e === 'alarm') { this.expShake = 14; this.expMsg('ALARM. THE WHOLE FLOOR IS AWAKE. GET OUT.', C.bad); } });
    loadArt(level); if (B.ExpIntro) B.ExpIntro.preload(); loadImg(DOORS); loadImg(PROPS); ['cargo_items', 'cargo_world', 'cargo_hud', 'harvest_bodies'].forEach(uiArt); loadRobot(dr.tier); run.tier = dr.tier; if (chain) chain.busy = false; this.expOut = null; this.expIn = o.intro && B.ExpIntro ? { t: 0, waiting: true, short: !!o.short, floor, floors: chain ? chain.floors : 1, level, name: X.levels[level].name, danger: X.levels[level].danger, boss: home && !tut ? X.boss[X.levels[level].boss].name : '' } : null; this.expTool = { kind: null, t: 0 }; this.expEnter = null; this.expBoss = null; MS = loadMonsters(level); this.expBot = { dir: 4, dist: 0, idle: 99, lx: run.robot.x, ly: run.robot.y, hx: 0, hy: 1 }; this.expCam = { x: run.robot.x - VW / 2, y: run.robot.y - VH / 2 }; this.expMsgs = []; this.expShake = 0; this.expHint = tut ? 0 : 60 * 7; this.expBag = null; this.expHold = false; this.mode = 'expedition'; this.state = 'exped'; this.back = 'exped'; this.t = 0; this.menuSel = 0; this.match = null; this.hunt = null;
    this.snapExpCam(); const job = lab && lab.activeContract(); if (job && !tut) this.expMsg('ORDER: ' + job.text, C.warn); if (!home && !tut && floor === bossFloor) this.expMsg('THE LAIR IS EMPTY. WIN A PIT FIGHT AND IT RETURNS.', C.dim); this.expLift = null;
    if (B.Tutorial) { const d = this.S(); if (d && B.Tutorial.active(d)) B.Tutorial.mark(d, 'hunting'); }
  };
  G.expMsg = function (text, col) { (this.expMsgs = this.expMsgs || []).push({ text, col, t: 0 }); if (this.expMsgs.length > 4) this.expMsgs.shift(); };
  /** the run ended (extracted, hull lost, battery empty or abandoned): settle it once and show the result */
  // an unfixed relay leaves the lift nowhere to go but home: no lift screen, the lab says why
  const NO_RELAY = "CAN'T GO DEEPER: THE RELAY WASN'T FIXED";
  const relayDead = run => !!(run.chain && run.chain.floor < run.chain.floors && !run.tutorial && X.descent.enabled && run.relays.some(q => !q.on));
  G.finishExpedition = function () {
    const run = this.exp, d = this.S(), res = E.settle(d, run); if (res.ok && relayDead(run)) res.note = NO_RELAY; if (res.ok && B.Lab && d.lab) B.Lab.commit(B.Lab.newTele(), { alive: true, extracted: true }); if (res.ok && B.Lab && d.lab && !res.adapt) res.adapt = B.Lab.commitHaul(res.rows.concat(res.secured || [])); if (res.ok && B.Tutorial && B.Tutorial.active(d) && !d.tut.pkg) { d.tut.pkg = 1; const inv = B.Lab.inv(); d.money = (d.money || 0) + 60; inv.biomass = (inv.biomass || 0) + 14; inv.muscle = (inv.muscle || 0) + 2; inv.bone = (inv.bone || 0) + 6; res.pkg = true; } if (res.ok && B.Lab && d.lab) res.overflow = B.Lab.stash();      // jam pacing: the first practice run pays for the first upgrade and evolution, so one run closes the loop
    if (res.ok && B.Tutorial && B.Tutorial.active(d)) ['collected', 'extracted'].forEach(k => B.Tutorial.mark(d, k)); B.Save.save(); this.sum = { res, t: 0, sel: 0, seed: run.seed, level: run.world.level, reason: run.reason, floors: run.chain ? run.chain.floors : 1 };
    this.menuSel = 0; this.exp = null; B.sound(res.ok ? 'extract' : 'defeat');
    if (res.ok) { this.toLab(); if (B.Lab && B.Lab.showHaul) B.Lab.showHaul(res, this.sum.level); return; }      // success: straight home, the haul pops up in the lab
    this.state = 'expsum';
  };
  G.expInput = function (inp) {
    const d = In.down; return { left: inp.left || d.has('ArrowLeft'), right: inp.right || d.has('ArrowRight'), up: inp.jump || d.has('ArrowUp'), down: inp.crouch || d.has('ArrowDown'), harvest: inp.evolve && !this.expHold, pulse: inp.pressed.block, lure: inp.pressed.feed, extract: inp.evolve && !this.expHold };      // one key: inspect, harvest, extract
  };
  G.stepExpedition = function () {
    const tab = In.edge.has('Tab'), arrows = { left: In.edge.has('ArrowLeft'), right: In.edge.has('ArrowRight'), ok: In.edge.has('Enter'), up: In.edge.has('ArrowUp'), down: In.edge.has('ArrowDown') }, inp = In.poll(); if (!inp.evolve) this.expHold = false;
    if (this.expLift) { this.stepLift(inp, arrows); return; }      // the lift decision: the world holds still and the pause menu stays shut (it could abandon a finished floor)
    if (this.expBag) { this.stepBag(inp, arrows, tab); return; }      // the cargo bay is open: the world holds still
    if ((inp.pressed.sp2 || tab) && !this.expOut && !this.expIn && !this.expEnter && !this.expBoss) { this.openBag(null); return; }
    if (inp.pause) { this.pause(); return; } if (this.paused && !this.stepOnce) return; this.stepOnce = false;
    if (this.expOut) { this.expMsgs.forEach(m => m.t++); if (++this.expOut.t >= OUTRO) { this.expOut = null; this.finishExpedition(); } return; }      // the drone is being pulled up: the world holds still
    if (this.expIn) { this.stepExpIntro(inp); return; }      // the arrival plays first: the world holds still
    if (this.expEnter) { this.stepExpEnter(inp); return; }      // then the drone drives in through the entrance door
    if (this.expBoss) { this.stepBossIntro(inp); return; }      // meeting the boss: the world holds still
    const run = this.exp, ei = this.expInput(inp); if (run.slow) { this.slowT = (this.slowT || 0) + 1; if (this.slowT % 8 === 0 || ei.pulse) run.step(ei); } else run.step(ei);      // the practice ambush: time crawls until the pulse is fired
    if (run.tutorial && B.Tutorial && B.Tutorial.active(this.S())) { const d = this.S(), f = d.tut.f; if (!f.moved && Math.hypot(run.robot.x - run.world.spawn.x, run.robot.y - run.world.spawn.y) > 28) B.Tutorial.mark(d, 'moved'); if (!f.pulsed && run.amb && run.amb.st === 'done') B.Tutorial.mark(d, 'pulsed'); } if (run.pulseFx > 0 && this.S() && this.S().tut) this.S().tut.pulseUsed = 1; if (this.expHint > 0) this.expHint--; if (this.expShake > 0) this.expShake--;
    this.trackBot(run); this.expMsgs.forEach(m => m.t++); this.expMsgs = this.expMsgs.filter(m => m.t < 100); this.followExpCam(false);
    this.stepTool(run);
    this.batteryWatch(run);
    if (run.status === 'success') { if (run.chain && run.chain.floor < run.chain.floors && !run.tutorial && X.descent.enabled && !relayDead(run)) this.openLift(); else { this.expOut = { t: 0 }; B.sound('power'); if (relayDead(run)) this.expMsg(NO_RELAY, C.warn); } } else if (run.status !== 'run') this.finishExpedition();
  };
  /** the practice run can be finished without ever meeting the ambush, so the pulse lesson is given once, the first time a real predator hurts the drone and the player has never fired a pulse */
  G.pulseTip = function (run) { const d = this.S(), t = d && d.tut; if (!t || run.tutorial || !(t.f && t.f.extracted) || t.pulseUsed || t.pulseTip) return; t.pulseTip = 1; B.Save.save(); this.expMsg('IT HUNTS YOU. PRESS [' + key('block') + '] TO FIRE A PULSE: IT STUNS WHAT IS ATTACKING.', C.pulse); };
  /* MEETING THE BOSS (once per run, the first time it wakes): the camera leaves the drone for it, it roars, its name comes up, and the camera returns. Harvest / pulse skips. */
  const BOSS_IN = { pan: 34, roar: 48, back: 168, len: 202 };
  const ease = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
  G.stepBossIntro = function (inp) {
    const o = this.expBoss, run = this.exp, b = run.boss; if (!b) { this.expBoss = null; return; }
    o.t++;
    if (o.t > 24 && o.t < BOSS_IN.back && (inp.pressed.feed || inp.pressed.block || inp.pressed.evolve || inp.pressed.atk)) { o.t = BOSS_IN.back; this.expHold = true; }
    if (o.t === BOSS_IN.roar) { if (!this.muteSfx) B.sound('growl'); this.expShake = 22; } else if (o.t === BOSS_IN.roar + 26 && !this.muteSfx) B.sound('clank');
    if (this.expShake > 0) this.expShake--;
    b.roar = o.t >= BOSS_IN.roar && o.t < BOSS_IN.roar + 44; b.dx = 0; b.dy = 1;      // it turns to face the camera
    const k = o.t < BOSS_IN.back ? ease(o.t / BOSS_IN.pan) : 1 - ease((o.t - BOSS_IN.back) / (BOSS_IN.len - BOSS_IN.back));
    this.expCam = { x: o.from.x + (b.x - VW / 2 - o.from.x) * k, y: o.from.y + (b.y - VH / 2 - 8 - o.from.y) * k };
    if (o.t >= BOSS_IN.len) { b.roar = false; this.expCam = { x: o.from.x, y: o.from.y }; this.expBoss = null; }
  };
  /** the letterbox and the name card over the picture */
  G.drawBossCard = function (ctx) {
    const o = this.expBoss, b = this.exp.boss, def = b.def, k = ease(o.t / 20) * (1 - ease((o.t - BOSS_IN.back) / 24)), bar_ = Math.round(40 * k);
    rect(ctx, '#050307', 0, 0, W, bar_); rect(ctx, '#050307', 0, H - bar_, W, bar_); rect(ctx, '#8a2a24', 0, bar_, W, bar_ ? 1 : 0); rect(ctx, '#8a2a24', 0, H - bar_ - 1, W, bar_ ? 1 : 0);
    const a = ease((o.t - BOSS_IN.roar) / 16) * (1 - ease((o.t - BOSS_IN.back) / 14)); if (a <= 0) return;
    const slide = Math.round((1 - ease((o.t - BOSS_IN.roar) / 16)) * -90);
    ctx.save(); ctx.globalAlpha = a;
    const g = ctx.createLinearGradient(0, 168, 0, H - 40); g.addColorStop(0, 'rgba(5,3,7,0)'); g.addColorStop(1, 'rgba(5,3,7,0.85)'); ctx.fillStyle = g; ctx.fillRect(0, 168, W, H - 208);
    ctx.translate(24 + slide, 188); ctx.scale(3, 3); R.text(ctx, def.name, 0, 0, '#ffe9b8', { outline: true }); ctx.restore();
    ctx.save(); ctx.globalAlpha = a; rect(ctx, '#c0392b', 24 + slide, 213, Math.round(R.textW(def.name) * 3 * a), 2); R.text(ctx, def.title, 25 - slide, 219, '#f5b53a', { outline: true });
    R.text(ctx, 'MAKE IT CHARGE INTO SOMETHING', 25, H - 25, '#a8988a', { shadow: false }); R.text(ctx, '[' + key('evolve') + '] SKIP', W - 12, H - 25, '#e8dcc0', { align: 'right', shadow: false }); ctx.restore();
  };
  /** the arrival: lift, doors, set-down. Harvest / pulse / extract skips straight to the set-down. */
  const SHORT = 96;      // the lift between floors: about 1.6 s, no cinematic
  G.stepExpIntro = function (inp) {
    const o = this.expIn, I = B.ExpIntro;
    if (o.waiting) {
      if (!I.ready() || !ART.ok || !KIT.ok || !PROPS.ok || !DOORS.ok || !RB.ok || (MS && !MS.ok)) return;
      if (!o.prep) {
        o.prep = true;
        const idle = window.requestIdleCallback || (f => setTimeout(f, 0));
        prepareWorldLayer(this.exp).then(() => {
          idle(() => { this.exp.decor = this.exp.decor || D.build(this.exp.world, this.exp.seed);
            this.prepareExpLayers().then(() => { o.waiting = false; }).catch(error => { o.error = String(error); });
          });
        }).catch(error => { o.error = String(error); });
      }
      return;
    }
    o.t++;
    if (o.short) { if (o.t === 2) B.sound('door'); else if (o.t === 30) B.sound('power'); if (o.t >= SHORT) { this.expIn = null; this.expEnter = { t: 0 }; } return; }
    if (o.t > 20 && o.t < I.SHUT - 14 && (inp.pressed.feed || inp.pressed.block || inp.pressed.evolve || inp.pressed.atk)) o.t = I.SHUT - 14;
    if (!this.muteSfx) { if (o.t === 2 || o.t === I.SHUT - 4) B.sound('door'); else if (o.t === I.LAND) B.sound('power'); }
    if (o.t >= I.LEN) { this.expIn = null; this.expEnter = { t: 0 }; }
  };
  /* the way in: the door slides open, the drone drives up out of the passage and the door shuts behind it. Drawing only: the run has not started, the drone's real position is the spawn point */
  const ENTER = { open: 16, from: 10, to: 54, shut: 52, len: 70, far: 80 };
  /** world px the drone is still short of its spawn point */
  const enterGap = g => g.expIn ? ENTER.far : g.expEnter ? Math.round(ENTER.far * (1 - Math.max(0, Math.min(1, (g.expEnter.t - ENTER.from) / (ENTER.to - ENTER.from))))) : 0;
  /** how far the entrance door stands open, 0..1 */
  const enterOpen = g => { const e = g.expEnter; if (!e) return 0; const k = Math.max(0, Math.min(1, e.t / ENTER.open, (ENTER.len - e.t) / (ENTER.len - ENTER.shut))); return k * k * (3 - 2 * k); };
  G.stepExpEnter = function (inp) {
    const e = this.expEnter, b = this.expBot, before = enterGap(this);
    e.t++;
    if (e.t > 4 && (inp.pressed.feed || inp.pressed.block || inp.pressed.evolve || inp.pressed.atk)) { e.t = ENTER.len; this.expHold = true; }
    b.dir = 0; const moved = before - enterGap(this); if (moved > 0) { b.dist += moved; b.idle = 0; } else b.idle++;
    if (!this.muteSfx && (e.t === 2 || e.t === ENTER.shut)) B.sound('door');
    if (e.t >= ENTER.len) { this.expEnter = null; b.idle = 99; }
  };
  /** the entrance door, centred in the south wall of the first room (assets/expedition/doors.png, the level's across door): passage and leaves lie behind the drone, jambs and lintel over it */
  function entryDoor(ctx, run, ox, oy, g, list) {
    const at = run.world.entrance; loadImg(DOORS); if (!at || !DOORS.ok) return;
    const row = (Math.min(3, Math.max(1, run.world.level)) - 1) * 112, open = enterOpen(g), x = Math.round((at.x - 27 - ox) * ZOOM) / ZOOM, y = Math.round((at.y + T - 26 - oy) * ZOOM) / ZOOM;
    const art = f => { ctx.save(); ctx.translate(x, y); ctx.scale(1 / ART_SCALE, 1 / ART_SCALE); f((sx, sy, w, h, dx) => ctx.drawImage(DOORS.im, sx, row + sy, w, h, dx == null ? sx : dx, sy, w, h)); ctx.restore(); };
    list.push({ y: at.y + 0.1, f: () => art(cut => { ctx.fillStyle = '#05040a'; ctx.fillRect(11, 11, 86, 37); const gone = Math.round(43 * open); if (gone < 43) { cut(11 + gone, 11, 43 - gone, 37, 11); cut(54, 11, 43 - gone, 37, 54 + gone); } }) });
    list.push({ y: at.y + 0.3, f: () => art(cut => { cut(0, 0, 108, 11); cut(0, 11, 11, 41); cut(97, 11, 11, 41); cut(11, 48, 86, 4); }) });
  }
  /** the work beam: which one is on, for how long, and the noise it makes */
  /* LOW BATTERY: a two-tone alarm and a banner when it drops under a third, again (faster) under 15 percent */
  G.batteryWatch = function (run) {
    if (run.tutorial) return; const k = run.robot.battery / run.S.battery, lvl = k < 0.15 ? 2 : k < 0.33 ? 1 : 0;
    if (lvl > (run.batLvl || 0)) { run.batAt = this.t; if (!this.muteSfx) B.sound('batlow'); }
    else if (lvl === 2 && !this.muteSfx && this.t % 150 === 0) B.sound('batlow');
    run.batLvl = lvl;
  };
  G.stepTool = function (run) {
    const h = run.harvest, kind = h.target && h.p > 0 ? F.toolFor(h.target, run.saw) : null, a = this.expTool || (this.expTool = { kind: null, t: 0 });
    if (kind) { if (a.kind !== kind) a.t = 0; a.kind = kind; a.target = h.target; a.t++; a.p = h.p; if (!this.muteSfx && a.t > 8 && (kind === 'cut' ? a.t % 12 === 0 : a.t % 34 === 0)) B.sound(kind === 'cut' ? 'hit' : 'bubbles'); }
    else a.kind = null;
  };
  /** which way the robot drives and how far it really moved this tick (blocked = no movement = no animation, no turning) */
  G.trackBot = function (run) {
    const b = this.expBot, r = run.robot, dx = r.x - b.lx, dy = r.y - b.ly, mv = Math.hypot(dx, dy); b.lx = r.x; b.ly = r.y;
    if (mv > 0.12) { b.idle = 0; b.dist += mv; b.hx += (dx / mv - b.hx) * 0.3; b.hy += (dy / mv - b.hy) * 0.3; if (Math.hypot(b.hx, b.hy) > 0.3) b.dir = pickDir(b.dir, b.hx, b.hy); if (this.leaveTracks) this.leaveTracks(run, dx, dy, mv); } else b.idle++;
    const h = run.harvest; if (h.target && h.p > 0) { const q = h.target.ref; b.dir = pickDir(null, q.x - r.x, q.y - r.y); }      // it turns to face what it is working on
  };
  /* TREAD MARKS: two ruts behind the drone. Driving through acid or a spill stains the treads; the colour then prints for a while and fades. */
  const WET = 90;
  G.leaveTracks = function (run, dx, dy, mv) {
    const r = run.robot, b = this.expBot, list = run.tracks || (run.tracks = []), w = run.world;
    if (w.tile[Math.floor(r.y / T) * w.cols + Math.floor(r.x / T)] === TOXIC) { b.wet = WET; b.stain = '120,230,60'; }
    else { const c = puddleAt(run, r.x, r.y); if (c) { b.wet = WET; b.stain = c; } }
    b.step = (b.step || 0) + mv; if (b.step < 4) return; b.step = 0; b.wet = Math.max(0, (b.wet || 0) - 4);
    list.push({ x: r.x, y: r.y, nx: -dy / mv, ny: dx / mv, rgb: b.wet ? b.stain : '10,8,8', a: b.wet ? 0.3 + 0.5 * b.wet / WET : 0.34, born: run.frame }); if (list.length > 160) list.shift();
  };
  /* the painted spills (by level: the same sprites are recoloured). Only spills you can see stain: the faint floor grime does not */
  const SPILL = [null, { oResidue: '185,75,225', orgStain: '170,40,120' }, { oResidue: '215,175,50', orgStain: '215,175,50' }, { oResidue: '90,125,185', orgStain: '90,125,185' }];
  function puddleAt(run, x, y) {
    const w = run.world, dc = run.decor || (run.decor = D.build(w, run.seed)), col = SPILL[w.level] || SPILL[1];
    for (const q of dc.decals) if (col[q.k] && Math.abs(q.x + T / 2 - x) < 8 && Math.abs(q.y + T / 2 - y) < 8) return col[q.k];
    return null;
  }
  function drawTracks(ctx, run, ox, oy) {
    (run.tracks || []).forEach(q => { const age = run.frame - q.born, k = Math.min(1, (900 - age) / 300); if (k <= 0 || q.x < ox - 8 || q.x > ox + VW + 8 || q.y < oy - 8 || q.y > oy + VH + 8) return;
      ctx.fillStyle = 'rgba(' + q.rgb + ',' + (q.a * k).toFixed(2) + ')'; [-4, 4].forEach(s => ctx.fillRect(Math.round(q.x - ox + q.nx * s) - 1, Math.round(q.y - oy + q.ny * s) - 1, 2, 2)); });
  }
  G.snapExpCam = function () { this.followExpCam(true); };
  /** smooth follow with a little look-ahead in the direction of travel, clamped to the map */
  G.followExpCam = function (snap) {
    const run = this.exp, r = run.robot, c = this.expCam, w = run.world, tx = Math.max(0, Math.min(w.w - VW, r.x + r.vx * 16 - VW / 2)), ty = Math.max(0, Math.min(w.h - VH, r.y + r.vy * 16 - VH / 2));
    if (snap) { c.x = tx; c.y = ty; } else { c.x += (tx - c.x) * 0.1; c.y += (ty - c.y) * 0.1; }
  };

  // ------------------------------------------------------------------ the world: ONE pre-rendered static layer (floors, walls, wall props, shadows, pools, infestation, pads) + a thin dynamic layer on top
  const WL = { key: null, v: null };
  /** build (once per seed) the static world layer from the atlas pixels: an RGBA array for the whole map at 32 px per tile */
  function worldLayer(run) {
    if (run.layer) return run.layer; if (!ART.ok || !KIT.ok || !B.ExpeditionWorldArt) return null;
    const key = run.world.level + ':' + run.seed + ':' + (run.tutorial ? 't:' : '') + (B.VERSION || 0); if (WL.key === key && WL.v) return run.layer = WL.v;
    const im = ART.im; let atlas;
    if (im.data) atlas = { width: im.width, height: im.height, data: im.data, rects: ART.rects }; else { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, im.width, im.height); atlas = { width: im.width, height: im.height, data: d.data, rects: ART.rects }; }
    const kim = KIT.im; let kit; if (kim.data) kit = kim; else { const c2 = document.createElement('canvas'); c2.width = kim.width; c2.height = kim.height; const x2 = c2.getContext('2d'); x2.drawImage(kim, 0, 0); const d2 = x2.getImageData(0, 0, kim.width, kim.height); kit = { width: kim.width, height: kim.height, data: d2.data }; }
    const L = B.ExpeditionWorldArt.build(run.world, run.seed, atlas, kit);
    if (typeof ImageData !== 'undefined' && typeof document !== 'undefined' && !im.data) { const cv = document.createElement('canvas'); cv.width = L.w; cv.height = L.h; cv.getContext('2d').putImageData(new ImageData(L.data, L.w, L.h), 0, 0); L.img = cv; } else L.img = { data: L.data, width: L.w, height: L.h };
    WL.key = key; WL.v = L; run.layer = L; return L;
  }
  let PREP_WORKER = null, prepId = 0;
  function prepareWorldLayer(run) {
    if (run.layer) return Promise.resolve(run.layer);
    if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') return Promise.resolve(worldLayer(run));
    if (!PREP_WORKER) PREP_WORKER = new Worker('src/expedition_prepare_worker.js?v=' + (B.VERSION || 1));
    return new Promise((resolve, reject) => {
      const id = ++prepId;
      const onMessage = e => { if (e.data.id !== id) return; PREP_WORKER.removeEventListener('message', onMessage);
        if (e.data.error) { reject(new Error(e.data.error)); return; }
        const layer = { ...e.data }; delete layer.id; run.layer = layer; resolve(layer);
      };
      PREP_WORKER.addEventListener('message', onMessage);
      const set = SETS[run.world.level] || SETS[1];
      PREP_WORKER.postMessage({ id, world: run.world, seed: run.seed, atlas: set.art.file, kit: set.kit.file, rects: set.art.rects, version: B.VERSION || 1 });
    });
  }
  const LK = 32 / T;   // layer pixels per logical pixel
  /** toxic pools: the liquid itself is in the static layer; here only the life in it moves (bubbles that grow and burst, a drifting reflection, a faint emissive glow) */
  function drawPoolLife(ctx, L, ox, oy, t) {
    let glows = 0;
    for (let i = 0; i < L.pools.length; i++) {
      const s = L.pools[i], x = s.x - ox, y = s.y - oy; if (x < -6 || x > VW + 6 || y < -6 || y > VH + 6) continue;
      const per = 70 + (i * 37 % 60), p = ((t + i * 53) % per) / per;
      if (p > 0.35 && p < 0.6) rect(ctx, '#7fb83c', x, y, 1, 1);
      else if (p >= 0.6 && p < 0.82) { rect(ctx, '#9ed050', x, y, 2, 1); rect(ctx, '#d8f080', x, y - 1, 1, 1); }
      else if (p >= 0.82 && p < 0.92) { rect(ctx, '#d8f080', x - 1, y - 2, 1, 1); rect(ctx, '#d8f080', x + 2, y - 1, 1, 1); rect(ctx, '#d8f080', x - 2, y + 1, 1, 1); }
      if (i % 5 === 0) { const q = ((t * 0.6 + i * 17) % 90) / 90, hx = x - 3 + q * 6; if (L.poolAt && L.poolAt(s.x - 3 + q * 6, s.y)) rect(ctx, 'rgba(190,240,110,0.45)', hx, y - 2, 3, 1); }
      if (i % 9 === 0 && glows < 6) { glows++; glow(ctx, x, y, 12, '90,200,60', 0.07); }
    }
  }
  /** soft light pool: a few stacked translucent discs (cheap, works on any canvas; no gradients, no full-screen overlay) */
  let SIL = false;      // true while one thing is being painted alone, to find its outline
  function glow(ctx, x, y, r, rgb, a) { if (SIL) return; if (x < -r || y < -r || x > VW + r || y > VH + r) return; ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 4; i++) { ctx.fillStyle = 'rgba(' + rgb + ',' + (a / 4) + ')'; ctx.beginPath(); ctx.arc(x, y, r * (1 - i * 0.22), 0, 6.2832); ctx.fill(); } ctx.restore(); }
  /** contact shadow: two flat ellipses under an object's feet (never baked into sprites) */
  function shadow(ctx, x, y, rx, ry) { if (SIL) return; ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 6.2832); ctx.fill(); ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.ellipse(x, y, rx * 0.65, ry * 0.6, 0, 0, 6.2832); ctx.fill(); }
  const NODEART = { genetic: [['nGenS', 'nGenS'], ['nGenDep', 'nGenDep2']], scrap: [['nScrapS', 'nScrapS2'], ['nScrapDep', 'nScrapDep2']] };
  /* muscle and bone nodes are drawn from small pixel maps (no atlas art needed): [full, depleted] */
  const PIX = { muscle: [['....kkkk....', '..kkPPPPkk..', '.kPPpPPPpPk.', 'kPPpPPPpPPPk', 'kPpPPPpPPpPk', 'kdPPPpPPpPdk', '.kddPPPPddk.', '..kkddddkk..', '....kkkk....'], ['............', '............', '............', '...kk..kk...', '..kddkkddk..', '.kdddddddk..', '..kddddddk..', '...kkkkkk...', '............']],
    bone: [['.kk.....kk..', 'kWWk...kWWk.', 'kWWWkkkWWk..', '.kkWWWWWkk..', '...kWWWk....', '.kkWWWWWkk..', 'kWWwkkkWWWk.', 'kWwk...kWWk.', '.kk.....kk..'], ['............', '............', '............', '............', '...k...kk...', '..kwk.kwwk..', '.kwwwkwwk...', '..kk.kkk....', '............']] };
  PIX.sample = [['....kkkk....', '...kYYYYk...', '..kYyyYYYk..', '..kYyYYYYk..', '..kYYYYOYk..', '..kOYYOOk...', '..kkOOOkk...', '.kmmmmmmmk..', '.kkkkkkkkk..'], ['............', '............', '............', '............', '............', '....k..k....', '..kkOkkOkk..', '.kmmmmmmmk..', '.kkkkkkkkk..']];
  const PCOL = { Y: '#f0d060', y: '#fff2b0', O: '#b08a20', m: '#6a6e7c', k: '#1c0c10', P: '#d4607a', p: '#f09aa8', d: '#8a3446', W: '#e8dcb8', w: '#a89a7a' };
  function pix(ctx, rows, cx, by) { const x = Math.round((cx - rows[0].length / 2) * ZOOM) / ZOOM, y = Math.round((by - rows.length) * ZOOM) / ZOOM; rows.forEach((s, j) => { for (let i = 0; i < s.length; i++) if (s[i] !== '.') { ctx.fillStyle = PCOL[s[i]]; ctx.fillRect(x + i, y + j, 1, 1); } }); }
  function drawNode(ctx, n, ox, oy, t, near) {
    const x = Math.round(n.x - ox), y = Math.round(n.y - oy), col = X.resources[n.kind].col; if (!ART.ok) return;
    if (n.dropped) { if (n.depleted) return; shadow(ctx, n.x - ox, n.y - oy + 5, 6, 2); ctx.save(); ctx.translate(n.x - ox - 5, n.y - oy - 4); ctx.scale(1 / ART_SCALE, 1 / ART_SCALE); item(ctx, 'world', n.kind, 0, 0, 20); ctx.restore(); if (n.amount > 1) R.text(ctx, 'x' + n.amount, x + 6, y - 12, col, { shadow: true }); return; }
    const body = n.kind === 'muscle' ? 0 : n.kind === 'bone' ? 2 : -1, bodies = body >= 0 && uiArt('harvest_bodies');      // muscle is cut from a specimen in a cracked pod, bone from a carcass in a disposal cradle
    if (bodies) { const w = 40 / ART_SCALE, h = 30 / ART_SCALE; shadow(ctx, n.x - ox, n.y - oy + 5, 11, 3.5); ctx.drawImage(bodies, (body + (n.depleted ? 1 : 0)) * 40, 0, 40, 30, Math.round((n.x - ox - w / 2) * ZOOM) / ZOOM, Math.round((n.y - oy + 7 - h) * ZOOM) / ZOOM, w, h); if (!n.depleted) { if (n.amount > 1) R.text(ctx, 'x' + n.amount, x + 9, y - 15, col, { shadow: true }); } return; }
    const own = n.kind === 'genetic' ? ['nNeural', '120,200,255'] : n.kind === 'sample' ? ['nRare', '255,200,70'] : null;     // the level's own painted node
    if (own && ART.r[own[0]]) { shadow(ctx, n.x - ox, n.y - oy + 5, 7, 2.5); if (n.depleted) { spr(ctx, own[0] + 'Dep', n.x - ox, n.y - oy + 7); return; } spr(ctx, own[0], n.x - ox, n.y - oy + 6 + Math.round(Math.sin(t / 20 + n.id)) * 0.5); glow(ctx, n.x - ox, n.y - oy - 2, 10, own[1], 0.1 + 0.04 * Math.sin(t / 15 + n.id)); if (n.amount > 1) R.text(ctx, 'x' + n.amount, x + 8, y - 15, col, { shadow: true }); return; }
    if (PIX[n.kind]) { shadow(ctx, n.x - ox, n.y - oy + 5, 7, 2.5); pix(ctx, PIX[n.kind][n.depleted ? 1 : 0], n.x - ox, n.y - oy + 6 + (n.depleted ? 0 : Math.round(Math.sin(t / 20 + n.id)) * 0.5)); if (!n.depleted) { if (n.amount > 1) R.text(ctx, 'x' + n.amount, x + 8, y - 15, col, { shadow: true }); } return; }
    if (n.depleted) { shadow(ctx, n.x - ox, n.y - oy + 6, 6, 2.5); if (n.kind === 'biomass') spr(ctx, 'biomass_dep', n.x - ox, n.y - oy + 7); else spr(ctx, NODEART[n.kind][1][n.id & 1], n.x - ox, n.y - oy + 7); return; }
    const bob = Math.round(Math.sin(t / 20 + n.id) * 1) * 0.5; shadow(ctx, n.x - ox, n.y - oy + 5, 7, 2.5);
    if (n.kind === 'biomass') spr(ctx, 'biomassS', n.x - ox, n.y - oy + 5 + bob); else { spr(ctx, NODEART[n.kind][0][n.id & 1], n.x - ox, n.y - oy + 5 + bob); if (n.kind === 'genetic') glow(ctx, n.x - ox, n.y - oy - 6, 9, '190,110,255', 0.08 + 0.03 * Math.sin(t / 15 + n.id)); }
    if (n.amount > 1) R.text(ctx, 'x' + n.amount, x + 8, y - 15, col, { shadow: true });
  }
  /* monster sprites per floor (assets/expedition/monsters_l<N>.png, rectangles in data/expedition_monsters.js, built by tools/build_monsters.py). A floor without a sheet keeps the code-drawn shapes. */
  const MON = {};
  function loadMonsters(level) { const r = (B.EXPEDITION_MONSTERS || {})[level]; if (!r) return null; const o = MON[level] || (MON[level] = { r, im: null, ok: false, file: 'monsters_l' + level }); loadImg(o); return o; }
  let MS = null;
  /** side poses face right and are mirrored for left; feet at (x, y) */
  /** `step` (0 or 1) is given for a front or back view that is walking: the feet alternate (the lower part of the body is cut in two, one half lifts a pixel while the other plants), so the creature steps instead of sliding */
  function monster(ctx, kind, pose, x, y, flip, step) {
    const r = MS.r[kind][pose], w = r[2] / ART_SCALE, h = r[3] / ART_SCALE, dx = Math.round((x - w / 2) * ZOOM) / ZOOM, dy = Math.round((y - h) * ZOOM) / ZOOM;
    if (step !== undefined && !flip && /^(down|up)/.test(pose)) {
      const cut = Math.round(r[3] * 0.56), lift = Math.max(1, Math.round(h / 36)) / ZOOM, half = Math.floor(r[2] / 2), l = step ? lift : 0, rr = step ? 0 : lift;
      ctx.drawImage(MS.im, r[0], r[1], r[2], cut, dx, dy, w, cut / ART_SCALE);
      ctx.drawImage(MS.im, r[0], r[1] + cut, half, r[3] - cut, dx, dy + cut / ART_SCALE - l, half / ART_SCALE, (r[3] - cut) / ART_SCALE);
      ctx.drawImage(MS.im, r[0] + half, r[1] + cut, r[2] - half, r[3] - cut, dx + half / ART_SCALE, dy + cut / ART_SCALE - rr, (r[2] - half) / ART_SCALE, (r[3] - cut) / ART_SCALE);
      return h;
    }
    if (flip) { ctx.save(); ctx.translate(dx + w, dy); ctx.scale(-1, 1); ctx.drawImage(MS.im, r[0], r[1], r[2], r[3], 0, 0, w, h); ctx.restore(); } else ctx.drawImage(MS.im, r[0], r[1], r[2], r[3], dx, dy, w, h); return h; }
  /** which view for a heading: mostly sideways unless clearly up or down */
  const view = (dx, dy) => Math.abs(dx) >= Math.abs(dy) * 0.8 ? 'side' : dy > 0 ? 'down' : 'up';
  /** render-only memory of where a creature has been heading, and how far it has walked (for the two-step cycle) */
  function heading(e, robot) { const m = e.look || (e.look = { x: e.x, y: e.y, dx: 0, dy: 1, side: 1, dist: 0, still: 99 }), mx = e.x - m.x, my = e.y - m.y, l = Math.hypot(mx, my);
    if (e.state === 'attack') { m.dx = robot.x - e.x; m.dy = robot.y - e.y; m.still = 99; } else if (l > 0.08 && e.stun <= 0) { m.dx = mx; m.dy = my; m.dist += l; m.still = 0; } else m.still++;
    if (Math.abs(m.dx) > 0.05) m.side = m.dx > 0 ? 1 : -1; m.x = e.x; m.y = e.y; return m; }
  /** blood under and out of something that is down: a pool that has spread on the floor, and (while it still lives) spurts */
  function pool(ctx, x, y, r) { if (SIL) return; disc(ctx, x, y, r, r * 0.38, 'rgba(70,0,8,0.75)'); disc(ctx, x - r * 0.45, y + r * 0.16, r * 0.5, r * 0.2, 'rgba(70,0,8,0.75)'); disc(ctx, x + r * 0.1, y - r * 0.04, r * 0.55, r * 0.18, 'rgba(120,8,18,0.7)'); }
  function spurt(ctx, x, y, t, n, reach) { if (SIL) return; for (let i = 0; i < n; i++) { const c = (t + i * 37 / n * 3) / 26, k = c - Math.floor(c), s = Math.floor(c), vx = (hash(s, i, 21) - 0.5) * reach * 2, up = reach * (0.5 + hash(s, i, 22)); rect(ctx, i % 3 ? '#9c0c18' : '#5a040c', x + vx * k, y - up * 4 * k * (1 - k) + k * 5, k < 0.5 ? 2 : 1, 1); } }
  /** convulsions: still for a moment, then a short violent twitch */
  const twitch = (t, id) => ((t + id * 17) % 34 < 10 ? ((t >> 1) % 2 ? 1 : -1) : 0);
  function drawCreature(ctx, e, robot, x, y, t, near) {
    const m = heading(e, robot), st = e.stun > 0, hunter = e.kind === 'predator', wind = e.state === 'attack', walking = m.still < 4, v = view(m.dx, m.dy), step = Math.floor(m.dist / (hunter ? 6 : 3)) % 2;
    const pose = st ? 'stun' : v !== 'side' ? v : wind ? 'attack' : walking && step ? 'b' : 'a', bob = walking && !st && v !== 'side' ? step * 0.5 : 0;
    shadow(ctx, x, y + 7, hunter ? 10 : 7, hunter ? 3.5 : 2.5); shadow(ctx, x, y + 8, hunter ? 8 : 6, hunter ? 3 : 2);
    if (st) pool(ctx, x, y + 8, hunter ? 15 : 10);
    const h = monster(ctx, e.kind, pose, x + (wind ? ((t >> 1) % 2) - 0.5 : st ? twitch(t, e.id | 0) * 0.5 : 0), y + 10 - bob, m.side < 0 && (st || v === 'side'), walking && !st && v !== 'side' ? step : undefined);
    if (wind) glow(ctx, x, y - 4, 16, '255,80,50', 0.18);
    if (e.state === 'chase' && !e.lured) R.text(ctx, '!', x, y + 10 - h - 9, '#ffe040', { align: 'center', outline: true });
    if (st) spurt(ctx, x, y + 9 - h * 0.5, t + (e.id | 0) * 11, hunter ? 7 : 5, hunter ? 9 : 7);
  }
  function drawBossSprite(ctx, run, x, y, t) {
    const b = run.boss, R0 = b.def.size / 2, down = b.dead, stun = b.state === 'stunned', last = b.state === 'lastwind' || b.state === 'lastcharge', wind = b.state === 'windup' || b.state === 'lastwind', rush = b.state === 'charge' || b.state === 'lastcharge', walk = !b.roar && (rush || b.state === 'stalk');
    if (Math.abs(b.dx) > 0.2) b.side = b.dx > 0 ? 1 : -1;
    const v = b.state === 'sleep' ? 'down' : view(b.dx, b.dy), step = (t >> (rush ? 2 : 4)) % 2;
    const pose = down || stun ? 'stun' : b.roar ? 'attack' : v !== 'side' ? v : wind || rush ? (rush && step ? 'b' : 'attack') : walk && step ? 'b' : 'a';
    const bob = walk && v !== 'side' ? step * 0.5 : !down && !stun && !walk ? Math.round(Math.sin(t / 14)) * 0.5 : 0, shake = wind || b.roar ? ((t >> 1) % 2) * (last || b.roar ? 2 : 1) - (last || b.roar ? 1 : 0.5) : stun ? twitch(t, 0) * 0.5 : 0;
    shadow(ctx, x, y + 11, 18, 7); shadow(ctx, x, y + 12, 15, 5);
    if (down || stun) pool(ctx, x + (b.side < 0 ? -8 : 8), y + 12, down ? 30 : 23);
    const h = monster(ctx, 'boss', pose + Math.max(0, Math.min(3, b.plates)), x + shake, y + 15 - bob, b.side < 0 && (down || stun || v === 'side'), walk && !down && !stun && v !== 'side' ? step : undefined);
    if (!down && b.plates) glow(ctx, x, y - 10, 22, '90,210,255', 0.05 + 0.03 * Math.sin(t / 16));
    if (last) { glow(ctx, x, y - 8, 30, '255,60,40', 0.2 + 0.12 * Math.sin(t / 4)); spurt(ctx, x, y - 6, t, 12, 15); }      // stripped, bleeding and still coming
    if (down && b.t < 70) {      // the impact with the wall: a ring of dust and the stone it broke loose
      const k = b.t / 70, ix = x + b.dx * (R0 + 6), iy = y + b.dy * (R0 + 6);
      ctx.strokeStyle = 'rgba(220,205,180,' + (0.6 * (1 - k)).toFixed(2) + ')'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(ix, iy + 6, 8 + 46 * k, 4 + 20 * k, 0, 0, 6.2832); ctx.stroke(); ctx.lineWidth = 1;
      for (let i = 0; i < 18; i++) { const a = hash(i, 3, 41) * 6.283, s = 14 + hash(i, 4, 41) * 34, q = Math.min(1, b.t / (24 + i)), up = 26 * q * (1 - q) * (1 + hash(i, 5, 41)); rect(ctx, i % 3 ? '#8a8078' : '#4a423c', ix + Math.cos(a) * s * q - b.dx * 14 * q, iy + Math.sin(a) * s * 0.5 * q - up + 5 * q, i % 4 ? 2 : 3, 2); }
    }
    if (stun) { spurt(ctx, x + (b.side < 0 ? -12 : 12), y + 4, t, 16, 17); bar(ctx, x - 14, y + 5 - h, 28, 2, 1 - b.t / b.def.stun, '#ffe08a'); }
  }
  function drawEnemy(ctx, e, ox, oy, t, near, robot) {
    const x = Math.round(e.x - ox), y = Math.round(e.y - oy), st = e.stun > 0; if (MS && MS.ok) return drawCreature(ctx, e, robot, x, y, t, near); rect(ctx, 'rgba(0,0,0,0.4)', x - 6, y + 4, 12, 3);
    if (e.kind === 'scavenger') {
      const hop = e.state === 'flee' ? Math.round(Math.abs(Math.sin(t / 3)) * 2) : 0, col = st ? '#6a8aa8' : '#c8803a';
      rect(ctx, '#3a2410', x - 5, y - 3 - hop, 10, 8); rect(ctx, col, x - 4, y - 4 - hop, 8, 7); rect(ctx, '#e8b070', x - 3, y - 4 - hop, 6, 2); rect(ctx, '#140c06', x + (e.face > 0 ? 1 : -3), y - 3 - hop, 2, 2); rect(ctx, '#140c06', x - 4, y + 3 - hop, 2, 2); rect(ctx, '#140c06', x + 2, y + 3 - hop, 2, 2);
    } else {
      const wind = e.state === 'attack', col = st ? '#5a6a88' : wind && (t >> 2) % 2 ? '#ff5a3a' : '#7a2430'; rect(ctx, '#1a0a0e', x - 8, y - 7, 16, 14); rect(ctx, col, x - 7, y - 8, 14, 13); rect(ctx, '#a03a48', x - 5, y - 8, 10, 3); rect(ctx, '#d8d0b0', x - 8, y - 3, 2, 4); rect(ctx, '#d8d0b0', x + 6, y - 3, 2, 4); rect(ctx, '#d8d0b0', x - 3, y - 11, 2, 3); rect(ctx, '#d8d0b0', x + 1, y - 11, 2, 3);
      rect(ctx, e.state === 'chase' || wind ? '#ffe040' : '#c8a030', x - 4, y - 5, 2, 2); rect(ctx, e.state === 'chase' || wind ? '#ffe040' : '#c8a030', x + 2, y - 5, 2, 2);
      if (wind) { ctx.strokeStyle = 'rgba(255,90,60,0.8)'; ctx.strokeRect(x - 14.5, y - 15.5, 29, 29); }
      if (e.state === 'chase' && !e.lured) R.text(ctx, '!', x, y - 21, '#ffe040', { align: 'center', outline: true });
    }
    if (st) for (let i = 0; i < 3; i++) { const a = t / 8 + i * 2.1; rect(ctx, '#ffe08a', x + Math.round(Math.cos(a) * 7) - 1, y - 12 + Math.round(Math.sin(a) * 2), 2, 2); }
  }
  /* temporary code-drawn bosses: one body, two skins */
  const SKIN = { frostback: { leg: '#142028', claw: '#8fb0c4', line: '#101a22', body: '#496c84', lit: '#5f89a4', dead: '#3a4650', dead2: '#46525c', plateLine: '#16242e', plate: '#b8d4e0', shine: '#eef8ff', head: '#54788e', fang: '#e8e0c8', pw: 6, ph: 5 },
    broodmother: { leg: '#2a0a10', claw: '#c05a5a', line: '#220a0e', body: '#7a2a34', lit: '#9c3e44', dead: '#4a2a2e', dead2: '#573438', plateLine: '#3a1418', plate: '#d8a8a0', shine: '#f4d8cc', head: '#8c3440', fang: '#e8d890', pw: 6, ph: 6 },
    warden: { leg: '#0c0c14', claw: '#a8863a', line: '#08080e', body: '#2c2e44', lit: '#3e415e', dead: '#24252f', dead2: '#2e2f3a', plateLine: '#3a2c0c', plate: '#d8b04a', shine: '#fff0b8', head: '#343652', fang: '#f0d060', pw: 6, ph: 5 } };
  /** THE FROSTBACK, drawn in code (temporary art): a frost-rimed bulk with one armour plate per plate still on it, head toward where it is looking, a red lane while it winds up */
  function disc(ctx, x, y, rx, ry, col) { ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 6.2832); ctx.fill(); }
  function drawBoss(ctx, run, ox, oy, t) {
    const b = run.boss, K_ = SKIN[b.key] || SKIN.frostback, x = b.x - ox, y = b.y - oy, R0 = b.def.size / 2, down = b.dead, stun = b.state === 'stunned', wind = b.state === 'windup' || b.state === 'lastwind', dx = b.dx, dy = b.dy, sx = -dy, sy = dx;
    const breathe = down || stun ? 0 : Math.sin(t / 12) * 0.6, shake = wind ? ((t >> 1) % 2) - 0.5 : 0, bx = x + shake, by = y - 4;
    if (wind) { let l = 0; while (l < 260 && !run.bossBlocked(b.x + dx * (l + 6), b.y + dy * (l + 6), R0)) l += 6; ctx.fillStyle = 'rgba(255,80,60,' + (0.1 + 0.24 * Math.min(1, b.t / b.def.windup)) + ')'; ctx.beginPath(); ctx.moveTo(x + sx * R0, y + sy * R0); ctx.lineTo(x + dx * l + sx * R0, y + dy * l + sy * R0); ctx.lineTo(x + dx * l - sx * R0, y + dy * l - sy * R0); ctx.lineTo(x - sx * R0, y - sy * R0); ctx.fill(); }     // the lane it is about to charge down
    if (MS && MS.ok) return drawBossSprite(ctx, run, x, y, t);
    shadow(ctx, x, y + 6, R0 + 8, R0 - 1);
    if (!down && !stun) for (let i = 0; i < 6; i++) { const side = i < 3 ? 1 : -1, k = (i % 3) - 1, step = b.state === 'charge' || b.state === 'stalk' ? Math.sin(t / (b.state === 'charge' ? 2 : 7) + i * 2) * 2 : 0; disc(ctx, bx + sx * side * (R0 + 3) + dx * (k * 8 + step), by + 3 + sy * side * (R0 + 3) + dy * (k * 8 + step), 3.5, 3, K_.leg); disc(ctx, bx + sx * side * (R0 + 4) + dx * (k * 8 + step), by + 2 + sy * side * (R0 + 4) + dy * (k * 8 + step), 2, 1.5, K_.claw); }
    disc(ctx, bx, by, R0 + 5, R0 + 3 + breathe, K_.line); disc(ctx, bx, by - 1, R0 + 3.5, R0 + 1.5 + breathe, down ? K_.dead : K_.body); disc(ctx, bx - 2, by - 4, R0, R0 - 4, down ? K_.dead2 : K_.lit);
    // armour plates along the back: a missing plate leaves raw flesh
    for (let i = 0; i < b.def.plates; i++) { const k = (i - (b.def.plates - 1) / 2) * 8, px = bx - dx * k, py = by - 3 - dy * k; if (i < b.plates) { disc(ctx, px, py, K_.pw, K_.ph, K_.plateLine); disc(ctx, px, py - 1, K_.pw - 1, K_.ph - 1, K_.plate); rect(ctx, K_.shine, px - 3, py - 4, 4, 1); } else { disc(ctx, px, py, 5, 4, '#4a1420'); disc(ctx, px, py, 3, 2.5, '#c0485c'); } }
    const hx = bx + dx * (R0 + 5), hy = by + dy * (R0 + 3); disc(ctx, hx, hy, 7, 6, K_.line); disc(ctx, hx, hy - 1, 5.5, 4.5, down ? K_.dead : K_.head);
    const eye = down || stun ? '#26323a' : wind || b.state === 'charge' ? '#ff4a30' : '#ffd060'; rect(ctx, eye, hx + sx * 3 - 1, hy + sy * 3 - 2, 2, 2); rect(ctx, eye, hx - sx * 3 - 1, hy - sy * 3 - 2, 2, 2);
    for (const side of [1, -1]) { disc(ctx, hx + dx * 5 + sx * side * 5, hy + dy * 5 + sy * side * 4, 2, 2, K_.line); disc(ctx, hx + dx * 5 + sx * side * 5, hy + dy * 5 + sy * side * 4 - 1, 1.2, 1.2, K_.fang); }
    if (stun) { for (let i = 0; i < 4; i++) { const a = t / 9 + i * 1.57; rect(ctx, '#ffe08a', x + Math.cos(a) * (R0 + 2) - 1, y - R0 - 12 + Math.sin(a) * 3, 3, 3); } bar(ctx, x - 14, y - R0 - 22, 28, 2, 1 - b.t / b.def.stun, '#ffe08a'); }
  }
  function drawRobot(ctx, run, ox, oy, t) {
    const r = run.robot, x = Math.round(r.x - ox), y = Math.round(r.y - oy), blink = r.hurt > 0 && (r.hurt >> 2) % 2, horiz = Math.abs(Math.cos(r.face)) > 0.5; if (blink) return;
    const out = G.expOutNow, gone = out ? Math.max(0, out.t - 16) / (OUTRO - 16) : 0;
    if ((G.expInNow && !G.expInNow.short) || (G.expEnterNow && G.expEnterNow.t < 10)) return;      // still on the lift, or not through the door yet
    if (RB.ok) shadow(ctx, x, y + 2, 11 * (1 - gone), 6 * (1 - gone)); else rect(ctx, 'rgba(0,0,0,0.4)', x - 8, y + 4, 16, 5);
    if (!RB.ok && RB.sheets[RB.tier] && RB.sheets[RB.tier].ok) RB.ok = true;
    if (RB.ok && RB.m) {
      const b = G.expBotNow || { dir: 4, dist: 0, idle: 99 }, m = RB.m, tier = RB.tier, v = m.tiers[tier - 1].views[b.dir], w = m.w / ART_SCALE, h = m.h / ART_SCALE;
      const a = G.expToolNow, working = a && a.kind && !out, lift = out ? gone * gone * 90 : 0;
      const pinch = working && a.t > 8 ? [5, 5, 6, 6, 6, 0][Math.floor(a.t / 4) % 6] : 0;      // the claw opens, snaps shut and rests
      const fr = pinch || (b.idle > 3 ? 0 : 1 + (Math.floor(b.dist / BOT_STRIDE) % 4));
      const dx = Math.round((r.x - ox - m.ax / ART_SCALE) * ZOOM) / ZOOM, dy = Math.round((r.y - oy - m.ay / ART_SCALE - lift + (working && a.kind === 'cut' && a.t > 10 ? (t % 4 < 2 ? 0.5 : 0) : 0)) * ZOOM) / ZOOM;
      if (out) F.beam(ctx, x, y, t, 1);
      ctx.globalAlpha = Math.max(0, 1 - gone * gone);
      const squeeze = out ? 1 - gone * 0.6 : 1; ctx.drawImage(RB.im, fr * m.w, b.dir * m.h, m.w, m.h, dx + (w - w * squeeze) / 2, dy - (out ? h * gone * 0.5 : 0), w * squeeze, h * (out ? 1 + gone * 0.5 : 1));
      if (!out || gone < 0.3) F.lights(ctx, v, dx, dy, t, { tier, low: r.battery < 25, pulse: run.pulseFx, drawing: working && a.kind === 'scan' });
      ctx.globalAlpha = 1;
      if (tier >= 3) glow(ctx, x, y + 2, 20, '60,180,255', 0.07 + 0.03 * Math.sin(t / 19));
      if (!out && run.extract > 0.01) F.beam(ctx, x, y, t, run.extract);
      return;
    }
    if (horiz) { rect(ctx, '#1a1a1c', x - 7, y - 7, 14, 3); rect(ctx, '#1a1a1c', x - 7, y + 4, 14, 3); rect(ctx, '#4a4a50', x - 6, y - 7, 12, 1); rect(ctx, '#4a4a50', x - 6, y + 4, 12, 1); } else { rect(ctx, '#1a1a1c', x - 7, y - 7, 3, 14); rect(ctx, '#1a1a1c', x + 4, y - 7, 3, 14); rect(ctx, '#4a4a50', x - 7, y - 6, 1, 12); rect(ctx, '#4a4a50', x + 6, y - 6, 1, 12); }
    rect(ctx, '#2a2418', x - 5, y - 5, 10, 10); rect(ctx, '#c9a227', x - 4, y - 5, 8, 9); rect(ctx, '#e8c84a', x - 4, y - 5, 8, 2); rect(ctx, '#8a6e18', x - 4, y + 2, 8, 2);
    const lx = Math.round(Math.cos(r.face) * 2), ly = Math.round(Math.sin(r.face) * 2); rect(ctx, '#0a1418', x - 2 + lx, y - 2 + ly, 4, 4); rect(ctx, r.battery < 25 && (t >> 3) % 2 ? '#ff6a4a' : '#5ae0f0', x - 1 + lx, y - 1 + ly, 2, 2);
    rect(ctx, '#1a1a1c', x - 1, y - 8, 1, 3); rect(ctx, (t >> 5) % 2 ? '#ff4a3a' : '#6a2a22', x - 2, y - 9, 3, 2);
  }
  /* one thing painted alone on a small canvas gives its exact shape: the rim to light and the pixels for the beam to land on */
  const SW = 100, SN = SW * ZOOM, DIM = new Uint8Array(SN * SN); let silA = null, silB = null;
  function silhouette(run, tg, ox, oy, t) {
    if (typeof document === 'undefined') return null;
    if (!silA) { silA = document.createElement('canvas'); silB = document.createElement('canvas'); silA.width = silA.height = silB.width = silB.height = SN; }
    const g = silA.getContext('2d', { willReadFrequently: true }); if (!g || !g.getImageData) return null;
    const q = tg.ref, x0 = 2 * Math.floor((q.x - ox - SW / 2) / 2), y0 = 2 * Math.floor((q.y - oy - SW * 0.7) / 2), x = Math.round(q.x - ox), y = Math.round(q.y - oy);
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, SN, SN); g.setTransform(ZOOM, 0, 0, ZOOM, -x0 * ZOOM, -y0 * ZOOM); g.imageSmoothingEnabled = false;
    const text = R.text; SIL = true; R.text = () => {};
    try {
      if (tg.type === 'node') drawNode(g, q, ox, oy, t);
      else if (tg.type === 'creature' || tg.type === 'code' || tg.type === 'hunter') { const look = q.look && Object.assign({}, q.look); drawEnemy(g, q, ox, oy, t, false, run.robot); if (look) q.look = look; }
      else if (tg.type === 'boss') drawBoss(g, run, ox, oy, t);
      else if (tg.type === 'egg') spr(g, 'orgEggs', q.x - ox, q.y - oy + 6);
      else if (tg.type === 'relay' && PROPS.ok) prop(g, 0, 0, 50, x, y);
      else if (tg.type === 'cell' && PROPS.ok) prop(g, (Math.floor(t / 7) % 8) * 36, 50, 36, x, y);
    } finally { SIL = false; R.text = text; }
    const d = g.getImageData(0, 0, SN, SN).data; if (!d || d.length < SN * SN * 4) return null;
    const on = i => d[i * 4 + 3] > 110, edge = [], rim = [], soft = [], body = []; let top = SN, bottom = 0;
    DIM.fill(0);
    for (let j = 2; j < SN - 2; j++) for (let i = 2; i < SN - 2; i++) {
      const k = j * SN + i;
      if (on(k)) { body.push([x0 + i / ZOOM, y0 + j / ZOOM]); if (j < top) top = j; if (j > bottom) bottom = j; }
      else if (on(k - 1) || on(k + 1) || on(k - SN) || on(k + SN)) { DIM[k] = 1; rim.push(k); edge.push([x0 + i / ZOOM, y0 + j / ZOOM]); }
    }
    rim.forEach(k => [k - 1, k + 1, k - SN, k + SN].forEach(m => { if (!DIM[m] && !on(m)) { DIM[m] = 2; soft.push(m); } }));
    return { x0, y0, edge, body, rim, soft, top, bottom };
  }
  /** light the rim of the thing; `p` (0..1) fills it from the bottom up in the colour of what is being taken */
  function outline(ctx, sil, base, fill, p, a) {
    const g = silB.getContext('2d'); if (!g.createImageData) return;
    const img = g.createImageData(SN, SN), d = img.data, line = sil.bottom + 2 - p * (sil.bottom - sil.top + 4);
    const put = (k, k2) => { const c = p > 0 && ((k / SN) | 0) >= line ? fill : base, i = k * 4; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = Math.round(255 * a * k2 * (c === fill ? 1 : 0.8)); };
    sil.rim.forEach(k => put(k, 1)); sil.soft.forEach(k => put(k, 0.35));
    g.putImageData(img, 0, 0); ctx.drawImage(silB, sil.x0, sil.y0, SW, SW);
  }
  const hexRGB = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  /** the thing in reach has its outline lit; while the drone works on it, a cone of particles from its eye covers that shape. Drawn over the whole scene (it is light) */
  function drawWork(ctx, run, ox, oy, t, near) {
    if (G.expOutNow || G.expInNow || G.expEnterNow) return;
    const a = G.expToolNow, working = !!(a && a.kind), tg = working ? a.target : near; if (!tg) return;
    const sil = silhouette(run, tg, ox, oy, t); if (!sil) return;
    const q = tg.ref, type = tg.type, col = type === 'node' ? X.resources[q.kind].col : type === 'creature' || type === 'boss' || type === 'hunter' ? '#e0404a' : type === 'cell' ? '#60d8ff' : type === 'relay' || type === 'code' ? '#ffd060' : '#d8f0a0';
    const base = working && a.kind === 'cut' ? [255, 110, 80] : [170, 245, 255];
    outline(ctx, sil, base, hexRGB(col), working ? a.p : 0, working ? 1 : 0.55 + 0.25 * Math.sin(t / 8));
    if (!working) return;
    const r = run.robot, b = G.expBotNow, m = RB.m, v = RB.ok && m && b ? m.tiers[RB.tier - 1].views[b.dir] : null, d = Math.hypot(q.x - r.x, q.y - r.y) || 1, ux = (q.x - r.x) / d, uy = (q.y - r.y) / d;
    const eye = v && v.lens ? { x: r.x - ox + (v.lens[0] - m.ax) / ART_SCALE, y: r.y - oy + (v.lens[1] - m.ay) / ART_SCALE } : { x: r.x - ox + ux * 7, y: r.y - oy - 14 + uy * 5 };
    F.scan(ctx, a.kind, eye, sil, t, Math.min(1, a.t / 10), a.p, col);
  }
  function drawPulse(ctx, run, ox, oy) {
    if (run.pulseFx <= 0) return; const f = 1 - run.pulseFx / 22, rad = run.S.pulseRadius * f, x = run.robot.x - ox, y = run.robot.y - oy; ctx.strokeStyle = 'rgba(111,224,224,' + (0.9 * (1 - f)) + ')'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, rad, 0, 6.2832); ctx.stroke();
    ctx.strokeStyle = 'rgba(200,255,255,' + (0.6 * (1 - f)) + ')'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, rad * 0.75, 0, 6.2832); ctx.stroke(); ctx.lineWidth = 1;
  }
  G.drawExpWorld = function (ctx) {
    const run = this.exp, c = this.expCam, t = this.t, sh = this.expShake > 0 ? [(this.t * 7 % 5) - 2, (this.t * 5 % 5) - 2] : [0, 0], ox = Math.round((c.x + sh[0]) * ZOOM) / ZOOM, oy = Math.round((c.y + sh[1]) * ZOOM) / ZOOM;
    G.expBotNow = this.expBot; G.expToolNow = this.expTool; G.expOutNow = this.expOut; G.expInNow = this.expIn; G.expEnterNow = this.expEnter; ctx.fillStyle = '#08090c'; ctx.fillRect(0, 0, W, H);
    const L = worldLayer(run); if (!L) { R.text(ctx, 'LOADING', W / 2, H / 2, C.dim, { align: 'center', shadow: false }); return; }
    ctx.save();
    const meet = this.expBoss && run.boss, mk = meet ? ease(this.expBoss.t / 60) * (1 - ease((this.expBoss.t - BOSS_IN.back) / (BOSS_IN.len - BOSS_IN.back))) : 0;
    if (mk) { const sx = (run.boss.x - ox) * ZOOM, sy = (run.boss.y - oy - 8) * ZOOM, z = 1 + 0.9 * mk; ctx.translate(sx, sy); ctx.scale(z, z); ctx.translate(-sx, -sy); }      // the introduction closes in on it
    ctx.scale(ZOOM, ZOOM); ctx.imageSmoothingEnabled = false;
    ctx.drawImage(L.img, Math.round(ox * LK), Math.round(oy * LK), Math.round(VW * LK), Math.round(VH * LK), 0, 0, VW, VH);
    const tg = run.findTarget(), w = run.world, dc = run.decor || (run.decor = D.build(w, run.seed)), p = w.pad, pr = ART.r.padLit;
    drawPoolLife(ctx, L, ox, oy, t);
    drawTracks(ctx, run, ox, oy);
    // the extraction pad: the lit ring + chevrons pulse; brighter while extracting
    if (pr && run.seen[Math.floor(p.y / T) * w.cols + Math.floor(p.x / T)] && p.x > ox - 40 && p.x < ox + VW + 40 && p.y > oy - 30 && p.y < oy + VH + 30) { const pulse = 0.5 + 0.5 * Math.sin(t / 14), on = run.onPad(); ctx.globalAlpha = Math.min(1, 0.32 + 0.3 * pulse + (on ? 0.3 : 0) + run.extract * 0.4); spr(ctx, 'padLit', p.x - ox - pr[2] / ART_SCALE / 2, p.y - oy - pr[3] / ART_SCALE / 2, { tl: true }); ctx.globalAlpha = 1; glow(ctx, p.x - ox, p.y - oy, 20, '90,230,230', 0.05 + 0.05 * pulse + run.extract * 0.1); if (run.extract > 0.01 && !this.expOut) bar(ctx, p.x - ox - 14, p.y - oy - 22, 28, 3, run.extract, C.ok); }
    /* everything that stands in the world is drawn in one depth-sorted pass (by the y of its feet): props, nodes, creatures and the robot */
    const list = [], x0 = Math.max(0, Math.floor(ox / T)), y0 = Math.max(0, Math.floor(oy / T)), x1 = Math.min(w.cols - 1, Math.floor((ox + VW) / T)), y1 = Math.min(w.rows - 1, Math.floor((oy + VH) / T + 1));
    dc.props.forEach(q => { if (!run.seen[Math.floor(q.y / T) * w.cols + Math.floor(q.x / T)] || q.x < ox - 40 || q.x > ox + VW + 40 || q.y < oy - 20 || q.y > oy + VH + 70) return; list.push({ y: q.y, f: () => { shadow(ctx, q.x - ox, q.y - oy - 1, q.sh[0], q.sh[1]); spr(ctx, q.k, q.x - ox, q.y - oy + 1); } }); });
    run.nodes.forEach(n => { if (!run.seen[Math.floor(n.y / T) * w.cols + Math.floor(n.x / T)]) return; if (n.x > ox - 24 && n.x < ox + VW + 24 && n.y > oy - 24 && n.y < oy + VH + 24) list.push({ y: n.depleted ? n.y - 40 : n.y, f: () => { drawNode(ctx, n, ox, oy, t, tg && tg.ref === n); if (n.cache && !n.depleted) { ctx.strokeStyle = 'rgba(255,90,70,' + (0.45 + 0.4 * Math.sin(t / 9)) + ')'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(Math.round(n.x - ox), Math.round(n.y - oy), 12 + (t >> 4) % 2, 0, 6.283); ctx.stroke(); } } }); });
    run.enemies.forEach(e => { if (!e.dead && run.vis[Math.floor(e.y / T) * w.cols + Math.floor(e.x / T)] && e.x > ox - 24 && e.x < ox + VW + 24 && e.y > oy - 28 && e.y < oy + VH + 24) list.push({ y: e.y, f: () => drawEnemy(ctx, e, ox, oy, t, tg && tg.ref === e, run.robot) }); });
    if (run.decoy) { const dd_ = run.decoy; list.push({ y: dd_.y, f: () => { const x = Math.round(dd_.x - ox), y = Math.round(dd_.y - oy), p = (t >> 2) % 6; ctx.strokeStyle = 'rgba(111,224,224,' + (0.7 - p * 0.1) + ')'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, 5 + p * 3, 0, 6.283); ctx.stroke(); ctx.fillStyle = '#0e1a1a'; ctx.fillRect(x - 3, y - 3, 6, 6); ctx.fillStyle = (t >> 3) % 2 ? '#6fe0e0' : '#2a7a7a'; ctx.fillRect(x - 2, y - 2, 4, 4); } }); }
    run.eggs.forEach(g => { if (!run.vis[Math.floor(g.y / T) * w.cols + Math.floor(g.x / T)]) return; list.push({ y: g.y, f: () => { const late = run.boss.def.eggs.hatch - g.t < 90, wob = late ? ((t >> 2) % 2) - 0.5 : 0; shadow(ctx, g.x - ox, g.y - oy + 4, 7, 2.5); spr(ctx, 'orgEggs', g.x - ox + wob, g.y - oy + 6); if (late) glow(ctx, g.x - ox, g.y - oy, 10, '255,90,70', 0.16); } }); });
    { const b = run.boss; if (b && b.x > ox - 60 && b.x < ox + VW + 60 && b.y > oy - 60 && b.y < oy + VH + 60 && run.vis[Math.floor(b.y / T) * w.cols + Math.floor(b.x / T)]) list.push({ y: b.dead ? b.y - 30 : b.y, f: () => drawBoss(ctx, run, ox, oy, t) }); }
    /* walls are painted into the floor layer, so the ones with open ground behind them are painted again in the sorted pass: anything standing north of a wall is partly hidden by it */
    for (let ty = Math.max(1, y0); ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (w.tile[ty * w.cols + tx] === TL.WALL && w.tile[(ty - 1) * w.cols + tx] !== TL.WALL) list.push({ y: ty * T, f: () => ctx.drawImage(L.img, tx * T * LK, ty * T * LK, T * LK, T * LK, tx * T - ox, ty * T - oy, T, T) });
    lockProps(ctx, run, ox, oy, t, tg, list);
    entryDoor(ctx, run, ox, oy, this, list);
    { const gap = enterGap(this), feet = run.robot.y + gap; list.push({ y: gap && feet > w.entrance.y - 12 ? w.entrance.y + 0.2 : feet, f: () => drawRobot(ctx, run, ox, oy - gap, t) }); } list.sort((a, b) => a.y - b.y).forEach(o => o.f());
    drawWork(ctx, run, ox, oy, t, this.expBoss ? null : tg);
    drawPulse(ctx, run, ox, oy);
    // lighting: warm amber wall lamps, cyan monitors, purple glow from infestation, a little cyan around the robot's scanner; additive and local, the rest of the room is untouched
    L.lamps.forEach(l => { if (!run.seen[Math.floor(l.y / T) * w.cols + Math.floor(l.x / T)] || l.x < ox - 40 || l.x > ox + VW + 40 || l.y < oy - 40 || l.y > oy + VH + 40) return; if (l.kind === 'amber') glow(ctx, l.x - ox, l.y - oy, 30, '255,170,70', 0.16 * (0.88 + 0.12 * Math.sin(t / 21 + l.x))); else glow(ctx, l.x - ox, l.y - oy, 14, '90,220,235', 0.1); });
    dc.lights.forEach(l => { if (run.seen[Math.floor(l.y / T) * w.cols + Math.floor(l.x / T)] && l.x > ox - 30 && l.x < ox + VW + 30 && l.y > oy - 30 && l.y < oy + VH + 30) glow(ctx, l.x - ox, l.y - oy, l.r, '170,80,220', 0.08); }); glow(ctx, run.robot.x - ox, run.robot.y - oy - 8, 26, '70,220,235', 0.06);
    ctx.fillStyle = 'rgba(70,120,190,0.09)'; ctx.fillRect(0, 0, VW, VH);      // cold storage: a faint blue cast
    if (!meet) { drawFog(ctx, run, ox, oy); doorsOverFog(ctx, run, ox, oy, t); }
    else {      // a spotlight on its lair instead of the fog: the room around it falls away into the dark
      const bx = run.boss.x - ox, by = run.boss.y - oy - 6, dk = ctx.createRadialGradient(bx, by, 26, bx, by, 118); dk.addColorStop(0, 'rgba(3,2,6,0)'); dk.addColorStop(1, 'rgba(3,2,6,0.96)'); ctx.fillStyle = dk; ctx.fillRect(-VW, -VH, VW * 3, VH * 3);
      glow(ctx, bx, by, 46, '255,120,80', 0.12); drawBoss(ctx, run, ox, oy, t);
    }
    ctx.restore();
    for (let i = 0; i < 5; i++) { ctx.fillStyle = 'rgba(4,3,6,' + (0.1 - i * 0.02) + ')'; ctx.fillRect(0, i * 6, W, 6); ctx.fillRect(0, H - (i + 1) * 6, W, 6); ctx.fillRect(i * 6, 0, 6, H); ctx.fillRect(W - (i + 1) * 6, 0, 6, H); }
    if (!this.expBoss) padChip(ctx, run, ox, oy);
    if (run.tutorial) lessonArrow(ctx, run, ox, oy, t);
  };
  /** a door in an east-west wall stands taller than its tile, up into the dark of the sealed room: it is painted again over the fog (the drone, if it is nosing the door, again over that) */
  function doorsOverFog(ctx, run, ox, oy, t) {
    const A = run.doorArt; if (!A || !A.over || !A.over.length) return;
    A.over.forEach(([d, paint]) => {
      ctx.globalAlpha = d.cells.some(c => run.vis[c]) ? 1 : 0.4; paint(); ctx.globalAlpha = 1;
      const r = run.robot; if (r.y > d.y + T && r.y < d.y + T + 30 && r.x > d.x - 16 && r.x < d.x + d.len + 16) drawRobot(ctx, run, ox, oy, t);
    });
  }
  /** the power relays, battery cells and the hunter that carries the door code (and the doors): all added to the depth-sorted pass */
  /** the shut doors, one per opening (a run of sealed tiles). When the lock gives, the two halves slide into the walls */
  function doorList(run) {
    const C = run.world.cols, left = new Set(run.sealed), out = [];
    [...left].sort((a, b) => a - b).forEach(c => { if (!left.has(c)) return;
      const across = left.has(c + 1) || (!left.has(c + C) && run.world.tile[c - 1] === 1), step = across ? 1 : C, cells = [];
      for (let d = c; left.has(d); d += step) { left.delete(d); cells.push(d); }
      out.push({ across, cells, x: (c % C) * T, y: ((c / C) | 0) * T, len: cells.length * T });
    });
    return out;
  }
  function lairDoors(ctx, run, ox, oy, t, near, list) {
    loadImg(DOORS); if (!DOORS.ok) return;
    if (run.sealed.size && (!run.doorArt || run.doorArt.n !== run.sealed.size || run.doorArt.at != null)) run.doorArt = { n: run.sealed.size, doors: doorList(run), at: null };
    const A = run.doorArt; if (!A) return; if (!run.sealed.size && A.at == null) A.at = t;
    A.over = [];
    const open = A.at == null ? 0 : Math.min(1, (t - A.at) / 50); if (open >= 1) return;
    const row = (Math.min(3, Math.max(1, run.world.level)) - 1) * 112;
    A.doors.forEach(d => {
      const mx = d.x + (d.across ? d.len / 2 : T / 2), my = d.y + (d.across ? T / 2 : d.len / 2);
      if (!d.cells.some(c => run.seen[c]) || !near(mx, my)) return;
      const paint = () => {
        const lx = Math.round((d.x - ox) * ZOOM) / ZOOM, ly = Math.round((d.y - oy) * ZOOM) / ZOOM;
        // drawn in art pixels (ART_SCALE per world px, whatever the camera zoom): the opening plus 6 px of frame into the wall at each end
        const len = d.len * ART_SCALE + 12, half = len / 2, gone = Math.round(half * open * open * (3 - 2 * open));
        ctx.save(); ctx.translate(lx, ly); ctx.scale(1 / ART_SCALE, 1 / ART_SCALE);
        if (d.across) {
          const top = T * ART_SCALE - 52; ctx.beginPath(); ctx.rect(-6, top, len, 52); ctx.clip();
          ctx.drawImage(DOORS.im, 0, row, 54, 52, -6 - gone, top, half, 52); ctx.drawImage(DOORS.im, 54, row, 54, 52, -6 + half + gone, top, half, 52);
        } else {
          const left = (T * ART_SCALE - 28) / 2; ctx.beginPath(); ctx.rect(left, -6, 28, len); ctx.clip();      // frame ends sit in the wall tiles, exactly like the sliding door above
          ctx.drawImage(DOORS.im, 112, row, 28, 54, left, -6 - gone, 28, half); ctx.drawImage(DOORS.im, 112, row + 54, 28, 54, left, -6 + half + gone, 28, half);
        }
        ctx.restore();
        if (!open && (t >> 4) % 2) glow(ctx, mx - ox, (d.across ? d.y + T - 24 : my) - oy, 7, '255,70,50', 0.3);
      };
      list.push({ y: d.across ? d.y + T : d.y + 1, f: paint }); if (d.across) A.over.push([d, paint]);
    });
  }
  function lockProps(ctx, run, ox, oy, t, tg, list) {
    const w = run.world, seen = (x, y) => run.seen[Math.floor(y / T) * w.cols + Math.floor(x / T)], near = (x, y) => x > ox - 24 && x < ox + VW + 24 && y > oy - 30 && y < oy + VH + 30;
    lairDoors(ctx, run, ox, oy, t, near, list);
    run.relays.forEach(q => { if (!seen(q.x, q.y) || !near(q.x, q.y)) return; list.push({ y: q.y, f: () => { const x = Math.round(q.x - ox), y = Math.round(q.y - oy); if (!PROPS.ok) return;
      if (q.on && q.onAt == null) q.onAt = t; const since = q.on ? t - q.onAt : -1, fr = !q.on ? 0 : since < 32 ? 1 + (since >> 3) : 5;
      shadow(ctx, x, y, 8, 3); prop(ctx, fr * 50, 0, 50, x, y);
      const lx = x + 3, ly = y - 18, lit = q.on || (t >> 4) % 2; if (lit) glow(ctx, lx, ly, q.on ? 6 : 5, q.on ? '110,255,140' : '255,90,60', q.on ? 0.34 : 0.26);
      if (!q.on && lit) rect(ctx, '#ff7a50', lx - 1, ly - 1, 2, 2);
      if (tg && tg.ref === q) glow(ctx, x, y - 9, 14, '255,200,90', 0.14);
      if (q.on && (since < 32 || (t + q.id * 47) % 90 < 10)) for (let i = 0; i < (since < 32 ? 9 : 3); i++) rect(ctx, i % 2 ? '#ffffff' : '#9ae8ff', x - 8 + hash(t >> 1, i, q.id) * 14, y - 24 + hash(i, t >> 1, 5) * 8, 1, 1); } }); });
    run.cells.forEach(q => { if (!seen(q.x, q.y) || !near(q.x, q.y)) return; if (q.taken) { if (q.takenAt == null) q.takenAt = t; if (t - q.takenAt > 24) return; }
      list.push({ y: q.y, f: () => { const x = Math.round(q.x - ox), y = Math.round(q.y - oy); if (!PROPS.ok) return;
        if (q.taken) { const p = (t - q.takenAt) / 24; glow(ctx, x, y - 7, 5 + p * 12, '110,220,255', 0.6 * (1 - p)); for (let i = 0; i < 14; i++) { const a = hash(i, q.id, 1) * 6.2832, s = 4 + hash(i, q.id, 2) * 18; rect(ctx, i % 3 ? '#8ae4ff' : '#ffffff', x + Math.cos(a) * s * p, y - 7 + Math.sin(a) * s * p * 0.7, p < 0.5 ? 2 : 1, p < 0.5 ? 2 : 1); } return; }
        shadow(ctx, x, y, 5, 2); prop(ctx, (Math.floor(t / 7) % 8) * 36, 50, 36, x, y); glow(ctx, x, y - 8, 10, '90,200,255', (tg && tg.ref === q ? 0.3 : 0.15) + 0.05 * Math.sin(t / 9 + q.id)); } }); });
    const el = run.elite; if (el && !el.dead && !run.code && run.vis[Math.floor(el.y / T) * w.cols + Math.floor(el.x / T)] && near(el.x, el.y)) list.push({ y: el.y + 0.1, f: () => { const x = Math.round(el.x - ox), y = Math.round(el.y - oy) - 30 - ((t >> 4) % 2);
      rect(ctx, '#0b0809', x - 4, y - 1, 8, 6); rect(ctx, '#ffd040', x - 3, y, 6, 4); rect(ctx, '#7a1c14', x - 2, y + 1, 4, 1); glow(ctx, x, el.y - oy - 8, 20, '255,170,40', 0.16); } });
  }
  // ------------------------------------------------------------------ fog of war + minimap
  const FOGC = [3, 4, 8], FOGSEEN = 0.6; let fogStyles = null;
  /** unseen tiles are black, remembered tiles are dimmed, tiles in view are clear; the edge is feathered (bilinear over 4 px blocks) and eases in and out */
  function drawFog(ctx, run, ox, oy) {
    const w = run.world, C2 = w.cols, Rw = w.rows, n = C2 * Rw, fa = run.fogA || (run.fogA = new Float32Array(n)), init = !run.fogInit; run.fogInit = 1;
    const x0 = Math.max(0, Math.floor(ox / T) - 1), y0 = Math.max(0, Math.floor(oy / T) - 1), x1 = Math.min(C2 - 1, Math.floor((ox + VW) / T) + 1), y1 = Math.min(Rw - 1, Math.floor((oy + VH) / T) + 1);
    if (init) fa.fill(1);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const i = y * C2 + x, tg = run.vis[i] ? 0 : run.seen[i] ? FOGSEEN : 1; fa[i] = init ? tg : fa[i] + (tg - fa[i]) * 0.16; }
    if (!fogStyles) fogStyles = Array.from({ length: 33 }, (_, k) => 'rgba(' + FOGC[0] + ',' + FOGC[1] + ',' + FOGC[2] + ',' + (k / 32).toFixed(3) + ')');
    const BS = 4, g = (x, y) => (x < 0 || y < 0 || x >= C2 || y >= Rw) ? 1 : fa[y * C2 + x];
    for (let by = 0; by < Math.ceil(VH / BS); by++) for (let bx = 0; bx < Math.ceil(VW / BS); bx++) {
      const wx = ox + bx * BS + BS / 2, wy = oy + by * BS + BS / 2, u = wx / T - 0.5, v = wy / T - 0.5, tx = Math.floor(u), ty = Math.floor(v), fx = u - tx, fy = v - ty;
      const a = (g(tx, ty) * (1 - fx) + g(tx + 1, ty) * fx) * (1 - fy) + (g(tx, ty + 1) * (1 - fx) + g(tx + 1, ty + 1) * fx) * fy; if (a < 0.03) continue;
      ctx.fillStyle = fogStyles[Math.min(32, Math.round(a * 32))]; ctx.fillRect(bx * BS, by * BS, BS, BS);
    }
  }
  const MMC = { floor: [66, 60, 78], wall: [176, 166, 190], toxic: [62, 138, 66], block: [104, 92, 110], pad: [90, 230, 230], chamber: [92, 74, 104] };
  /** the explored part of the map as pixels (2 px per tile), rebuilt only when something new has been seen */
  function miniLayer(run) {
    const w = run.world, C2 = w.cols, Rw = w.rows; let m = run.mm; if (m && m.ver === run.seenVer) return m;
    let a = C2, b = Rw, c = -1, d = -1; for (let y = 0; y < Rw; y++) for (let x = 0; x < C2; x++) if (run.seen[y * C2 + x]) { if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > d) d = y; }
    a = Math.max(0, a - 1); b = Math.max(0, b - 1); c = Math.min(C2 - 1, c + 1); d = Math.min(Rw - 1, d + 1); const tw = c - a + 1, th = d - b + 1, S = 2, PW = tw * S, PH = th * S, data = new Uint8ClampedArray(PW * PH * 4);
    const chamber = new Set(); w.rooms.forEach(r => (r.chambers || []).forEach(q => q.cells.forEach(([x, y]) => chamber.add(y * C2 + x))));
    for (let y = b; y <= d; y++) for (let x = a; x <= c; x++) { const i = y * C2 + x; if (!run.seen[i]) continue; const k = w.tile[i]; let col;
      if (k === 1) { let near = false; for (let j = -1; j <= 1 && !near; j++) for (let q = -1; q <= 1; q++) { const X2 = x + q, Y2 = y + j; if (X2 >= 0 && Y2 >= 0 && X2 < C2 && Y2 < Rw && w.tile[Y2 * C2 + X2] !== 1 && run.seen[Y2 * C2 + X2]) { near = true; break; } } if (!near) continue; col = MMC.wall; }
      else col = k === 3 ? MMC.toxic : k === 2 ? MMC.block : k === 4 ? MMC.pad : chamber.has(i) ? MMC.chamber : MMC.floor;
      for (let v = 0; v < S; v++) for (let u = 0; u < S; u++) { const o = ((y - b) * S + v) * PW * 4 + ((x - a) * S + u) * 4, sh = (u + v) % 2 && k !== 1 ? 0.92 : 1; data[o] = col[0] * sh; data[o + 1] = col[1] * sh; data[o + 2] = col[2] * sh; data[o + 3] = 255; } }
    let img; if (typeof ImageData !== 'undefined' && typeof document !== 'undefined' && !(ART.im && ART.im.data)) { const cv = document.createElement('canvas'); cv.width = PW; cv.height = PH; cv.getContext('2d').putImageData(new ImageData(data, PW, PH), 0, 0); img = cv; } else img = { data, width: PW, height: PH };
    return run.mm = { ver: run.seenVer, img, a, b, tw, th, S, PW, PH };
  }
  /** top-right panel: sector / time / room type, then the explored map: floors, outlined walls, remembered resource nodes, the pad once seen, a pulsing marker for the robot */
  function drawMini(ctx, run, t, ord, typ) {
    const m = miniLayer(run), w = run.world, r = run.robot, pw = 122, ph = 88, px = W - pw - 3, py = 3;
    const mapW = pw - 24, mapH = ph - 38, S = Math.min(m.S, mapW / m.tw, mapH / m.th);
    const drawW = m.tw * S, drawH = m.th * S, mx = px + Math.round((pw - drawW) / 2), my = py + 28 + Math.round((mapH - drawH) / 2);
    box(ctx, px, py, pw, ph); R.text(ctx, X.levels[w.level].name, px + 11, py + 9, C.warn, { shadow: false }); R.text(ctx, mm(run.frame / 60), px + pw - 11, py + 9, C.txt, { align: 'right', shadow: false }); R.text(ctx, typ, px + 11, py + 19, C.dim, { shadow: false });
    rect(ctx, '#0a0b10', mx - 1, my - 1, drawW + 2, drawH + 2);
    ctx.save(); ctx.beginPath(); ctx.rect(mx, my, drawW, drawH); ctx.clip(); ctx.imageSmoothingEnabled = false;
    ctx.drawImage(m.img, 0, 0, m.PW, m.PH, mx, my, drawW, drawH);
    const at = (tx, ty) => [mx + (tx - m.a) * S, my + (ty - m.b) * S];
    run.nodes.forEach(n => { const tx = Math.floor(n.x / T), ty = Math.floor(n.y / T); if (!run.seen[ty * w.cols + tx] || n.depleted) return; const q = at(tx, ty); rect(ctx, X.resources[n.kind].col, q[0], q[1], S, S); });
    const pt = Math.floor(w.pad.x / T), pty = Math.floor(w.pad.y / T); if (run.seen[pty * w.cols + pt]) { const q = at(pt, pty), on = (t >> 4) % 2; rect(ctx, on ? '#ffffff' : '#5ae6e6', q[0] - 1, q[1] - 1, S + 2, S + 2); }
    { const b = run.boss; if (b && !b.dead && run.seen[Math.floor(b.hy / T) * w.cols + Math.floor(b.hx / T)]) { const q = at(Math.floor(b.x / T), Math.floor(b.y / T)); rect(ctx, (t >> 4) % 2 ? '#ff4a3a' : '#ffb0a0', q[0] - 2, q[1] - 2, S + 4, S + 4); } }
    run.relays.forEach(k => { const tx = Math.floor(k.x / T), ty = Math.floor(k.y / T); if (!run.seen[ty * w.cols + tx]) return; const q = at(tx, ty); rect(ctx, k.on ? '#6fd08c' : '#ff8a3a', q[0] - 1, q[1] - 1, S + 2, S + 2); });
    { const e = run.elite; if (e && !run.code && !e.dead && run.vis[Math.floor(e.y / T) * w.cols + Math.floor(e.x / T)]) { const q = at(Math.floor(e.x / T), Math.floor(e.y / T)); rect(ctx, '#ffd040', q[0] - 1, q[1] - 1, S + 2, S + 2); } }
    const q = at(Math.floor(r.x / T), Math.floor(r.y / T)), pulse = (t >> 3) % 2; rect(ctx, 'rgba(90,230,230,' + (pulse ? 0.9 : 0.4) + ')', q[0] - 2, q[1] - 2, S + 4, S + 4); rect(ctx, '#ffffff', q[0], q[1], S, S);
    ctx.restore();
  }
  /** practice run: a bouncing arrow over whatever the current lesson is about (nearest pod, the hunter, the pad) */
  function lessonArrow(ctx, run, ox, oy, t) {
    const r = run.robot, used = run.cargoUsed(), near = a => a.slice().sort((p, q) => Math.hypot(p.x - r.x, p.y - r.y) - Math.hypot(q.x - r.x, q.y - r.y))[0];
    if (used === 0 && Math.hypot(r.x - run.world.spawn.x, r.y - run.world.spawn.y) <= 28) return;
    const o = used === 0 ? near(run.nodes.filter(n => !n.depleted)) : run.scav && !run.scav.dead ? run.scav : run.amb && run.amb.st === 'slow' ? run.amb.h : near(run.nodes.filter(n => !n.depleted)) || run.world.pad;
    if (!o) return;
    const x = Math.max(12, Math.min(W - 12, Math.round((o.x - ox) * ZOOM))), y = Math.max(40, Math.min(H - 40, Math.round((o.y - oy) * ZOOM) - 38 - Math.round(Math.sin(t * 0.14) * 3)));
    for (let i = 0; i < 7; i++) { rect(ctx, '#0a0608', x - 7 + i, y + i, 14 - i * 2 + 1, 2); } for (let i = 0; i < 6; i++) rect(ctx, '#ffd040', x - 5 + i, y + i, 11 - i * 2, 1);
  }
  /** guidance to the extraction pad when it is off screen: a small panel at the screen edge with a pad icon, a chevron pointing the way and the distance (hidden when the pad is in view) */
  function padChip(ctx, run, ox, oy) {
    if (G.noPadChip) return;
    const p = run.world.pad; if (!run.seen[Math.floor(p.y / T) * run.world.cols + Math.floor(p.x / T)]) return;   // the pad is only announced once it has been seen
    const sx = (p.x - ox) * ZOOM, sy = (p.y - oy) * ZOOM; if (sx > 20 && sx < W - 20 && sy > 20 && sy < H - 20) return;
    const a = Math.atan2(p.y - run.robot.y, p.x - run.robot.x), d = Math.round(run.padDistance() / T), label = 'EXTRACT ' + d + ' M', cw = R.textW(label) + 56, ch = 24;
    let cx = W / 2 + Math.cos(a) * (W / 2 - cw / 2 - 8) * 1.6, cy = H / 2 + Math.sin(a) * (H / 2 - 30) * 1.6; cx = Math.max(cw / 2 + 6, Math.min(W - cw / 2 - 6, cx)); cy = Math.max(86, Math.min(H - 36, cy)); if (cx + cw / 2 > W - 100 && cy < 94) cy = 94;
    const x = Math.round(cx - cw / 2), y = Math.round(cy - ch / 2); box(ctx, x, y, cw, ch);
    // pad icon (a lit ring) and a chevron rotated toward the pad
    ctx.strokeStyle = '#5ae0e0'; ctx.strokeRect(x + 12.5, y + 8.5, 7, 7); rect(ctx, '#5ae0e0', x + 15, y + 11, 2, 2);
    const ax = x + cw - 15, ay = y + ch / 2; ctx.fillStyle = '#ffd040'; ctx.beginPath(); ctx.moveTo(ax + Math.cos(a) * 5, ay + Math.sin(a) * 5); ctx.lineTo(ax + Math.cos(a + 2.4) * 4.5, ay + Math.sin(a + 2.4) * 4.5); ctx.lineTo(ax + Math.cos(a - 2.4) * 4.5, ay + Math.sin(a - 2.4) * 4.5); ctx.fill();
    R.text(ctx, label, x + 26, y + 9, C.warn, { shadow: false });
  }

  // ------------------------------------------------------------------ the HUD
  G.drawExpHud = function (ctx) {
    const run = this.exp, r = run.robot, S = run.S, t = this.t, used = run.cargoUsed(), cdf = Math.max(0, Math.min(1, 1 - r.pulseCd / S.pulseCooldown)), rm = run.roomAt(r.x, r.y);
    /* no panel may hide the floor being walked: while the drone (or a creature in view) is under one, that panel turns nearly clear */
    const bodies = [r].concat(run.enemies.filter(e => !e.dead && run.vis[Math.floor(e.y / T) * run.world.cols + Math.floor(e.x / T)])), fade = this.expFade || (this.expFade = {});
    const clear = (id, x, y, w, h) => { const under = !run.tutorial && bodies.some(q => { const sx = (q.x - this.expCam.x) * ZOOM, sy = (q.y - this.expCam.y) * ZOOM - 10; return sx > x - 18 && sx < x + w + 18 && sy > y - 18 && sy < y + h + 18; }); fade[id] = (fade[id] == null ? 1 : fade[id]) + ((under ? 0.22 : 1) - (fade[id] == null ? 1 : fade[id])) * 0.2; ctx.globalAlpha = base * fade[id]; };
    const base = ctx.globalAlpha;
    // top-left: hull / battery / cargo (label | bar | value, nothing overlaps)
    clear('stats', 3, 3, 134, 62); box(ctx, 3, 3, 134, 50);
    [['HULL', r.hull / S.hull, C.hull, Math.ceil(r.hull) + ''], ['BATTERY', r.battery / S.battery, r.battery / S.battery < 0.33 && (t >> 3) % 2 ? C.bad : C.bat, Math.ceil(r.battery) + ''], ['CARGO', used / S.cargo, used >= S.cargo ? C.bad : C.cargo, used + '/' + S.cargo]].forEach((q, i) => { const y = 12 + i * 11; R.text(ctx, q[0], 13, y, C.dim, { shadow: false }); bar(ctx, 57, y + 2, 36, 5, q[1], q[2]); R.text(ctx, q[3], 127, y, C.txt, { align: 'right', shadow: false }); });
    if (run.chain && run.chain.floors > 1) R.text(ctx, 'FLOOR ' + run.floor + '/' + run.chain.floors, 70, 56, C.warn, { align: 'center', shadow: true });
    // top-right: sector, time and the minimap (rooms seen so far, the robot, the pad once its room is known)
    const ord = rm ? run.world.depth[rm.id] || 0 : 0, TYPE = { entrance: 'ENTRANCE', resource: 'RESOURCE BAY', standard: 'CORRIDOR', hazard: 'HAZARD ZONE', hostile: 'HOSTILE ZONE', extraction: 'EXTRACTION', boss: 'THE LAIR' };
    clear('map', W - 125, 3, 122, 88); drawMini(ctx, run, t, ord, rm ? TYPE[rm.type] || '' : '');
    // bottom-left: what the robot has collected (temporary cargo, banked on extraction): one thin strip of icons and counts; the names are in the cargo bay
    const cut = k => Math.floor((run.trophy[X.resources[k].lab] || 0) * keptShare(run.world.level));      // boss cuts ride on the hull, not in the bay: they still count here
    const mix = Object.keys(X.levels[run.world.level].mix), kinds = mix.concat(Object.keys(X.resources).filter(k => !mix.includes(k) && cut(k))), ph = 17, cw = kinds.length * 31 + 7; clear('cargo', 3, H - 20, cw, ph);
    rect(ctx, 'rgba(14,9,8,0.82)', 3, H - 20, cw, ph); rect(ctx, '#8a6232', 3, H - 20, cw, 1); rect(ctx, '#4a321c', 3, H - 4, cw, 1);
    kinds.forEach((k, i) => { const x = 7 + i * 31; item(ctx, 'hud', k, x, H - 17, 11); const n = run.cargo[k] + cut(k); R.text(ctx, '' + n, x + 14, H - 15, n ? C.warn : C.dim, { shadow: false }); });
    // bottom-right: pulse status
    clear('pulse', W - 87, H - 20, 84, 17);
    if (S.lures) R.text(ctx, 'DECOY [' + key('feed') + '] x' + run.lures + (run.decoy ? ' ACTIVE' : ''), W - 7, H - 31, run.lures || run.decoy ? C.pulse : C.dim, { align: 'right', outline: true });
    rect(ctx, 'rgba(14,9,8,0.82)', W - 87, H - 20, 84, 17); rect(ctx, '#8a6232', W - 87, H - 20, 84, 1); rect(ctx, '#4a321c', W - 87, H - 4, 84, 1);
    R.text(ctx, 'PULSE', W - 82, H - 15, cdf >= 1 ? C.pulse : C.dim, { shadow: false }); bar(ctx, W - 45, H - 13, 37, 4, cdf, cdf >= 1 ? C.pulse : '#3a7a7a');
    ctx.globalAlpha = base;
    { const hb = Object.keys(run.trophy); if (hb.length) { const f = keptShare(run.world.level), s = 'BOSS HAUL: ' + (hb.map(k => [Math.floor(run.trophy[k] * f), k]).filter(q => q[0]).map(q => q[0] + ' ' + B.MATERIALS[q[1]].short).join('  ') || '-'); R.text(ctx, s, 8, H - ph - 13, C.warn, { outline: true }); } }
    // the boss: name and the plates it still wears, while it is awake
    { const b = run.boss; if (b && !b.dead && b.state !== 'sleep') { const w = 146, x = Math.round(W / 2 - w / 2) - 12; box(ctx, x, 3, w, 36); R.text(ctx, b.def.name, x + w / 2, 11, '#bfe4f8', { align: 'center', shadow: false }); for (let i = 0; i < b.def.plates; i++) bar(ctx, x + 14 + i * 38, 25, 34, 4, i < b.plates ? 1 : 0, b.key === 'frostback' ? '#5ad0e8' : '#b8d4e0'); } }
    // what still stands between the drone and the boss
    { const k = run.lock, b = run.boss; let s = ''; if (k && !k.open) s = 'LAIR SEALED:' + (k.relays ? ' RELAYS ' + run.relaysAll() + '/' + k.relays : '') + (k.elite && !run.code ? (k.relays ? ',' : '') + ' TAKE THE CODE FROM THE MARKED HUNTER' : ''); else if (!k && run.relays.length && run.relays.some(q => !q.on)) s = 'START THIS FLOOR\'S RELAY TO OPEN THE LIFT';
      else if (b && !b.dead && !run.saw) s = 'BUY IT IN THE LAB: TERMINAL, MODULES';
      if (run.alarm) s = 'ALARM: GET TO THE PAD'; if (this.expGoal !== s) { this.expGoal = s; this.expGoalAt = t; } const show = run.alarm ? 1 : Math.max(0, Math.min(1, (360 - (t - this.expGoalAt)) / 60));      // the objective is announced for six seconds when it changes, then leaves the floor clear
      if (!run.saw && !run.tutorial && !run.alarm && run.boss && !run.boss.dead && run.frame < 360) { ctx.globalAlpha = base * Math.min(1, (360 - run.frame) / 60); R.text(ctx, 'NO BONE SAW: THE BOSS CANNOT BE BEATEN', 8, 83, C.bad, { outline: true }); ctx.globalAlpha = base; }      // only on the lair's floor, for six seconds
      if (s && show > 0) { ctx.globalAlpha = base * show; R.text(ctx, s, 8, 72, run.alarm ? C.bad : C.warn, { outline: true }); ctx.globalAlpha = base; } }
    // the first expedition: one instruction at a time, read from what has happened in this run
    if (run.tutorial) { const moved = Math.hypot(r.x - run.world.spawn.x, r.y - run.world.spawn.y) > 28 || used > 0, T2 = B.Tutorial;
      const s = !moved ? ['DRIVE THE DRONE', B.Pad && B.Pad.active ? 'Use the stick or the d-pad.' : 'Use ' + key('jump') + ' ' + key('left') + ' ' + key('crouch') + ' ' + key('right') + '.'] : used === 0 ? ['HARVEST A POD', 'Stand next to it and hold ' + key('evolve') + '.'] : run.scav && !run.scav.dead ? ['CATCH THE SMALL ONE', 'It runs. Get close, press ' + key('block') + ' to stun it, then hold ' + key('evolve') + '.'] : run.amb && run.amb.st === 'slow' ? ['DANGER!', 'PRESS ' + key('block') + ' NOW!'] : ['EXTRACT', 'Harvest the rest, then hold ' + key('evolve') + ' on the pad.'];
      const w = 214, x = 140, ls = B.UI.wrapLines(s[1], w - 26); this.tutH = 27 + ls.length * 10; box(ctx, x, 3, w, this.tutH); R.text(ctx, s[0], x + w / 2, 11, C.ok, { align: 'center', shadow: false }); ls.forEach((l, i) => R.text(ctx, l, x + w / 2, 23 + i * 10, C.txt, { align: 'center', shadow: false })); }
    if (run.tutorial) {      // the ambush: a red flash when it appears, then the world nearly stops and the key is called out
      if (this.scareT > 0) { ctx.fillStyle = 'rgba(210,24,12,' + (0.38 * this.scareT / 40).toFixed(2) + ')'; ctx.fillRect(0, 0, W, H); this.scareT--; }
      if (run.slow) { const g2 = ctx.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, 260); g2.addColorStop(0, 'rgba(120,0,0,0)'); g2.addColorStop(1, 'rgba(90,0,0,0.62)'); ctx.fillStyle = g2; ctx.fillRect(0, 0, W, H);
        const lab = 'PRESS [' + key('block') + ']', pw = R.textW(lab) * 2 + 40, px = Math.round(W / 2 - pw / 2), py = 168; box(ctx, px, py, pw, 28); ctx.save(); ctx.scale(2, 2); R.text(ctx, lab, W / 4, (py + 8) / 2, (t >> 3) % 2 ? '#ffe08a' : '#ff6a40', { align: 'center', shadow: false }); ctx.restore(); } }
    // contextual prompt
    const on = run.onPad(), tg = on ? null : run.findTarget(); let line = '', col = C.txt;
    if (on) { line = 'HOLD [' + key('evolve') + '] TO EXTRACT  ' + Math.round(run.extract * 100) + '%'; col = C.ok; }
    else if (tg && tg.type === 'hunter') { line = 'HOLD [' + key('evolve') + '] TO CUT TISSUE'; col = C.warn; }
    else if (tg && tg.type === 'egg') { line = 'HOLD [' + key('evolve') + '] TO CRACK THE EGG (+BATTERY)'; col = C.warn; }
    else if (tg && tg.type === 'node' && tg.ref.cache) { line = 'TRAPPED CACHE: HOLD [' + key('evolve') + '] (LOUD)'; col = C.bad; }
    else if (tg && tg.type === 'boss' && !run.saw) { line = 'YOU NEED A BONE SAW (EXPLORE > MODULES)'; col = C.bad; }
    else if (tg && (tg.type === 'relay' || tg.type === 'cell' || tg.type === 'code')) { line = 'HOLD [' + key('evolve') + '] TO ' + { relay: 'START THE RELAY', cell: 'TAKE THE BATTERY CELL', code: 'TAKE THE DOOR CODE' }[tg.type]; col = C.warn; }
    else if (tg && tg.type === 'boss') { const got = cutGain(run, run.trophy, tg.ref.def.plate); line = 'HOLD [' + key('evolve') + '] TO CUT' + (got ? ' (' + got + ')' : ''); col = C.warn; }
    else if (tg) { const rs = tg.type === 'node' ? X.resources[tg.ref.kind] : X.resources.biomass; line = run.tutorial ? 'HOLD [' + key('evolve') + '] TO HARVEST ' + (tg.type === 'node' ? rs.name + ' x' + tg.ref.amount : 'SCAVENGER (BIOMASS)') : ''; col = C.warn; if (tg.type === 'node' && run.cargoFree() < rs.weight) { line = 'CARGO FULL: [' + key('evolve') + '] TO SWAP'; col = C.bad; } }
    else if (run.boss && !run.boss.dead && /^(last)?(wind|windup|charge)$/.test(run.boss.state)) { line = 'GET OUT OF ITS WAY'; col = C.bad; }
    else if (r.battery / S.battery < 0.33) { line = 'LOW BATTERY: HEAD FOR THE PAD'; col = (t >> 4) % 2 ? C.bad : C.warn; } else if (r.hull < 30) { line = 'HULL CRITICAL'; col = (t >> 4) % 2 ? C.bad : C.warn; }
    if (line) { const w = R.textW(line) + 32, px = Math.round(W / 2 - w / 2), py = run.tutorial && this.tutH ? this.tutH + 7 : px < 142 || px + w > W - 91 ? H - 48 : H - 28; box(ctx, px, py, w, 25); R.text(ctx, line, W / 2, py + 9, col, { align: 'center', shadow: false }); }
    // short control reminder at the start of the run
    if (this.expHint > 0 && !run.tutorial) { const a = Math.min(1, this.expHint / 40); ctx.globalAlpha = a; const l1 = 'MOVE [' + (B.Pad && B.Pad.active ? 'STICK' : key('jump') + key('left') + key('crouch') + key('right')) + ']   PULSE [' + key('block') + ']', l2 = 'HARVEST [' + key('evolve') + ']   CARGO [' + key('sp2') + ']', w = Math.max(R.textW(l1), R.textW(l2)) + 32, hx = Math.round(W / 2 - w / 2 + 6); box(ctx, hx, 3, w, 38); R.text(ctx, l1, hx + w / 2, 11, C.txt, { align: 'center', shadow: false }); R.text(ctx, l2, hx + w / 2, 23, C.txt, { align: 'center', shadow: false }); ctx.globalAlpha = 1; }
    // pick-up messages
    (this.expMsgs || []).forEach((m, i) => { const y = 100 + i * 11 - Math.min(m.t, 40) * 0.2; ctx.globalAlpha = Math.max(0, Math.min(1, (100 - m.t) / 30)); R.text(ctx, m.text, W / 2, y, m.col, { align: 'center', outline: true }); ctx.globalAlpha = 1; });
    if (run.batLvl && t - run.batAt < 150) { const on = (t >> 3) % 2; ctx.strokeStyle = 'rgba(255,90,40,' + (on ? 0.9 : 0.4) + ')'; ctx.lineWidth = 3; ctx.strokeRect(1.5, 1.5, W - 3, H - 3);
      const s = run.batLvl > 1 ? 'BATTERY CRITICAL' : 'BATTERY LOW'; ctx.save(); ctx.translate(W / 2, 106); ctx.scale(2, 2); R.text(ctx, s, 0, 0, on ? '#ffe08a' : '#ff6a40', { align: 'center', outline: true }); ctx.restore(); }
    if (r.hurt > 30) { rect(ctx, 'rgba(200,30,20,0.22)', 0, 0, W, H); }
  };

  // ------------------------------------------------------------------ the cargo bay: one square per kind carried, and what is being passed up from the floor when the bay is full
  const BAG = { x: 62, y: 28, w: 356, h: 214, slot: 44, n: 4 };
  G.openBag = function (target) {
    const here = target && (target.type === 'node' || target.type === 'creature' || target.type === 'hunter') ? target : null;
    this.expBag = { here, sel: null, focus: 'slot', act: null, hits: [], note: '' }; const list = this.bagSlots(); this.expBag.sel = here ? 'here' : list[0] || null; B.sound('ui');
  };
  G.closeBag = function () { this.expBag = null; this.expHold = true; B.sound('ui'); };
  G.bagSlots = function () { return ITEMS.filter(k => this.exp.cargo[k] > 0); };
  /** what the floor slot holds right now: [kind, amount] or null when it is used up */
  G.bagHere = function () { const h = this.expBag.here; if (!h) return null; if (h.type === 'node') return h.ref.depleted ? null : [h.ref.kind, h.ref.amount]; if (h.type === 'hunter') return h.ref.milked || h.ref.dead ? null : [h.ref.tissue, 1]; return h.ref.dead ? null : ['biomass', X.scavenger.biomass]; };
  G.bagAct = function (act) {
    const bag = this.expBag, run = this.exp; if (!bag) return;
    if (act === 'close') return this.closeBag();
    if (act === 'take') { const h = this.bagHere(); if (!h) return; if (run.cargoFree() < X.resources[h[0]].weight) { bag.note = 'NO ROOM: DROP SOMETHING FIRST'; B.sound('block'); return; } bag.note = ''; run.complete(bag.here); if (!this.bagHere()) { bag.here = null; bag.sel = h[0]; } return; }
    const k = bag.sel; if (!k || k === 'here') return;
    if (run.drop(k, act === 'all' ? 999 : 1)) { bag.note = ''; B.sound('ui'); if (!run.cargo[k]) bag.sel = bag.here ? 'here' : this.bagSlots()[0] || null; }
  };
  G.stepBag = function (inp, arrows, tab) {
    if (inp.pause || inp.pressed.sp2 || inp.pressed.block || tab) return this.closeBag();      // (the pulse button is also "back" here, so a controller can always leave)
    const bag = this.expBag, all = this.bagSlots().concat(bag.here ? ['here'] : []), move = inp.pressed.right || arrows.right ? 1 : inp.pressed.left || arrows.left ? -1 : 0, up = inp.pressed.jump || arrows.up, down = inp.pressed.crouch || arrows.down, go = inp.pressed.evolve || inp.pressed.atk || arrows.ok;
    const btns = this.bagButtons();
    if (bag.focus === 'btn') {      // the row of buttons: left and right choose, up goes back to the squares, the confirm key presses the chosen one
      if (btns.indexOf(bag.act) < 0) bag.act = btns[0];
      if (up) { bag.focus = 'slot'; B.sound('ui'); }
      else if (move) { bag.act = btns[(btns.indexOf(bag.act) + move + btns.length) % btns.length]; B.sound('ui'); }
      else if (go) this.bagAct(bag.act);
      return;
    }
    if (move && all.length) { const i = all.indexOf(bag.sel); bag.sel = all[((i < 0 ? 0 : i + move) + all.length) % all.length]; B.sound('ui'); }
    if (down) { bag.focus = 'btn'; bag.act = btns[0]; B.sound('ui'); return; }      // down from the squares drops onto the buttons: DROP ONE, DROP ALL, CLOSE
    if (go) this.bagAct(bag.sel === 'here' ? 'take' : 'one');
  };
  /** the buttons the open bay shows right now, left to right */
  G.bagButtons = function () { const bag = this.expBag, out = []; if (bag.sel === 'here') { if (this.bagHere()) out.push('take'); } else if (bag.sel) out.push('one', 'all'); out.push('close'); return out; };
  /** a click or tap during the expedition: the buttons of the open bay, or the cargo list that opens it */
  G.expTap = function (x, y) {
    if (!this.exp || this.expOut || this.expIn) return;
    if (this.expLift) return this.liftTap(x, y);
    if (!this.expBag) { if (x < 136 && (y > H - 24 || y < 46)) this.openBag(null); return; }
    const q = this.expBag.hits.find(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h); if (!q) return;
    if (q.slot) { this.expBag.sel = q.slot; this.expBag.focus = 'slot'; this.expBag.note = ''; B.sound('ui'); } else this.bagAct(q.act);
  };
  const wrap = (s, max) => s.split(' ').reduce((a, word) => { const l = a[a.length - 1], j = l ? l + ' ' + word : word; if (R.textW(j) <= max) a[a.length - 1] = j; else a.push(word); return a; }, ['']);
  /** what a resource is for, from the lab's own numbers */
  function purpose(k) {
    const rs = X.resources[k], m = rs.lab, lab = B.LAB, M = (B.MATERIALS || {})[m], out = [rs.use];
    if (lab && lab.growth[m]) { const at = Object.keys(lab.evolve).filter(n => ((B.Lab.evoReq(+n) || lab.evolve[n]).mats || {})[m]).map(n => ['', 'I', 'II', 'III', 'IV', 'V', 'VI'][+n + 1]); out.push('Feeds growth +' + lab.growth[m] + (M ? ', sells for $' + M.price : '') + '.' + (at.length ? ' Needed to reach stage ' + at.join(', ') + '.' : '')); }
    return out.join(' ');
  }
  G.drawBag = function (ctx) {
    const bag = this.expBag, run = this.exp, used = run.cargoUsed(), cap = run.S.cargo, here = this.bagHere(), list = this.bagSlots(), s = BAG.slot, X0 = BAG.x + 18, Y0 = BAG.y + 44;
    bag.hits = []; rect(ctx, 'rgba(4,3,6,0.66)', 0, 0, W, H); box(ctx, BAG.x, BAG.y, BAG.w, BAG.h);
    R.text(ctx, used >= cap || (here && run.cargoFree() < X.resources[here[0]].weight) ? 'CARGO BAY FULL' : 'CARGO BAY', X0, BAG.y + 12, used >= cap ? C.bad : C.warn, { shadow: false });
    R.text(ctx, 'SPACE ' + used + '/' + cap, BAG.x + BAG.w - 18, BAG.y + 12, C.txt, { align: 'right', shadow: false }); bar(ctx, X0, BAG.y + 25, BAG.w - 36, 4, used / cap, used >= cap ? C.bad : C.cargo);
    const square = (x, k, n, id) => { const sel = id && bag.sel === id; rect(ctx, sel ? '#ffe08a' : '#5a4636', x, Y0, s, s); rect(ctx, '#140e12', x + (sel ? 2 : 1), Y0 + (sel ? 2 : 1), s - (sel ? 4 : 2), s - (sel ? 4 : 2)); if (!k) return; item(ctx, 'items', k, x + 6, Y0 + 4, 32); R.text(ctx, 'x' + n, x + s - 4, Y0 + s - 11, C.warn, { align: 'right', outline: true }); bag.hits.push({ x, y: Y0, w: s, h: s, slot: id }); };
    for (let i = 0; i < BAG.n; i++) { const k = list[i]; square(X0 + i * (s + 6), k, k ? run.cargo[k] : 0, k); }
    if (here) { const x = BAG.x + BAG.w - 18 - s; R.text(ctx, 'FOUND HERE', x + s / 2, Y0 - 9, C.ok, { align: 'center', shadow: false }); square(x, here[0], here[1], 'here'); }
    // the explanation of the selected square
    const k = bag.sel === 'here' ? here && here[0] : bag.sel, dy = Y0 + s + 8;
    if (k) { const rs = X.resources[k]; R.text(ctx, rs.name, X0, dy, rs.col, { shadow: false }); R.text(ctx, 'EACH TAKES ' + rs.weight + ' SPACE', BAG.x + BAG.w - 18, dy, C.dim, { align: 'right', shadow: false }); wrap(purpose(k), BAG.w - 36).slice(0, 4).forEach((l, i) => R.text(ctx, l, X0, dy + 13 + i * 10, C.txt, { shadow: false })); }
    else R.text(ctx, 'The bay is empty.', X0, dy, C.dim, { shadow: false });
    if (bag.note) R.text(ctx, bag.note, W / 2, BAG.y + BAG.h - 52, C.bad, { align: 'center', shadow: false });
    const by = BAG.y + BAG.h - 42, btn = (x, w, label, act, on) => { R.panel(ctx, x, by, w, 17, on ? 'sel' : undefined); R.text(ctx, label, x + w / 2, by + 5, on ? '#ffe08a' : '#6a5a48', { align: 'center', shadow: false }); if (on) bag.hits.push({ x, y: by, w, h: 17, act }); if (on && bag.focus === 'btn' && bag.act === act) { ctx.strokeStyle = '#ffe08a'; ctx.strokeRect(x - 1.5, by - 1.5, w + 3, 20); } };
    const carried = !!bag.sel && bag.sel !== 'here';
    if (bag.sel === 'here') btn(X0, 100, 'TAKE IT', 'take', !!here); else { btn(X0, 76, 'DROP ONE', 'one', carried); btn(X0 + 82, 76, 'DROP ALL', 'all', carried); }
    btn(BAG.x + BAG.w - 18 - 76, 76, 'CLOSE', 'close', true);
    R.text(ctx, bag.focus === 'btn' ? '[' + key('left') + '/' + key('right') + '] CHOOSE   [' + key('jump') + '] BACK   [' + key('evolve') + '] PRESS   [' + key('sp2') + '] CLOSE' : '[' + key('left') + '/' + key('right') + '] SELECT   [' + key('crouch') + '] BUTTONS   [' + key('evolve') + '] ' + (bag.sel === 'here' ? 'TAKE' : 'DROP ONE') + '   [' + key('sp2') + '] CLOSE', W / 2, BAG.y + BAG.h - 17, C.dim, { align: 'center', shadow: false });
  };


  // ------------------------------------------------------------------ THE LIFT (multi-floor expeditions)
  /** what the next evolution is still short of, by lab material (the lift's AUTO button sends those first) */
  G.liftNeed = function () {
    const lab = B.Lab, out = {}; if (!lab || !this.S() || !B.LAB) return out; const req = lab.evoReq(lab.stage()); if (!req || !req.mats) return out; const inv = lab.inv();
    Object.keys(req.mats).forEach(m => { const miss = req.mats[m] - (inv[m] || 0); if (miss > 0) out[m] = miss; }); return out;
  };
  G.openLift = function () {
    const run = this.exp, d = this.S(), first = !(d && d.seenLift); if (d) d.seenLift = 1;
    this.expLift = { t: 0, sel: 0, send: {}, note: '', hits: [], done: false, intro: first, can: E.canDescend(run) }; this.expHold = true; B.sound('power');
    this.expLift.sel = this.liftItems().length - 2;      // EXTRACT is the safe default
  };
  G.liftKinds = function () { return ITEMS.filter(k => this.exp.cargo[k] > 0); };
  G.liftItems = function () { return this.liftKinds().concat(['auto', 'extract', 'descend']); };
  G.liftUsed = function () { const L = this.expLift; return Object.keys(L.send).reduce((a, k) => a + L.send[k] * X.resources[k].weight, 0); };
  G.liftAdjust = function (k, dl) {
    const L = this.expLift, run = this.exp, cap = E.transferCap(run), have = run.cargo[k] || 0, cur = L.send[k] || 0, w = X.resources[k].weight;
    if (dl > 0) { if (cur >= have) { L.note = 'NO MORE ' + X.resources[k].short + ' IN THE BAY'; B.sound('block'); return; } if (this.liftUsed() + w > cap) { L.note = 'THE PACKAGE IS FULL (' + cap + ' SPACE)'; B.sound('block'); return; } L.send[k] = cur + 1; }
    else if (cur > 0) L.send[k] = cur - 1; else return;
    if (!L.send[k]) delete L.send[k]; L.note = ''; B.sound('ui');
  };
  G.liftAct = function (what) {
    const L = this.expLift, run = this.exp; if (!L || L.done || L.t < 14) return;
    if (what === 'auto') { L.send = E.autoSelect(run, this.liftNeed()); L.note = Object.keys(L.send).length ? '' : 'NOTHING TO SEND'; B.sound('ui'); return; }
    if (what === 'extract') { L.done = true; this.expLift = null; this.expOut = { t: 0 }; B.sound('power'); return; }
    if (what === 'descend') {
      if (!L.can) { L.note = this.exp.bossDown ? 'CARRY THE CORE HOME FIRST: EXTRACT' : this.exp.relays.some(q => !q.on) ? 'START THE RELAY ON THIS FLOOR TO FREE THE LIFT' : 'THE LIFT CANNOT GO DEEPER'; B.sound('block'); return; }
      L.done = true; const d = this.S(), sent = E.transfer(d, run, L.send); if (!sent) { L.done = false; L.note = 'THE PACKAGE IS TOO HEAVY'; B.sound('block'); return; }
      const opts = E.descend(run); if (!opts) { L.done = false; return; }
      if (d && B.Save) B.Save.save(); B.sound(sent.length ? 'extract' : 'door'); this.expLift = null;
      this.startExpedition({ level: run.world.level, seed: opts.seed, floor: opts.floor, chain: opts.chain, carry: opts.carry, intro: true, short: true });
    }
  };
  G.stepLift = function (inp, arrows) {
    const L = this.expLift; L.t++; if (!inp.evolve) this.expHold = false; if (L.t < 14) return;
    const ok = arrows.ok || (inp.pressed.evolve && !this.expHold) || inp.pressed.atk;
    if (L.intro) { if (ok) { L.intro = false; B.sound('ui'); } return; }
    const items = this.liftItems(), cur = items[L.sel], slot = cur !== 'auto' && cur !== 'extract' && cur !== 'descend', up = arrows.up || inp.pressed.jump, dn = arrows.down || inp.pressed.crouch, lf = arrows.left || inp.pressed.left, rt = arrows.right || inp.pressed.right;
    if (lf || rt) { L.sel = (L.sel + (rt ? 1 : -1) + items.length) % items.length; B.sound('ui'); return; }
    if (up || dn) { if (slot) this.liftAdjust(cur, up ? 1 : -1); else { L.sel = up ? 0 : items.length - 2; B.sound('ui'); } return; }
    if (ok) { if (slot) this.liftAdjust(cur, 1); else this.liftAct(cur); }
  };
  G.liftTap = function (x, y) { const L = this.expLift; if (!L || L.t < 14) return; if (L.intro) { L.intro = false; B.sound('ui'); return; } const q = L.hits.find(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h); if (!q) return; const items = this.liftItems(); if (q.sel != null) L.sel = Math.max(0, items.indexOf(q.sel)); if (q.act) this.liftAct(q.act); else if (q.adj) this.liftAdjust(q.k, q.adj); };
  G.drawLift = function (ctx) {
    const L = this.expLift, run = this.exp, c = run.chain, F = X.descent, lv = run.world.level, items = this.liftItems(), cap = E.transferCap(run), used = this.liftUsed(), kinds = this.liftKinds(), S = run.S, r = run.robot;
    const bw = 436, bx = (W - bw) >> 1, by = 2, bh = 266; L.hits = [];
    rect(ctx, 'rgba(4,3,6,0.78)', 0, 0, W, H); box(ctx, bx, by, bw, bh); const x0 = bx + 20, x1 = bx + bw - 20, sw = x1 - x0;
    R.text(ctx, 'EXTRACTION LIFT', W / 2, by + 10, '#f5b53a', { align: 'center' }); R.text(ctx, 'FLOOR ' + c.floor + ' OF ' + c.floors + '  -  ' + F.names[lv][c.floor - 1], W / 2, by + 22, C.dim, { align: 'center', shadow: false });
    // the drone and what is already safe
    let y = by + 36; R.text(ctx, 'YOUR DRONE', x0, y, C.warn, { shadow: false }); R.text(ctx, 'ALREADY SAFE IN THE LAB', x0 + 220, y, C.warn, { shadow: false }); y += 14;
    [['HULL', r.hull / S.hull, C.hull, Math.ceil(r.hull) + '/' + S.hull], ['BATTERY', r.battery / S.battery, C.bat, Math.ceil(r.battery) + '/' + S.battery], ['BAY', run.cargoUsed() / S.cargo, C.cargo, run.cargoUsed() + '/' + S.cargo + ' SPACE']].forEach((q, i) => { const yy = y + i * 13; R.text(ctx, q[0], x0, yy, C.dim, { shadow: false }); bar(ctx, x0 + 52, yy + 2, 70, 5, q[1], q[2]); R.text(ctx, q[3], x0 + 130, yy, C.txt, { shadow: false }); });
    const sec = Object.keys(c.secured).filter(k => c.secured[k]); if (!sec.length) R.text(ctx, 'NOTHING YET', x0 + 220, y, '#7a6a58', { shadow: false }); sec.slice(0, 3).forEach((k, i) => { rect(ctx, X.resources[k].col, x0 + 220, y + i * 13 + 1, 6, 6); R.text(ctx, X.resources[k].name + '  x' + c.secured[k], x0 + 232, y + i * 13, C.ok, { shadow: false }); });
    // the package: pick what goes up
    y = by + 96; rect(ctx, '#3a2c28', x0, y - 6, sw, 1); R.text(ctx, 'SEND UP TO THE LAB (NUMBER = HOW MANY)', x0, y, C.warn, { shadow: false }); 
    R.text(ctx, 'PACKAGE ' + used + '/' + cap, x1, y, used >= cap ? C.ok : C.txt, { align: 'right', shadow: false }); bar(ctx, x0, y + 12, sw, 4, used / cap, C.ok);
    const sy = y + 22, sz = 46, gap = 8;
    if (!kinds.length) R.text(ctx, 'THE BAY IS EMPTY. NOTHING TO SEND.', x0, sy + 18, '#7a6a58', { shadow: false });
    kinds.forEach((k, i) => { const x = x0 + i * (sz + gap), sel = items[L.sel] === k, n = L.send[k] || 0, rs = X.resources[k];
      rect(ctx, sel ? '#ffe08a' : n ? '#4f9a62' : '#5a4636', x, sy, sz, sz); rect(ctx, '#140e12', x + (sel ? 2 : 1), sy + (sel ? 2 : 1), sz - (sel ? 4 : 2), sz - (sel ? 4 : 2)); item(ctx, 'items', k, x + 9, sy + 4, 32); R.text(ctx, 'IN BAY ' + run.cargo[k], x + sz / 2, sy + sz - 11, C.dim, { align: 'center', shadow: false });
      const by2 = sy + sz + 3; R.text(ctx, '' + n, x + sz / 2, by2 + 3, n ? C.ok : C.dim, { align: 'center', shadow: false });
      [['-', -1, x], ['+', 1, x + sz - 15]].forEach(([t, dl, bx2]) => { rect(ctx, sel ? '#ffe08a' : '#5a4636', bx2, by2, 15, 13); rect(ctx, '#2a1e1c', bx2 + 1, by2 + 1, 13, 11); R.text(ctx, t, bx2 + 7.5, by2 + 3, sel ? '#ffe08a' : '#a8905a', { align: 'center', shadow: false }); L.hits.push({ x: bx2 - 2, y: by2 - 1, w: 19, h: 16, sel: k, adj: dl, k }); });
      L.hits.push({ x, y: sy, w: sz, h: sz, sel: k }); });
    const aw = 120, ax = x1 - aw, ay = by + 181, aSel = items[L.sel] === 'auto'; rect(ctx, aSel ? '#ffe08a' : '#6a5440', ax, ay, aw, 16); rect(ctx, aSel ? '#3a2c20' : '#2a1e1c', ax + 1, ay + 1, aw - 2, 14); R.text(ctx, 'AUTO-FILL', ax + aw / 2, ay + 4, aSel ? '#ffe08a' : '#c8b088', { align: 'center', shadow: false }); L.hits.push({ x: ax, y: ay, w: aw, h: 16, sel: 'auto', act: 'auto' });
    { const k = items[L.sel], inf = X.resources[k]; if (L.note) R.text(ctx, L.note, x0, by + 186, C.bad, { shadow: false }); else if (inf) R.text(ctx, inf.name + ': ' + inf.weight + ' SPACE EACH', x0, by + 186, C.dim, { shadow: false }); else if (items[L.sel] === 'auto') R.text(ctx, 'FILLS THE PACKAGE WITH WHAT THE NEXT EVOLUTION NEEDS', x0, by + 186, C.dim, { shadow: false }); }
    // the decision
    y = by + 202; const bwid = 196, btn = (x, label, what, on, col, cap1, cap2) => { const sel = items[L.sel] === what; R.panel(ctx, x, y, bwid, 22, sel ? 'sel' : undefined); R.text(ctx, label, x + bwid / 2, y + 7, !on ? '#5a4a42' : sel ? '#ffe08a' : col, { align: 'center', shadow: false }); R.text(ctx, cap1, x + bwid / 2, y + 27, C.dim, { align: 'center', shadow: false }); R.text(ctx, cap2, x + bwid / 2, y + 37, C.dim, { align: 'center', shadow: false }); L.hits.push({ x, y, w: bwid, h: 22, sel: what, act: what }); };
    btn(x0, 'EXTRACT TO LAB', 'extract', true, C.ok, 'GO HOME NOW.', 'EVERYTHING IN THE BAY IS KEPT.'); btn(x1 - bwid, 'DESCEND DEEPER', 'descend', L.can, C.bad, 'DANGER ' + F.danger[c.floor + 1] + '  -  REWARDS ' + F.reward[c.floor + 1], 'THE BAY IS LOST IF THE DRONE FALLS.');
    R.text(ctx, '[LEFT/RIGHT] CHOOSE   [UP/DOWN] AMOUNT   ' + (B.Pad ? B.Pad.hint('[ENTER]') : '[ENTER]') + ' CONFIRM', W / 2, by + bh - 14, '#8a7a62', { align: 'center', shadow: false });
    if (L.intro) { rect(ctx, 'rgba(4,3,6,0.88)', 0, 0, W, H); box(ctx, 70, 62, 340, 138); R.text(ctx, 'THE LIFT', W / 2, 76, '#f5b53a', { align: 'center' });
      wrap('The lift can return your cargo to the laboratory, or take your drone deeper. Lower floors contain more valuable materials, but your drone\'s condition carries over. Secure what you need before risking the descent.', 296).forEach((l, i) => R.text(ctx, l, W / 2, 96 + i * 11, C.txt, { align: 'center', shadow: false }));
      R.text(ctx, 'SENT CARGO IS SAFE. EXTRACTING IS ALWAYS AN OPTION.', W / 2, 160, C.ok, { align: 'center', shadow: false }); R.text(ctx, '[' + key('evolve') + ' / ENTER] OK', W / 2, 180, C.dim, { align: 'center', shadow: false }); }
  };
  /** the 1.5 s between two floors: a black cut that opens on the new floor, with the depth card */
  G.drawShaft = function (ctx, o) {
    const t = o.t, a = Math.max(0, 1 - t / 44), card = t < 8 ? t / 8 : t > SHORT - 24 ? Math.max(0, (SHORT - t) / 24) : 1;
    if (a > 0) rect(ctx, 'rgba(6,4,8,' + a.toFixed(3) + ')', 0, 0, W, H);
    if (card > 0) { ctx.globalAlpha = card; R.text(ctx, 'FLOOR ' + o.floor + ' OF ' + o.floors, W / 2, 104, '#f5b53a', { align: 'center' }); R.text(ctx, X.descent.names[o.level][o.floor - 1], W / 2, 120, C.txt, { align: 'center' }); R.text(ctx, 'DANGER ' + X.descent.danger[o.floor] + '  ·  REWARDS ' + X.descent.reward[o.floor], W / 2, 136, C.dim, { align: 'center', shadow: false }); ctx.globalAlpha = 1; }
  };

  // ------------------------------------------------------------------ screens
  /* THE MONITOR: the whole expedition is seen on a lab screen fed by the drone's camera. The still parts (green cast, scan lines, darkened rounded tube edges) are one pre-built overlay;
     on top of it a slow rolling band, a little static, and picture tearing for a moment when the drone is hit. Nothing flashes. */
  let TUBE = null, LAMP = null;
  /** a pre-built RGBA overlay as something drawImage accepts (a canvas in the browser, the raw pixels in the software renderer) */
  function overlay(data, w, h) { if (typeof ImageData !== 'undefined' && typeof document !== 'undefined' && !(ART.im && ART.im.data)) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; cv.getContext('2d').putImageData(new ImageData(data, w, h), 0, 0); return cv; } return { data, width: w, height: h }; }
  const grain = (x, y, sc, s) => { const gx = Math.floor(x / sc), gy = Math.floor(y / sc), fx = x / sc - gx, fy = y / sc - gy, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), a = hash(gx, gy, s), b = hash(gx + 1, gy, s), c = hash(gx, gy + 1, s), d = hash(gx + 1, gy + 1, s); return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy; };
  /* the glass itself: scan lines, a dark tube edge, and a screen nobody wipes - muddy smears, dust, scratches and a few dried spatters, all heavier toward the edges so the middle stays readable */
  function buildTube() {
    const data = new Uint8ClampedArray(W * H * 4), mix = (x, y, r, g, b, a) => { if (x < 0 || y < 0 || x >= W || y >= H || a <= 0) return; const i = (y * W + x) * 4, b0 = data[i + 3] / 255, out = a + b0 * (1 - a); data[i] = (r * a + data[i] * b0 * (1 - a)) / out; data[i + 1] = (g * a + data[i + 1] * b0 * (1 - a)) / out; data[i + 2] = (b * a + data[i + 2] * b0 * (1 - a)) / out; data[i + 3] = Math.round(255 * out); };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const nx = x / (W - 1) * 2 - 1, ny = y / (H - 1) * 2 - 1, edge = nx * nx * nx * nx + ny * ny * ny * ny, side = Math.min(1, Math.max(0, edge - 0.15));
      mix(x, y, 120, 128, 50, 0.05);                                                                          // sick yellow-green cast
      const smear = grain(x, y, 38, 71) * 0.65 + grain(x * 2, y, 11, 72) * 0.35; if (smear > 0.52) mix(x, y, 58, 44, 20, (smear - 0.52) * (0.2 + side * 0.9));
      const g = hash(x, y, 73); if (g < 0.013) mix(x, y, 15, 12, 6, 0.28 + side * 0.4); else if (g > 0.996) mix(x, y, 200, 200, 160, 0.3);
      if (y % 2) mix(x, y, 0, 0, 0, 0.18);
      mix(x, y, 4, 5, 2, Math.max(0, Math.min(0.82, (edge - 0.5) * 0.46)));
      const cx = Math.max(0, 9 - Math.min(x, W - 1 - x)), cy = Math.max(0, 9 - Math.min(y, H - 1 - y)); if (Math.hypot(cx, cy) > 9 || Math.min(x, W - 1 - x, y, H - 1 - y) < 2) mix(x, y, 0, 0, 0, 1);
    }
    for (let n = 0; n < 9; n++) { let x = hash(n, 1, 81) * W, y = hash(n, 2, 81) * H; const an = hash(n, 3, 81) * 6.283, len = 14 + hash(n, 4, 81) * 52; for (let d = 0; d < len; d++) mix(Math.round(x + Math.cos(an) * d), Math.round(y + Math.sin(an) * d + Math.sin(d / 9) * 1.5), 205, 210, 180, 0.13 * Math.sin(Math.PI * d / len)); }
    [[163, 258, 9], [466, 158, 8], [304, 7, 5], [9, 132, 7]].forEach(([cx, cy, r], n) => { for (let y = -r * 3; y <= r * 3; y++) for (let x = -r * 3; x <= r * 3; x++) { const d = Math.hypot(x, y) / r + (grain(cx + x, cy + y, 4, 90 + n) - 0.5); if (d < 0.8) mix(cx + x, cy + y, 52, 4, 6, 0.55); else if (d < 2.6 && hash(cx + x, cy + y, 95) < 0.03) mix(cx + x, cy + y, 62, 6, 8, 0.6); } });
    return overlay(data, W, H);
  }
  /* the drone carries the only good light: the further from it, the darker the room (a soft ring, centred on the drone) */
  function buildLamp() {
    const w = W * 2, h = H * 2, data = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const d = Math.hypot(x - W, (y - H) * 1.15), k = Math.max(0, Math.min(1, (d - 55) / 150)), i = (y * w + x) * 4; data[i] = 3; data[i + 1] = 4; data[i + 2] = 6; data[i + 3] = Math.round(255 * 0.6 * k * k * (3 - 2 * k)); }
    return overlay(data, w, h);
  }
  let layerWorker = null, layerPromise = null;
  G.prepareExpLayers = function () {
    if (LAMP && TUBE) return Promise.resolve();
    if (layerPromise) return layerPromise;
    if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') { LAMP = buildLamp(); TUBE = buildTube(); return Promise.resolve(); }
    layerPromise = new Promise((resolve, reject) => {
      layerWorker = new Worker('src/expedition_layers_worker.js?v=' + (B.VERSION || 1));
      layerWorker.onmessage = e => { LAMP = e.data.lamp; TUBE = e.data.tube; layerWorker.terminate(); layerWorker = null; resolve(); };
      layerWorker.onerror = reject;
      layerWorker.postMessage({});
    });
    return layerPromise;
  };
  G.drawExpLamp = function (ctx) { const r = this.exp.robot, x = Math.round((r.x - this.expCam.x) * ZOOM), y = Math.round((r.y - this.expCam.y) * ZOOM) - 8; ctx.drawImage(LAMP || (LAMP = buildLamp()), 0, 0, W * 2, H * 2, x - W, y - H, W * 2, H * 2); };
  G.drawExpMonitor = function (ctx) {
    const t = this.t, cv = ctx.canvas;
    if (this.expShake > 0 && cv) { const k = cv.width / W; for (let i = 0; i < 4; i++) { const y = Math.floor(hash(t >> 1, i, 3) * (H - 14)), h = 3 + Math.floor(hash(t >> 1, i, 4) * 9), dx = Math.round((hash(t >> 1, i, 5) - 0.5) * Math.min(14, this.expShake * 2)); ctx.drawImage(cv, 0, y * k, cv.width, h * k, dx, y, W, h); } }
    ctx.drawImage(TUBE || (TUBE = buildTube()), 0, 0, W, H, 0, 0, W, H);
    const band = (t * 0.6) % (H + 60) - 30; for (let i = 0; i < 3; i++) { ctx.fillStyle = 'rgba(200,210,130,0.02)'; ctx.fillRect(0, Math.round(band) + i * 4, W, 24 - i * 8); }
    for (let i = 0; i < (this.expShake > 0 ? 160 : 70); i++) { ctx.fillStyle = i % 3 ? 'rgba(225,225,185,0.18)' : 'rgba(0,0,0,0.4)'; ctx.fillRect(Math.floor(hash(t, i, 1) * W), Math.floor(hash(t, i, 2) * H), i % 7 ? 1 : 3, 1); }
  };
  G.drawExpedition = function (ctx) {
    const o = this.expIn;
    if (o && o.waiting) { if (this.expHoldFrame) ctx.drawImage(this.expHoldFrame, 0, 0, W, H); else { ctx.fillStyle = '#080609'; ctx.fillRect(0, 0, W, H); } if (o.short) this.drawShaft(ctx, { t: 12, floor: o.floor, floors: o.floors, level: o.level }); if (o.error || B.ExpIntro.failed()) { ctx.fillStyle = 'rgba(0,0,0,0.85)'; ctx.fillRect(48, 102, W - 96, 56); R.text(ctx, 'EXPEDITION ART COULD NOT LOAD', W / 2, 119, '#ff8a6a', { align: 'center' }); R.text(ctx, 'RELOAD TO TRY AGAIN', W / 2, 136, '#e8dcc0', { align: 'center' }); } return; }
    if (!o && this.expBoss) { this.drawExpWorld(ctx); this.drawExpMonitor(ctx); this.drawBossCard(ctx); return; }
    if (!o) { this.drawExpWorld(ctx); this.drawExpLamp(ctx); this.drawExpHud(ctx); this.drawExpMonitor(ctx); if (this.expBag) this.drawBag(ctx); if (this.expLift) this.drawLift(ctx); return; }
    if (o.short) { this.drawExpWorld(ctx); this.drawExpLamp(ctx); this.drawExpHud(ctx); this.drawExpMonitor(ctx); this.drawShaft(ctx, o); return; }
    const m = RB.m, tier = RB.tier, sheet = m && RB.ok ? { im: RB.im, w: m.w, h: m.h, ax: m.ax, ay: m.ay, lights: (c, x, y, dir) => { c.save(); c.scale(ZOOM, ZOOM); F.lights(c, m.tiers[tier - 1].views[dir], x / ZOOM, y / ZOOM, this.t, { tier }); c.restore(); } } : null;
    B.ExpIntro.draw(ctx, Object.assign({ sheet, skipKey: '[' + key('evolve') + ']' }, o), () => { this.drawExpWorld(ctx); this.drawExpLamp(ctx); });
    const hud = Math.max(0, Math.min(1, (o.t - B.ExpIntro.LAND) / (B.ExpIntro.LEN - B.ExpIntro.LAND))); if (hud > 0) { ctx.save(); ctx.globalAlpha = hud; this.drawExpHud(ctx); this.drawExpMonitor(ctx); ctx.restore(); }
  };
  /** the result screen: what was banked into the laboratory, or what was lost */
  G.drawExpSum = function (ctx) {
    this.dnaRect = null; const u = this.sum, res = u.res, t = u.t, a = Math.min(1, t / 12); ctx.fillStyle = '#0a0608'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#12100e'; for (let y = 0; y < H; y += 6) ctx.fillRect(0, y, W, 1);
    ctx.globalAlpha = a; const w = 270, x = (W - w) >> 1, rows = Math.max(1, res.rows.length), extra = res.ok ? Object.keys(res.trophy || {}).length * 12 + (res.first ? 24 : 0) + (res.contract ? 12 : 0) + (res.adapt && res.adapt.length ? 12 : 0) + (res.pkg ? 12 : 0) + (res.overflow && res.overflow.units ? 12 : 0) : 0, h = 148 + (res.ok ? rows * 12 : 14) + extra + ((res.secured || []).length ? 12 + res.secured.length * 12 : 0) + (this.sum && this.sum.floors > 1 ? 11 : 0), y = Math.max(2, Math.min(18, (H - h) >> 1)); box(ctx, x, y, w, h);
    const why = { hull: 'HULL INTEGRITY LOST', battery: 'BATTERY EMPTY', abandoned: 'EXPEDITION ABANDONED' }[res.reason];
    R.text(ctx, res.ok ? 'EXTRACTION COMPLETE' : 'EXPEDITION FAILED', W / 2, y + 13, res.ok ? '#f5b53a' : C.bad, { align: 'center' }); let cy = y + 32;
    if (res.ok) {
      R.text(ctx, 'BANKED INTO THE LABORATORY', x + 16, cy, C.dim, { shadow: false }); cy += 12;
      if (!res.rows.length && !res.bossDown && !Object.keys(res.trophy || {}).length) { R.text(ctx, 'NOTHING WAS COLLECTED', x + 20, cy, '#7a6a58', { shadow: false }); cy += 12; }
      res.rows.forEach(q => { const n = Math.min(q.n, Math.floor(t / 4)), lab = q.lab === 'scrap' ? 'SCRAP (DRONE BAY)' : B.MATERIALS[q.lab].short; rect(ctx, q.col, x + 18, cy + 1, 6, 6); R.text(ctx, q.name, x + 28, cy, C.txt, { shadow: false }); R.text(ctx, 'x' + n + '  >  ' + lab, x + w - 16, cy, '#e8dcc0', { align: 'right', shadow: false }); cy += 12; });
      Object.keys(res.trophy || {}).forEach(k => { rect(ctx, B.MATERIALS[k].col, x + 18, cy + 1, 6, 6); R.text(ctx, 'BOSS HAUL', x + 28, cy, '#bfe4f8', { shadow: false }); R.text(ctx, 'x' + res.trophy[k] + '  >  ' + B.MATERIALS[k].short, x + w - 16, cy, '#e8dcc0', { align: 'right', shadow: false }); cy += 12; });
      if (res.contract) { R.text(ctx, 'ORDER FILLED: CLAIM $' + res.contract.bonus + ' AT THE TERMINAL', W / 2, cy, C.warn, { align: 'center', shadow: false }); cy += 12; }
      if (res.overflow && res.overflow.units) { R.text(ctx, 'STORAGE FULL: EXTRA SOLD +$' + res.overflow.money, W / 2, cy, C.warn, { align: 'center', shadow: false }); cy += 12; }
      if (res.pkg) { R.text(ctx, 'LAB CARE PACKAGE: +$60 AND SUPPLIES', W / 2, cy, C.warn, { align: 'center', shadow: false }); cy += 12; }
      if (res.adapt && res.adapt.length) { R.text(ctx, (B.UI && B.UI.fitText ? B.UI.fitText.bind(B.UI) : (t => t))('DNA: ' + res.adapt.map(q => q.name + ' +' + q.gain + (q.ready ? ' READY' : '')).join('  '), w - 36), W / 2, cy, C.ok, { align: 'center', shadow: false }); this.dnaRect = { x: x + 10, y: cy - 2, w: w - 20, h: 11 }; cy += 12; if (B.Tutorial && B.Tutorial.active(this.S())) { R.text(ctx, 'DNA = GENE PROGRESS FROM THE TISSUE YOU BANK', W / 2, cy, C.dim, { align: 'center', shadow: false }); cy += 12; } } else this.dnaRect = null;
      if (res.first) { R.text(ctx, 'FIRST KILL: ' + Object.keys(res.first).map(k => k === 'money' ? '$' + res.first[k] : res.first[k] + ' ' + B.MATERIALS[k].short).join(' + '), W / 2, cy, C.ok, { align: 'center', shadow: false }); cy += 12; R.text(ctx, X.levels[this.sum.level + 1] ? 'KEYCARD FOUND: LEVEL ' + (this.sum.level + 1) + ' (NEEDS ' + X.drones[this.sum.level + 1].name + ')' : "VOSS'S CORE SECURED. THE VAULT IS YOURS.", W / 2, cy, C.ok, { align: 'center', shadow: false }); cy += 12; }
      (res.secured || []).length && (R.text(ctx, 'SENT UP EARLIER (ALREADY IN THE LAB)', x + 16, cy, C.dim, { shadow: false }), cy += 12, res.secured.forEach(q => { rect(ctx, q.col, x + 18, cy + 1, 6, 6); R.text(ctx, q.name, x + 28, cy, C.txt, { shadow: false }); R.text(ctx, 'x' + q.n, x + w - 16, cy, C.ok, { align: 'right', shadow: false }); cy += 12; }));
    } else {
      R.text(ctx, why || 'SIGNAL LOST', W / 2, cy, C.warn, { align: 'center', shadow: false }); cy += 12; R.text(ctx, (res.secured || []).length ? 'WHAT WAS IN THE BAY IS LOST.' : 'THE ROBOT WAS RECOVERED. THE CARGO WAS LOST.', W / 2, cy, C.dim, { align: 'center', shadow: false }); cy += 12;
      const lost = Object.keys(res.lost).filter(k => res.lost[k]).map(k => res.lost[k] + ' ' + X.resources[k].short).join('  '); R.text(ctx, lost ? 'LOST: ' + lost : 'NOTHING HAD BEEN COLLECTED', W / 2, cy, '#7a6a58', { align: 'center', shadow: false }); cy += 12;
      if ((res.secured || []).length) { R.text(ctx, 'SAFE IN THE LAB: ' + res.secured.map(q => q.n + ' ' + X.resources[q.kind].short).join('  '), W / 2, cy, C.ok, { align: 'center', shadow: false }); cy += 12; }
    }
    cy += 4; (this.sum && this.sum.floors > 1 ? [["FLOORS REACHED", res.floors + "/" + this.sum.floors]] : []).concat([['TIME', mm(res.time)], ['HULL LEFT', res.hull + '%'], ['BATTERY LEFT', res.battery + '%']]).forEach(q => { R.text(ctx, q[0], x + 16, cy, C.dim, { shadow: false }); R.text(ctx, q[1], x + w - 16, cy, C.txt, { align: 'right', shadow: false }); cy += 11; });
    cy += 8; this.hits = []; const items = this.items(); if (items.length === 1) { R.text(ctx, 'TUTORIAL: THE NEXT LESSON IS IN THE LAB', W / 2, cy, C.warn, { align: 'center', shadow: false }); cy += 14; } items.forEach((s, i) => { const sel = i === this.menuSel; this.hits.push({ x: x + 20, y: cy - 4, w: w - 40, h: 16, i }); if (sel) R.panel(ctx, x + 28, cy - 3, w - 48, 14, 'sel'); R.text(ctx, s, W / 2, cy, sel ? '#ffe08a' : '#a8905a', { align: 'center' }); cy += 16; });
    ctx.globalAlpha = 1; const UI = B.UI; if (this.dnaRect && UI && B.Lab) UI.delayTip(ctx, 'dna', this.dnaRect.x, this.dnaRect.y, this.dnaRect.w, this.dnaRect.h, 'DNA progress: each gene develops from the matching tissue you bank (3 pieces = 1 point, up to 3 per run) and from fighting.', B.Lab.ui.mx, B.Lab.ui.my, 1000);
  };
  /** pause menu drawn over the frozen expedition */
  G.drawExpPause = function (ctx) { this.drawExpedition(ctx); this.drawMenu(ctx, 'PAUSED', this.items(), 150, 86); R.text(ctx, 'CARGO IS LOST IF YOU ABANDON', W / 2, 188, C.dim, { align: 'center', shadow: false }); };
  /** menu actions of the expedition screens (called from Game.menuKey) */
  G.expMenu = function (s) {
    if (s === 'ABANDON EXPEDITION') { this.exp.abandon(); this.state = 'exped'; this.finishExpedition(); return true; }
    if (s === 'ANOTHER EXPEDITION') { this.startExpedition({ level: this.sum.level, intro: true }); return true; }
    if (s === 'RETURN TO THE LAB') { const res = this.sum && this.sum.res; this.toLab(res ? (res.ok ? 'EXPEDITION COMPLETE: CARGO BANKED' : 'EXPEDITION FAILED: CARGO LOST') : null); return true; }
    return false;
  };
})();
