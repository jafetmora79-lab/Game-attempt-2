// Stage I traversal reachability + camera checks for the Feeding Grounds: node tools/reach_test.js
global.window = global;
require('../data/creatures.js'); require('../data/forms.js'); require('../data/roster.js'); require('../src/combat.js');
window.BTK.Render = {}; window.BTK.Input = { label: x => x }; require('../data/feeding_atlas.js'); require('../data/feeding_level.js'); require('../data/contracts.js'); require('../src/enemy.js'); require('../src/hunt.js');
const B = window.BTK; let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const I = (o) => Object.assign(B.emptyInput(), o || {});
const jumpIn = (dir) => { const i = I({ [dir > 0 ? 'right' : 'left']: true, jump: true }); i.pressed.jump = true; return i; };
const mkHunt = () => { const h = new B.Hunt(B.STAGES[1], B.feedingLevel); h.waveState.forEach(w => { w.started = true; w.cleared = true; }); h.openGate(true); return h; };
function jumpLand(fx, fy, dir, t) { const g = mkHunt(); g.f.x = fx; g.f.y = fy; g.step(jumpIn(dir)); for (let i = 0; i < 90; i++) g.step(I({ [dir > 0 ? 'right' : 'left']: i < t })); return [g.f.x, g.f.y, g.f.state]; }
const plats = mkHunt().platforms, reached = { floor: true }, how = {};
// graph search: a platform is reachable if some jump from the floor or a reachable platform lands on its deck and stays there
let grew = true;
while (grew) { grew = false; for (const p of plats) { if (reached[p.id]) continue;
  const srcs = [{ id: 'floor', y: 236, a: p.x0 - 90, b: p.x1 + 90 }].concat(plats.filter(q => reached[q.id] && q !== p && q.top >= p.top && q.top - p.top <= 40).map(q => ({ id: q.id, y: q.top, a: q.x0, b: q.x1 })));
  outer: for (const s of srcs) for (let fx = Math.max(30, s.a); fx <= s.b; fx += 3) for (const dir of [1, -1]) for (let t = 0; t <= 40; t += 4) {
    const [x, y, st] = jumpLand(fx, s.y, dir, t); if (Math.abs(y - p.top) < 1.5 && x >= p.x0 && x <= p.x1) { reached[p.id] = true; how[p.id] = s.id; grew = true; break outer; } } } }
// ladders connect a reachable surface to the deck above it
B.feedingLevel.ladders.forEach(l => { const p = plats.find(q => q.id === l.to); if (p && !reached[p.id] && (l.from === 'floor' || reached[l.from])) { reached[p.id] = true; how[p.id] = 'ladder ' + l.id; } });
plats.forEach(p => ok(reached[p.id], 'Stage I reaches platform ' + p.id + (how[p.id] ? ' from ' + how[p.id] : '')));
// drop-through
{ const h = mkHunt(); h.f.x = 720; h.f.y = 208; const i = I({ crouch: true }); i.pressed.jump = true; h.step(i); for (let k = 0; k < 30; k++) h.step(I({ crouch: true })); ok(h.f.y > 230, 'crouch+jump drops through a one-way platform'); }
// camera: dead zone, bounds, no small-jump bounce
{ const h = mkHunt(); h.f.x = 600; h.cam.snap(h.f); const y0 = h.cam.y; for (let k = 0; k < 40; k++) h.step(I({ jump: k === 0 }));
  ok(Math.abs(h.cam.y - y0) < 1, 'camera does not bounce on a normal jump (dy=' + (h.cam.y - y0).toFixed(2) + ')');
  const h2 = mkHunt(); h2.f.x = 120; h2.cam.snap(h2.f); const c0 = h2.cam.x; for (let k = 0; k < 10; k++) h2.step(I({ right: true })); ok(h2.cam.x === c0 || h2.cam.x - c0 < 2, 'dead zone: tiny moves do not scroll');
  const h3 = mkHunt(); h3.f.x = 30; h3.cam.snap(h3.f); ok(h3.cam.x >= 0, 'camera clamps at left'); h3.f.x = 2850; for (let k = 0; k < 300; k++) h3.cam.update(h3.f); ok(h3.cam.x <= B.feedingLevel.width - 480, 'camera clamps at right'); }
// gate closed blocks deeper sector until opened
{ const h = new B.Hunt(B.STAGES[1], B.feedingLevel); h.waveState.forEach(w => { w.started = true; w.cleared = true; }); h.f.x = 1880; for (let k = 0; k < 60; k++) h.step(I({ right: true })); ok(h.f.x <= B.feedingLevel.bounds.r, 'closed gate stops the player'); }
console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
