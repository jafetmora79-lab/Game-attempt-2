// node tools/combo_special_test.js - every specimen form can link a special from each ground attack, and one special into the other
global.window = global; global.localStorage = { s: {}, getItem(k) { return this.s[k] || null; }, setItem(k, v) { this.s[k] = String(v); }, removeItem(k) { delete this.s[k]; } };
['data/creatures.js', 'data/forms.js', 'data/roster.js', 'data/lineage_forms.js', 'data/butcher.js', 'src/combat.js'].forEach(f => require('../' + f));
const B = window.BTK; B.Render = {}; let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } };
const press = k => { const i = B.emptyInput(); i[k] = true; i.pressed[k] = true; return i; }, idle = () => B.emptyInput();
const forms = Object.assign({}, B.lineageForms); ['stage3', 'stage4', 'stage5', 'stage6'].forEach(k => { forms[k] = B.creatures[k]; });
let tried = 0;
for (const [id, def] of Object.entries(forms)) {
  const sp = ['special1', 'special2'].filter(k => def.moves[k] && !def.moves[k].utility), from = [['attack', 'atk'], ['high', 'high'], ['low', 'low']].filter(q => def.moves[q[0]]);
  const pairs = []; from.forEach(f => sp.forEach(s => pairs.push([f[0], f[1], s]))); if (sp.length > 1) pairs.push(['special1', 'sp1', 'special2'], ['special2', 'sp2', 'special1']);
  for (const [first, key, next] of pairs) {
    const m = new B.Match(def, B.creatures.butcher, { timer: 999 }); m.phase = 'fight'; const [a, b] = m.fighters; a.state = b.state = 'idle'; a.x = 500; b.x = 560; a.bio = a.stats.bio; b.hp = b.stats.hp = 9999;
    m.step(press(key), idle()); let sent = false, linked = false, best = 0;
    for (let t = 0; t < 200; t++) { const send = a.moveHit && !sent && a.moveId === first; if (send) { sent = true; a.bio = a.stats.bio; a.st = a.stats.stamina; }
      m.step(send ? press(next === 'special1' ? 'sp1' : 'sp2') : idle(), idle()); if (a.moveId === next) linked = true; best = Math.max(best, b.combo); }
    if (!sent) continue; tried++;
    ok(linked, id + ' ' + first + ' -> ' + next + ' does not start');
    ok(best >= 2, id + ' ' + first + ' -> ' + next + ' is not a combo (' + best + ' hit)');
  }
}
ok(tried > 60, 'only ' + tried + ' links could be tried');
// a full three-hit string still ends in the special (the fourth, finishing hit)
for (const key of ['sp1', 'sp2']) { const m = new B.Match(B.creatures.stage5, B.creatures.butcher, { timer: 999 }); m.phase = 'fight'; const [a, b] = m.fighters; a.state = b.state = 'idle'; a.x = 500; b.x = 560; a.bio = a.stats.bio; b.hp = b.stats.hp = 9999; const seq = ['atk', 'low', 'atk', key]; let k = 0, best = 0, used = false; for (let t = 0; t < 220; t++) { m.step(k < 4 && t >= k * 12 ? press(seq[k++]) : idle(), idle()); best = Math.max(best, b.combo); if (/^special/.test(a.moveId || '')) used = true; } ok(used && best === 4, 'attack, low, attack, ' + key + ' ends in the special (' + best + ' hits)'); }
console.log(fails ? fails + ' FAILURES' : 'ALL PASSED (' + tried + ' links)'); process.exit(fails ? 1 : 0);
