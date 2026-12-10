// Level 1: its materials, the boss lair, the Frostback fight and what it pays.
global.window = global; ['data/expedition.js', 'src/expedition.js'].forEach(f => require('../' + f)); const B = window.BTK, E = B.Expedition, X = B.EXPEDITION, T = X.tile;
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
// ---- the map
{ let badDoor = 0, badPad = 0, kinds = new Set(), junk = 0; for (let s = 1; s <= 200; s++) { const w = E.generate(s), a = w.rooms[w.bossRoom]; if (a.type !== 'boss' || Object.values(a.doors).reduce((x, y) => x + y, 0) !== 1 || a.links.length !== 1) badDoor++; if (w.extractionRoom === w.bossRoom) badPad++; w.nodes.forEach(n => { kinds.add(n.kind); if (n.room === a.id) junk++; }); w.enemies.forEach(e => { if (e.room === a.id) junk++; }); }
  ok(!badDoor, 'every territory has one boss lair with a single door (200 seeds)'); ok(!badPad, 'the extraction pad is never in the lair'); ok(!junk, 'the lair holds only the boss');
  ok([...kinds].sort().join() === 'biomass,bone,muscle,scrap', 'level 1 yields biomass, muscle, bone and scrap, never neural samples (' + [...kinds] + ')'); }
const make = seed => { const run = new E({ seed }); run.enemies = []; run.robot.hull = 1e6; run.robot.battery = 1e6; return run; };
const enter = run => { const b = run.boss; run.robot.x = (b.box.x0 + b.box.x1) / 2; run.robot.y = b.box.y1 - 3 * T; };
{ const run = make(5), b = run.boss; run.step({}); ok(b.state === 'sleep', 'the boss sleeps until the robot enters its lair'); enter(run); run.step({}); ok(b.state === 'stalk', 'it wakes when the robot comes in');
  ok(run.findTarget() === null || run.findTarget().type !== 'boss', 'it cannot be cut while it is awake'); }
// ---- a scripted player: step aside when it winds up, then drive to the stunned beast and cut
function fight(seed, dodge) {
  const run = make(seed), b = run.boss; enter(run); let slams = 0, t = 0; run.on('boss', e => { if (e === 'slam') slams++; }); run.robot.hull = 100; let side = 1;
  while (!b.dead && t++ < 60 * 90 && run.status === 'run') {
    const r = run.robot, inp = {}; let tx, ty;
    if (b.state === 'stunned') { tx = b.x; ty = b.y; if (run.findTarget() && run.findTarget().type === 'boss') { inp.harvest = true; tx = r.x; ty = r.y; } }
    else if (dodge && /windup|charge|lastwind|lastcharge/.test(b.state)) { const px = -b.dy, py = b.dx; if (/wind/.test(b.state) && b.t < 2) side = run.solidBox(r.x + px * 40, r.y + py * 40, 6) ? -1 : 1; tx = r.x + px * side * 30; ty = r.y + py * side * 30; }
    else { tx = (b.box.x0 + b.box.x1) / 2; ty = (b.box.y0 + b.box.y1) / 2; }
    const path = Math.hypot(tx - r.x, ty - r.y) > 40 ? run.route(r.x, r.y, Math.max(b.box.x0 + 8, Math.min(b.box.x1 - 8, tx)), Math.max(b.box.y0 + 8, Math.min(b.box.y1 - 8, ty))) : null; if (path && path.length > 1 && b.state === 'stunned') { tx = path[0].x; ty = path[0].y; }
    if (tx - r.x > 1.5) inp.right = true; if (r.x - tx > 1.5) inp.left = true; if (ty - r.y > 1.5) inp.down = true; if (r.y - ty > 1.5) inp.up = true; run.step(inp);
  }
  return { run, b, slams, t };
}
{ let wins = 0, hulls = [], times = []; for (let s = 1; s <= 30; s++) { const f = fight(s, true); if (f.b.dead) { wins++; hulls.push(f.run.robot.hull); times.push(f.t / 60); } }
  ok(wins >= 24, 'a dodging player beats it (' + wins + ' of 30, typical hull left ' + Math.round(hulls.sort((a, b) => a - b)[hulls.length >> 1] || 0) + ', typical time ' + Math.round(times.sort((a, b) => a - b)[times.length >> 1] || 0) + ' s)');
  let still = 0; for (let s = 1; s <= 30; s++) { const run = make(s); enter(run); run.robot.hull = 100; for (let i = 0; i < 60 * 40 && run.status === 'run'; i++) run.step({}); if (run.status === 'failed') still++; } ok(still >= 15, 'standing still in the lair gets the robot wrecked (' + still + ' of 30)'); }
// ---- the last charge: the final cut does not drop it where it stands
{ const run = make(3), b = run.boss; enter(run); run.step({}); b.plates = 1; b.state = 'stunned'; run.cutPlate();
  ok(b.state === 'lastwind' && !b.dead && !run.bossDown, 'after the last cut it gets up for one more charge');
  let seen = false, t = 0; while (!b.dead && t++ < 900) { if (b.state === 'lastcharge') seen = true; run.step({}); }
  ok(seen && b.dead && run.bossDown && t < 900, 'it charges and the wall finishes it (' + Math.round(t / 60) + ' s)');
  ok(run.trophy.bone >= X.boss.frostback.core.bone, 'the core is only taken once it is down'); }
// ---- the haul and the once-only reward
{ const win = () => { const f = fight(3, true); return f.run; }, d = { money: 0, inv: {} };
  const a = win(); a.robot.x = a.world.pad.x; a.robot.y = a.world.pad.y; for (let i = 0; i < 200 && a.status === 'run'; i++) a.step({ extract: true }); const ra = E.settle(d, a);
  const D = X.boss.frostback; ok(ra.ok && d.inv.bone >= D.plate.bone * 3 + D.core.bone && d.inv.rare === 1 && d.money >= D.first.money && d.expedition.cleared[1] === 1, 'the first kill banks plates, core, a rare sample, money and the level 2 keycard');
  const b = win(); b.end('success', 'extracted'); const rare = d.inv.rare, rb = E.settle(d, b); ok(rb.bossDown && !rb.first && d.inv.rare === rare, 'a second kill pays materials only: no second core reward');
  const c = win(); c.end('failed', 'hull'); const d2 = { money: 0, inv: {} }; E.settle(d2, c); ok(!d2.inv.bone && !(d2.expedition.cleared || {})[1], 'dying on the way home loses the haul and the keycard');
  ok(d.hunts === 2 && d.extractions === 2, 'a completed expedition counts as a field run for the lab'); }
console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
