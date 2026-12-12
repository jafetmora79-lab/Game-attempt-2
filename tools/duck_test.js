// Ducking goes under mid strikes, and a blocked or ducked attack can be punished: node tools/duck_test.js
global.window = global; global.localStorage = { s: {}, getItem(k) { return this.s[k] || null; }, setItem(k, v) { this.s[k] = String(v); } };
['data/creatures.js', 'data/forms.js', 'data/roster.js', 'data/lineages.js', 'data/lineage_forms.js', 'data/butcher.js', 'data/spitter.js', 'data/vesper.js', 'data/bastion.js', 'data/ravager.js', 'data/myceliarch.js', 'data/sovereign.js', 'src/combat.js', 'data/ai_profiles.js', 'src/ai.js', 'src/input.js'].forEach(f => require('../' + f));
const B = window.BTK, I = B.emptyInput; let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
Object.values(B.lineageForms).forEach(d => { B.creatures[d.id] = d; });
const press = (...a) => { const i = I(); a.forEach(k => { i[k] = i.pressed[k] = true; }); return i; }, hold = k => { const i = I(); i[k] = true; return i; };
const fight = (p, o) => { const m = new B.Match(B.creatures[p], B.creatures[o], { rounds: 3 }); while (m.phase !== 'fight') m.step(I(), I()); return m; };
// the champion throws one move at a hero who does `mine` (a function of the frame); returns what happened
const swing = (hero, champ, key, gap, mine) => { const m = fight(hero, champ), [a, b] = m.fighters; a.x = 560; b.x = 560 + gap; for (let n = 0; n < 4; n++) m.step(mine(-1, m), I()); const hp = a.hp; m.step(mine(0, m), press(key)); for (let n = 1; n < 50; n++) m.step(mine(n, m), I()); return { m, lost: hp - a.hp, punishes: m.stats[0].punishes, foeLost: b.stats.hp - b.hp }; };
for (const hero of ['stage2', 'stage3', 'stage4', 'stage5', 'stage6', 'jug4', 'nm4']) {
  const stand = swing(hero, 'leechFirst', 'atk', 55, () => I()), duck = swing(hero, 'leechFirst', 'atk', 55, () => hold('crouch'));
  ok(stand.lost > 0 && duck.lost === 0, hero + ': the Leech bite hits standing (' + Math.round(stand.lost) + ') and passes over a duck');
}
ok(swing('stage3', 'leechFirst', 'low', 55, () => hold('crouch')).lost > 0, 'a low sweep still hits a duck');
// block, then answer as soon as free
const counter = (hero, key) => swing(hero, 'leechFirst', key, 55, (n, m) => { const a = m.fighters[0]; if (n < 0) return I(); if (a.stats && m.stats[0].blocks) return a.state === 'blockstun' ? I() : (n % 2 ? press('atk') : I()); const i = I(); i.block = true; if (key === 'low') i.crouch = true; return i; });
for (const k of ['atk', 'high', 'low']) { const r = counter('stage3', k); ok(r.punishes >= 1 && r.foeLost > 0, 'a blocked Leech ' + k + ' can be punished'); }
// duck, then answer
{ const r = swing('stage3', 'leechFirst', 'atk', 55, n => n < 11 ? hold('crouch') : (n % 2 ? press('atk') : I())); ok(r.punishes >= 1 && r.lost === 0, 'a ducked bite can be punished'); }
console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
