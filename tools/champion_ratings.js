// The champion star ratings come from the game's own numbers, not from opinion. `node tools/champion_ratings.js` prints them; tools/ratings_test.js fails when data/lab.js disagrees.
//   STRENGTH    average damage of its attacks (a double hit counts twice)
//   DEFENSE     health, divided by how often it guards and how fast it shakes off a hit, plus armor
//   SPEED       walking speed and how quickly its fastest attack comes out
//   DIFFICULTY  mostly its place on the skill ladder (src/ai.js B.CHAMPION), partly the three above
if (typeof window === 'undefined') global.window = global;
const R = __dirname + '/../';
['data/creatures.js', 'data/forms.js', 'data/roster.js', 'data/butcher.js', 'data/spitter.js', 'data/vesper.js', 'data/bastion.js', 'data/ravager.js', 'data/myceliarch.js', 'data/sovereign.js', 'src/combat.js', 'data/ai_profiles.js', 'src/ai.js'].forEach(f => require(R + f));
const B = window.BTK, CREATURE = { leech: 'leechFirst' };
const band = (v, limits) => 1 + limits.filter(l => v >= l).length, sum = a => a.reduce((x, y) => x + y, 0);
function rate(id) {
  const d = B.creatures[CREATURE[id] || id]; B.tuneDef(d); const s = d.stats, c = B.CHAMPION[id], moves = Object.keys(d.moves).filter(k => k !== 'aerial').map(k => d.moves[k]).filter(m => m.dmg > 0);
  const damage = sum(moves.map(m => m.dmg * (m.active2 ? 2 : 1))) / moves.length, guard = B.ladderSkill(c.t).block;
  const tough = s.hp / (1 - 0.5 * guard) / (1 - 0.3 * c.t) * (c.armor ? 1.1 : 1), quick = Math.min(...moves.map(m => sum(m.ticks.slice(0, m.active[0])))), pace = s.speed * 2 + 20 / (quick + 4);
  const str = band(damage, [5, 7.5, 10, 12.5]), def = band(tough, [100, 170, 230, 330]), spd = band(pace, [2.8, 3.4, 4.2, 5]), diff = Math.min(5, Math.floor(0.6 * (1 + 4 * c.t) + 0.4 * (str + def + spd) / 3 + 0.4));
  return { str, def, spd, diff, damage: Math.round(damage * 10) / 10, tough: Math.round(tough), quickest: quick, walk: s.speed, hp: s.hp };
}
module.exports = { rate, ids: ['leech', 'spitter', 'butcher', 'vesper', 'bastion', 'ravager', 'myceliarch', 'sovereign'] };
if (require.main === module) module.exports.ids.forEach(id => console.log(id.padEnd(11), JSON.stringify(rate(id))));
