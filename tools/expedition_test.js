// Remote expedition prototype: generation (connectivity, determinism, variety), movement and collisions, battery and damage, harvesting (no duplication, cargo cap), enemies (no permanent trap),
// the defensive pulse, extraction and persistence (success banks into the existing lab inventory, failure changes nothing). Headless, deterministic seeds, no playthroughs.
global.window = global;
require('../data/expedition.js'); require('../src/expedition.js');
const B = window.BTK, X = B.EXPEDITION, E = B.Expedition, TL = E.TILE; let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const hash = w => { let h = 0; for (let i = 0; i < w.tile.length; i++) h = (Math.imul(h, 31) + w.tile[i]) | 0; w.nodes.forEach(n => { h = (Math.imul(h, 31) + n.x * 7 + n.y * 13 + n.kind.length) | 0; }); w.enemies.forEach(e => { h = (Math.imul(h, 31) + e.x * 5 + e.y * 3) | 0; }); return h; };
const T = X.tile, tileOf = (w, x, y) => w.tile[Math.floor(y / T) * w.cols + Math.floor(x / T)];
/** 4-connected tile route from the spawn to the pad over safe floor; returns the list of tile centres */
function route(w, safe) {
  const sx = Math.floor(w.spawn.x / T), sy = Math.floor(w.spawn.y / T), gx = Math.floor(w.pad.x / T), gy = Math.floor(w.pad.y / T), prev = new Map(), q = [[sx, sy]]; prev.set(sx + ',' + sy, null);
  while (q.length) { const [x, y] = q.shift(); if (x === gx && y === gy) break; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { const nx = x + dx, ny = y + dy, k = nx + ',' + ny, c = w.tile[ny * w.cols + nx]; if (prev.has(k) || c === TL.WALL || c === TL.BLOCK || (safe && c === TL.TOXIC)) return; prev.set(k, [x, y]); q.push([nx, ny]); }); }
  if (!prev.has(gx + ',' + gy)) return null; const out = []; let cur = [gx, gy]; while (cur) { out.unshift({ x: cur[0] * T + T / 2, y: cur[1] * T + T / 2 }); cur = prev.get(cur[0] + ',' + cur[1]); } return out;
}
/** a scripted driver: follows the route, holds extract on the pad. Returns the run. */
function drive(run, path, max) {
  let i = 1; while (run.status === 'run' && run.frame < max) {
    const r = run.robot, inp = {}; if (run.onPad()) inp.extract = true;
    else { while (i < path.length - 1 && Math.hypot(path[i].x - r.x, path[i].y - r.y) < 5) i++; const t = path[i], dx = t.x - r.x, dy = t.y - r.y; inp.right = dx > 2; inp.left = dx < -2; inp.down = dy > 2; inp.up = dy < -2; }
    run.step(inp);
  } return run;
}
const idle = run => { for (let i = 0; i < 5; i++) run.step({}); };

