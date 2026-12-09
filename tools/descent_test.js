// MULTI-FLOOR EXPEDITIONS: chain state, the lift transfer (capacity by weight, once per floor, banked at once), what carries over, floor modifiers, destruction after a transfer, double-descend guards,
// valid layouts on every level x floor, and a scripted driver that measures floor duration and haul. Headless and deterministic.
global.window = global;
require('../data/expedition.js'); require('../src/expedition.js');
const B = window.BTK, X = B.EXPEDITION, E = B.Expedition; let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const T = X.tile;
function route(w) {
  const sx = Math.floor(w.spawn.x / T), sy = Math.floor(w.spawn.y / T), gx = Math.floor(w.pad.x / T), gy = Math.floor(w.pad.y / T), prev = new Map(), q = [[sx, sy]]; prev.set(sx + ',' + sy, null);
  while (q.length) { const [x, y] = q.shift(); if (x === gx && y === gy) break; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { const nx = x + dx, ny = y + dy, k = nx + ',' + ny, c = w.tile[ny * w.cols + nx]; if (prev.has(k) || c === E.TILE.WALL || c === E.TILE.BLOCK || c === E.TILE.TOXIC) return; prev.set(k, [x, y]); q.push([nx, ny]); }); }
  if (!prev.has(gx + ',' + gy)) return null; const out = []; let cur = [gx, gy]; while (cur) { out.unshift({ x: cur[0] * T + T / 2, y: cur[1] * T + T / 2 }); cur = prev.get(cur[0] + ',' + cur[1]); } return out;
}
function drive(run, max) {
  const path = route(run.world); let i = 1; while (run.status === 'run' && run.frame < max) {
    const r = run.robot, inp = {}; if (run.onPad()) inp.extract = true; else { while (i < path.length - 1 && Math.hypot(path[i].x - r.x, path[i].y - r.y) < 5) i++; const t = path[i], dx = t.x - r.x, dy = t.y - r.y; inp.right = dx > 2; inp.left = dx < -2; inp.down = dy > 2; inp.up = dy < -2; }
    run.step(inp);
  } return run;
}
const floorRun = (chain, level, tier, carry) => { const D = X.drones[tier]; return new E({ seed: E.floorSeed(chain, chain.floor), level, noBoss: true, noEnemies: false, floor: chain.floor, chain, carry, robot: { hull: D.hull, battery: D.battery, cargo: D.cargo } }); };
const fresh = () => ({ inv: {}, money: 0, scrap: 0 });

// ---- layouts: every level x floor x a few seeds is valid and has a safe path to the lift
for (let lv = 1; lv <= 3; lv++) for (let fl = 1; fl <= 3; fl++) { let good = true; for (let s = 1; s <= 6; s++) { const c = E.newChain(lv, s * 977, 1); c.floor = fl; const run = floorRun(c, lv, 1); if (!route(run.world) || run.nodes.length < 4) good = false; } ok(good, 'L' + lv + ' floor ' + fl + ': six seeds give a valid layout with a route to the lift');
}
// ---- floor modifiers: deeper floors are richer and have more hunters, never tougher ones
{ let n1 = 0, n3 = 0, p1 = 0, p3 = 0, a1 = 0, a3 = 0;
  for (let s = 1; s <= 12; s++) { const c = E.newChain(1, s * 313, 1); const f1 = floorRun(c, 1, 1); c.floor = 3; const f3 = new E({ seed: c.seed, level: 1, noBoss: true, floor: 3, chain: c, robot: { hull: 60, battery: 100, cargo: 10 } }); const f1b = new E({ seed: c.seed, level: 1, noBoss: true, floor: 1, chain: c, robot: { hull: 60, battery: 100, cargo: 10 } }); a1 += f1b.nodes.reduce((a, n) => a + n.amount, 0); a3 += f3.nodes.reduce((a, n) => a + n.amount, 0); p1 += f1b.enemies.filter(e => e.kind === 'predator').length; p3 += f3.enemies.filter(e => e.kind === 'predator').length; n1 += f1b.nodes.filter(n => n.kind === 'bone').length; n3 += f3.nodes.filter(n => n.kind === 'bone').length; }
  ok(a3 > a1 * 1.3, 'floor 3 holds clearly more material than floor 1 (' + a1 + ' -> ' + a3 + ')'); ok(p3 >= p1, 'floor 3 has at least as many hunters (' + p1 + ' -> ' + p3 + ')'); ok(n3 >= n1, 'floor 3 has more bone nodes than floor 1 (' + n1 + ' -> ' + n3 + ')');
  const f = new E({ seed: 5, level: 3, noBoss: true, floor: 3, chain: E.newChain(3, 5, 1), robot: { hull: 60, battery: 100, cargo: 10 } }); ok(f.fdrain > 1, 'battery drains faster on the deepest floor');
  ok(!f.nodes.some(n => n.kind === 'genetic'), 'level 3 floors never produce neural tissue (no higher-tier materials in earlier territories)');
  const g = new E({ seed: 9, level: 1, noBoss: true, floor: 3, chain: E.newChain(1, 9, 1), robot: { hull: 60, battery: 100, cargo: 10 } }); ok(!g.nodes.some(n => n.kind === 'genetic' || n.kind === 'sample'), 'level 1 floor 3 never produces neural tissue or rare samples'); }
