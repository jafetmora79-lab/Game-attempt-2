// Automated pacing estimate (NOT a human playtest): a greedy scripted drone harvests the nearest useful node, then drives to the lift. Enemies are switched off, so times are a lower bound.
global.window = global; require('../data/expedition.js'); require('../src/expedition.js');
const B = window.BTK, X = B.EXPEDITION, E = B.Expedition, T = X.tile, W = E.TILE;
function path(w, a, b) { const sx = Math.floor(a.x / T), sy = Math.floor(a.y / T), gx = Math.floor(b.x / T), gy = Math.floor(b.y / T), prev = new Map(), q = [[sx, sy]]; prev.set(sx + ',' + sy, null);
  while (q.length) { const [x, y] = q.shift(); if (x === gx && y === gy) break; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { const nx = x + dx, ny = y + dy, k = nx + ',' + ny, c = w.tile[ny * w.cols + nx]; if (prev.has(k) || c === W.WALL || c === W.BLOCK || c === W.TOXIC) return; prev.set(k, [x, y]); q.push([nx, ny]); }); }
  if (!prev.has(gx + ',' + gy)) return null; const out = []; let c = [gx, gy]; while (c) { out.unshift({ x: c[0] * T + 8, y: c[1] * T + 8 }); c = prev.get(c[0] + ',' + c[1]); } return out; }
/** harvest nodes of the wanted kinds first (until the bay is full or `want` is met), then drive to the lift and extract. Returns seconds. */
function floor(run, want) {
  const goTo = (pt, hold) => { const p = path(run.world, run.robot, pt); if (!p) return false; let i = 1; while (run.status === 'run' && run.frame < 60 * 900) { const r = run.robot, inp = {}; while (i < p.length - 1 && Math.hypot(p[i].x - r.x, p[i].y - r.y) < 5) i++; const t = p[i], dx = t.x - r.x, dy = t.y - r.y; inp.right = dx > 2; inp.left = dx < -2; inp.down = dy > 2; inp.up = dy < -2; run.step(inp); if (Math.hypot(pt.x - r.x, pt.y - r.y) < 10) break; } return true; };
  const have = () => Object.keys(want).every(k => run.cargo[k] >= want[k]);
  for (let guard = 0; guard < 30 && !have() && run.status === 'run'; guard++) {
    const free = run.cargoFree(), c = run.nodes.filter(n => !n.depleted && X.resources[n.kind].weight <= free && want[n.kind] && run.cargo[n.kind] < want[n.kind]).sort((a, b) => Math.hypot(a.x - run.robot.x, a.y - run.robot.y) - Math.hypot(b.x - run.robot.x, b.y - run.robot.y))[0]; if (!c) break;
    if (!goTo(c)) { c.depleted = true; continue; } let n = 0; while (!c.depleted && run.status === 'run' && n++ < 400) run.step({ harvest: true });
  }
  goTo(run.world.pad); let n = 0; while (run.status === 'run' && n++ < 300) run.step({ extract: true }); return run.frame / 60;
}
const mk = (seed, level, tier) => { const D = X.drones[tier]; const c = E.newChain(level, seed, tier); return { c, run: new E({ seed, level, noBoss: true, noEnemies: true, floor: 1, chain: c, robot: { hull: D.hull, battery: D.battery, cargo: D.cargo } }) }; };
const stat = a => { a = a.slice().sort((x, y) => x - y); return 'median ' + a[a.length >> 1].toFixed(0) + 's, max ' + a[a.length - 1].toFixed(0) + 's'; };
// first evolution needs bone 3; second needs muscle 4 + bone 3 (the tutorial package already gives bone 6, muscle 2; evolution 1 spends 3 bone) so the first ordinary run must find muscle 2 and bone 0..
const t1 = [], t2 = [], ok2 = []; for (let s = 1; s <= 20; s++) { const { run } = mk(s * 1013, 1, 1); t1.push(floor(run, { muscle: 2, bone: 1 })); ok2.push(run.cargo.muscle >= 2); }
console.log('floor-1 run that gathers the missing muscle (2) + 1 bone, Mk I, no enemies: ' + stat(t1) + '; found it on ' + ok2.filter(Boolean).length + '/20 seeds');
// what one full Mk I run collects per floor when the bay is simply filled with ordinary materials (any kind), and the same after a transfer
let hauls = [0, 0, 0], times = [[], [], []]; const N = 12;
for (let s = 1; s <= N; s++) { const { c, run: r1 } = mk(s * 733, 1, 1); let run = r1; const d = { inv: {}, scrap: 0 }; for (let f = 1; f <= 3; f++) { const want = { bone: 3, muscle: 3, biomass: 6 }; times[f - 1].push(floor(run, want)); hauls[f - 1] += run.cargoUsed(); if (f < 3) { E.transfer(d, run, E.autoSelect(run, {})); const o = E.descend(run); if (!o) break; c.busy = false; const D = X.drones[1]; run = new E({ seed: o.seed, level: 1, noBoss: true, noEnemies: true, floor: o.floor, chain: c, carry: o.carry, robot: { hull: D.hull, battery: D.battery, cargo: D.cargo } }); } } }
console.log('Mk I, level 1, 12 seeds, bay filled with bone/muscle/biomass; average space in the bay at the lift: floor1 ' + (hauls[0] / N).toFixed(1) + ', floor2 ' + (hauls[1] / N).toFixed(1) + ', floor3 ' + (hauls[2] / N).toFixed(1));
console.log('seconds per floor (nodes + drive to lift, no combat): floor 1 ' + stat(times[0]) + ' | floor 2 ' + stat(times[1]) + ' | floor 3 ' + stat(times[2]));
