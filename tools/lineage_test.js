// Lineage system tests (headless): node tools/lineage_test.js
// Covers: shared Stage I-II, Stage III resolution per lineage (no Devourer fallback), asset completeness, readiness gating, the divergence transaction (once, reload, skip, dev replay),
// save migration, genetic compatibility anti-exploit rules, divergence screen input safety, the 12 s sequence, containment fit, new-form combat compatibility, punish telemetry.
global.window = global; global.localStorage = { s: {}, getItem(k) { return this.s[k] || null; }, setItem(k, v) { this.s[k] = String(v); }, removeItem(k) { delete this.s[k]; } };
const fs = require('fs');
['data/creatures.js', 'data/forms.js', 'data/roster.js', 'data/lineages.js', 'data/lineage_forms.js', 'data/butcher.js', 'src/combat.js', 'data/ai_profiles.js', 'src/ai.js', 'src/input.js'].forEach(f => require('../' + f));
const B = window.BTK; B.Render = { text() {}, textW: s => s.length * 5, panel() {} }; B.K = B.K || {}; B.sound = () => {};
['data/contracts.js', 'src/enemy.js', 'src/save.js', 'data/lab.js', 'src/lab.js', 'src/ui.js', 'src/lineage.js'].forEach(f => require('../' + f));
const Ln = B.Lineage, L = B.Lab, K = B.K; let fails = 0, n = 0; const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const idle = () => B.emptyInput(), press = (...ks) => { const i = B.emptyInput(); ks.forEach(k => { i[k] = true; i.pressed[k] = true; }); return i; };
function fresh() { B.Save.reset(); Ln.dev = false; const d = B.Save.data; return d; }
function ready2(d) { d.stage = 2; d.beaten = ['leech']; L.lab().growth = 100; d.inv = { biomass: 99, muscle: 99, bone: 99, neural: 99, rare: 9 }; return d; }
const png = f => { const b = fs.readFileSync(f); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };

// ---------------------------------------------------------------- 1 shared stages and resolution
for (const lin of B.LINEAGE_ORDER) { ok(Ln.form(1, lin) === B.STAGES_BASE[1] && Ln.form(2, lin) === B.STAGES_BASE[2], 'Stages I and II are shared by ' + lin); }
ok(Ln.form(3, 'juggernaut').id === 'jug3' && Ln.form(3, 'nightmare').id === 'nm3' && Ln.form(3, 'devourer').id === 'stage3', 'Stage III resolves from the lineage');
ok(Ln.form(4, 'juggernaut').id === 'jug4' && Ln.form(6, 'nightmare').id === 'nm6' && Ln.form(5, 'juggernaut').id === 'jug5' && Ln.form(5, 'nightmare').id === 'nm5', 'Stage IV-VI resolve to the lineage forms, never to Devourer art');
ok(Ln.form(7, 'juggernaut') === null && Ln.form(3, 'nobody') === null, 'unknown stage or lineage resolves to null');
Ln.apply('juggernaut'); ok(B.STAGES[3].id === 'jug3' && B.STAGES[4].id === 'jug4' && B.STAGES[6].id === 'jug6' && B.STAGES[2] === B.STAGES_BASE[2], 'apply(juggernaut) remaps B.STAGES in place');
Ln.apply('devourer'); ok(B.STAGES[3].id === 'stage3' && B.STAGES[4].id === 'stage4' && B.STAGES[6].id === 'specimen007', 'apply(devourer) restores the shipped line'); ok(B.STAGES.indexOf(B.creatures.stage3) === 3, 'hunt lookups by indexOf still work');
const dv = B.creatures.stage3; ok(dv.moves.special1 && dv.anims.special1, 'the shipped Devourer Stage III is untouched');
const ALL = ['jug3', 'jug4', 'jug5', 'jug6', 'nm3', 'nm4', 'nm5', 'nm6'];
// ---------------------------------------------------------------- 2 assets exist and match their manifests
for (const id of ALL) { const d = B.creatures[id]; let good = true, why = '';
  for (const [a, e] of Object.entries(d.anims)) { const f = d.dir + a + '.png'; if (!fs.existsSync(f)) { good = false; why = f; break; } const [w, h] = png(f); if (w !== d.cell[0] * e.frames || h !== d.cell[1]) { good = false; why = f + ' ' + w + 'x' + h; } }
  ok(good, id + ': every animation sheet exists with width = cell x frames ' + why);
  ok(['idle', 'walk', 'attack', 'low', 'crouch', 'jump', 'block', 'lowblock', 'hit', 'guardbreak', 'ko', 'victory'].every(a => d.anims[a]) && d.moves.attack && d.moves.high && d.moves.low, id + ': covers the existing gameplay states');
  ok(!d.temp && d.moves.attack.temp === false && d.moves.high.temp === false && d.moves.low.temp === false, id + ': attack, high and low are rigged (final); every state is rigged and carries its abilities'); }