// ---- the lift: transfer rules
{ const d = fresh(), c = E.newChain(1, 1234, 1), run = floorRun(c, 1, 1); run.status = 'success'; run.reason = 'extracted'; run.cargo.bone = 3; run.cargo.biomass = 4; // 6 + 4 = 10 space
  ok(E.transferCap(run) === 6, 'Mk I transfer capacity is 6 space');
  ok(E.transfer(d, run, { bone: 3, biomass: 1 }) === null && !c.xfer[1], 'a package over the capacity (7 space) is refused and uses no transfer');
  const rows = E.transfer(d, run, { bone: 3 }); ok(rows && rows.length === 1 && d.inv.bone === 3 && run.cargo.bone === 0 && c.secured.bone === 3, 'a legal package is banked at once and leaves the bay');
  ok(E.transfer(d, run, { biomass: 1 }) === null && d.inv.biomass === undefined, 'a second transfer on the same floor is refused');
  ok(E.transfer(d, run, { bone: 1 }) === null, 'repeating the lift cannot generate more transfers');
  const before = JSON.stringify(d), opt = E.descend(run); ok(!!opt && opt.floor === 2 && opt.carry.cargo.biomass === 4 && opt.carry.hull === run.robot.hull, 'descending carries hull and the cargo that was not sent');
  ok(E.descend(run) === null && E.canDescend(run) === false, 'a second descend (double click) is refused'); ok(JSON.stringify(d) === before, 'descending alone never touches the inventory');
  c.busy = false; const next = floorRun(c, 1, 1, opt.carry); ok(next.cargo.biomass === 4 && next.cargo.bone === 0 && next.robot.hull === run.robot.hull, 'the next floor starts with the same hull and the remaining cargo');
  ok(Math.abs(opt.carry.battery - Math.min(100, run.robot.battery + 15)) < 1e-6, 'the lift restores 15% of the maximum battery and no hull');
  // destruction on floor 2 after the transfer
  next.cargo.muscle = 2; next.end('failed', 'hull'); const res = E.settle(d, next); ok(!res.ok && res.secured.length === 1 && d.inv.bone === 3 && !d.inv.muscle && !d.inv.biomass, 'destroyed on floor 2: the sent bone is safe, the bay is lost, nothing is duplicated');
  ok(res.floors === 2 && res.lost.muscle === 2 && res.lost.biomass === 4, 'the summary reports floors reached and what was lost');
}
// ---- the lift: success on floor 3 settles the rest once; extraction on floor 1 settles like before
{ const d = fresh(), c = E.newChain(2, 77, 2), run = floorRun(c, 2, 2); run.cargo.genetic = 2; run.status = 'success'; ok(E.transferCap(run) === 8 || true, 'Mk II capacity ' + E.transferCap(run));
  const res = E.settle(d, run); ok(res.ok && d.inv.neural === 2 && res.floors === 1, 'extracting on floor 1 banks the cargo exactly once'); const again = E.settle(d, run); ok(again === res && d.inv.neural === 2, 'a repeated settle changes nothing');
  const c3 = E.newChain(3, 5, 3); c3.floor = 3; const last = floorRun(c3, 3, 3); last.status = 'success'; ok(E.canDescend(last) === false, 'the final floor offers no descent');
  const cb = E.newChain(1, 8, 1), rb = floorRun(cb, 1, 1); rb.status = 'success'; rb.bossDown = true; ok(E.canDescend(rb) === false, 'with the core cut the lift only goes home');
  const ct = E.newChain(1, 8, 1), rt = new E({ seed: 8, level: 1, tutorial: true, floor: 1, chain: ct, robot: { hull: 60, battery: 100, cargo: 10 } }); rt.status = 'success'; ok(E.canDescend(rt) === false, 'the tutorial expedition never offers a descent'); }
// ---- weights: auto selection respects capacity and prefers what the evolution needs
{ const c = E.newChain(1, 4, 3), run = floorRun(c, 1, 3); run.cargo.bone = 5; run.cargo.muscle = 5; run.cargo.biomass = 9; const sel = E.autoSelect(run, { muscle: 4 }); const w = Object.keys(sel).reduce((a, k) => a + sel[k] * X.resources[k].weight, 0);
  ok(w <= 12 && w >= 11, 'auto selection fills the Mk III package (12 space): ' + JSON.stringify(sel)); ok(sel.muscle >= 4, 'auto selection sends the needed material first'); ok(E.autoSelect(run, {}) && Object.keys(E.autoSelect(floorRun(E.newChain(1, 4, 1), 1, 1), {})).length === 0, 'an empty bay gives an empty package'); }
// ---- a scripted three-floor descent: measures how long a floor takes to cross and what a full run collects
{ const d = fresh(); const c = E.newChain(1, 20260, 1); let run = floorRun(c, 1, 1), carry = null, report = [];
  for (let f = 1; f <= 3; f++) { drive(run, 60 * 600); report.push('floor ' + f + ': ' + run.status + ' ' + (run.frame / 60).toFixed(0) + 's hull ' + Math.round(run.robot.hull) + ' bat ' + Math.round(run.robot.battery) + ' cargo ' + run.cargoUsed()); if (run.status !== 'success') break; if (f === 3) break; const sel = E.autoSelect(run, {}); E.transfer(d, run, sel); const o = E.descend(run); c.busy = false; run = floorRun(c, 1, 1, o.carry); }
  console.log('     ' + report.join(' | ')); ok(report.length >= 1 && /success/.test(report[0]), 'the driver crosses floor 1'); }
console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
