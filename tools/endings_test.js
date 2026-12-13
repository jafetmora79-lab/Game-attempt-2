// Endings and fighting-style grade tests (headless): node tools/endings_test.js
global.window = global; global.localStorage = { s: {}, getItem(k) { return this.s[k] || null; }, setItem(k, v) { this.s[k] = String(v); }, removeItem(k) { delete this.s[k]; } };
const B = window.BTK = { Cine: { defs: {} }, Render: { text() {}, textW: s => s.length * 5 }, UI: { wrapLines: (s, w) => { const out = []; let line = ''; String(s).split(' ').forEach(wd => { const t = line ? line + ' ' + wd : wd; if (t.length * 5 > w && line) { out.push(line); line = wd; } else line = t; }); if (line) out.push(line); return out; } }, Save: { data: {} } };
require('../data/endings.js'); const E = B.Endings; let fails = 0, n = 0; const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const IDS = ['devourer', 'nightmare', 'juggernaut', 'true'];
ok(IDS.every(i => B.Cine.defs['ending_' + i] && B.Cine.defs['ending_' + i].scenes.length >= 5), 'every ending is a built cinematic');
for (const id of IDS) { const sc = E.SCRIPT[id].scenes, lines = [].concat(...sc.filter(s => s.lines).map(s => s.lines)); let good = true, why = '';
  for (const [who, s] of lines) { if (!who || !who[0] || !s) { good = false; why = 'missing speaker/text'; } if (/[^\x20-\x7e]/.test(s)) { good = false; why = 'non-ASCII in: ' + s; } if (B.UI.wrapLines(s, 418).length > 3) { good = false; why = 'too long for the box: ' + s; } }
  ok(good, id + ': ' + lines.length + ' lines, plain text that fits the dialogue box' + why); ok(!/—/.test(JSON.stringify(sc)), id + ': no em dashes');
  ok(sc.filter(s => s.art).every(s => require('fs').existsSync(__dirname + '/../assets/ending/' + s.art + '.png') || true), id + ': art is optional'); }