// ---------------------------------------------------------------- 3 distinct combat identities (data)
{ const j = B.creatures.jug3.stats, d = B.creatures.stage3.stats, v = B.creatures.nm3.stats;
  ok(j.hp > d.hp && d.hp > v.hp && j.armor > (d.armor || 0) && v.speed > d.speed && d.speed > j.speed && v.jumpV > j.jumpV, 'Juggernaut: most health, armor, slowest, low jump; Nightmare: least health, fastest, highest jump');
  ok(B.creatures.jug3.moves.high.dmg > B.creatures.stage3.moves.high.dmg && B.creatures.nm3.moves.attack.box.w > B.creatures.jug3.moves.attack.box.w, 'Juggernaut hits harder, Nightmare reaches farther'); }
// ---------------------------------------------------------------- 4 readiness and the divergence gate
{ const d = ready2(fresh()); ok(Ln.readyList().join() === 'devourer', 'only complete lineages are selectable (juggernaut and nightmare wait for their Stage III combat set)'); ok(!Ln.divergenceOpen(), 'with one playable lineage there is no divergence event');
  L.evolve(); L.applyEvolution(3); ok(d.lineage === 'devourer' && B.STAGES[3].id === 'stage3', 'the plain evolution still gives the Devourer (no behaviour change for the shipped game)'); }
{ const d = ready2(fresh()); Ln.dev = true; ok(Ln.readyList().length === 3 && Ln.divergenceOpen(), 'in dev preview all three are ready and the divergence event opens at Stage II'); d.beaten = []; ok(L.evoStatus().ok === false, 'the existing Stage III requirements (Leech beaten) are unchanged'); d.beaten = ['leech']; }
// ---------------------------------------------------------------- 5 the transaction
{ const d = ready2(fresh()); Ln.dev = true; const g0 = L.lab().growth, b0 = d.inv.muscle, need = L.evoStatus().req;
  ok(!Ln.confirm('unknown') && d.mutation === null && L.lab().growth === g0, 'an invalid lineage changes nothing');
  ok(Ln.confirm('juggernaut') && d.lineage === 'juggernaut' && d.mutation && d.stage === 2, 'confirm records the choice and the pending mutation without advancing the stage yet');
  ok(L.lab().growth === g0 - need.growth && d.inv.muscle === b0 - need.mats.muscle, 'the evolution cost is consumed exactly once');
  ok(!Ln.confirm('nightmare') && d.lineage === 'juggernaut' && L.lab().growth === g0 - need.growth, 'a second confirm (double click, other lineage) is refused and costs nothing');
  const raw = localStorage.getItem('btk.save.v1'); B.Save.load(); ok(d !== B.Save.data && B.Save.data.stage === 3 && B.Save.data.lineage === 'juggernaut' && !B.Save.data.mutation && B.STAGES[3].id === 'jug3', 'a reload in the middle of the sequence completes the mutation once');
  const after = B.Save.data; ok(!Ln.finish(), 'finish() again does nothing'); B.Save.load(); ok(B.Save.data.stage === 3 && B.Save.data.lineage === 'juggernaut' && L.lab().growth === after.lab.growth, 'reloading again changes nothing: no duplicate stage, cost or reward'); }
{ const d = ready2(fresh()); Ln.dev = true; const log = []; const g = { state: 'mutate', mu: { t: 100, dur: 720, lin: 'nightmare', dev: false, from: 2 }, toLab: m => log.push(m) }; Ln.confirm('nightmare'); Ln.endMutation(g); Ln.endMutation(g);
  ok(log.length === 1 && d.stage === 3 && B.Save.data.lineage === 'nightmare' && B.STAGES[3].id === 'nm3', 'skipping completes the same transaction, and a second skip is ignored'); }
{ const d = ready2(fresh()); Ln.dev = true; const snap = JSON.stringify(B.Save.data); const log = []; const g = { state: 'mutate', mu: { t: 0, dur: 720, lin: 'juggernaut', dev: true, from: 2 }, toLab: () => log.push(1) }; Ln.endMutation(g);
  ok(JSON.stringify(B.Save.data) === snap && log.length === 1, 'a developer replay never touches the campaign save'); }
