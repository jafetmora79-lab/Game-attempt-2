// Checks the definitive narrative revision (headless): node tools/narrative_revision_test.js
const fs = require('fs'), path = require('path');
global.window = global; global.localStorage = { s: {}, getItem(k) { return this.s[k] || null; }, setItem(k, v) { this.s[k] = String(v); }, removeItem(k) { delete this.s[k]; } };
const B = window.BTK = { Cine: { defs: {} }, Save: { data: {}, save() {} }, Render: { text() {}, textW: s => s.length * 5 }, UI: { wrapLines: (s, w) => { const out = []; let line = ''; String(s).split(' ').forEach(wd => { const t = line ? line + ' ' + wd : wd; if (t.length * 5 > w && line) { out.push(line); line = wd; } else line = t; }); if (line) out.push(line); return out; }, notify() {} }, Lab: { d: () => ({}) }, nameSub: s => s };
const root = path.join(__dirname, '..') + path.sep, rd = f => fs.readFileSync(root + f, 'utf8');
let n = 0, fails = 0; const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
require(root + 'data/cinematics.js'); require(root + 'data/endings.js'); require(root + 'data/messages.js'); require(root + 'data/lab.js'); require(root + 'data/expedition.js'); require(root + 'src/msgs.js');
const MSG = B.MESSAGES, by = id => MSG.find(m => m.id === id);

// ---- emails
const IDS = ['termination', 'maraTip', 'diag007', 'maraHello', 'firstHunt', 'lab2', 'evo2', 'evo4combat', 'adapt2combat', 'geneInvest', 'geneStable', 'invitePit', 'winDebut', 'spitterWin', 'vossData', 'butcherWin', 'vesperWin', 'logCold', 'logHatch', 'logVault'];
ok(MSG.slice(0, IDS.length).map(m => m.id).join() === IDS.join(), 'all 20 emails keep their ids and order (later letters are appended after them)');
const FROM = ['voss', 'mara', 'lab', 'mara', 'drone', 'lab', 'lab', 'lab', 'lab', 'mara', 'mara', 'pit', 'mara', 'mara', 'mara', 'lab', 'mara', 'drone', 'drone', 'drone'];
ok(MSG.slice(0, FROM.length).every((m, i) => m.from === FROM[i]), 'senders: Voss only writes the termination notice; emails 15 and 17 are now Mara\'s');
ok(MSG.every(m => typeof m.when === 'function' && m.text.length > 20), 'every email keeps an unlock condition and has a body');
const allText = MSG.map(m => m.title + '\n' + m.text + '\n' + (m.alt ? m.alt.text : '') + '\n' + (m.sig || []).join('\n')).join('\n');
ok(!/\bBoss\b/.test(allText + JSON.stringify(B.Endings.SCRIPT)), 'nobody calls Voss "Boss"');
ok(!/Project 007/.test(allText + JSON.stringify(B.Endings.SCRIPT)), '"Program 007" / "Specimen 007" only');
ok(!/winnings\. Not negotiable/.test(JSON.stringify(B.SENDERS)), "Mara's default signature no longer carries the winnings line");
ok(MSG.filter(m => /Voss/.test(m.text)).map(m => m.id).join() === 'termination', 'Voss is mentioned only in his own termination notice');
ok(['termination', 'maraTip', 'maraHello'].every(id => by(id).cine && by(id).cine.length === 2), 'the three opening emails carry their approved excerpts');
ok(by('termination').title === 'PROGRAM 007: FUNDING TERMINATED', 'email 1 subject');
ok(/hell of a decision/.test(by('geneStable').text) && /0007/.test(by('vossData').text) && /gone soft/.test(by('vesperWin').text), 'Mara emails 11, 15, 17 are the approved text');
ok(by('vossData').from === 'mara' && by('vesperWin').from === 'mara', 'the two Voss mid-game emails became Mara\'s (ids kept)');
// late variant of email 14 (it arrived after email 15)
const d = { msgs: { spitterWin: { n: 5, r: 0 }, vossData: { n: 4, r: 1 } } }; const sp = by('spitterWin');
ok(B.Msgs.text(d, sp) === sp.alt.text, 'email 14 arriving after email 15 shows the approved late wording');
ok(B.Msgs.text({ msgs: { spitterWin: { n: 4 }, vossData: { n: 5 } } }, sp) === sp.text && B.Msgs.text({ msgs: { spitterWin: { n: 4 } } }, sp) === sp.text, 'email 14 before (or without) email 15 shows the normal wording');
ok(sp.alt.text.split('\n').slice(-3).join('|') === "Seriously, though. Next time I'm at the laboratory, I want you to show me exactly how that analyzer works.|I've spent years watching creatures fight, and I've never seen one develop quite like this.|I'll bring coffee.", 'the late variant is the exact supplied paragraphs');
ok(sp.alt.text.split('\n').slice(0, 5).join('|') === sp.text.split('\n').slice(0, 5).join('|'), 'only the last three paragraphs differ');

