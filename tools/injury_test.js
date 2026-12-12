// Specimen health and injury rules: node tools/injury_test.js
global.window = global; global.localStorage = { s: {}, getItem(k) { return this.s[k] || null; }, setItem(k, v) { this.s[k] = String(v); } };
window.BTK = window.BTK || {}; window.BTK.Render = {}; window.BTK.Input = { label: x => x };
['data/creatures.js', 'data/forms.js', 'data/roster.js', 'src/combat.js', 'data/contracts.js', 'src/enemy.js', 'src/save.js', 'data/lab.js', 'src/lab.js'].forEach(f => require('../' + f));
const B = window.BTK, L = B.Lab; let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
B.Save.reset(); const d = B.Save.data; d.stage = 3;
ok(L.injury() === 0 && L.canFight() && !L.atRisk(), 'a fresh specimen is fit');
ok(L.recordDefeat() === 1 && L.canFight() && L.atRisk() && Math.abs(L.hp() - 0.3) < 1e-9, 'first defeat: wounded, may fight again after a warning');
ok(L.recordDefeat() === 2 && !L.canFight(), 'second untreated defeat: critical, no fighting');
ok(L.basicHeal() && L.canFight() && L.injury() === 1 && L.hp() >= 0.6 && L.atRisk(), 'free basic recovery: may fight, still wounded (there is always a way back)');
ok(L.recordDefeat() === 2, 'and one defeat stops it again');
d.money = 0; ok(!L.completeHeal() && L.injury() === 2, 'complete recovery needs the money');
d.money = 100; ok(L.completeHeal() && L.injury() === 0 && L.hp() === 1 && d.money === 100 - L.completeCost(), 'complete recovery clears everything and charges');
L.recordDefeat(); L.lab().hp = 1; ok(L.completeHeal() && L.injury() === 0, 'a wound can be treated even at full health');
L.recordDefeat(); L.setHp(1); L.save(); B.Save.load(); ok(L.injury() === 1, 'the wound is still there after logging back in');
L.lab().injury = 0; L.setHp(0.4); ok(L.atRisk() && L.canFight(), 'low health after a narrow win also warns');
console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