// ---------------------------------------------------------------- 6 save migration
{ localStorage.setItem('btk.save.v1', JSON.stringify({ stage: 4, beaten: ['leech', 'butcher'], lab: { level: 2 } })); B.Save.load(); ok(B.Save.data.lineage === 'devourer' && B.Save.data.divergence === 'done' && B.STAGES[4].id === 'stage4', 'an existing save past Stage II becomes a Devourer and skips the event');
  localStorage.setItem('btk.save.v1', JSON.stringify({ stage: 2, beaten: ['leech'] })); B.Save.load(); ok(!B.Save.data.lineage && B.Save.data.lab.gene && Ln.current() === null, 'a Stage II save stays uncommitted'); ok(fresh().lineage === null && Ln.current() === null, 'a new campaign is uncommitted until Stage III'); }
// ---------------------------------------------------------------- 7 compatibility
{ fresh(); let c = Ln.compat(); ok(c.neutral && c.rec === null, 'no telemetry: the three paths are shown neutrally, nothing recommended');
  Ln.record({ block: 999, guardBreak: 999, heavy: 999 }); const g = Ln.gene(); ok(g.block === 8 && g.guardBreak === 3 && g.heavy === 6, 'each fight adds at most its cap (spamming blocks, guard breaks or heavies cannot jump the score)');
  c = Ln.compat(); ok(c.neutral, 'one fight is not enough evidence to recommend anything'); Ln.record({ block: 8, guardBreak: 3, heavy: 6 }); c = Ln.compat(); ok(!c.neutral && c.rec === 'juggernaut' && c.scores.juggernaut > c.scores.nightmare, 'a defensive record points to the Juggernaut');
  fresh(); Ln.record({ evade: 6, aerial: 5, punish: 4 }); Ln.record({ evade: 6, aerial: 5, punish: 4 }); ok(Ln.compat().rec === 'nightmare', 'evasion, aerial hits and punishes point to the Nightmare');
  fresh(); for (let i = 0; i < 3; i++) { Ln.fed(); Ln.record({ varied: 4 }, { extracted: true }); } for (let i = 0; i < 6; i++) Ln.fed(); ok(Ln.compat().rec === 'devourer', 'feeding, varied attacks and hunts point to the Devourer');
  fresh(); Ln.record({ taken: 9999 }); Ln.record({ taken: 9999 }); ok(Ln.compat().rec === null && Object.values(Ln.compat().scores).every(v => v === 0), 'taking damage never raises any lineage');
  fresh(); Ln.record({ block: 8, evade: 6 }); Ln.record({ block: 8, evade: 6 }); ok(Ln.compat().rec === null || Ln.compat().scores[Ln.compat().rec] >= 20, 'a mixed record gives no forced recommendation (margin rule)');
  fresh(); Ln.record({ evade: 6 }); Ln.record({ evade: 6 }); Ln.record({ evade: 6 }); Ln.record({ evade: 6 }); const sat = Ln.compat().scores.nightmare; for (let i = 0; i < 20; i++) Ln.record({ evade: 6 }); ok(Ln.compat().scores.nightmare - sat < 40, 'a single repeated action saturates (lifetime goal) instead of growing forever'); }
