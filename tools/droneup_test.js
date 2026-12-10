/* the drone refit cinematic: its timeline, its arm geometry and its skip. node tools/droneup_test.js */
const fs = require('fs'), vm = require('vm'), path = require('path');
const sandbox = { window: {}, Math, console }; sandbox.window.BTK = { sound() {} }; vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'droneup.js'), 'utf8'), sandbox);
const D = sandbox.window.BTK.DroneUp, T = D.T;
let fails = 0; const check = (name, ok) => { console.log((ok ? 'ok   ' : 'FAIL ') + name); if (!ok) fails++; };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
for (const tier of Object.keys(D.PLANS)) {
  const plan = D.PLANS[tier], parts = plan.regions.map(r => r[0]), CX = 120;
  check('MK ' + tier + ': every region starts as the old drone', parts.every(p => D.stateAt(plan, p, 0) === 'old'));
  check('MK ' + tier + ': every region ends as the new drone before the lamps turn green', parts.every(p => D.stateAt(plan, p, T.green) === 'new'));
  const swap = [plan.remove, plan.install].map(l => l.find(j => j.part === 'tank'));
  check('MK ' + tier + ': the tank is lifted out and the new one carried in before the scan', !!swap[0] && !!swap[1] && swap[0].at < swap[1].at && swap[1].at < T.scan);
  const rank = { old: 0, bare: 1, dim: 2, new: 3 };
  check('MK ' + tier + ': no region ever goes back', parts.every(p => { let r = 0; for (let t = 0; t <= T.done; t++) { const n = rank[D.stateAt(plan, p, t)]; if (n < r) return false; r = n; } return true; }));
  let len = 0, jump = 0, cross = 0, contact = 0, prev = {};
  const U = dist(D.solve(60, 60).S, D.solve(60, 60).E), F = dist(D.solve(60, 60).E, D.solve(60, 60).W);
  for (let t = 0; t <= T.done; t++) {
    const arm = {};
    for (const side of [-1, 1]) {
      const a = arm[side] = D.armAt(plan, side, t);
      len = Math.max(len, Math.abs(dist(a.S, a.E) - U), Math.abs(dist(a.E, a.W) - F));
      if (prev[side]) jump = Math.max(jump, dist(a.S, prev[side].S), dist(a.E, prev[side].E));
      prev[side] = a;
    }
    // both are solved as left arms (the right is mirrored): neither tip may pass the middle
    if (arm[-1].tip[0] > CX + 1 || arm[1].tip[0] > CX + 1) cross++;
  }
  for (const j of plan.weld) for (let k = 0; k < 14; k++) { const a = D.armAt(plan, j.arm, j.at + k), x = 84 + j.xy[0], tip = j.arm < 0 ? a.tip[0] : CX * 2 - a.tip[0]; contact = Math.max(contact, Math.hypot(tip - x, a.tip[1] - (28 + j.xy[1]))); }
  check('MK ' + tier + ': arm segments keep their length (worst ' + len.toFixed(3) + ' px)', len < 0.01);
  check('MK ' + tier + ': joints never teleport (largest step ' + jump.toFixed(1) + ' px a tick)', jump < 45);
  check('MK ' + tier + ': the two arms never cross the middle', cross === 0);
  check('MK ' + tier + ': welding sparks sit on the torch tip', contact < 0.5);
}
const ui = { t: 1000, droneUp: D.start ? { t: 5, t0: 995, last: 5, from: 1, to: 2 } : null };
D.press(ui); check('a click in the first moments is ignored', ui.droneUp.t === 5);
ui.droneUp.t = 100; D.press(ui); check('the first click skips to the end', ui.droneUp && ui.droneUp.t === T.done);
D.press(ui); check('the click that skipped cannot also close it', !!ui.droneUp);
ui.droneUp.t = T.done + 30; D.press(ui); check('the next click closes it', ui.droneUp === null);
check('the cinematic never touches money, tiers or the save', !/buyDrone|spend\(|BTK\.Save|B\.Save|B\.Lab/.test(fs.readFileSync(path.join(__dirname, '..', 'src', 'droneup.js'), 'utf8')));
console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