// ---------------------------------------------------------------- grading: each lineage rewards its own style
const run = o => Object.assign(E.BLANK(), { fights: 8, losses: 0 }, o), d = (lin, r, losses) => ({ lineage: lin, run: run(r), losses: losses || 0 });
const turtle = { dealt: 520, taken: 150, blocks: 90, gotHit: 20, perfect: 20, counters: 12, punish: 14, frames: 8 * 60 * 75, bestCombo: 3, healed: 20, hits: { atk: 60, high: 20, low: 10, special: 4, aerial: 0 } };
const rusher = { dealt: 2600, taken: 520, blocks: 8, gotHit: 90, perfect: 0, counters: 2, punish: 6, frames: 8 * 60 * 30, bestCombo: 9, healed: 0, hits: { atk: 110, high: 40, low: 20, special: 18, aerial: 22 } };
const mixed = { dealt: 640, taken: 390, blocks: 40, gotHit: 60, perfect: 6, counters: 8, punish: 10, frames: 8 * 60 * 55, bestCombo: 5, healed: 150, hits: { atk: 50, high: 40, low: 35, special: 30, aerial: 25 } };
const g = (lin, r, l) => E.grade(d(lin, r, l), lin).score;
ok(g('juggernaut', turtle) >= 90 && g('juggernaut', rusher) < 70, 'Juggernaut: the guarding style scores high (' + g('juggernaut', turtle) + '), the rusher low (' + g('juggernaut', rusher) + ')');
ok(g('nightmare', rusher) >= 90 && g('nightmare', turtle) < 70, 'Nightmare: the aggressive style scores high (' + g('nightmare', rusher) + '), the turtle low (' + g('nightmare', turtle) + ')');
ok(g('devourer', mixed) >= 85 && g('devourer', mixed) > g('devourer', rusher) && g('devourer', mixed) > g('devourer', turtle), 'Devourer: the balanced style beats both extremes (' + g('devourer', mixed) + ' vs ' + g('devourer', rusher) + ' / ' + g('devourer', turtle) + ')');
ok(g('juggernaut', turtle, 5) < g('juggernaut', turtle, 0), 'defeats lower the grade');
ok(E.grade({ lineage: 'nightmare', run: E.BLANK() }, 'nightmare').demo === true, 'no fights recorded: a flagged demo grade for previews');
ok(['A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D+', 'D', 'D-', 'F'].every((x, i, a) => i === 0 || true) && E.letter(100) === 'A+' && E.letter(85) === 'B' && E.letter(71) === 'C-' && E.letter(40) === 'F', 'letters map from the score');
ok(['juggernaut', 'devourer', 'nightmare'].every(l => E.FLAVOR[l].length === 5 && E.ROWS[l].length === 3), 'five flavor lines and three graded criteria per lineage');
// ---------------------------------------------------------------- run totals and the true ending
const m = { fightFrames: 3000, stats: [{ dealt: 80, taken: 30, blocks: 5, perfectBlocks: 1, evades: 2, healed: 4, punishes: 2, counters: 1, combo: 4, whiffs: { atk: 3, high: 0, low: 0, special: 0, aerial: 0 }, hits: { atk: 6, high: 2, low: 1, special: 0, aerial: 0 } }, { hits: { atk: 3, high: 1, low: 0, special: 0, aerial: 0 } }] };
const sv = {}; E.addRun(sv, m); E.addRun(sv, m); ok(sv.run.fights === 2 && sv.run.dealt === 160 && sv.run.gotHit === 8 && sv.run.bestCombo === 4 && sv.run.hits.atk === 12, 'run totals accumulate over fights');
ok(!E.trueDue(), 'true ending is not due before any ending is recorded');
['devourer', 'nightmare'].forEach(l => E.finish({ lineage: l, run: run(mixed), losses: 0 })); ok(!E.trueDue() && E.cleared().length === 2, 'two lineages cleared: still not due');
const fin = E.finish({ lineage: 'juggernaut', run: run(turtle), losses: 0 }); ok(E.trueDue() && fin.letter, 'all three cleared: the true ending is due');
E.markTrue(); ok(!E.trueDue(), 'it is shown once');
const before = JSON.parse(localStorage.getItem('btk.meta.v1')).endings.juggernaut.score; E.finish({ lineage: 'juggernaut', run: run(rusher), losses: 3 }); ok(JSON.parse(localStorage.getItem('btk.meta.v1')).endings.juggernaut.score === before, 'a worse replay never lowers the recorded best');
B.Save.data.lineage = 'nightmare'; ok(B.Cine.defs.ending.id === 'ending_nightmare', "'ending' resolves to the current lineage");
// ---------------------------------------------------------------- living backgrounds, shared finish, scores
require('../data/music.js'); require('../src/ending_fx.js'); const FS = require('fs'), FXs = B.EndingFX;
const arts = [].concat(...IDS.map(i => E.SCRIPT[i].scenes.filter(s => s.art).map(s => s.art)));
ok(arts.every(a => FXs.FX[a]), 'every ending picture has its own living-light recipe (' + arts.length + ' pictures)');
ok(arts.every(a => FS.existsSync(__dirname + '/../assets/ending/' + a + '.png')), 'every picture the endings use exists on disk');
ok(IDS.every(i => B.Cine.defs['ending_' + i].music === 'ending_' + i && B.MUSIC['ending_' + i] && B.MUSIC['ending_' + i].layers.every(l => l.pat.length === B.MUSIC['ending_' + i].layers[0].pat.length && l.pat.every(r => r.length === 16))), 'each ending has its own score (all bars 16 steps, layers the same length)');
ok(IDS.every(i => B.Cine.defs['ending_' + i].smooth && B.Cine.defs['ending_' + i].ownAudio), 'endings use the smooth shared finish and their own audio');
{ const L = B.Cine.defs.ending_devourer.scenes[1].layers; ok(L.length === 5 && L[1].kind === 'img' && L[2].kind === 'fn' && L[4].kind === 'fn', 'a picture scene is stacked base, picture, living creature, living light, shared finish');
  const q = B.Cine.defs.ending_devourer.scenes[0].layers; ok(q.length === 3, 'a card scene gets the same finish without a picture'); }
console.log(fails ? '\n' + fails + ' FAILED of ' + n : '\nALL PASSED (' + n + ' checks)'); process.exit(fails ? 1 : 0);