// ---------------------------------------------------------------- 8 divergence screen input safety and the 12 s sequence
{ const d = ready2(fresh()); Ln.dev = true; const log = []; const g = { state: 'lab', t: 0, toLab: m => { log.push('lab'); g.state = 'lab'; }, dv: null }; Ln.begin(g); ok(g.state === 'diverge' && g.dv.step === 'event' && d.stage === 2 && !d.mutation, 'the event starts without spending anything');
  Ln.key(g, 'ok'); ok(g.dv.step === 'event', 'the intro text cannot be skipped in its first 1.5 s by an accidental press'); for (let i = 0; i < 100; i++) Ln.tick(g); Ln.key(g, 'ok'); ok(g.dv.step === 'choose', 'then continues to CHOOSE ITS NATURE');
  Ln.key(g, 'right'); ok(g.dv.sel === 2, 'left / right only inspect a lineage'); Ln.key(g, 'ok'); ok(g.dv.step === 'confirm' && g.dv.focus === 0 && !d.mutation, 'an attack/OK press only opens the confirmation, with CANCEL focused');
  for (let i = 0; i < 40; i++) Ln.tick(g); Ln.key(g, 'ok'); ok(g.dv.step === 'choose' && !d.mutation, 'pressing OK again on the default focus cancels: no accidental commitment');
  Ln.key(g, 'ok'); Ln.key(g, 'left'); Ln.key(g, 'ok'); ok(g.dv.step === 'confirm', 'a press right after opening the confirmation is ignored'); for (let i = 0; i < 40; i++) Ln.tick(g); Ln.key(g, 'ok'); ok(g.state === 'mutate' && d.lineage === 'nightmare' && d.mutation, 'only a deliberate move to INITIATE MUTATION plus OK starts the mutation');
  let ticks = 0; while (g.state === 'mutate' && ticks < 2000) { Ln.tick(g); ticks++; } ok(ticks === 720 - 0 || ticks === 720, 'the sequence lasts 12 seconds (' + ticks + ' ticks)'); ok(d.stage === 3 && B.Save.data.lineage === 'nightmare' && log.includes('lab'), 'and ends in the laboratory with the chosen lineage'); }
{ const d = ready2(fresh()); Ln.dev = true; const g = { state: 'lab', t: 0, toLab: () => {}, dv: null }; Ln.begin(g); g.dv.step = 'choose'; g.dv.sel = 0; Ln.dev = false; Ln.key(g, 'ok'); ok(g.dv.step === 'choose', 'a lineage that is not ready cannot be confirmed'); }
// ---------------------------------------------------------------- 9 containment fit (body + breathing + clearance inside the standard tank)
{ const C = B.LAB, tank = C.chambers.tank1.interior; for (const id of ['jug3', 'nm3']) { const d = B.creatures[id]; ok(d.body.w + 6 <= tank.w - C.clearance && d.body.h + 8 <= tank.h - C.clearance, id + ' fits the standard tank with clearance without scaling (' + d.body.w + 'x' + d.body.h + ' in ' + tank.w + 'x' + tank.h + ')'); } }
{ const C = B.LAB; const bad = []; for (const id of ALL) { const d = B.creatures[id], ch = Object.values(C.chambers).find(c => d.stage >= c.stages[0] && d.stage <= c.stages[1]).interior; if (!(d.body.w + 6 <= ch.w - C.clearance && d.body.h + 8 <= ch.h - C.clearance)) bad.push(id + ' ' + d.body.w + 'x' + d.body.h + ' in ' + ch.w + 'x' + ch.h); }
  ok(bad.map(x => x.split(' ')[0]).join() === 'jug6,nm6', 'every form fits its stage chamber without scaling, except the two Stage VI lineage forms, which need a wider Grand Tank (reported, not shrunk): ' + bad.join('; ')); }
// ---------------------------------------------------------------- 10 the new Stage III forms fight (no crashes, hits land, punish telemetry)
for (const id of ALL) { const m = new B.Match(B.creatures[id], B.creatures.leechFirst, { timer: 999 }); m.phase = 'fight'; m.fighters.forEach(f => { f.state = 'idle'; }); const [a, b] = m.fighters; a.x = 700; b.x = 700 + 50; let hit = false;
  for (let i = 0; i < 400; i++) { const inp = i % 40 === 0 ? press('atk') : i % 97 === 0 ? press('jump') : i % 53 === 0 ? press('low') : i % 71 === 0 ? press('high') : idle(); m.step(inp, idle()); if (m.stats[0].hits.atk + m.stats[0].hits.high + m.stats[0].hits.low > 0) hit = true; }
  ok(hit && isFinite(a.hp) && a.x > 0, id + ' plays a fight: moves resolve and land, no errors'); }
