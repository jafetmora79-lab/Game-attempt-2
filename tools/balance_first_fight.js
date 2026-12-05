// node tools/balance_first_fight.js [hp] [dmgMul] [speed]  - AI-vs-AI win rates of Stage II vs the first-fight Leech
global.window = global;
['data/creatures.js', 'data/forms.js', 'data/roster.js', 'src/combat.js', 'data/ai_profiles.js', 'src/ai.js'].forEach(f => require('../' + f));
const B = window.BTK; const [hp, dm, sp] = process.argv.slice(2).map(Number);
const L = B.creatures.leechFirst, base = B.creatures.leech;
if (hp) L.stats.hp = hp; if (sp) { L.stats.speed = sp; L.stats.backSpeed = sp * 0.85; }
if (dm) Object.keys(L.moves).forEach(k => { L.moves[k].dmg = Math.max(2, Math.round(base.moves[k].dmg * dm)); });
let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function run(lv, lo, n) { let w = 0, t = 0; for (let g = 0; g < n; g++) { const m = new B.Match(B.creatures.stage2, L, { timer: 60 }); const a = new B.AI(m, 0, lv), b = new B.AI(m, 1, lo); a.rng = b.rng = rnd; while (m.phase !== 'over' && m.frame < 60 * 200) m.step(a.input(), b.input()); if (m.result && m.result.winner === 0) w++; t += m.fightFrames / 60; } return [Math.round(w / n * 100), Math.round(t / n)]; }
console.log(`hp ${L.stats.hp} dmg ${Object.values(L.moves).map(m => m.dmg)} speed ${L.stats.speed}`);
['easy', 'normal', 'hard'].forEach(lv => console.log(lv, run(lv, 'normal', 80).join('% / ') + 's'));
