// Measure the computer opponent against an earlier version of src/ai.js (headless, seeded):
//   git show <ref>:src/ai.js > old_ai.js && node tools/ai_compare.js old_ai.js [matches] [easy|normal|hard]
// The same sparring partner (the OLD ai, side 0) fights each champion run by the old and by the new ai, on the same seeds.
const fs = require('fs'), path = require('path');
global.window = global;
['data/creatures.js', 'data/forms.js', 'data/roster.js', 'data/spitter.js', 'data/butcher.js', 'data/bastion.js', 'data/ravager.js', 'data/vesper.js', 'data/myceliarch.js', 'data/sovereign.js', 'src/combat.js', 'data/ai_profiles.js'].forEach(f => { if (fs.existsSync(path.join(__dirname, '..', f))) require('../' + f); });
const B = window.BTK, K = B.K;
const load = file => { delete B.AI; new Function(fs.readFileSync(file, 'utf8'))(); return B.AI; };
const Old = load(process.argv[2]), New = load(process.env.NEW_AI || path.join(__dirname, '..', 'src/ai.js'));
const N = +process.argv[3] || 100, level = process.argv[4] || 'normal';
const seeded = s => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
// the player's form that meets each champion, so the fights are roughly even
const HERO = { leech: 'stage2', spitter: 'stage3', butcher: 'stage3', vesper: 'stage4', bastion: 'stage5', ravager: 'stage5', myceliarch: 'stage6', sovereign: 'stage6' };
/** setup: '' a normal match, 'corner' you start against the wall, 'low' you start on 15% health and the champion has full BIO */
function match(AI, champ, seed, setup) {
  Math.random = seeded(seed * 7 + 5);
  const m = new B.Match(B.creatures[HERO[champ]] || B.creatures.specimen007, B.creatures[champ], { timer: 60 }); while (m.phase !== 'fight') m.step(B.emptyInput(), B.emptyInput());
  const spar = new Old(m, 0, 'normal'), foe = new AI(m, 1, level); spar.rng = seeded(seed + 11); foe.rng = seeded(seed + 9973);
  if (foe.setChampion(champ, level)) foe.toughen(B.CHAMPION[champ], level);
  const [p, f] = m.fighters; if (setup === 'corner') { p.x = K.LEFT + 5; f.x = p.x + 110; } if (setup === 'low') { p.hp = p.stats.hp * 0.15; f.bio = f.stats.bio; }
  const s = { win: 0, len: 0, sp: 0, kill: 0, cornerT: 0, streak: 0, moves: 0, dealt: 0 }; let run = 0, last = null;
  for (let i = 0; i < 60 * 70 && m.phase === 'fight'; i++) {
    m.step(spar.input(), foe.input()); s.len++;
    const cornered = p.x < m.bounds.l + 70 || p.x > m.bounds.r - 70; if (setup === 'corner' && !cornered && !s.out) s.out = i; const near = cornered && Math.abs(p.x - f.x) < 130;
    if (near) { s.cornerT++; run++; s.streak = Math.max(s.streak, run); } else run = 0;
    if (f.state === 'move' && f.moveId !== last) { s.lastMove = f.moveId; s.moves++; if (/^special/.test(f.moveId)) s.sp++; } last = f.state === 'move' ? f.moveId : null;
  }
  s.win = m.result && m.result.winner === 1 ? 1 : 0; s.ko = p.hp <= 0 ? s.len : 0; s.special = s.win && p.hp <= 0 && /^special/.test(s.lastMove || '') ? 1 : 0; if (setup === 'corner' && !s.out) s.out = s.len;
  s.dealt = m.stats[1].dealt; return s;
}
const list = ['leech', 'spitter', 'butcher', 'vesper', 'bastion', 'ravager', 'myceliarch', 'sovereign'].filter(c => B.creatures[c]);
for (const setup of (process.env.SETUPS == null ? ['', 'corner', 'low'] : process.env.SETUPS.split(','))) {
  console.log('\nlevel ' + level + ', ' + N + ' matches each, setup: ' + (setup || 'normal') + ' (old -> new)');
  console.log(['champion', 'champion wins %', 'special KOs %', 'specials/match', 'moves/match', 'longest corner s', setup === 'corner' ? 'your escape s' : setup === 'low' ? 'time to KO you s' : 'seconds'].join(' | '));
  for (const c of (process.env.CHAMPS ? process.env.CHAMPS.split(',') : list)) {
    const run = AI => { const t = { win: 0, special: 0, sp: 0, moves: 0, len: 0, out: 0, ko: 0, kos: 0, worst: 0 }; for (let k = 0; k < N; k++) { const s = match(AI, c, k + 1, setup); for (const x of ['win', 'special', 'sp', 'moves', 'len']) t[x] += s[x]; t.out += s.out || 0; if (s.ko) { t.ko += s.ko; t.kos++; } t.worst = Math.max(t.worst, s.streak); } return t; };
    const a = run(Old), b = run(New), pc = x => (100 * x / N).toFixed(0), two = f => f(a) + ' -> ' + f(b);
    console.log([c, two(t => pc(t.win)), two(t => pc(t.special)), two(t => (t.sp / N).toFixed(2)), two(t => (t.moves / N).toFixed(1)), two(t => (t.worst / 60).toFixed(1)),
      two(t => setup === 'corner' ? (t.out / N / 60).toFixed(1) : setup === 'low' ? (t.kos ? (t.ko / t.kos / 60).toFixed(1) : '-') : (t.len / N / 60).toFixed(0))].join(' | '));
  }
}