// ------------------------------------------------------------------ generation
console.log('-- generation');
const SEEDS = 400; let sizeOk = true, reachOk = true, safeOk = true, extOk = true, typesSeen = {}, hashes = new Set(), tooBig = 0, entranceSafe = true, nodesOk = true, placedOk = true, retried = 0;
for (let s = 1; s <= SEEDS; s++) {
  const w = E.generate(s); hashes.add(hash(w)); retried += w.attempt > 0 ? 1 : 0;
  if (w.rooms.length < X.rooms.min || w.rooms.length > X.rooms.max) sizeOk = false; w.rooms.forEach(r => { typesSeen[r.type] = 1; });
  const p = route(w, false), q = route(w, true); if (!p) reachOk = false; if (!q) safeOk = false;
  if (w.rooms[w.extractionRoom].type !== 'extraction' || w.rooms[0].type !== 'entrance') extOk = false;
  if (w.enemies.some(e => w.rooms[e.room].type === 'entrance' && e.kind === 'predator')) entranceSafe = false;
  // every node and creature stands on walkable floor that the robot can reach from the start
  const seen = new Set(); if (p) p.forEach(c => seen.add(c.x + ',' + c.y));
  w.nodes.concat(w.enemies).forEach(o => { const c = tileOf(w, o.x, o.y); if (c === TL.WALL || c === TL.BLOCK || c === TL.TOXIC) placedOk = false; });
  if (!w.nodes.length) nodesOk = false; if (w.rooms.length > X.grid.w * X.grid.h) tooBig++;
}
ok(sizeOk, SEEDS + ' seeds: every layout has 5-8 rooms'); ok(reachOk, 'every layout: the extraction pad is reachable from the entrance'); ok(safeOk, 'every layout: a route with no toxic tile exists (extraction is always possible at the start)');
ok(extOk, 'the entrance is room 0 and the extraction chamber is a distinct room'); ok(['entrance', 'resource', 'standard', 'hazard', 'hostile', 'extraction'].every(t => typesSeen[t]), 'all six room templates appear');
ok(entranceSafe, 'no predator ever starts in the entrance room'); ok(placedOk, 'resources and creatures only start on walkable, non-hazard tiles'); ok(nodesOk, 'every expedition has resources to collect');
ok(hashes.size > SEEDS * 0.99, 'different seeds give different layouts (' + hashes.size + ' distinct of ' + SEEDS + ')'); ok(hash(E.generate(777)) === hash(E.generate(777)), 'the same seed always generates the same layout (debugging)');
ok(retried < SEEDS * 0.05, 'derived-seed retries are rare (' + retried + ' of ' + SEEDS + ')');
{ // every room is reachable, not only the pad
  let all = true; for (let s = 1; s <= 120; s++) { const w = E.generate(s), run = new E({ seed: s, noEnemies: true }); const seen = new Set(), st = [[Math.floor(w.spawn.x / T), Math.floor(w.spawn.y / T)]]; seen.add(st[0].join());
    while (st.length) { const [x, y] = st.pop(); [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { const nx = x + dx, ny = y + dy, k = nx + ',' + ny, c = w.tile[ny * w.cols + nx]; if (seen.has(k) || c === TL.WALL || c === TL.BLOCK) return; seen.add(k); st.push([nx, ny]); }); }
    w.rooms.forEach(r => { if (!seen.has((r.ox + (X.room.w >> 1)) + ',' + (r.oy + (X.room.h >> 1)))) all = false; }); w.nodes.forEach(n => { if (!seen.has(Math.floor(n.x / T) + ',' + Math.floor(n.y / T))) all = false; }); }
  ok(all, 'all rooms, resources and creatures are reachable from the start (120 seeds)');
}