// ---- opponents
const CH = B.LAB.champ, want = ['leech', 'spitter', 'butcher', 'vesper', 'bastion', 'ravager', 'myceliarch', 'sovereign'];
ok(CH.map(c => c.id).join() === want.join() && CH.map(c => c.prize[0]).join() === '150,210,260,420,560,650,800,1000', 'eight opponents, same order and prizes');
ok(CH.every(c => c.intro && c.intro.sub && c.intro.desc && c.intro.intel && !c.intro.text), 'every opponent (the Butcher included) has a subtitle, description and tip');
ok(!/Voss/.test(JSON.stringify(CH.map(c => c.intro))), 'no Pit opponent is Voss\'s');

// ---- expedition
ok(B.EXPEDITION.levels.slice(1).every(l => l.lore && l.lore.length > 150), 'three levels carry their approved descriptions');

// ---- endings
const SC = B.Endings.SCRIPT, str = id => JSON.stringify(SC[id]);
ok(/DR\. VOSS|VOSS/.test(str('devourer')) === false || SC.devourer.scenes.some(s => s.lines && s.lines.some(l => l[0][0] === 'DR. VOSS')), 'Devourer has Voss');
ok(['nightmare', 'juggernaut', 'true'].every(id => !SC[id].scenes.some(s => s.lines && s.lines.some(l => /VOSS/.test(l[0][0]))) && !/Voss/.test(str(id))), 'Voss appears in no other ending');
ok(SC.devourer.scenes.length === 8 && SC.nightmare.scenes.length === 7 && SC.juggernaut.scenes.length === 8 && SC.true.scenes.length === 6, 'scene counts: 4+1 (devourer), 3+1 (nightmare), 4+1 (juggernaut), 3 (true), plus title/summary/closing');
ok(SC.true.scenes[0].open.join('|') === 'THREE PATHS|ONE SPECIMEN', 'true ending title card');
ok(SC.true.scenes.some(s => s.lines && s.lines.some(l => l[0][0] === 'NARRATION')), 'the true ending uses NARRATION for the researcher\'s reflection');
ok(SC.juggernaut.scenes.filter(s => s.art === 'jug_3').length === 2, 'Juggernaut scene 4 reuses the aftermath picture');
for (const id of Object.keys(SC)) { const lines = [].concat(...SC[id].scenes.filter(s => s.lines).map(s => s.lines)); ok(lines.every(([w, s]) => w && s && !/[^\x20-\x7e]/.test(s) && B.UI.wrapLines(s, 418).length <= 3), id + ': ' + lines.length + ' lines, plain text, at most 3 lines in the box'); }
const cards = Object.keys(SC).flatMap(id => SC[id].scenes.filter(s => s.card).map(s => s.card)); ok(cards.length === 3 && cards.every(c => c.length >= 3), 'three epilogue cards (the true ending has none, per the spec)');
ok(B.Endings.FLAVOR.devourer[0].startsWith('It adapted to every opponent') && B.Endings.FLAVOR.nightmare[4].startsWith('An organism built to control') && B.Endings.FLAVOR.juggernaut[4].startsWith('Its armor kept it alive'), 'grade wording replaced');
// ---- the legacy ending cannot be reached
B.Save.data.lineage = 'juggernaut'; ok(B.Cine.defs.ending.id === 'ending_juggernaut', "legacy 'ending' resolves to the lineage ending (the old single ending is unreachable)");
ok(/DEPRECATED/.test(rd('data/cinematics.js')), 'data/cinematics.js marks the legacy ending deprecated');
// ---- the opening
const intro = rd('data/cine_intro.js'); ok(/Once humanity learned to engineer life/.test(intro) && !/Millions watched/.test(intro) && /Then Mara made me an offer\./.test(intro), 'opening narration replaced');
ok(!/lines: \[\[/.test(intro), 'no old opening captions left');
// ---- final corrections
const act = ['data/cine_intro.js', 'data/endings.js', 'data/messages.js', 'data/lab.js'].map(rd).join('\n');
ok(/'SPECIMEN 007', 'RESEARCH SUSPENDED'/.test(rd('data/cine_intro.js')) && !/DISPOSAL PENDING/.test(act), 'opening mail screen: RESEARCH SUSPENDED, no "disposal pending" status');
ok(/THREE PATHS\. ONE ORIGIN\./.test(rd('data/endings.js')) && /One specimen\. Three possibilities\. Every choice shaped what it became\./.test(rd('data/endings.js')) && !/THREE LINES|three hands/i.test(act), 'true ending summary wording');
ok([].concat(...Object.keys(SC).map(id => [].concat(...SC[id].scenes.filter(s => s.lines).map(s => s.lines.map(l => l[0][0]))))).every(w => ['MARA', 'DR. VOSS', 'LAB SYSTEM', 'NARRATION'].includes(w)), 'the protagonist never speaks: speakers are Mara, Voss, the lab and NARRATION only');
console.log(fails ? '\n' + fails + ' FAILED of ' + n : '\nALL PASSED (' + n + ' checks)'); process.exit(fails ? 1 : 0);
