// The boss lock-in and depth scaling: node tools/boss_trap_test.js
global.window = global; window.BTK = window.BTK || {}; ['data/expedition.js', 'src/expedition.js'].forEach(f => require('../' + f));
const B = window.BTK, E = B.Expedition, X = B.EXPEDITION, T = X.tile; let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const make = (level, floor, saw) => { const run = new E({ seed: 3, level, floor, saw, locks: true }); run.enemies = []; run.robot.battery = 1e6; return run; };
const enter = run => { const b = run.boss; run.robot.x = (b.box.x0 + b.box.x1) / 2; run.robot.y = b.box.y1 - 3 * T; run.step({}); };
for (const level of [1, 2, 3]) {
  const run = make(level, 1, true), events = []; run.on("lock", k => events.push(k)); run.sealed.clear(); const before = 0; enter(run);   // the lair lock has been opened, as a player must
  ok(run.trapped && run.sealed.size > before && events.includes('trap'), 'level ' + level + ': the doors shut behind the drone');
  run.finishBoss(); ok(run.sealed.size === before && events.includes('open'), 'level ' + level + ': and open again when the boss dies');
}
{ const run = make(1, 1, false); run.sealed.clear(); const before = 0; enter(run); ok(!run.trapped && run.sealed.size === before, 'no saw, no trap: a drone that cannot finish the fight is never locked in'); }
for (const level of [2, 3]) { const a = make(level, 1, true).boss.def, b = make(level, 3, true).boss.def; ok(b.damage > a.damage && b.windup < a.windup && b.chargeSpeed > a.chargeSpeed, 'level ' + level + ': the boss is harder on floor 3'); }
console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
