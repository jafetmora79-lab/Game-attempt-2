// The drone practice run and drone orders (headless).
global.window = global; global.localStorage = { s: {}, getItem(k) { return this.s[k] || null; }, setItem(k, v) { this.s[k] = String(v); } };
require('../data/creatures.js'); require('../data/forms.js'); require('../data/roster.js'); require('../src/combat.js');
window.BTK.Render = {}; window.BTK.Input = { label: x => x }; require('../data/contracts.js'); require('../src/enemy.js'); require('../src/save.js'); require('../data/lab.js'); require('../src/lab.js');
require('../data/expedition.js'); require('../src/expedition.js');
const B = window.BTK, X = B.EXPEDITION, E = B.Expedition, L = B.Lab, T = X.tile; let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const run = new E({ seed: 4242, level: 1, tutorial: true, locks: true, cells: true }), r = run.reachable(), at = o => r.seen.has(Math.floor(o.x / T) + Math.floor(o.y / T) * run.world.cols);
const inRoom = o => run.roomAt(o.x, o.y) && run.roomAt(o.x, o.y).id === run.world.rooms[0].id;
ok(!run.lock && !run.relays.length && !run.cells.length, 'no lair lock or battery cells in practice');
ok(!run.boss && run.enemies.length === 1 && run.enemies[0].kind === 'scavenger' && run.sealed.size > 0, 'the practice room is shut, with no boss: only a small catchable creature is in it');
ok(run.nodes.filter(n => n.kind === 'muscle').reduce((a, n) => a + n.amount, 0) === 4 && run.nodes.find(n => n.kind === 'bone').amount === 3 && run.S.cargo >= 16, 'the pods hold exactly the first evolution: 4 muscle (12 growth) and 3 bone, and they fit in the cargo');
ok(run.nodes.length === 3 && at(run.scav) && run.nodes.every(n => at(n) && inRoom(n)) && at(run.world.pad) && inRoom(run.world.pad) && at(run.hunterAt), 'pods, pad and the hunter are all inside it and reachable');
ok([...r.seen].every(c => inRoom({ x: (c % run.world.cols) * T + 8, y: Math.floor(c / run.world.cols) * T + 8 })), 'the drone cannot leave');
const n = run.nodes[0]; run.robot.x = n.x; run.robot.y = n.y; for (let i = 0; i < 400 && !run.cargoUsed(); i++) run.step({ harvest: true });
ok(run.cargoUsed() > 0 && !run.hunterOut && run.enemies.length === 1, 'the first harvest is quiet: the hunter waits for the extraction');
{ const sc = run.scav; run.robot.x = sc.x + 6; run.robot.y = sc.y; run.step({ pulse: true }); ok(sc.stun > 0, 'the pulse stuns the small creature so it can be harvested'); for (let i = 0; i < 400 && !sc.dead; i++) { run.robot.x = sc.x + 5; run.robot.y = sc.y; run.step({ harvest: true }); } ok(sc.dead && sc.harvested, 'the small creature is harvested'); }
{ const p = run.world.pad; run.robot.x = p.x; run.robot.y = p.y; for (let i = 0; i < 12 && !run.amb; i++) run.step({ extract: true }); ok(run.amb && run.amb.st === 'come' && run.enemies.some(e => e.kind === 'predator' && e.tut) && run.status === 'run', 'starting to extract brings the hunter out of the dark');
  for (let i = 0; i < 600 && run.amb.st === 'come'; i++) run.step({ extract: true }); ok(run.amb.st === 'slow' && run.slow, 'when it gets close time slows and waits for the pulse');
  const hp = run.robot.hull; run.step({ pulse: true, extract: true }); ok(run.amb.st === 'done' && !run.slow && run.stat.pulses > 0 && run.robot.hull === hp, 'the pulse ends the slow motion and pushes it back unhurt'); run.robot.x = p.x; run.robot.y = p.y; run.extract = 0; }
run.robot.hull = 21; for (let i = 0; i < 1200; i++) run.step({}); ok(run.status === 'run' && run.robot.hull >= 20 && run.robot.battery >= 39, 'nothing in the practice room can end the run');
run.enemies.length = 0; run.robot.x = run.world.pad.x; run.robot.y = run.world.pad.y; for (let i = 0; i < 400 && run.status === 'run'; i++) run.step({ extract: true });
ok(run.status === 'success', 'holding extract on the pad finishes it');
B.Save.reset(); const d = B.Save.data; ok(L.accept('protein'), 'a drone order can be taken'); const a = new E({ seed: 5 }); a.cargo.biomass = 6; a.status = 'success'; const res = E.settle(d, a);
ok(res.contract && res.contract.id === 'protein' && L.claimable().length === 1 && L.claim('protein') === 50, 'extracting with the goods fills it and it pays once');
ok(L.accept('salvage'), 'the next order can be taken'); const b = new E({ seed: 6 }); b.cargo.scrap = 2; b.status = 'success'; E.settle(d, b); ok(d.contract === 'salvage', 'falling short leaves it active');
d.contract = 'popctl'; d.claim = ['armor']; ok(!L.activeContract() && !L.claimable().length && L.accept('quiet'), 'orders left over from the old hunt do not block new ones');
console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
