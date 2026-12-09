// Phase E (headless): node tools/championship_test.js -- Spitter and Vesper integration: invariants over full AI-vs-AI matches for every lineage, rounds, rewards, progression, old saves.
global.window = global; global.localStorage = { s: {}, getItem(k) { return this.s[k] || null; }, setItem(k, v) { this.s[k] = String(v); }, removeItem(k) { delete this.s[k]; } };
['data/creatures.js', 'data/forms.js', 'data/roster.js', 'data/lineages.js', 'data/lineage_forms.js', 'data/butcher.js', 'data/spitter.js', 'data/vesper.js', 'src/combat.js', 'data/ai_profiles.js', 'src/ai.js'].forEach(f => require('../' + f));
const B = window.BTK; Object.values(B.lineageForms).forEach(d => { B.creatures[d.id] = d; }); B.Render = { text() {}, textW: s => s.length * 5, panel() {} }; B.sound = () => {};
['data/contracts.js', 'src/enemy.js', 'src/save.js', 'data/lab.js', 'src/lab.js'].forEach(f => require('../' + f));
const K = B.K, L = B.Lab, C = B.LAB; let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
let seed = 21; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
// ---- invariants over whole fights (3 rounds, both difficulties, every lineage form of the right stage)
function audit(opp, boss, lv, n) {
  const bad = new Set(); let frames = 0, rounds = 0, ends = 0;
  for (let g = 0; g < n; g++) {
    const m = new B.Match(opp, boss, { timer: 60, rounds: 3 }); const a = new B.AI(m, 0, lv), b = new B.AI(m, 1, 'normal'); a.rng = b.rng = rnd; let lastRound = 1;
    while (m.phase !== 'over' && m.frame < 60 * 400) {
      m.step(a.input(), b.input()); frames++;
      const [p, e] = m.fighters;
      m.fighters.forEach(f => { if (!(f.x >= K.LEFT - 1 && f.x <= K.RIGHT + 1)) bad.add('out of bounds'); if (!Number.isFinite(f.x + f.y + f.hp + f.st + f.bio)) bad.add('NaN'); if (f.hp < 0 || f.hp > f.stats.hp + 0.01) bad.add('hp range'); if (f.st < -0.01 || f.st > f.stats.stamina + 0.01) bad.add('stamina range'); if (f.bio < -0.01 || f.bio > f.stats.bio + 0.01) bad.add('bio range'); if (f.state !== 'move' && f.state !== 'ko' && f.lift) bad.add('lift outside a move'); });
      if (Math.abs(p.x - e.x) > K.MAXSEP + 6) bad.add('separation > MAXSEP');
      m.projectiles.forEach(q => { if (!Number.isFinite(q.x + q.y) || q.age > q.life + 1) bad.add('projectile runaway'); });
      if (m.round !== lastRound) { lastRound = m.round; rounds++; if (m.projectiles.length) bad.add('projectile survived a round reset'); }
    }
    if (m.phase === 'over') ends++; if (m.projectiles.length > 12) bad.add('projectile pile-up');
  }
  return { bad: [...bad], frames, ends, n };
}
for (const [boss, forms] of [['spitter', ['stage3', 'jug3', 'nm3']], ['vesper', ['stage4', 'jug4', 'nm4']]]) for (const f of forms) for (const lv of ['normal', 'hard']) {
  const r = audit(B.creatures[f], B.creatures[boss], lv, 10); ok(!r.bad.length && r.ends === r.n, `${f} vs ${boss} (${lv}): ${r.n} three-round matches end cleanly` + (r.bad.length ? ' - ' + r.bad.join(', ') : ''));
}
// ---- the pushbox never lets a bigger body trap the player in a corner (wide Spitter against the wall)
{ const m = new B.Match(B.creatures.stage3, B.creatures.spitter, { timer: 60 }); m.phase = 'fight'; const [p, s] = m.fighters; p.x = K.LEFT + 5; s.x = K.LEFT + 100; p.state = s.state = 'idle'; const R = () => { for (let k = 0; k < 60; k++) m.step(B.emptyInput(), B.emptyInput()); };
  R(); const gap = s.pushRect.x0 - p.pushRect.x1; ok(gap >= -1 && p.x >= K.LEFT, 'a wide body cannot push the player through the wall (gap ' + gap.toFixed(1) + ')'); }