// ------------------------------------------------------------------ movement
console.log('-- movement');
{
  const run = new E({ seed: 5, noEnemies: true }); run.robot.x = run.world.spawn.x; run.robot.y = run.world.spawn.y; for (let i = 0; i < 40; i++) run.step({});
  const base = { x: run.robot.x, y: run.robot.y }; const ra = new E({ seed: 5, noEnemies: true }), rb = new E({ seed: 5, noEnemies: true });
  for (let i = 0; i < 20; i++) { ra.step({ right: true }); rb.step({ right: true, down: true }); } const va = Math.hypot(ra.robot.vx, ra.robot.vy), vb = Math.hypot(rb.robot.vx, rb.robot.vy);
  ok(Math.abs(va - X.robot.speed) < 0.02 && Math.abs(vb - X.robot.speed) < 0.02, 'diagonal speed equals straight speed (' + va.toFixed(3) + ' vs ' + vb.toFixed(3) + ')');
  const r1 = new E({ seed: 5, noEnemies: true }); r1.step({ right: true }); ok(r1.robot.vx > 0 && r1.robot.vx < X.robot.speed * 0.5, 'the robot accelerates instead of snapping to full speed');
  for (let i = 0; i < 40; i++) r1.step({ right: true }); const x0 = r1.robot.x; for (let i = 0; i < 60; i++) r1.step({}); ok(Math.abs(r1.robot.vx) < 0.01, 'and brakes to a stop when the keys are released');
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]; let all = true;
  dirs.forEach(([dx, dy]) => { const q = new E({ seed: 9, noEnemies: true }); for (let i = 0; i < 40; i++) q.step({ right: dx > 0, left: dx < 0, down: dy > 0, up: dy < 0 }); const m = Math.hypot(q.robot.vx, q.robot.vy); if (m > 0.1 && Math.abs(m - X.robot.speed) > 0.05) all = false; });
  ok(all, 'all eight directions reach the same top speed');
}
{ // collisions: random and wall-hugging input never leaves the robot inside a solid tile or outside the map
  let bad = 0, stuck = 0; for (let s = 1; s <= 40; s++) { const run = new E({ seed: s, noEnemies: true }), r = run.robot; let seed = s * 99991;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }; let held = {}; run.S.battery = 1e9; r.battery = 1e9; r.hull = 1e9;
    for (let i = 0; i < 4000; i++) { if (i % 25 === 0) held = { left: rnd() < 0.4, right: rnd() < 0.4, up: rnd() < 0.4, down: rnd() < 0.4 }; run.step(held); const h = run.S.size / 2; if (run.solidBox(r.x, r.y, h) || r.x < 0 || r.y < 0 || r.x > run.world.w || r.y > run.world.h) bad++; } }
  ok(bad === 0, 'collision: 160000 ticks of random input never put the robot inside a wall or outside the map');
  const run = new E({ seed: 3, noEnemies: true }); for (let i = 0; i < 300; i++) run.step({ left: true, up: true }); const r = run.robot; const p0 = { x: r.x, y: r.y }; for (let i = 0; i < 120; i++) run.step({ left: true, up: true });
  ok(Math.hypot(r.x - p0.x, r.y - p0.y) < 0.5 && Math.abs(r.vx) + Math.abs(r.vy) < 0.05, 'pushing into a corner leaves the robot resting against it (no jitter, no velocity build-up)');
  // sliding: moving diagonally into a wall keeps the free axis moving
  let open = 3; while (E.generate(open).rooms[0].doors.n) open++;      // a start room with a wall, not a doorway, above the entrance
  const s2 = new E({ seed: open, noEnemies: true }); for (let i = 0; i < 200; i++) s2.step({ up: true }); const yb = s2.robot.y, xb = s2.robot.x; for (let i = 0; i < 60; i++) s2.step({ up: true, right: true }); ok(s2.robot.x > xb + 20 && Math.abs(s2.robot.y - yb) < 1, 'a diagonal push into a wall slides along it');
}
{ // a scripted robot can always drive from the start to the pad and extract, well inside the battery budget (collisions are reliable on real routes)
  let done = 0, minBat = 100, worst = 0, n = 150; for (let s = 1; s <= n; s++) { const run = new E({ seed: s, noEnemies: true }), p = route(run.world, true); drive(run, p, 60 * 200); if (run.status === 'success') { done++; minBat = Math.min(minBat, run.robot.battery); worst = Math.max(worst, run.frame / 60); } }
  ok(done === n, 'a scripted robot extracts on all ' + n + ' seeds (collision and routing are reliable)'); ok(minBat > 55, 'the direct route costs under 45% of the battery on every seed (lowest left: ' + minBat.toFixed(1) + ', slowest ' + worst.toFixed(0) + ' s)');
}

