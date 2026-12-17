// The lineage cues (src/lineagecues.js) and Nightmare's dash follow-up: node tools/lineage_cues_test.js
global.window = global;
['data/creatures.js', 'data/forms.js', 'data/roster.js', 'data/lineages.js', 'data/lineage_forms.js', 'src/combat.js', 'src/input.js'].forEach(f => require('../' + f));
const B = window.BTK; B.Render = { text() {}, textW: s => s.length * 5, panel() {} }; B.sound = () => {};
require('../src/lineagecues.js');
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? 'ok  ' : 'FAIL', m); };
const I = () => B.emptyInput(), press = k => { const i = I(); i[k] = true; i.pressed[k] = true; return i; };
const forms = { juggernaut: B.lineageForms.jug3, nightmare: B.lineageForms.nm3, devourer: B.creatures.stage3 };
function fight(lin, gap, cues = true) {
  const m = new B.Match(forms[lin], B.creatures.leech, { timer: 60 }); for (let n = 0; m.phase !== 'fight' && n < 900; n++) m.step(I(), I());
  const [p, l] = m.fighters; p.x = 200; l.x = 200 + gap; p.bio = 100; const g = { mode: 'story', match: m }, said = [], call = m.callout.bind(m); m.callout = (t, c, pri) => { said.push(t); call(t, c, pri); };
  return { m, p, l, g, said, run(a, b) { m.step(a || I(), b || I()); if (cues) B.LineageCues.step(g); } };
}
for (const [lin, def] of Object.entries(forms)) ok(B.LineageCues.lineageOf(def) === lin, def.id + ' is read as ' + lin);
ok(B.LineageCues.lineageOf(B.creatures.stage2) === null, 'Stage II has no lineage line');
// the opening line goes away
let f = fight('nightmare', 90); ok(B.LineageCues.line(f.g) === null, 'no line once the fight is on'); f.m.phase = 'count'; ok(/FRAGILE/.test(B.LineageCues.line(f.g).text), 'the line is up during the count');
// Juggernaut: the guard soaks a jab and strikes back
f = fight('juggernaut', 60); f.run(press('sp1')); for (let t = 1; t < 70; t++) f.run(I(), t === 7 ? press('atk') : I());
ok(f.said.includes('SOAKED!  AUTO COUNTER') && f.said.includes('1.5X COUNTER!'), 'soak then retaliation are announced');
f = fight('juggernaut', 60); f.run(press('sp1')); for (let t = 1; t < 70; t++) f.run(); ok(!f.said.includes('1.5X COUNTER!'), 'no retaliation call without a soaked hit');
// the shell is up from the press: a jab already on its way is soaked
f = fight('juggernaut', 60); f.run(null, press('atk')); for (let t = 1; t < 60; t++) f.run(t === 4 ? press('sp1') : I()); ok(f.said.includes('SOAKED!  AUTO COUNTER'), 'a guard pressed just after the enemy swings still soaks it');
// the reward: the counter is half again as hard only when the shell soaked something
const counter = jab => { const x = fight('juggernaut', 60); x.f = 0; if (jab) x.run(null, press('atk')); for (let t = 0; t < 70; t++) { const h = x.m.stats[0].hits.special, hp = x.l.hp; x.run(t === (jab ? 3 : 0) ? press('sp1') : I()); if (x.m.stats[0].hits.special > h) return +(hp - x.l.hp).toFixed(3); } return 0; };
const plain = counter(false), soaked = counter(true); ok(plain > 0 && Math.abs(soaked - plain * 1.5) < 0.01, 'soaked counter ' + soaked + ' vs plain ' + plain);
// the SOAKED marker and glow: on from the soak until the counter lands
{ const x = fight('juggernaut', 60); x.run(null, press('atk')); const seen = []; let hitAt = null; for (let t = 0; t < 70; t++) { const h = x.m.stats[0].hits.special; x.run(t === 3 ? press('sp1') : I()); if (x.m.stats[0].hits.special > h) hitAt = t; if (B.LineageCues.armored(x.p)) seen.push(t); }
  ok(seen.length > 0 && hitAt !== null && seen[seen.length - 1] < hitAt && seen.length === seen[seen.length - 1] - seen[0] + 1, 'SOAKED runs unbroken from the soak to the counter (' + seen[0] + '-' + seen[seen.length - 1] + ', hit ' + hitAt + ')'); }
