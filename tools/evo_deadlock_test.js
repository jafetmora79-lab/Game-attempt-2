// Buying everything possible at every stage must never stop the next evolution: node tools/evo_deadlock_test.js
global.window = global; global.localStorage = { s: {}, getItem(k) { return this.s[k] || null; }, setItem(k, v) { this.s[k] = String(v); } };
require('../data/creatures.js'); require('../data/forms.js'); require('../data/roster.js'); require('../src/combat.js');
window.BTK.Render = {}; window.BTK.Input = { label: x => x }; require('../data/contracts.js'); require('../src/enemy.js'); require('../src/save.js'); require('../data/lab.js'); require('../src/lab.js');
const B = window.BTK, L = B.Lab, C = B.LAB; let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
for (const lineage of ['devourer', 'juggernaut', 'nightmare']) for (const hoard of [true, false]) {
  B.Save.reset(); const d = B.Save.data;
  for (let st = 1; st <= 5; st++) {
    d.stage = st; if (st >= 3) d.lineage = lineage; L.lab().level = st < 3 ? 1 : st < 5 ? 2 : 3; d.money = 1e6; Object.keys(B.MATERIALS).forEach(k => { L.inv()[k] = 1e4; });
    const need = L.evoReq(st).invest; let guard = 0;
    for (let bought = true; bought && guard++ < 50;) { bought = false; if (!hoard && L.stageInvest(st) >= need) break; for (const a of C.adapt) if ((hoard || L.stageInvest(st) < need) && L.buyAdapt(a.id)) bought = true; }
    ok(L.stageInvest(st) >= need, lineage + (hoard ? ', buying all it can' : ', buying only what is needed') + ': stage ' + st + ' reaches ' + L.stageInvest(st) + '/' + need + ' upgrades (' + L.totalInvest() + ' carried)');
  }
}
console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