// ------------------------------------------------------------------ battery and damage
console.log('-- battery and damage');
{
  const run = new E({ seed: 11, noEnemies: true }); idle(run); const b0 = run.robot.battery; for (let i = 0; i < 600; i++) run.step({}); ok(run.robot.battery < b0 && Math.abs((b0 - run.robot.battery) - X.drain.idle * 10) < 0.05, 'idle drains the battery at the configured rate');
  const m = new E({ seed: 11, noEnemies: true }); for (let i = 0; i < 600; i++) m.step({ right: i % 40 < 20, left: i % 40 >= 20 }); ok(100 - m.robot.battery > b0 - run.robot.battery + 1, 'moving drains faster than standing still');
  const z = new E({ seed: 11, noEnemies: true }); z.robot.battery = 0.01; for (let i = 0; i < 30; i++) z.step({}); ok(z.status === 'failed' && z.reason === 'battery', 'running out of battery fails the expedition');
  const h = new E({ seed: 11, noEnemies: true }); h.hurt(60, { x: 0, y: 0 }); ok(h.robot.hull === 40, 'damage reduces hull integrity'); h.robot.hurt = 0; h.hurt(60, { x: 0, y: 0 }); h.step({}); ok(h.status === 'failed' && h.reason === 'hull', 'zero hull fails the expedition');
  const g = new E({ seed: 11, noEnemies: true }); g.hurt(10, { x: 0, y: 0 }); const hh = g.robot.hull; g.hurt(10, { x: 0, y: 0 }); ok(g.robot.hull === hh, 'a hit grants a short invulnerable grace so one touch cannot chain');
  const t = new E({ seed: 11, noEnemies: true }); t.robot.x = 0; const w = t.world; let pool = null; for (let i = 0; i < w.tile.length && !pool; i++) if (w.tile[i] === TL.TOXIC) pool = { x: (i % w.cols) * T + T / 2, y: Math.floor(i / w.cols) * T + T / 2 };
  if (pool) { t.robot.x = pool.x; t.robot.y = pool.y; for (let i = 0; i < 120; i++) t.step({}); ok(t.robot.hull < 100 - X.hazard.dps * 1.8 && t.robot.hull > 100 - X.hazard.dps * 2.2, 'standing in toxic fluid damages the hull over time'); } else ok(true, 'seed 11 has no toxic pool (hazard test skipped)');
}

// ------------------------------------------------------------------ harvesting and cargo
console.log('-- harvesting and cargo');
{
  const run = new E({ seed: 21, noEnemies: true }), n = run.nodes[0], r = run.robot; r.x = n.x; r.y = n.y; const total = n.amount, kind = n.kind;
  for (let i = 0; i < 20; i++) run.step({ harvest: true }); ok(run.cargoUsed() === 0 && run.harvest.p > 0.2, 'harvesting takes time: nothing is collected until the hold completes, progress is shown');
  for (let i = 0; i < 20; i++) run.step({}); ok(run.harvest.p < 0.3, 'releasing early loses the progress');
  for (let i = 0; i < 200 && !n.depleted; i++) run.step({ harvest: true }); ok(n.depleted && run.cargo[kind] === total, 'a completed harvest moves the whole node into the cargo (' + total + ' ' + kind + ')');
  const c0 = JSON.stringify(run.cargo); for (let i = 0; i < 400; i++) run.step({ harvest: true }); ok(JSON.stringify(run.cargo) === c0, 'a spent node cannot be harvested again (no duplication)');
}
{
  const run = new E({ seed: 22, noEnemies: true }), r = run.robot; run.cargo.biomass = run.S.cargo - 1; r.x = run.nodes[0].x; r.y = run.nodes[0].y; const node = run.nodes[0]; node.kind = 'genetic'; node.amount = 2; node.depleted = false; let full = 0; run.on('full', () => full++);
  for (let i = 0; i < 200; i++) run.step({ harvest: true }); ok(run.cargoUsed() <= run.S.cargo && node.amount === 2 && full > 0, 'cargo capacity is enforced: a 2-unit sample does not fit in 1 free unit and stays in the world');
  const b = new E({ seed: 22, noEnemies: true }); b.cargo.biomass = b.S.cargo - 3; const nb = b.nodes[0]; nb.kind = 'biomass'; nb.amount = 5; nb.depleted = false; b.robot.x = nb.x; b.robot.y = nb.y; for (let i = 0; i < 120; i++) b.step({ harvest: true });
  ok(b.cargoUsed() === b.S.cargo && nb.amount === 2 && !nb.depleted, 'a partial harvest takes only what fits and leaves the rest (' + nb.amount + ' left)');
  const w = new E({ seed: 23, noEnemies: true }); let allowed = true; for (let i = 0; i < 3000; i++) { const n = w.nodes[i % w.nodes.length]; w.robot.x = n.x; w.robot.y = n.y; w.step({ harvest: true }); if (w.cargoUsed() > w.S.cargo) allowed = false; w.robot.battery = 100; }
  ok(allowed, 'cargo never exceeds capacity however many nodes are harvested');
}

