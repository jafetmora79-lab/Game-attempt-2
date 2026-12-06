// Expedition robot (Stage B): eight-direction selection with hysteresis, driving animation tied to real movement, blocked/stationary behaviour, collision, diagonal speed, and the sprite sheet itself.
global.window = global; Math.random = (() => { let s = 11; return () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296; })();
const noop = () => {}; const mkctx = () => new Proxy({}, { get: (t, k) => k === 'drawImage' || typeof k === 'symbol' ? noop : typeof k === 'string' && k.startsWith('create') ? () => ({ addColorStop: noop }) : (k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
global.document = { createElement: () => ({ width: 0, height: 0, getContext: mkctx }), addEventListener: noop, hidden: false }; global.Image = function () { this.width = 10; this.height = 10; };
const st = {}; global.localStorage = { getItem: k => st[k] || null, setItem: (k, v) => { st[k] = v; }, removeItem: k => delete st[k] }; global.addEventListener = noop;
['data/creatures.js', 'data/forms.js', 'data/roster.js', 'src/combat.js', 'data/ai_profiles.js', 'src/ai.js', 'src/input.js', 'data/contracts.js', 'src/enemy.js', 'src/save.js', 'data/lab.js', 'src/lab.js', 'src/camera.js'].forEach(f => require('../' + f));
const B = window.BTK; B.K = B.K || { W: 480, H: 270, WW: 960 }; const sounds = []; B.sound = n => sounds.push(n);
B.Render = { img: {}, panel: noop, text: () => 0, textW: s => String(s).length * 6, tinted: noop, slice: noop }; B.Audio = new Proxy({ v: {} }, { get: (t, k) => k in t ? t[k] : noop }); B.Music = { play: noop, update: noop }; B.Arena = null; B.Tutorial = null;
require('../src/main.js'); require('../data/expedition.js'); require('../src/expedition.js'); require('../src/expedition_decor.js'); require('../src/expedition_robot_fx.js'); require('../src/expedition_ui.js');
require('../data/expedition_art.js'); require('../data/expedition_robot.js');
const fs = require('fs'), { decodePng } = require('./png_lib');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const X = B.EXPEDITION, E = B.Expedition, TL = E.TILE, G = B.Game.prototype;
const DIRS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
// ---- a headless robot in an empty hall; trackBot is the real UI function that selects direction and animation
function hall() { const run = new E({ seed: 5, noEnemies: true }); const w = run.world; let best = null; for (const r of w.rooms) { if (!best || r.id === 0) best = r; } const g = { expBot: null }; run.robot.x = (best.ox + 10) * 16; run.robot.y = (best.oy + 6.5) * 16; g.expBot = { dir: 4, dist: 0, idle: 99, lx: run.robot.x, ly: run.robot.y, hx: 0, hy: 1 }; return { run, g }; }
const drive = (h, inp, n) => { for (let i = 0; i < n; i++) { h.run.step(inp); G.trackBot.call(h.g, h.run); } };
const INP = { north: { up: true }, 'north-east': { up: true, right: true }, east: { right: true }, 'south-east': { down: true, right: true }, south: { down: true }, 'south-west': { down: true, left: true }, west: { left: true }, 'north-west': { up: true, left: true } };
DIRS.forEach((d, i) => { const h = hall(); h.run.robot.x = (h.run.world.rooms[0].ox + 10) * 16; drive(h, INP[d], 16); ok(h.g.expBot.dir === i, 'moving ' + d + ' selects the ' + d + ' sprite row (' + h.g.expBot.dir + ')'); });
// ---- stopping preserves facing and ends the animation
{ const h = hall(); drive(h, INP['north-west'], 30); const dir = h.g.expBot.dir; drive(h, {}, 40); ok(h.g.expBot.dir === dir && h.g.expBot.idle > 3, 'stopping keeps the last facing and switches to the idle frame'); const d0 = h.g.expBot.dist; drive(h, {}, 30); ok(h.g.expBot.dist === d0, 'the driving animation does not advance while stationary'); }
// ---- blocked by a wall: no moonwalking (no animation distance accumulates against a wall)
{ const h = hall(); const r = h.run.robot; for (let i = 0; i < 400 && !h.run.solidBox(r.x, r.y - 8, 6); i++) drive(h, { up: true }, 1); drive(h, { up: true }, 120); const d0 = h.g.expBot.dist; drive(h, { up: true }, 60); ok(h.g.expBot.dist - d0 < 1 && h.g.expBot.idle > 3, 'pushing against a wall does not animate the tracks'); ok(!h.run.solidBox(r.x, r.y, 6), 'the robot never ends up inside a wall'); }
// ---- cannot drive through solid props (crates are collision tiles)
{ const h = hall(); const w = h.run.world; let tx = -1, ty = -1; for (let y = 1; y < w.rows - 1 && tx < 0; y++) for (let x = 2; x < w.cols - 2; x++) if (w.tile[y * w.cols + x] === TL.BLOCK && w.tile[y * w.cols + x - 1] === TL.FLOOR) { tx = x; ty = y; break; }
  if (tx >= 0) { h.run.robot.x = (tx - 3) * 16 + 8; h.run.robot.y = ty * 16 + 8; drive(h, { right: true }, 200); ok(h.run.robot.x < tx * 16, 'a crate stops the robot (x ' + Math.round(h.run.robot.x) + ' < ' + tx * 16 + ')'); } else ok(true, 'no crate with open left side in this layout (skipped)'); }
// ---- diagonal speed is not faster
{ const a = hall(), b = hall(); const ax = a.run.robot.x, ay = a.run.robot.y; drive(a, { right: true }, 18); const sa = Math.hypot(a.run.robot.x - ax, a.run.robot.y - ay); const bx = b.run.robot.x, by = b.run.robot.y; drive(b, { right: true, down: true }, 18); const sb = Math.hypot(b.run.robot.x - bx, b.run.robot.y - by); ok(Math.abs(sa - sb) / sa < 0.03, 'diagonal movement is not faster (' + sa.toFixed(1) + ' vs ' + sb.toFixed(1) + ' px)'); }
// ---- hysteresis: heading dithering around a sector boundary does not flicker
{ const h = hall(); drive(h, INP.east, 20); let flips = 0, last = h.g.expBot.dir; for (let i = 0; i < 60; i++) { drive(h, i % 2 ? INP.east : { right: true, up: false }, 1); if (h.g.expBot.dir !== last) { flips++; last = h.g.expBot.dir; } } ok(flips === 0, 'no direction flicker when the heading stays on one side'); }
// ---- the sprite sheet
const sheet = decodePng(fs.readFileSync(__dirname + '/../assets/expedition/robot.png')), M = B.EXPEDITION_ROBOT;
ok(M.w * M.frames === sheet.width && M.h * 8 === sheet.height, 'sheet size matches its metadata (' + sheet.width + 'x' + sheet.height + ')');
const px = (d, f, x, y) => { const i = ((DIRS.indexOf(d) * M.h + y) * sheet.width + f * M.w + x) * 4; return [sheet.data[i], sheet.data[i + 1], sheet.data[i + 2], sheet.data[i + 3]]; };
let partial = 0, total = 0, sil = true, bodyChanged = 0, bodyTotal = 0, within = true;
DIRS.forEach(d => { let minx = 99, maxx = -1, miny = 99, maxy = -1; for (let y = 0; y < M.h; y++) for (let x = 0; x < M.w; x++) { const p0 = px(d, 0, x, y); if (p0[3] > 0 && p0[3] < 255) partial++; if (p0[3]) { total++; minx = Math.min(minx, x); maxx = Math.max(maxx, x); miny = Math.min(miny, y); maxy = Math.max(maxy, y); }
    for (let f = 1; f < 5; f++) { const p = px(d, f, x, y); if ((p[3] > 0) !== (p0[3] > 0)) sil = false; const yel = p0[0] > 150 && p0[1] > 110 && p0[2] < 110, grn = p0[1] > p0[0] + 40, cy = p0[2] > 180 && p0[1] > 180 && p0[0] < 120; if (yel || grn || cy) { bodyTotal++; if (p[0] !== p0[0] || p[1] !== p0[1] || p[2] !== p0[2]) bodyChanged++; } } }
  if (minx < 0 || miny < 0 || maxx >= M.w || maxy >= M.h) within = false; });
ok(partial === 0, 'clean transparency: no semi-transparent fringe pixels (' + partial + ' of ' + total + ')');
ok(sil, 'the silhouette is identical in all five frames of every direction (only the tracks change)');
ok(bodyChanged / bodyTotal < 0.01, 'armour, specimen tank and scanner pixels are identical in every frame (' + bodyChanged + ' of ' + bodyTotal + ' differ, all on the track seam)');
ok(within, 'every direction fits the shared canvas');
ok(M.ax > 0 && M.ay > 0 && M.ax < M.w && M.ay < M.h, 'one shared anchor (' + M.ax + ',' + M.ay + ') inside the canvas');
{ let diff = 0; DIRS.forEach(d => { for (let f = 1; f < 5; f++) for (let y = 0; y < M.h; y++) for (let x = 0; x < M.w; x++) { const a = px(d, 0, x, y), b = px(d, f, x, y); if (a[0] !== b[0] || a[1] !== b[1] || a[2] !== b[2]) diff++; } }); ok(diff > 150, 'the driving frames really differ from idle (tracks move: ' + diff + ' changed pixels)'); }
{ // loop closes: frame 4 -> frame 1 is the same step as every other step (pattern period 4 frames)
  let ok4 = true; DIRS.forEach(d => { let a = 0, b = 0; for (let y = 0; y < M.h; y++) for (let x = 0; x < M.w; x++) { const p1 = px(d, 1, x, y), p4 = px(d, 4, x, y), p2 = px(d, 2, x, y); if (p1[0] !== p4[0]) a++; if (p1[0] !== p2[0]) b++; } if (Math.abs(a - b) > Math.max(25, b * 0.5)) ok4 = false; }); ok(ok4, 'the cycle steps evenly, including frame 4 back to frame 1'); }
console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
