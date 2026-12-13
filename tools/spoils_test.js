// Tissue paid for championship wins from the third evolution on: node tools/spoils_test.js
global.window = global; global.localStorage = { s: {}, getItem(k) { return this.s[k] || null; }, setItem(k, v) { this.s[k] = String(v); }, removeItem(k) { delete this.s[k]; } };
['data/creatures.js', 'data/forms.js', 'data/roster.js', 'data/lineages.js', 'data/lineage_forms.js', 'data/ending_cells.js', 'data/butcher.js', 'src/combat.js', 'data/ai_profiles.js', 'src/ai.js', 'src/input.js'].forEach(f => require('../' + f));
const B = window.BTK; B.Render = { text() {}, textW: s => s.length * 5, panel() {} }; B.K = B.K || {}; B.sound = () => {};
['data/contracts.js', 'src/enemy.js', 'src/save.js', 'data/lab.js', 'src/lab.js'].forEach(f => require('../' + f));
const L = B.Lab; let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? 'ok  ' : 'FAIL', m); };
const fresh = st => { B.Save.reset(); const d = B.Save.data; d.stage = st; d.money = 0; d.inv = {}; return d; };
ok(B.LAB.champ.every(e => B.LAB.spoils.by[e.id] && Object.keys(B.LAB.spoils.by[e.id]).every(m => B.MATERIALS[m])), 'every champion has a payout in known materials');
let d = fresh(3); ok(L.paySpoils(L.champ('butcher')) === null && !Object.keys(d.inv).length, 'nothing is paid before Stage IV');
d = fresh(4); let r = L.paySpoils(L.champ('vesper')); ok(r && d.inv.muscle === 5 && d.inv.neural === 4, 'a Stage IV win is banked');
r = L.paySpoils(L.champ('vesper')); ok(r && d.inv.muscle === 10, 'a rematch pays again');
for (let i = 0; i < 10; i++) r = L.paySpoils(L.champ('vesper'));
ok(B.MAT_ORDER.every(m => (d.inv[m] || 0) <= L.storeCap(m)) && r.money > 0 && d.money > 0, 'storage limits hold and the overflow is sold');
ok((d.scrap || 0) === 0, 'no scrap is paid');
console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