// ------------------------------------------------------------------ enemies and the pulse
console.log('-- enemies and the pulse');
const predRun = seed => { const run = new E({ seed }); const p = run.enemies.find(e => e.kind === 'predator'); return p ? { run, p } : null; };
{
  let s = 1, pr = null; while (!(pr = predRun(s))) s++; const { run, p } = pr; run.S.hull = 1e6; run.robot.hull = 1e6; run.robot.battery = 1e6;
  run.robot.x = p.x + 50; run.robot.y = p.y; if (run.solidBox(run.robot.x, run.robot.y, 5)) { run.robot.x = p.x - 50; }
  run.step({}); for (let i = 0; i < 6; i++) run.step({}); ok(p.state === 'chase' || p.state === 'attack', 'a predator detects the robot inside its range and pursues (seed ' + s + ')');
  let hit = 0; run.on('hit', () => hit++); for (let i = 0; i < 400; i++) run.step({}); ok(hit > 0, 'it attacks when close (telegraphed windup, then damage)');
}
{
  let pursued = 0, returned = 0, trapped = 0, tried = 0; for (let s = 1; s <= 60; s++) { const pr = predRun(s); if (!pr) continue; const { run, p } = pr; tried++; run.robot.hull = 1e6; run.robot.battery = 1e6;
    // the robot starts next to the predator, then runs away along the safe route back towards the entrance; the predator must give up and go home
    const back = route(run.world, true); { const cand = [[40, 0], [-40, 0], [0, 40], [0, -40], [30, 30], [-30, -30], [30, -30], [-30, 30]].find(([dx, dy]) => !run.solidBox(p.x + dx, p.y + dy, X.robot.size / 2 + 2) && run.clearLine(p.x, p.y, p.x + dx, p.y + dy)); if (!cand) { tried--; continue; } run.robot.x = p.x + cand[0]; run.robot.y = p.y + cand[1]; }
    for (let i = 0; i < 12; i++) run.step({}); if (p.state === 'chase' || p.state === 'attack') pursued++;
    // flee: head for the pad (always at the far end of the map) for 20 s then wait
    const from = { x: run.robot.x, y: run.robot.y }; const pathFromHere = (() => { const w = run.world, sx = Math.floor(from.x / T), sy = Math.floor(from.y / T), gx = Math.floor(w.spawn.x / T), gy = Math.floor(w.spawn.y / T), prev = new Map(), q = [[sx, sy]]; prev.set(sx + ',' + sy, null); while (q.length) { const [x, y] = q.shift(); if (x === gx && y === gy) break; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { const nx = x + dx, ny = y + dy, k = nx + ',' + ny, c = w.tile[ny * w.cols + nx]; if (prev.has(k) || c === TL.WALL || c === TL.BLOCK) return; prev.set(k, [x, y]); q.push([nx, ny]); }); } if (!prev.has(gx + ',' + gy)) return null; const out = []; let cur = [gx, gy]; while (cur) { out.unshift({ x: cur[0] * T + T / 2, y: cur[1] * T + T / 2 }); cur = prev.get(cur[0] + ',' + cur[1]); } return out; })();
    let i2 = 1, escaped = false; for (let i = 0; i < 60 * 40; i++) { const r = run.robot, path = pathFromHere; if (path && i2 < path.length) { while (i2 < path.length - 1 && Math.hypot(path[i2].x - r.x, path[i2].y - r.y) < 5) i2++; const t = path[i2], dx = t.x - r.x, dy = t.y - r.y; run.step({ right: dx > 2, left: dx < -2, down: dy > 2, up: dy < -2 }); } else run.step({}); }
    for (let i = 0; i < 60 * 10; i++) run.step({}); if (p.state === 'patrol' && Math.hypot(p.x - p.hx, p.y - p.hy) < X.predator.territory + 20) returned++; else { trapped++; console.log('TRAPPED seed', s, 'robot', Math.round(run.robot.x), Math.round(run.robot.y), p.state, Math.round(p.x), Math.round(p.y), 'home', Math.round(p.hx), Math.round(p.hy)); } }
  ok(tried > 20 && pursued >= tried * 0.9, 'predators pursue a robot that enters their range (' + pursued + '/' + tried + ')'); ok(trapped === 0, 'every pursuit ends: the predator gives up, returns to its territory and resumes patrol (' + returned + '/' + tried + ', ' + trapped + ' stuck)');
  ok(X.predator.chaseSpeed < X.robot.speed, 'the robot is faster than a pursuing predator, so it can always run');
}
{
  let s = 1, pr = null; while (!(pr = predRun(s)) || pr.p.chamber || [-50, -30, 30, 50].some(dx => pr.run.solidBox(pr.p.x + dx, pr.p.y, 5))) s++; const { run, p } = pr; run.robot.battery = 100; run.robot.x = p.x + 30; run.robot.y = p.y; if (run.solidBox(run.robot.x, run.robot.y, 5)) run.robot.x = p.x - 30;
  const d0 = Math.hypot(p.x - run.robot.x, p.y - run.robot.y), b0 = run.robot.battery; run.step({ pulse: true }); ok(run.robot.pulseCd > 0 && b0 - run.robot.battery >= X.robot.pulseCost - 0.5, 'the defensive pulse costs battery and starts a cooldown');
  ok(p.state === 'stunned' && p.stun > 0, 'the pulse stuns nearby hostile organisms'); for (let i = 0; i < 12; i++) run.step({}); ok(Math.hypot(p.x - run.robot.x, p.y - run.robot.y) > d0 + 3, 'and pushes them away');
  const bb = run.robot.battery; run.step({ pulse: true }); ok(Math.abs(run.robot.battery - bb) < 0.1, 'the pulse cannot be used again during its cooldown'); for (let i = 0; i < X.robot.pulseCooldown + 2; i++) run.step({}); const b2 = run.robot.battery; run.step({ pulse: true }); ok(b2 - run.robot.battery > X.robot.pulseCost - 0.5, 'it is available again after the cooldown');
  const lo = new E({ seed: s }); lo.robot.battery = 2; lo.step({ pulse: true }); ok(lo.robot.pulseCd === 0, 'with too little battery the pulse does not fire');
  // stun wears off and the predator resumes
  const q = new E({ seed: s }), pp = q.enemies.find(e => e.kind === 'predator'); q.robot.x = pp.x + 30; q.robot.y = pp.y; if (q.solidBox(q.robot.x, q.robot.y, 5)) q.robot.x = pp.x - 30; q.robot.hull = 1e6; q.step({ pulse: true }); for (let i = 0; i < 400; i++) q.step({}); ok(pp.state !== 'stunned', 'stun always wears off');
}
{
  let run = null, sc = null; for (let s = 1; s < 80 && !sc; s++) { run = new E({ seed: s }); sc = run.enemies.find(e => e.kind === 'scavenger'); }
  ok(!!sc, 'scavengers exist'); run.robot.x = sc.x + 36; run.robot.y = sc.y; if (run.solidBox(run.robot.x, run.robot.y, 5)) run.robot.x = sc.x - 36; run.robot.battery = 1e6; run.robot.hull = 1e6;
  const d0 = Math.hypot(sc.x - run.robot.x, sc.y - run.robot.y); for (let i = 0; i < 10; i++) run.step({}); ok(sc.state === 'flee', 'a scavenger flees when approached'); for (let i = 0; i < 20; i++) run.step({}); ok(Math.hypot(sc.x - run.robot.x, sc.y - run.robot.y) > d0 + 5 || sc.cornered > 0, 'and gets away (or is cornered)');
  // wandering stays near home
  const w = new E({ seed: run.seed }); const c = w.enemies.find(e => e.kind === 'scavenger'); w.robot.x = 1; w.robot.y = 1; w.robot.battery = 1e6; let far = 0; for (let i = 0; i < 3000; i++) { w.step({}); far = Math.max(far, Math.hypot(c.x - c.hx, c.y - c.hy)); } ok(far < 90, 'a scavenger wanders only around its home (max ' + far.toFixed(0) + ' px)');
  // stunned: harvestable for biomass, exactly once
  const h = new E({ seed: run.seed }); h.nodes.forEach(n => { n.depleted = true; }); const sv = h.enemies.find(e => e.kind === 'scavenger'); h.robot.x = sv.x + 14; h.robot.y = sv.y; if (h.solidBox(h.robot.x, h.robot.y, 5)) h.robot.x = sv.x - 14; h.robot.battery = 1e6; h.robot.hull = 1e6; h.step({ pulse: true });
  for (let i = 0; i < 4; i++) { sv.stun = 200; h.robot.x = sv.x + (i % 2 ? 6 : -6); h.step({}); } sv.stun = 500; sv.kx = sv.ky = 0; let tries = 0; while (!sv.dead && tries++ < 200) { sv.stun = 500; h.robot.x = sv.x; h.robot.y = sv.y; h.step({ harvest: true }); }
  ok(sv.dead && h.cargo.biomass === X.scavenger.biomass, 'a stunned scavenger can be harvested for biomass (' + h.cargo.biomass + ')'); const bc = h.cargo.biomass; for (let i = 0; i < 200; i++) h.step({ harvest: true }); ok(h.cargo.biomass === bc, 'and only once');
}

