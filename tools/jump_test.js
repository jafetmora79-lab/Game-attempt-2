// Jump-over agility (headless): node tools/jump_test.js -- every playable form must be able to jump over every opponent from point-blank and from mid range, and land on the other side.
global.window = global;
['data/creatures.js', 'data/forms.js', 'data/roster.js', 'data/lineages.js', 'data/lineage_forms.js', 'data/butcher.js', 'data/spitter.js', 'data/vesper.js', 'src/combat.js'].forEach(f => require('../' + f));
const B = window.BTK; Object.values(B.lineageForms).forEach(d => { B.creatures[d.id] = d; });
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const inp = o => Object.assign(B.emptyInput(), o || {}), press = (k, extra) => { const i = inp(extra); i[k] = true; i.pressed[k] = true; return i; };
const heroes = ['stage2', 'stage3', 'stage4', 'stage5', 'specimen007'].concat(Object.keys(B.lineageForms)), foes = ['leechFirst', 'butcher', 'spitter', 'vesper'];
function cross(h, f, gap) {
  const m = new B.Match(B.creatures[h], B.creatures[f], { timer: 60 }); m.phase = 'fight'; const a = m.fighters[0], b = m.fighters[1]; a.state = 'idle'; b.state = 'idle'; b.x = a.x + gap; m.separate();
  const side0 = Math.sign(b.x - a.x); let peak = 0;
  for (let k = 0; k < 90; k++) { m.step(k === 0 ? press('jump', { right: true }) : inp({ right: k < 40 }), inp()); peak = Math.max(peak, a.ground - a.y); if (k > 5 && a.state !== 'air' && a.y >= a.ground - 0.01) { if (k > 40) break; } }
  return { crossed: Math.sign(b.x - a.x) !== side0 && Math.abs(b.x - a.x) > 8, peak, air: a.stats.jumpV };
}
let bad = [];
heroes.forEach(h => foes.forEach(f => [60, 100].forEach(g => { const r = cross(h, f, g); if (!r.crossed) bad.push(h + ' vs ' + f + ' @' + g + ' (peak ' + r.peak.toFixed(0) + ')'); })));
ok(!bad.length, 'every form can jump over every opponent (point-blank and mid range)' + (bad.length ? ': ' + bad.length + ' failures e.g. ' + bad.slice(0, 5).join('; ') : ' - ' + heroes.length * foes.length * 2 + ' cases'));
console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
