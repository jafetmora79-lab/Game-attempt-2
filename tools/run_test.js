// Fight run (headless): double-tap a direction and keep holding -> run faster, drain stamina; single tap / release -> normal walk.
global.window = global;
['data/creatures.js', 'data/forms.js', 'data/roster.js', 'data/lineages.js', 'data/lineage_forms.js', 'data/butcher.js', 'data/spitter.js', 'data/vesper.js', 'src/combat.js'].forEach(f => require('../' + f));
const B = window.BTK; let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const inp = o => Object.assign(B.emptyInput(), o || {});
const dirIn = (d, edge) => { const i = inp(d > 0 ? { right: true } : { left: true }); if (edge) i.pressed[d > 0 ? 'right' : 'left'] = true; return i; };
function run(script, hero) {
  const m = new B.Match(B.creatures[hero || 'stage3'], B.creatures.leechFirst, { timer: 60, infiniteHp: [true, true] }); m.phase = 'fight'; const a = m.fighters[0], b = m.fighters[1];
  a.state = 'idle'; b.state = 'idle'; a.x += 200; b.x = a.x + 150; const x0 = a.x, st0 = a.st, tr = [];
  script.forEach(s => { m.step(s, inp()); tr.push(a.running); }); return { dx: a.x - x0, st: st0 - a.st, a, tr };
}
const hold = n => Array.from({ length: n }, () => dirIn(1)), idle = n => Array.from({ length: n }, () => inp());
const walk = run(hold(60)); ok(!walk.tr.some(Boolean), 'holding a direction alone just walks');
const tap = [dirIn(1, true)].concat(idle(4), [dirIn(1, true)], hold(58)); const r = run(tap);
ok(r.tr[10] === true, 'double tap then hold -> running'); ok(r.dx > walk.dx * 1.5, 'running covers much more ground (' + r.dx.toFixed(0) + ' vs ' + walk.dx.toFixed(0) + ')');
ok(r.st > walk.st + 10, 'running costs stamina (' + r.st.toFixed(1) + ')');
const slow = run([dirIn(1, true)].concat(idle(30), [dirIn(1, true)], hold(20))); ok(!slow.tr.some(Boolean), 'two taps too far apart do not run');
const rel = run([dirIn(1, true)].concat(idle(3), [dirIn(1, true)], hold(10), idle(5), hold(10))); ok(rel.tr[17] === false && !rel.tr[rel.tr.length - 1], 'releasing the key stops the run; plain hold afterwards walks');
const back = run([dirIn(-1, true)].concat(idle(3), [dirIn(-1, true)], Array.from({ length: 30 }, () => dirIn(-1)))); ok(back.tr[20] === true && back.dx < 0, 'backward double tap also runs (backdash)');
const tired = run([dirIn(1, true)].concat(idle(3), [dirIn(1, true)], hold(600))); ok(!tired.a.running && tired.a.st >= 0, 'run ends when stamina is spent');
console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