// Nightmare: dash, then the next button links
f = fight('nightmare', 90); let combo = 0; f.run(press('sp1')); for (let t = 1; t < 90; t++) { f.run(t % 4 === 0 ? press('atk') : I()); combo = Math.max(combo, f.l.combo); }
ok(f.m.stats[0].hits.special > 0 && combo >= 2 && !f.said.includes('KEEP ATTACKING!'), 'dash then follow-up: ' + f.said.join(' | '));
// Devourer: the bite feeds
f = fight('devourer', 70); f.p.hp = 40; f.run(press('sp1')); for (let t = 1; t < 70; t++) f.run(); ok(f.said.includes('FED  +5 HP') && f.p.hp === 45, 'the bite announces what it healed');
f = fight('devourer', 70); f.run(press('sp1')); for (let t = 1; t < 70; t++) f.run(); ok(!f.said.some(s => /FED/.test(s)), 'no FED call at full health');
// PURSUIT: the tag is up exactly while the dash has connected and a follow-up is still legal; the follow-up landing is counted
{ const x = fight('nightmare', 90); const on = []; let chained = false; x.run(press('sp1')); for (let t = 1; t < 90; t++) { x.run(t % 3 === 0 ? press('atk') : I()); const st = B.LineageCues.state(); const dash = x.p.state === 'move' && x.p.moveDef.name === 'PREDATORY DASH'; if (st && st.pur) { on.push(t); if (!(dash && x.p.moveHit)) chained = true; } }
  const s0 = x.m.stats[0]; ok(on.length > 0 && !chained && on.every((v, i) => !i || v === on[i - 1] + 1), 'PURSUIT is up only while the dash has hit and is still running (' + on.length + ' ticks)');
  ok(s0.pursuits === 1 && s0.pursuitHits === 1 && x.said.includes('PURSUIT!'), 'the follow-up is counted once and acknowledged (' + s0.pursuits + '/' + s0.pursuitHits + ')'); }
{ const x = fight('nightmare', 90); x.p.bio = 0; x.run(press('sp1')); for (let t = 1; t < 60; t++) x.run(); const st = B.LineageCues.state(); ok(!(st && st.pur), 'no PURSUIT tag when the dash cannot be paid for or missed'); }
{ const x = fight('nightmare', 200); x.run(press('sp1')); let any = false; for (let t = 1; t < 60; t++) { x.run(); if (B.LineageCues.state().pur) any = true; } ok(!any, 'a missed dash never shows PURSUIT'); }
// results telemetry: soaks, retaliation damage, feeds
{ const x = fight('juggernaut', 60); x.run(null, press('atk')); for (let t = 0; t < 70; t++) x.run(t === 3 ? press('sp1') : I()); const q = x.m.stats[0]; ok(q.soaks >= 1 && q.retals === 1 && q.retalDmg > 0, 'soaks ' + q.soaks + ', retaliations ' + q.retals + ', retaliation damage ' + (q.retalDmg || 0).toFixed(1)); }
{ const x = fight('devourer', 70); x.p.hp = 40; x.run(press('sp1')); for (let t = 1; t < 70; t++) x.run(); ok(x.m.stats[0].feeds === 1 && x.m.stats[0].healed === 5, 'one feeding bite, 5 HP recovered'); }
for (const lin of Object.keys(forms)) { const play = on => { const x = fight(lin, 70, on); for (let t = 0; t < 200; t++) x.run(t % 40 === 0 ? press('sp1') : t % 7 === 0 ? press('atk') : I(), t % 23 === 0 ? press('atk') : I()); return JSON.stringify(x.m.fighters.map(q => [q.hp, q.st, q.bio, q.x, q.state])); }; ok(play(true) === play(false), lin + ': the cues do not change the fight'); }
console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
