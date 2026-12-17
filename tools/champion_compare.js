// Controlled champion comparison (headless, seeded): node tools/champion_compare.js [matches=40]
// Player = a scripted bot (B.AI side 0) at a fixed SKILL ('normal' or 'hard'); the champion = the real championship set-up at Normal difficulty
// (setChampion + toughen, as src/main.js does), best of 1. Identical seeds for every cell. "bot skill" is NOT the game's difficulty setting.
const fs = require('fs'); global.window = global;
['data/creatures.js', 'data/forms.js', 'data/roster.js', 'data/lineages.js', 'data/lineage_forms.js', 'data/spitter.js', 'data/butcher.js', 'data/bastion.js', 'data/vesper.js', 'src/combat.js', 'data/ai_profiles.js', 'src/ai.js'].forEach(f => require('../' + f));
const B = window.BTK, ONLY = process.env.ONLY, N = +process.argv[2] || 40, seeded = s => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
const STAGE = { spitter: 3, butcher: 3, vesper: 4, bastion: 5 }, FORM = { juggernaut: n => B.lineageForms['jug' + n], nightmare: n => B.lineageForms['nm' + n], devourer: n => B.creatures['stage' + n] };
function cell(champ, lin, skill) {
  let w = 0, len = 0, hp = 0;
  for (let g = 0; g < N; g++) {
    Math.random = seeded(g * 7 + 5); const m = new B.Match(FORM[lin](STAGE[champ]), B.creatures[champ], { timer: 60 }); while (m.phase !== 'fight') m.step(B.emptyInput(), B.emptyInput());
    const me = new B.AI(m, 0, skill), foe = new B.AI(m, 1, 'normal'); me.rng = seeded(g + 11); foe.rng = seeded(g + 9973); if (foe.setChampion(champ, 'normal')) foe.toughen(B.CHAMPION[champ], 'normal');
    for (let i = 0; i < 60 * 70 && m.phase === 'fight'; i++) m.step(me.input(), foe.input());
    while (m.phase !== 'over' && m.phase !== 'count' && m.frame < 1e6) m.step(B.emptyInput(), B.emptyInput());
    if (m.result && m.result.winner === 0) w++; len += m.fightFrames / 60; hp += m.fighters[0].hp / m.fighters[0].stats.hp;
  }
  return Math.round(100 * w / N) + '% ' + Math.round(len / N) + 's';
}
if (process.env.FIXHIGH) { const h = B.creatures.stage3.moves.high.box; h.y = -78; h.h = 28; }      // trial of the proposed Stage III HIGH box (docs/audit_issues.md #1)
for (const c of Object.keys(STAGE)) for (const lin of Object.keys(FORM)) if (!ONLY || ONLY === lin) console.log(c.padEnd(8), lin.padEnd(10), 'bot-normal', cell(c, lin, 'normal').padEnd(9), 'bot-hard', cell(c, lin, 'hard'));
