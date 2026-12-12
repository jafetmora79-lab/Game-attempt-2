// Champion ladder, repeat-parry, armor, rage and air combos: node tools/difficulty_test.js
global.window = global; global.localStorage = { s: {}, getItem(k) { return this.s[k] || null; }, setItem(k, v) { this.s[k] = String(v); } };
['data/creatures.js', 'data/forms.js', 'data/roster.js', 'data/lineages.js', 'data/lineage_forms.js', 'data/butcher.js', 'data/spitter.js', 'data/vesper.js', 'data/bastion.js', 'data/ravager.js', 'data/myceliarch.js', 'data/sovereign.js', 'src/combat.js', 'data/ai_profiles.js', 'src/ai.js', 'src/input.js'].forEach(f => require('../' + f));
const B = window.BTK, I = B.emptyInput; let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
Object.values(B.lineageForms).forEach(d => { B.creatures[d.id] = d; });
const press = (...a) => { const i = I(); a.forEach(k => { i[k] = i.pressed[k] = true; }); return i; };
const fight = (p, o, opts) => { const m = new B.Match(B.creatures[p], B.creatures[o], Object.assign({ rounds: 3 }, opts || {})); while (m.phase !== 'fight') m.step(I(), I()); return m; };
const near = (m, gap) => { m.fighters[0].x = 560; m.fighters[1].x = 560 + gap; };

// the ladder climbs
const skill = id => { const m = fight('stage3', 'butcher'), ai = new B.AI(m, 1, 'normal'); ai.setChampion(id, 'normal'); return { p: ai.p, cfg: m.cfg, ai, m }; };
const order = ['leech', 'spitter', 'butcher', 'vesper', 'bastion', 'ravager', 'myceliarch', 'sovereign'];
ok(order.every((id, i) => !i || (skill(id).p.reaction <= skill(order[i - 1]).p.reaction && skill(id).p.block >= skill(order[i - 1]).p.block)), 'each champion reacts at least as fast and guards at least as well as the one before');
ok(skill('leech').p.reaction >= 16 && skill('sovereign').p.reaction <= 9, 'from a slow first champion to a sharp last one');
{ const s = skill('butcher'), r1 = s.ai.p.reaction; s.m.round = 3; s.ai.tune(); ok(s.ai.p.reaction < r1, 'round 3 is sharper than round 1'); const me = s.m.fighters[1], a3 = s.ai.p.aggression; me.hp = me.stats.hp * 0.2; s.ai.escalate(me); ok(s.ai.p.aggression > a3 && s.m.call && s.m.call.text === 'RAGE', 'under 30% health it rages, and says so'); }
{ const m = fight('stage3', 'butcher'), ai = new B.AI(m, 1, 'easy'); ai.setChampion('sovereign', 'easy'); ok(!m.cfg.launch[1] && !m.cfg.armor[1] && m.cfg.read[1] === 3 && m.cfg.read[0] === 0, 'easy keeps it gentler, and the rules never apply to the player'); }

// the third identical jab is parried; mixing is not
const jabs = seq => { const m = fight('stage3', 'butcher', { read: [0, 3] }), [a, b] = m.fighters; let parried = 0; seq.forEach(k => { near(m, 45); a.state = 'idle'; b.state = 'idle'; a.st = a.stats.stamina; b.invuln = 0; const hp = b.hp; m.step(press(k), I()); for (let n = 0; n < 30; n++) m.step(I(), I()); if (m.readAt && m.frame - m.readAt[1] < 35) parried++; }); return { parried, m }; };
ok(jabs(['atk', 'atk']).parried === 0 && jabs(['atk', 'atk', 'atk']).parried === 1, 'the third jab in a row is parried');
ok(jabs(['atk', 'low', 'atk', 'low', 'atk', 'high']).parried === 0, 'mixing attacks is never parried');

// armor: a jab does not stop a champion's heavy swing
{ const m = fight('stage3', 'butcher', { armor: [0, true] }), [a, b] = m.fighters; near(m, 45); m.step(I(), press('high')); const hp = b.hp; m.step(press('atk'), I()); for (let n = 0; n < 12; n++) m.step(I(), I()); ok(b.hp < hp && b.state === 'move' && b.moveId === 'high', 'the heavy swing carries on through a jab (' + b.state + ')'); }

// air combos: every advanced form can launch and land more than one hit in the air
const juggle = (p, o, side, opts) => { let best = 0, launched = false;
  for (let d = 8; d <= 30; d += 2) { const m = fight(p, o, opts), [a, b] = m.fighters, att = m.fighters[side], def = m.fighters[1 - side]; near(m, 40); const send = i => (side === 0 ? m.step(i, I()) : m.step(I(), i)), dir = side === 0 ? 'right' : 'left';
    send(press('high')); let k = 0; while (!def.launched && k++ < 60) send(I()); if (!def.launched) continue; launched = true; for (let n = 0; n < d; n++) send(I()); const j = press('jump', 'atk'); j[dir] = true; send(j); let hits = 0, hp = def.hp;
    for (let n = 0; n < 90; n++) { const h = n % 4 < 2 ? press('atk') : I(); h[dir] = true; send(h); if (def.hp < hp) { hp = def.hp; if (def.y < def.ground - 1) hits++; } } best = Math.max(best, hits); }
  return { launched, best }; };
for (const f of ['stage4', 'stage5', 'stage6', 'jug4', 'jug6', 'nm4', 'nm6']) { const r = juggle(f, 'butcher', 0); ok(r.launched && r.best >= 2, f + ' launches and lands ' + r.best + ' hits in the air'); }
ok(!juggle('stage3', 'butcher', 0).launched, 'Stage III still has no launcher');
for (const o of ['ravager', 'myceliarch', 'sovereign']) { const r = juggle('stage6', o, 1, { launch: [false, true] }); ok(r.launched && r.best >= 1, o + ' can launch you and follow (' + r.best + ')'); }
ok(!juggle('stage6', 'sovereign', 1).launched, 'but only in a championship fight that gives it the launcher');
console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
