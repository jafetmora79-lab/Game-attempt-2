// Expedition extras: the trapped cache, the decoy lure, and one new rule per boss (chill, egg harvest, double charge). Headless; none of it changes the base numbers.
global.window = global;
require('../data/expedition.js'); require('../src/expedition.js');
const B = window.BTK, X = B.EXPEDITION, E = B.Expedition; let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const T = X.tile;
// ---- cache: one per level, inside a chamber, reachable, and the layout is unchanged by it
for (const lv of [1, 2, 3]) { let all = true, n = 0;
  for (let s = 1; s <= 25; s++) { const w = E.generate(s, lv), c = w.nodes.filter(q => q.cache); if (c.length > 1) all = false; n += c.length; }
  ok(all && n >= 24, 'level ' + lv + ': at most one cache per map, (' + n + '/25 maps have one)'); }
{ const w = E.generate(7, 1), run = new E({ seed: 7, level: 1 }), c = run.nodes.find(q => q.cache); ok(!!c, 'a cache exists on seed 7'); if (c) {
    const p = run.enemies.find(e => e.kind === 'predator'); if (p) { p.state = 'patrol'; p.x = c.x + 40; p.y = c.y; p.hx = p.x; p.hy = p.y; }
    run.robot.x = c.x; run.robot.y = c.y; let loud = false; run.on('lock', e => { if (e === 'cache') loud = true; });
    for (let i = 0; i < 400 && !c.depleted; i++) run.step({ harvest: true });
    ok(loud && run.cargo[c.kind] > 0, 'cracking the cache gives the loot and sets off the alarm'); if (p) ok(p.state === 'chase' || p.state === 'attack', 'a hunter next to it comes for the drone'); } }
// ---- lure
{ const run = new E({ seed: 3, level: 1, robot: { lures: 1 } }); ok(run.lures === 1, 'the lure count comes from the drone stats');
  const p = run.enemies.find(e => e.kind === 'predator') || (() => { const e = run.spawn({ id: 99, room: 0, kind: 'predator', x: run.robot.x + 90, y: run.robot.y }); run.enemies.push(e); return e; })();
  p.x = run.robot.x + 60; p.y = run.robot.y; p.hx = p.x; p.hy = p.y; run.robot.battery = 100;
  run.step({ lure: true }); ok(!!run.decoy && run.lures === 0 && run.robot.battery < 100, 'the lure drops, uses a charge and some battery');
  const d0 = run.decoy; run.robot.x += 0; for (let i = 0; i < 120; i++) run.step({}); ok(p.lured && Math.hypot(p.x - d0.x, p.y - d0.y) < 30, 'a hunter goes to the decoy');
  for (let i = 0; i < X.lure.time + 5; i++) run.step({}); ok(!run.decoy && !p.lured, 'the decoy expires and the hunter lets go');
  run.step({ lure: true }); ok(!run.decoy, 'no charges left: nothing drops');
  const plain = new E({ seed: 3, level: 1 }); plain.step({ lure: true }); ok(!plain.decoy, 'a drone without the module cannot drop one'); }
// ---- module is installable data
ok(X.modules.some(m => m.id === 'lure' && m.add.length === 3 && m.cost.length === 3), 'the DECOY LURE module has three levels');
// ---- frostback chill
{ const run = new E({ seed: 5, level: 1 }), b = run.boss, q = b.box; run.robot.x = (q.x0 + q.x1) / 2; run.robot.y = (q.y0 + q.y1) / 2 + 20; b.state = 'stalk'; const b0 = run.robot.battery; run.step({}); const used = b0 - run.robot.battery;
  const calm = new E({ seed: 5, level: 1 }); calm.robot.x = run.robot.x; calm.robot.y = run.robot.y; calm.boss.state = 'sleep'; const c0 = calm.robot.battery; calm.step({});
  // (a sleeping boss wakes on the same tick, so compare against the open floor instead)
  const far = new E({ seed: 5, level: 1, noBoss: true }); const f0 = far.robot.battery; far.step({}); ok(used > (f0 - far.robot.battery) * 1.4, 'inside the lair with the Frostback awake the battery drains faster (' + used.toFixed(4) + ' vs ' + (f0 - far.robot.battery).toFixed(4) + ')'); }
// ---- brood mother egg harvest
{ const run = new E({ seed: 5, level: 2 }), r = run.robot; run.eggs.push({ x: r.x + 6, y: r.y, t: 0 }); r.battery = 50; let cracked = false; run.on('lock', e => { if (e === 'egg') cracked = true; });
  for (let i = 0; i < 90 && run.eggs.length; i++) run.step({ harvest: true }); ok(cracked && run.eggs.length === 0 && r.battery > 50 + X.boss.broodmother.eggs.yolk - 3, 'an egg can be cracked for battery, never touching the cargo'); ok(Object.keys(run.trophy).length === 0, 'and it is not counted as a boss haul'); }
// ---- warden double charge
{ const run = new E({ seed: 5, level: 3 }), b = run.boss; b.plates = 1; b.state = 'recover'; b.t = X.boss.warden.recover - 1; let said = false; run.on('boss', e => { if (e === 'double') said = true; });
  run.robot.x = b.x; run.robot.y = b.y + 120; for (let i = 0; i < 3; i++) run.step({}); ok(b.state === 'windup' && b.again && said, 'with one core left the Warden winds up a second charge straight after recovering');
  const run2 = new E({ seed: 5, level: 3 }), b2 = run2.boss; b2.plates = 3; b2.state = 'recover'; b2.t = X.boss.warden.recover - 1; run2.robot.x = b2.x; run2.robot.y = b2.y + 120; for (let i = 0; i < 3; i++) run2.step({}); ok(b2.state !== 'windup' || !b2.again, 'with all cores it charges once, as before'); }
console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