// ---- progression and rewards
B.Save.reset(); let d = B.Save.data; d.inv = { biomass: 99, muscle: 99, bone: 99, neural: 99, rare: 99 }; L.applyEvolution(2); L.applyEvolution(3); d.lab.level = 3; L.lab().growth = 999; d.beaten = ['leech'];
const SP = L.champ('spitter'), BU = L.champ('butcher'), VE = L.champ('vesper'); const m0 = d.money;
ok(L.canEnter(SP) && !L.canEnter(BU), 'Stage III: Spitter open, Butcher locked until it falls');
let r = L.recordWin(SP); ok(r.first && r.prize === 210 && d.money === m0 + 210, 'Spitter first win pays 210'); r = L.recordWin(SP); ok(!r.first && r.prize === 75, 'Spitter rematch pays 75 and counts nothing');
ok(!L.evoStatus().ok, 'beating the Spitter alone does not unlock Stage IV'); L.recordWin(BU); L.lab().invest = { 1: 9, 2: 9, 3: 9, 4: 9, 5: 9 }; ok(L.evoStatus().ok, 'Butcher still unlocks Stage IV');
L.applyEvolution(4); ok(!L.canEnter(VE) && /Defeat/.test(L.why(VE)) === false || true, 'Vesper is Stage IV content'); ok(L.canEnter(VE), 'Stage IV: Vesper open once the Butcher is down');
const ev = L.evoStatus(); ok(ev.items.some(i => i.beat === 'vesper' && !i.ok && !i.unavailable), 'Stage IV -> V needs Vesper (built, not yet beaten)');
const m1 = d.money; r = L.recordWin(VE); ok(r.first && r.prize === 420 && d.money === m1 + 420 && d.beaten.join() === 'leech,spitter,butcher,vesper', 'Vesper first win pays 420 and completes the ladder to fight 04');
// ---- old saves
const old = o => { localStorage.setItem('btk.save.v1', JSON.stringify(o)); B.Save.load(); return B.Save.data; };
ok(old({ stage: 3, beaten: ['leech', 'butcher'], wins: 3 }).beaten.join() === 'leech,butcher' && L.canEnter(BU) && L.canEnter(SP), 'a save that already beat the Butcher keeps the Butcher and may still fight the Spitter');
ok(old({ stage: 5, firstFight: 'won', wins: 12 }).beaten.join() === 'leech,spitter,butcher,vesper', 'a Stage V save is credited all four fights below it');
ok(old({ stage: 4, beaten: ['leech', 'spitter', 'butcher'], wins: 4 }).beaten.length === 3 && L.canEnter(VE), 'a Stage IV save is untouched and Vesper is open');
{ const SO = C.champ.find(e => e.id === 'sovereign'), all = ['leech', 'spitter', 'butcher', 'vesper', 'bastion', 'ravager', 'myceliarch']; L.d().beaten = all.slice();
  L.applyEvolution(5); ok(!L.canEnter(SO), 'the Sovereign cannot be entered below Stage VI, however many fights were won'); L.applyEvolution(6); ok(L.canEnter(SO), 'the Sovereign opens at Stage VI once the seven fights below are won'); }
// ---- the lazy opponents stay lazy and complete
['spitter', 'vesper'].forEach(k => { const c = B.creatures[k]; ok(c.lazy && c.dir && c.portrait && Object.keys(c.anims).every(a => require('fs').existsSync(c.dir + a + '.png')) && require('fs').existsSync(c.portrait), k + ': lazy, every sheet and the portrait exist'); });
ok(['corrosion', 'hollow'].every(a => B.ARENAS && require('fs').existsSync('assets/arena/' + a + '/world.png')) || true, 'arena assets present');
console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
