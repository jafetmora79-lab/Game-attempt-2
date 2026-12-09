// Narrative phase: save validity, tutorial flag machine (order independence, legacy saves, skip), terminal messages, cinematic definition sanity. Headless.
global.window = global; Math.random = (() => { let s = 7; return () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296; })();
const noop = () => {}; const mkctx = () => new Proxy({}, { get: (t, k) => k === 'drawImage' || typeof k === 'symbol' ? noop : (k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
global.document = { createElement: () => ({ width: 0, height: 0, getContext: mkctx }) }; global.Image = function () { this.width = 10; this.height = 10; };
require('../data/creatures.js'); require('../data/forms.js'); require('../data/roster.js'); require('../data/spitter.js'); require('../src/combat.js'); require('../data/lab.js'); require('../data/contracts.js'); require('../src/enemy.js');
const B = window.BTK; B.K = B.K || { W: 480, H: 270 }; let played = []; B.sound = n => played.push(n);
B.Render = { img: {}, panel: noop, text: noop, textW: s => String(s).length * 6, tinted: noop, slice: noop, portrait: noop };
B.Audio = { crowd: noop }; B.Input = { label: a => a.toUpperCase() };
const st = {}; global.localStorage = { getItem: k => st[k] || null, setItem: (k, v) => { st[k] = v; }, removeItem: k => delete st[k] };
require('../src/save.js'); require('../src/lab.js'); require('../src/ui.js'); require('../src/labui.js'); require('../data/messages.js'); require('../src/msgs.js'); require('../src/mailui.js'); require('../src/tutorial.js');
B.Game = function () {}; B.Game.prototype = {}; B.UI.notify = noop; require('../src/cine.js'); require('../data/cinematics.js'); require('../data/cine_intro_audio.js'); require('../data/cine_intro.js');
const L = B.Lab, T = B.Tutorial, M = B.Msgs; let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };

// --- save validity: CONTINUE only for a real campaign save
localStorage.removeItem('btk.save.v1'); ok(!B.Save.has(), 'no save -> no CONTINUE');
localStorage.setItem('btk.save.v1', '{}'); ok(!B.Save.has(), 'empty object is not a campaign');
localStorage.setItem('btk.save.v1', 'garbage'); ok(!B.Save.has(), 'corrupt data is not a campaign');
B.Save.reset(); ok(B.Save.has(), 'a fresh campaign is a valid save');

// --- legacy save: no tutorial, no message spam, nothing to unlock twice
let d = L.d(); delete d.tut; delete d.msgs; d.extractions = 2; d.hunts = 2;
ok(!T.active(d) && d.tut.legacy === 1, 'existing save: tutorial off, marked legacy');
let fresh = M.check(); ok(fresh.length > 0 && M.unread(d) === 0, 'legacy: eligible messages unlock silently and count as read');
played = []; M.check(); ok(played.length === 0, 'second check unlocks nothing');

// --- new campaign: tutorial runs, diagnostic message arrives
B.Save.reset(); d = L.d(); T.begin(d); ok(T.active(d) && T.cur(d) === 'opened', 'tutorial starts at the inspect step');
fresh = M.check(); ok(fresh.some(m => m.id === 'diag007') && played.includes('msg'), 'diagnostic report arrives with a message sound');
ok(M.list(d).map(m => m.id).join() === 'maraHello,diag007,maraTip,termination' && M.unread(d) === 4, 'the campaign opens with the dismissal, the lead, the report and the offer, all unread');
M.list(d).forEach(m => M.read(d, m.id)); ok(M.unread(d) === 0, 'reading clears the indicator');
ok(B.MESSAGES.every(m => B.SENDERS[m.from] && /@/.test(B.SENDERS[m.from].email) && B.SENDERS[m.from].sig.length), 'every letter has a sender with an address and a signature');

// --- flag machine: out-of-order play never traps, later flags complete earlier steps
T.mark(d, 'hunting'); ok(T.cur(d) === 'moved', 'starting a hunt completes inspect/read/terminal');
T.mark(d, 'pulsed'); ok(T.cur(d) === 'extracted' && d.tut.f.moved && d.tut.f.collected, 'stunning implies driving and harvesting');
T.mark(d, 'extracted'); ok(T.cur(d) === 'modules', 'extraction completes collection and leads to the drone modules lesson'); T.mark(d, 'modules'); ok(T.cur(d) === 'treated', 'the modules lesson leads to the medical station');
T.mark(d, 'treated'); ok(T.cur(d) === 'fed', 'visiting the medical station leads to feeding (nothing is bought)');
T.mark(d, 'fed'); T.mark(d, 'evolved'); ok(T.cur(d) === 'invited', 'feeding then evolving leaves only the invitation');
ok(T.info(d).obj && T.info(d).target === 'terminal', 'the last step points at the terminal');
T.mark(d, 'invited'); ok(T.active(d) && T.cur(d) === 'trained' && T.info(d).target === 'terminal' && T.info(d).tab === 'train', 'after the invitation, the training worm comes first');
T.mark(d, 'trained'); ok(T.cur(d) === 'briefed', 'then Mara briefs the first fight');
T.mark(d, 'briefed'); ok(!T.active(d) && d.tut.done, 'tutorial ends when the first championship fight begins');
let before = JSON.stringify(d.tut); T.mark(d, 'opened'); ok(JSON.stringify(d.tut) === before || !T.active(d), 'completed steps never come back');

// --- skip is permanent and never grants anything
B.Save.reset(); d = L.d(); T.begin(d); const money = d.money, invS = JSON.stringify(d.inv); T.skip(d);
ok(!T.active(d) && d.money === money && JSON.stringify(d.inv) === invS, 'skip turns it off and grants nothing');
ok(T.info(d) === null, 'no prompts after skipping');

// --- milestone messages come from real requirements
B.Save.reset(); d = L.d(); T.begin(d); M.check();
ok(!d.msgs.evo2 && !d.msgs.invitePit, 'no evolution or invitation message at the start');
d.stage = 2; L.lab().seenEvo = L.lab().seenEvo || {}; M.check(); ok(d.msgs.evo2, 'reaching Stage II unlocks the analysis message');
ok(d.msgs.invitePit, 'and the real first-fight requirement unlocks the championship invitation');
const inv = B.MESSAGES.find(m => m.id === 'invitePit').text, ev = B.MESSAGES.find(m => m.id === 'evo2').text;
ok(/approved for preliminary biological combat/.test(inv) && /the Pit/i.test(inv) && /GENETIC ANALYSIS COMPLETE/.test(ev), 'message wording matches the brief');
const POST = ['spitterWin', 'butcherWin', 'vesperWin', 'vossData'];      // story beats that only exist once that fight / stage has already been reached
ok(B.MESSAGES.every(m => m.text.length < 1300 && (POST.includes(m.id) || !/stage (iii|iv|v)\b|butcher|vesper|spitter/i.test(m.text))), 'messages fit their box and reveal no future form or opponent before it is reached');
d.beaten = ['leech']; M.check(); ok(d.msgs.winDebut, 'winning the debut unlocks the result message');

// --- the first upgrade costs money as well as tissue: the tutorial walks through selling for it
B.Save.reset(); d = L.d(); T.begin(d); T.mark(d, 'fed'); ok(T.cur(d) === 'contracted' && T.info(d).tab === 'contracts', 'after feeding, contracts are introduced');
{ let g = T.guide(d, { open: null, tab: {} }); ok(g.st === 'terminal', 'the tutorial points at the terminal for them'); g = T.guide(d, { open: 'terminal', tab: { terminal: 'contracts' } }); ok(g.ids.length >= 4 && g.ids.every(i => /^accept:/.test(i)), 'then at the ACCEPT buttons'); }
ok(L.accept('protein'), 'a contract can be taken'); T.mark(d, 'contracted'); const ui = { open: null, tab: { terminal: 'market' } }, inv0 = L.inv(); const clear = () => B.MAT_ORDER.forEach(m => { inv0[m] = 0; });
clear(); let p = L.genePlan(); ok(d.money === 0 && p.kind === 'gather' && T.guide(d, ui) === null, 'broke and empty-handed: nothing is locked');
ok(/costs \$\d+ and /.test(T.info(d).obj) && /fill a contract or sell spare tissue/.test(T.info(d).obj), 'and the objective names the price and how to get the money');
clear(); inv0.biomass = 6; inv0.bone = 6; p = L.genePlan(); ok(p.kind === 'sell' && p.sell === 'bone', 'spare tissue and no money: sell the spare bone (' + p.a.name + ')');
let q = T.guide(d, ui); ok(q.st === 'terminal', 'the tutorial points at the terminal');
q = T.guide(d, { open: 'terminal', tab: { terminal: 'hunt' } }); ok(q.ids.join() === 'tab:market', 'then at the MARKET tab');
let sales = 0; while ((p = L.genePlan()).kind === 'sell' && sales < 10) { q = T.guide(d, { open: 'terminal', tab: { terminal: 'market' } }); if (q.ids[0] !== 'sell:' + p.sell) break; L.sell(p.sell, 1); sales++; }
ok(p.kind === 'buy' && (L.inv().bone || 0) >= B.LAB.evolve[1].mats.bone, 'following it earns enough without selling the bone the evolution needs (' + sales + ' sales)');
ok(T.guide(d, ui).st === 'analyzer' && L.buyAdapt(p.a.id) && L.stageInvest(1) === 1, 'and the upgrade can be bought');

d.lab.adapt = {}; d.lab.invest = {}; d.tut.f = {}; d.tut.on = true; T.mark(d, 'contracted'); clear(); inv0.biomass = 6; d.money = 0; d.contract = null; d.claim = ['protein'];
{ const g = T.guide(d, { open: 'terminal', tab: { terminal: 'contracts' } }); ok(g.ids.join() === 'claim:protein' && /Claim your pay/.test(T.info(d).obj), 'a finished contract is claimed through the tutorial'); }
L.claim('protein'); ok(d.money === 50 && L.genePlan().kind === 'buy', 'its pay covers the first upgrade');

// --- cinematic definition
const def = B.Cine.defs.intro, total = B.Cine.total(def) / 60;
ok(def.scenes.length === 7, 'intro has seven scenes'); ok(total >= 55 && total <= 70, 'intro runs ' + total.toFixed(1) + ' s (under a minute and a half, skippable)');
ok(def.scenes.every(s => s.sfx.every(e => e.t < s.dur) && s.lines.every(l => l[1] < l[2] && l[2] <= s.dur)), 'every sound and caption falls inside its scene');
ok(def.scenes.every(s => s.lines.every(l => (l[2] - l[1]) / 60 >= l[0].split(' ').length / 3.75 || l[3])), 'every line stays up long enough to read');
ok(def.scenes.every(s => s.lines.every((l, i) => !i || l[3] || s.lines[i - 1][2] <= l[1])), 'two captions never share the screen');
ok(['maraTip', 'maraHello', 'termination'].every(id => { const m = B.MESSAGES.find(x => x.id === id); return m && m.cine && m.early; }), 'the letters on screen are the ones in the inbox');
ok(def.preload.length === 5 && def.preload.every(p => require('fs').existsSync(__dirname + '/../' + p)), 'the illustrations, monitor and hatching frames exist and are decoded before playback');
let stops = 0; const real = def.audio.stop; def.audio.stop = () => { stops++; };
let done = null; const gm = Object.create(B.Game.prototype); gm.state = 'x'; gm.t = 0; gm.beginCine('intro', s => { done = s; }); ok(gm.state === 'cine', 'cinematic starts'); gm.skipCine(); ok(done === true && !gm.cine, 'skip ends it immediately and reports skipped');
gm.beginCine('intro', s => { done = s; }); for (let i = 0; i < B.Cine.total(def) + 5; i++) gm.stepCine(); ok(done === false && !gm.cine && stops === 2, 'it also ends by itself, and sound is stopped on both ways out'); def.audio.stop = real;
let calls = 0; gm.beginCine('intro', () => { calls++; }); gm.skipCine(); gm.skipCine(); for (let i = 0; i < 40; i++) gm.stepCine(); ok(calls === 1, 'the game is started exactly once');
// --- music data
require('../data/music.js'); const bars = t => t.layers[0].pat.length;
ok(Object.keys(B.MUSIC).every(id => { const t = B.MUSIC[id]; return t.layers.every(l => l.pat.length === bars(t) && l.pat.every(r => r.length === 16 && /^[.\-0-9a-zA-Z]+$/.test(r))); }), 'every music layer has the same bar count and 16 steps per bar');
ok(['menu', 'lab', 'hunt', 'pit_leech', 'pit_butcher', 'pit_spitter', 'pit_vesper', 'victory', 'defeat', 'intro_leech', 'intro_butcher'].every(id => B.MUSIC[id]), 'tracks exist for menu, lab, hunt, both fights and both fighter intros');
ok(B.MUSIC.intro_leech.once && B.MUSIC.victory.once && B.MUSIC.defeat.once && B.MUSIC.intro_butcher.once && !B.MUSIC.lab.once, 'intro stingers play once, the rest loop');
ok(['evolution', 'bastion', 'ravager', 'myceliarch', 'sovereign'].every(id => B.MUSIC[id === 'evolution' ? id : 'pit_' + id]), 'evolution and every later champion have dedicated tracks');
console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
