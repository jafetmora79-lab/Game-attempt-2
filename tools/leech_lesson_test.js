// The Leech cues and the one-time lesson (src/leechlesson.js): node tools/leech_lesson_test.js
// Plays the real match code with scripted presses; also proves the layer leaves the fight untouched.
global.window = global;
['data/creatures.js', 'data/forms.js', 'data/roster.js', 'src/combat.js', 'src/input.js'].forEach(f => require('../' + f));
const B = window.BTK; B.Render = { text() {}, textW: s => s.length * 5, panel() {} }; B.sound = () => {}; B.Save = { save() {} };
require('../src/leechlesson.js');
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? 'ok  ' : 'FAIL', m); };
const I = () => B.emptyInput();
function fight(gap, save) {
  const m = new B.Match(B.creatures.stage2, B.creatures.leechFirst, { timer: 60 }); for (let n = 0; m.phase !== 'fight' && n < 900; n++) m.step(I(), I());
  const [p, l] = m.fighters; p.x = 200; l.x = 200 + gap; const g = { mode: 'story', match: m, t: 0, S: () => save };
  return { m, p, l, g, run(inp, lesson = true) { m.step(m.backGuardInput(inp), I()); g.t++; if (lesson) B.LeechLesson.step(g); return B.LeechLesson.cues(g); } };
}
const atk = k => { const i = I(); if (k % 2 === 0) { i.atk = true; i.pressed.atk = true; } return i; };
// block the lunge, then strike back
let save = {}, f = fight(90, save), seen = [], strike = 0, k = 0; f.l.bio = 100; f.l.startMove('special1');
for (let t = 0; t < 200; t++) {
  const blocked = f.m.stats[0].blocks > 0, free = blocked && f.p.state !== 'blockstun' && f.p.state !== 'block';
  let inp = I(); if (!blocked && f.l.state === 'move') inp.left = true; else if (free || f.l.state !== 'move') { if (blocked) { inp = atk(k++); if (f.l.x - f.p.x > 40) inp.right = true; } }
  const c = f.run(inp); if (c.strike) strike++; if (c.lesson && seen[seen.length - 1] !== c.lesson) seen.push(c.lesson);
}
ok(f.m.stats[0].blocks >= 1 && f.l.hp < f.l.stats.hp, 'holding back blocks the lunge and the punish lands');
ok(strike > 0, 'STRIKE shows after a blocked lunge (' + strike + ' ticks)');
ok(seen.length === 4 && /^BLOCK/.test(seen[0]) && /^BLOCKED/.test(seen[1]) && /^KEEP/.test(seen[2]) && /^THAT/.test(seen[3]), 'the lesson walks block, strike back, keep hitting, done: ' + seen.join(' | '));
ok(save.lessonPunish === 1, 'finishing it is remembered');
let c = fight(90, save).run(I()); ok(!c.lesson, 'no lesson in a later fight');
c = fight(90, { beaten: ['leech'] }).run(I()); ok(!c.lesson, 'no lesson for a save that already beat the Leech');
// a lunge that lands shows no STRIKE
f = fight(70, {}); f.l.bio = 100; f.l.startMove('special1'); strike = 0; for (let t = 0; t < 80; t++) if (f.run(I()).strike) strike++;
ok(f.p.hp < f.p.stats.hp && strike === 0, 'no STRIKE when the lunge hits you');
// the reward: the first hit into the opening is double, the next is ordinary
const punish = lesson => { const x = fight(90, {}), dmg = []; x.l.bio = 100; x.l.startMove('special1'); let k = 0, said = false; const call = x.m.callout.bind(x.m); x.m.callout = (t, c, q) => { if (/DOUBLE/.test(t)) said = true; call(t, c, q); };
  for (let t = 0; t < 200; t++) { const blocked = x.m.stats[0].blocks > 0; let i = I(); if (!blocked && x.l.state === 'move') i.left = true; else if (blocked && x.p.state !== 'blockstun' && x.p.state !== 'block') i = atk(k++); const hp = x.l.hp; x.run(i, lesson); if (x.l.hp < hp) dmg.push(+(hp - x.l.hp).toFixed(2)); } return { dmg, said }; };
const on = punish(true), off = punish(false);
ok(on.said && on.dmg[0] === off.dmg[0] * 2 && on.dmg[1] === off.dmg[1], 'first punish hit is double, the rest unchanged: ' + on.dmg + ' vs ' + off.dmg);
f = fight(70, {}); f.l.startMove('attack'); for (let t = 0; t < 60; t++) f.run(I()); ok(!f.m.punishT, 'an ordinary swing opens no bonus');
console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