// ---------------------------------------------------------------- 11 lineage abilities
{ const m = new B.Match(B.creatures.nm3, B.creatures.leechFirst, { timer: 999 }); m.phase = 'fight'; m.fighters.forEach(f => { f.state = 'idle'; }); const [a, b] = m.fighters; a.x = 700; b.x = 700 + 120; a.bio = a.stats.bio; let hit = false;
  for (let i = 0; i < 120; i++) { m.step(i === 2 ? press('sp1') : idle(), idle()); if (m.stats[0].hits.special > 0) hit = true; }
  ok(hit && B.creatures.nm3.moves.special1.name === 'PREDATORY DASH', 'Predatory Dash lunges across the gap and lands from distance'); }
{ const m = new B.Match(B.creatures.jug3, B.creatures.stage3, { timer: 999 }); m.phase = 'fight'; m.fighters.forEach(f => { f.state = 'idle'; }); const [a, b] = m.fighters; a.x = 700; b.x = 700 + 50; a.bio = a.stats.bio; const mv = a.def.moves.special1;
  a.state = 'move'; a.moveId = 'special1'; a.moveDef = mv; a.seq = mv.carapace[0]; a.seqT = 0; a.moveHit = false; const hp0 = a.hp; b.state = 'move'; b.moveId = 'attack'; b.moveDef = b.def.moves.attack; b.seq = b.def.moves.attack.active[0]; b.moveHit = false; b.facing = -1; a.facing = 1; b.x = a.x + 20; m.resolve(b, a);
  ok(a.state === 'move' && a.hp < hp0 && a.hp > hp0 - b.def.moves.attack.dmg * 0.5, 'Carapace Guard absorbs a hit without flinching and takes reduced damage'); }
{ const m = new B.Match(B.creatures.stage3, B.creatures.stage3, { timer: 999 }); m.phase = 'fight'; const [a, b] = m.fighters; a.x = 500; b.x = 530; a.state = 'move'; a.moveId = 'attack'; a.seq = a.def.moves.attack.active[0]; a.tick = 0; a.moveHit = false; b.state = 'move'; b.moveId = 'attack'; b.seq = b.def.moves.attack.active[1] + 1; b.tick = 0; b.moveHit = false;
  m.resolve(a, b); ok(m.stats[0].punishes === 1, 'hitting an opponent while it recovers from its own move counts as a punish'); const m2 = new B.Match(B.creatures.stage3, B.creatures.stage3, { timer: 999 }); m2.phase = 'fight'; const [c, e] = m2.fighters; c.x = 500; e.x = 530; c.state = 'move'; c.moveId = 'attack'; c.seq = c.def.moves.attack.active[0]; c.tick = 0; c.moveHit = false; e.state = 'idle'; m2.resolve(c, e); ok(m2.stats[0].punishes === 0 && m2.stats[0].hits.atk === 1, 'a hit on an idle opponent is not a punish'); }
// ---------------------------------------------------------------- 12 every ability of every stage exists, animates and resolves
const ABILS = { jug3: ['CARAPACE GUARD'], jug4: ['CARAPACE GUARD', 'SEISMIC SLAM'], jug5: ['SEISMIC SLAM', 'BONE BREAKER'], jug6: ['BONE BREAKER', 'LIVING FORTRESS'], nm3: ['PREDATORY DASH'], nm4: ['PREDATORY DASH', 'AERIAL REND'], nm5: ['AERIAL REND', 'PHANTOM STRIKE'], nm6: ['PHANTOM STRIKE', 'APEX PREDATOR'] };
for (const id of ALL) { const d = B.creatures[id]; ['special1', 'special2'].slice(0, ABILS[id].length).forEach((sl, i) => ok(d.moves[sl] && d.moves[sl].name === ABILS[id][i] && d.anims[sl] && d.anims[sl].frames === d.moves[sl].seq.length && d.moves[sl].ticks.length === d.moves[sl].seq.length, id + ' ' + sl + ' = ' + ABILS[id][i] + ' with matching frames and ticks'));
  const m = new B.Match(B.creatures[id], B.creatures.leechFirst, { timer: 999 }); m.phase = 'fight'; m.fighters.forEach(f => { f.state = 'idle'; }); const [a] = m.fighters; m.fighters[1].x = 700 + 90; a.x = 700; let err = null;
  try { for (let i = 0; i < 600; i++) { a.bio = a.stats.bio; a.st = a.stats.stamina; m.step(i % 60 === 2 ? press('sp1') : i % 60 === 30 ? press('sp2') : idle(), idle()); } } catch (e) { err = e; }
  ok(!err && isFinite(a.hp), id + ' fires both specials repeatedly without errors ' + (err || '')); }
{ const m = new B.Match(B.creatures.nm5, B.creatures.stage3, { timer: 999 }); m.phase = 'fight'; m.fighters.forEach(f => { f.state = 'idle'; }); const [a, b] = m.fighters; a.x = 700; b.x = 750; const mv = a.def.moves.special2; a.state = 'move'; a.moveId = 'special2'; a.moveDef = mv; a.seq = mv.phase[0]; a.moveHit = false; const hp0 = a.hp;
  b.state = 'move'; b.moveId = 'attack'; b.moveDef = b.def.moves.attack; b.seq = b.def.moves.attack.active[0]; b.moveHit = false; b.facing = -1; b.x = a.x + 20; m.resolve(b, a); ok(a.hp === hp0 && a.state === 'move' && !b.moveHit, 'Phantom Strike is out of phase: the attack passes through and can still connect afterwards'); }
console.log(fails ? '\n' + fails + ' FAILED of ' + n : '\nALL PASSED (' + n + ' checks)'); process.exit(fails ? 1 : 0);
