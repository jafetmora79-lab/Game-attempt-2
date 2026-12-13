// Developer tool: walks every lineage from Stage I to the final form with the game's own lab rules, counts what must be gathered for each
// evolution (and fails loudly if any step is blocked), then compares the expedition time that takes with the fight time of the same stage.
// The minutes per expedition run are an ASSUMPTION (argument 1, default 2.5); match length and bot win rates are simulated. usage: node tools/pacing_sim.js [runMinutes] [games] [cargoMultiplier] [requirementMultiplier]
global.window = global; global.localStorage = { s: {}, getItem(k) { return this.s[k] || null; }, setItem(k, v) { this.s[k] = String(v); }, removeItem(k) { delete this.s[k]; } };
['data/creatures.js', 'data/forms.js', 'data/roster.js', 'data/lineages.js', 'data/lineage_forms.js', 'data/ending_cells.js', 'data/butcher.js', 'data/spitter.js', 'data/vesper.js', 'data/bastion.js', 'data/ravager.js', 'data/myceliarch.js', 'data/sovereign.js', 'src/combat.js', 'data/ai_profiles.js', 'src/ai.js', 'src/input.js'].forEach(f => require('../' + f));
const B = window.BTK; B.Render = { text() {}, textW: s => s.length * 5, panel() {} }; B.K = B.K || {}; B.sound = () => {};
['data/contracts.js', 'data/expedition.js', 'src/enemy.js', 'src/save.js', 'data/lab.js', 'src/lab.js', 'src/ui.js', 'src/lineage.js'].forEach(f => require('../' + f));
const L = B.Lab, C = B.LAB, X = B.EXPEDITION;
const RUN_MIN = +process.argv[2] || 2.5, N = +process.argv[3] || 30;
const KIND = { biomass: 'biomass', muscle: 'muscle', bone: 'bone', neural: 'genetic', rare: 'sample' };
const weight = m => X.resources[KIND[m]].weight;
// match length and win rate of the scripted player against each championship opponent, with the form the ladder asks for
let seed = 77; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const fight = (pl, op) => { let w = 0, f = 0; for (let g = 0; g < N; g++) { const m = new B.Match(B.creatures[pl] || B.STAGES.find(x => x && x.id === pl), B.creatures[op], { timer: 60, rounds: 3 }), a = new B.AI(m, 0, 'normal', 'default'), b = new B.AI(m, 1, 'normal'); b.setChampion(op === 'leechFirst' ? 'leech' : op, 'normal'); a.rng = b.rng = rnd; let i = 0; for (; i < 40000 && m.phase !== 'over'; i++) m.step(a.input(), b.input()); f += i; if (m.result && m.result.winner === 0) w++; } return { win: w / N, min: f / N / 3600 }; };
const LADDER = { 2: [['stage2', 'leechFirst']], 3: [['stage3', 'spitter'], ['stage3', 'butcher']], 4: [['stage4', 'vesper']], 5: [['stage5', 'bastion'], ['stage5', 'ravager']], 6: [['specimen007', 'myceliarch'], ['specimen007', 'sovereign']] };
const fights = {}; for (const s in LADDER) fights[s] = LADDER[s].map(([p, o]) => Object.assign({ o }, fight(p, o)));
const PLAN = { juggernaut: ['regen', 'carapace', 'muscle'], nightmare: ['reflex', 'muscle', 'metab'], devourer: ['metab', 'carapace', 'muscle'] };
let blocked = 0; const BEAT = { 2: ['leech'], 3: ['spitter', 'butcher'], 4: ['vesper'], 5: ['bastion', 'ravager'] };
for (const lin of Object.keys(PLAN)) {
  B.Save.reset(); const d = B.Save.data; d.stage = 1; d.money = 1e6; const rows = []; let spent = 0, earned = 0;
  for (let st = 1; st <= 5; st++) {
    const got = {}; let lab = 0; const need = (mats) => { for (const m in mats || {}) { got[m] = (got[m] || 0) + mats[m]; L.inv()[m] = (L.inv()[m] || 0) + mats[m]; } };
    d.beaten = (d.beaten || []).concat(BEAT[st] || []);
    const up = () => { const n = C.levels[L.level() + 1]; if (!n) return false; need(n.cost.mats); lab++; return L.upgradeLab(); };
    while (C.levels[L.level()].maxStage < st + 1) if (!up()) break;
    const req = L.evoReq(st, d.lineage || (st >= 2 ? lin : null));
    let guard = 0;
    while (req.invest && L.stageInvest(st) < req.invest && guard++ < 30) {
      const order = PLAN[lin].concat(C.adapt.map(a => a.id)); const owned = id => L.lvl(id);
      const pick = order.map(id => C.adapt.find(a => a.id === id)).filter(a => L.adaptState(a).s === 'buy').sort((a, b) => (PLAN[lin].includes(b.id) - PLAN[lin].includes(a.id)) || (st <= 2 ? owned(a.id) - owned(b.id) : 0))[0];
      if (!pick) { if (!up()) break; continue; }
      need(L.adaptState(pick).cost.mats); L.buyAdapt(pick.id);
    }
    if (st === 2) { d.lineage = d.lineage || (B.Lineage && B.Lineage.choose ? B.Lineage.choose() : lin); d.lineage = lin; }
    need(req.mats); L.lab().growth = req.growth;
    { const now = 1e6 - d.money; spent = now; } earned += (BEAT[st] || []).reduce((a, id) => a + L.champ(id).prize[0], 0);
    const s = L.evoStatus(); if (!s.ok) { blocked++; console.log('BLOCKED', lin, 'stage', st, '->', st + 1, s.items.filter(i => !i.ok).map(i => i.label + ' ' + i.have + '/' + i.need).join(', ')); }
    // cargo: the catalysts by weight, plus growth food (about 1.3 growth per unit of weight from a mixed bag), plus a quarter more for walking past what is not needed
    const cap = X.drones[st >= 5 ? 3 : st >= 3 ? 2 : 1].cargo * (+process.argv[4] || 1), w = Object.keys(got).reduce((a, m) => a + got[m] * weight(m), 0) + req.growth / 1.3, runs = w * (+process.argv[5] || 1) * 1.25 / cap;
    L.evolve(); L.applyEvolution(st + 1);
    const fs = st >= 2 ? fights[st] : [], tries = fs.reduce((a, x) => a + Math.min(4, 1 / Math.max(0.05, x.win)), 0), fm = fs.reduce((a, x) => a + x.min * Math.min(4, 1 / Math.max(0.05, x.win)), 0);
    // fight-only route: rematch the best-paying opponent already unlocked until the catalysts and the growth are covered
    let wins = 0, pm = 0; if (C.spoils && st >= C.spoils.stage) { const pool = fs.map(x => x.o).concat(st > 4 ? ['vesper'] : st === 4 ? ['vesper'] : []), worth = o => Object.keys(C.spoils.by[o]).reduce((a, m) => a + C.spoils.by[o][m] * C.growth[m], 0);
      const best = pool.sort((a, b) => worth(b) - worth(a))[0], pay = C.spoils.by[best], have = {}; const done = () => { let spare = 0; for (const m in have) spare += Math.max(0, have[m] - (got[m] || 0)) * C.growth[m]; return Object.keys(got).every(m => (have[m] || 0) >= got[m]) && spare >= req.growth; };
      while (!done() && wins < 40) { wins++; for (const m in pay) have[m] = (have[m] || 0) + pay[m]; }
      const fx = Object.values(fights).flat().find(x => x.o === best); pm = wins * fx.min; }
    rows.push({ wins, pm, money: spent, earned, st, runs, explore: runs * RUN_MIN, fm, tries, mats: Object.entries(got).map(([m, n]) => m + ' ' + n).join(', '), growth: req.growth, lab });
  }
  console.log('\n' + lin.toUpperCase());
  rows.forEach(r => console.log('  stage ' + r.st + '->' + (r.st + 1) + ': growth ' + r.growth + ' | ' + r.mats + (r.lab ? ' (includes a lab upgrade)' : '') + ' | runs ' + r.runs.toFixed(1) + ' = ' + r.explore.toFixed(0) + ' min exploring | ' + r.tries.toFixed(1) + ' matches = ' + r.fm.toFixed(0) + ' min fighting | money spent so far ' + r.money + ', first-win prizes so far ' + r.earned));
  const late = rows.filter(r => r.wins); console.log('  from Stage IV: forage ' + late.reduce((a, r) => a + r.explore, 0).toFixed(0) + ' min, or fight ' + late.reduce((a, r) => a + r.wins, 0) + ' rematch wins = ' + late.reduce((a, r) => a + r.pm, 0).toFixed(0) + ' min of matches');
  const fin = fights[6].reduce((a, x) => a + x.min * Math.min(4, 1 / Math.max(0.05, x.win)), 0);
  console.log('  TOTAL exploring ' + rows.reduce((a, r) => a + r.explore, 0).toFixed(0) + ' min, fighting ' + (rows.reduce((a, r) => a + r.fm, 0) + fin).toFixed(0) + ' min (of which the two final champions ' + fin.toFixed(0) + ')');
}
console.log('\nfights:', Object.values(fights).flat().map(x => x.o + ' ' + Math.round(x.win * 100) + '% ' + x.min.toFixed(1) + 'min').join(', '));
console.log(blocked ? blocked + ' BLOCKED STEPS' : 'no blocked evolution steps');
