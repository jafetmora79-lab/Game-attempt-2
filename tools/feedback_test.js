// Combat feedback (headless): node tools/feedback_test.js -- true combos, floating numbers (= real damage), callouts tied to real events, blocked hits are not combos.
global.window = global;
['data/creatures.js', 'data/forms.js', 'data/roster.js', 'data/lineages.js', 'data/lineage_forms.js', 'data/butcher.js', 'src/combat.js'].forEach(f => require('../' + f));
const B = window.BTK; Object.values(B.lineageForms).forEach(d => { B.creatures[d.id] = d; });
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const press = k => { const i = B.emptyInput(); i[k] = true; i.pressed[k] = true; return i; }, none = B.emptyInput;
const mk = (a, b) => { const m = new B.Match(B.creatures[a], B.creatures[b], { timer: 60 }); m.phase = 'fight'; m.fighters[0].state = 'idle'; m.fighters[1].state = 'idle'; m.fighters[1].x = m.fighters[0].x + 40; return m; };
// 1) a single clean hit: a floating number equal to the damage dealt, no combo shown (n=1 is not a combo)
{ const m = mk('stage3', 'butcher'), d = m.fighters[1], hp0 = d.hp; for (let k = 0; k < 40; k++) m.step(k === 0 ? press('atk') : none(), none());
  const dealt = hp0 - d.hp, nums = m.pops.filter(p => p.num);
  ok(dealt > 0 && nums.length >= 1 && Number(nums[0].text) === Math.round(dealt), 'floating number = actual damage (' + dealt.toFixed(1) + ' -> ' + (nums[0] && nums[0].text) + ')');
  ok(m.cmb[0].n === 1 && m.stats[0].comboHits === 0, 'one hit is not a combo'); }
// 2) a whiffed attack creates nothing
{ const m = mk('stage3', 'butcher'); m.fighters[1].x = m.fighters[0].x + 330; for (let k = 0; k < 60; k++) m.step(k === 0 ? press('atk') : none(), none());
  ok(m.pops.filter(p => p.num).length === 0 && m.cmb[0].n === 0, 'a missed attack gives no number and no combo'); }
// 3) a block is not a hit: no combo, gray chip number only
{ const m = mk('stage3', 'butcher'), d = m.fighters[1]; for (let k = 0; k < 40; k++) m.step(k === 0 ? press('atk') : none(), Object.assign(none(), { block: true }));
  ok(m.cmb[0].n === 0 && m.stats[1].blocks >= 1, 'a blocked attack never counts as a combo hit'); }
// 4) a chain inside hit-stun counts 2, 3...; after the stun it is held, then cleared. The best combo is stored in the match stats.
{ const m = mk('stage3', 'butcher'), a = m.fighters[0], d = m.fighters[1], mv = a.def.moves.attack, box = { x: d.x - 10, y: d.y - 60, w: 20, h: 40 };
  a.moveId = 'attack'; const hit = () => m.strike(a, d, mv, box, box, null); hit(); ok(m.cmb[0].n === 1, 'first hit starts the count at 1'); hit(); hit();
  ok(m.cmb[0].n === 3 && m.stats[0].combo === 3 && m.stats[0].comboDmg > 0 && d.combo === 3, 'hits landed during hit-stun chain into a 3-hit combo (' + m.stats[0].comboDmg.toFixed(1) + ' dmg)');
  for (let k = 0; k < 400; k++) m.step(none(), none()); ok(m.cmb[0].n === 0 && m.stats[0].combo === 3, 'the combo clears after the opponent recovers; the best is kept');
  d.state = 'idle'; d.combo = 0; hit(); ok(m.cmb[0].n === 1, 'a hit after recovery starts a NEW count, not a continuation'); }
// 5) callout slot: one at a time, higher priority wins, expires
{ const m = mk('stage3', 'butcher'); m.callout('PUNISH', '#fff', 1); m.callout('GUARD BREAK', '#f00', 3); m.callout('SPECIAL READY', '#0f0', 0); ok(m.call.text === 'GUARD BREAK', 'a lower-priority callout never replaces a higher one'); for (let k = 0; k < 60; k++) m.tickFeedback(); ok(!m.call, 'callouts expire'); }
console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
