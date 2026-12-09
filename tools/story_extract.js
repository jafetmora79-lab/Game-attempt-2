// Dumps every story text of the game to docs/story/story.json (input of tools/story_doc.py): node tools/story_extract.js
const fs = require('fs'), vm = require('vm'); global.window = global; window.BTK = {};
const root = __dirname + '/../';
global.BTK.Cine = { defs: {} }; global.BTK.Save = { data: {} };
require(root + 'data/messages.js'); require(root + 'data/lab.js'); require(root + 'data/lineages.js'); require(root + 'data/expedition.js');
const out = { senders: BTK.SENDERS, mailbox: BTK.MAILBOX, messages: BTK.MESSAGES.map(m => ({ id: m.id, from: m.from, kind: m.kind, title: m.title, text: m.text, alt: m.alt || null, sig: m.sig || null, cine: m.cine || null, go: m.go || null, early: !!m.early, unlock: String(m.when).replace(/\s+/g, ' ') })) };
const grab = (src, start, close) => { const a = src.indexOf(start), b = src.indexOf(close, a) + close.length; if (a < 0 || b < close.length) throw new Error('not found: ' + start); return src.slice(a, b); };
// ending scripts, grades
const es = fs.readFileSync(root + 'data/endings.js', 'utf8');
const names = "const MARA = ['MARA'], VOSS = ['DR. VOSS'], LAB = ['LAB SYSTEM'], NARRATION = ['NARRATION'], OPEN = { open: ['CHAMPIONSHIP COMPLETE', 'SPECIMEN 007 - CHAMPION'] };\n";
out.endings = vm.runInNewContext(names + grab(es, 'const SCRIPT = {', '\n  };') + '\nSCRIPT');
out.flavor = vm.runInNewContext(grab(es, 'const FLAVOR = {', '\n  };') + '\nFLAVOR');
out.rows = vm.runInNewContext(grab(es, 'const ROWS = {', '\n  };') + '\nROWS');
// the opening cinematic: the researcher's narration (per shot) and the place cards
const ci = fs.readFileSync(root + 'data/cine_intro.js', 'utf8');
const narr = vm.runInNewContext(grab(ci, 'const NARRATION = [', '\n  ];') + '\nNARRATION');
const places = []; const sc = grab(ci, 'const SCENES = [', '\n  ];'); sc.split(/\n    \{ dur:/).slice(1).forEach(p => { const m = /place: '([^']*)'/.exec(p); places.push(m ? m[1] : null); });
out.intro = narr.map((lines, i) => ({ place: places[i] || null, lines: lines.map(l => l[0]) }));
out.introArt = ['LABORATORY MAIL SYSTEM', 'INBOX / UNREAD', '> INCOMING MESSAGE', 'THE PIT  -  CHAMPIONSHIP BROADCAST', 'LIVE', 'THE LEECH  VS  ROTMAW', 'LABORATORY FUNDS $0', 'RESEARCH FUNDING TERMINATED', 'SPECIMEN 007 RESEARCH SUSPENDED'];
// the first-evolution report typed on screen
const tu = fs.readFileSync(root + 'src/tutorial.js', 'utf8'); out.tutorialReport = vm.runInNewContext('(' + /const lines = (\[[^\]]*\])/.exec(tu.slice(tu.indexOf('T.drawAnalysis')))[1] + ')');
out.champs = BTK.LAB.champ.map(c => ({ id: c.id, name: c.name, text: c.text, prize: c.prize, intro: c.intro || null }));
const X = BTK.EXPEDITION;
out.levels = X.levels.filter(Boolean).map(l => ({ id: l.id, name: l.name, lore: l.lore || null, boss: l.boss, part: l.part, danger: l.danger, floors: X.descent.names[l.id] }));
out.bosses = Object.keys(X.boss).map(k => ({ id: k, name: X.boss[k].name }));
out.lineages = BTK.LINEAGES ? Object.keys(BTK.LINEAGES).map(k => { const l = BTK.LINEAGES[k]; return { id: k, name: l.name, kind: l.kind, strong: l.strong, weak: l.weak, ability: l.ability && { name: l.ability.name, text: l.ability.text || l.ability.desc }, style: l.style }; }) : null;
fs.mkdirSync(root + 'docs/story', { recursive: true }); fs.writeFileSync(root + 'docs/story/story.json', JSON.stringify(out, null, 1));
console.log('messages', out.messages.length, 'endings', Object.keys(out.endings).join(), 'intro scenes', out.intro.length, 'champs', out.champs.length, 'levels', out.levels.length);
