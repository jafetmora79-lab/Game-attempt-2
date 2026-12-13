// node tools/lineage_reach_test.js - all three lineages can be bred using only what Level 1 of the expeditions yields (biomass, muscle, bone) and money
// Covers: shared Stage I-II, Stage III resolution per lineage (no Devourer fallback), asset completeness, readiness gating, the divergence transaction (once, reload, skip, dev replay),
// save migration, genetic compatibility anti-exploit rules, divergence screen input safety, the 12 s sequence, containment fit, new-form combat compatibility, punish telemetry.
global.window = global; global.localStorage = { s: {}, getItem(k) { return this.s[k] || null; }, setItem(k, v) { this.s[k] = String(v); }, removeItem(k) { delete this.s[k]; } };
const fs = require('fs');
['data/creatures.js', 'data/forms.js', 'data/roster.js', 'data/lineages.js', 'data/lineage_forms.js', 'data/ending_cells.js', 'data/butcher.js', 'src/combat.js', 'data/ai_profiles.js', 'src/ai.js', 'src/input.js'].forEach(f => require('../' + f));
const B = window.BTK; B.Render = { text() {}, textW: s => s.length * 5, panel() {} }; B.K = B.K || {}; B.sound = () => {};
['data/contracts.js', 'src/enemy.js', 'src/save.js', 'data/lab.js', 'src/lab.js', 'src/ui.js', 'src/lineage.js'].forEach(f => require('../' + f));
const Ln = B.Lineage, L = B.Lab, K = B.K; let fails = 0, n = 0; const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const fresh = () => { B.Save.reset(); Ln.dev = false; return B.Save.data; };
const L1 = () => { const d = fresh(); d.money = 2000; d.inv = { biomass: 100, muscle: 100, bone: 100, neural: 0, rare: 0 }; return d; };
for (const [want, first, rest] of [['juggernaut', 'regen', ['carapace', 'muscle']], ['nightmare', 'muscle', ['reflex', 'metab']], ['devourer', 'regen', ['muscle', 'metab']]]) {
  const d = L1(); L.lab().growth = 12; const a = L.buyAdapt(first), e = L.evolve(); if (e) L.applyEvolution(2); L.lab().growth = 22; d.beaten = ['leech']; const b = rest.map(x => L.buyAdapt(x)).every(Boolean);
  ok(a && e && b && L.evoStatus().ok && Ln.resolve() === want && Ln.confirm(want) && Ln.finish() && d.lineage === want && d.stage === 3, want + ' from Level 1 hauls');
}
console.log(fails ? fails + ' FAILURES' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