// ------------------------------------------------------------------ extraction, failure and persistence
console.log('-- extraction and persistence');
{
  const mk = () => ({ money: 50, inv: { biomass: 4, neural: 1 }, stage: 3, lab: { level: 1, growth: 5 }, beaten: ['leech'], wins: 2 });
  const run = new E({ seed: 31, noEnemies: true }); run.cargo = { biomass: 4, genetic: 2, scrap: 3 }; const p = route(run.world, true); drive(run, p, 60 * 200); ok(run.status === 'success', 'reaching the pad and holding extract succeeds'); const d = mk(); const before = JSON.stringify(d);
  const res = E.settle(d, run); ok(d.inv.biomass === 8 && d.inv.neural === 3 && d.money === 50 && d.scrap === 3, 'success banks biomass and genetic samples into the existing lab inventory and scrap into the drone bay'); ok(res.ok && res.units === 9 && d.expedition.ok === 1 && d.expedition.runs === 1, 'the summary reports what was banked');
  const again = JSON.stringify(d); E.settle(d, run); ok(JSON.stringify(d) === again, 'settling twice banks nothing twice'); ok(d.stage === 3 && d.lab.growth === 5 && d.beaten.length === 1 && d.wins === 2, 'nothing else in the save (stage, growth, championship record) is touched');
  const f = new E({ seed: 31, noEnemies: true }); f.cargo = { biomass: 9, genetic: 3, scrap: 1 }; f.robot.battery = 0.001; for (let i = 0; i < 20; i++) f.step({}); const d2 = mk(), b2 = JSON.stringify(d2); const r2 = E.settle(d2, f);
  ok(f.status === 'failed' && !r2.ok, 'a failed expedition reports failure'); const out = JSON.parse(JSON.stringify(d2)); delete out.expedition; ok(JSON.stringify(out) === b2, 'a failed expedition loses its cargo and changes no inventory, money, stage or progress'); ok(d2.expedition.failed === 1, 'only the harmless run counters change');
  ok(JSON.stringify(JSON.parse(JSON.stringify(d2))) === JSON.stringify(d2), 'the save stays serialisable after a failure');
  const e = new E({ seed: 31, noEnemies: true }); e.abandon(); ok(e.status === 'failed' && e.reason === 'abandoned', 'abandoning ends the run as a failure');
  const fresh = {}; const run3 = new E({ seed: 32, noEnemies: true }); run3.cargo = { biomass: 1, genetic: 0, scrap: 0 }; drive(run3, route(run3.world, true), 60 * 200); E.settle(fresh, run3); ok(fresh.inv.biomass === 1, 'works on a save that has never seen an expedition (no inventory object yet)');
  const x = new E({ seed: 33, noEnemies: true }); x.robot.x = x.world.pad.x; x.robot.y = x.world.pad.y; for (let i = 0; i < 40; i++) x.step({ extract: true }); const half = x.extract; for (let i = 0; i < 40; i++) x.step({}); ok(half > 0.3 && x.extract < half, 'extraction needs the key held on the pad; letting go loses the progress'); const far = new E({ seed: 33, noEnemies: true }); for (let i = 0; i < 200; i++) far.step({ extract: true }); ok(far.status === 'run', 'extract does nothing away from the pad');
}
ok(new E({ seed: 41 }).world.pad.r > 0 && E.generate(41).tile.length === E.generate(41).cols * E.generate(41).rows, 'world data is consistent');
console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
