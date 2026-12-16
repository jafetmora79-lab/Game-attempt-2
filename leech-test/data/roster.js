/* Roster: the six evolutionary forms (I..V from forms.js, VI = Specimen 007), plus the rebalanced first-fight Leech.
   Loaded after creatures.js and forms.js. Forms that still use temporary poses are flagged `temp` in forms.js. */
(function () {
  const B = window.BTK, C = B.creatures, F = B.stageForms || {};
  const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI'], NAMES = ['', 'SPECIMEN', 'ADAPTATION', 'MUTATION', 'FORTIFICATION', 'EVOLUTION', 'ABERRATION'];
  B.STAGES = [null];
  for (let n = 1; n <= 5; n++) { const d = F[n]; if (!d) continue; d.stageNo = n; d.roman = ROMAN[n]; d.title = NAMES[n]; C['stage' + n] = d; B.STAGES[n] = d; }
  const s6 = C.specimen007; s6.stageNo = 6; s6.roman = 'VI'; s6.title = 'ABERRATION'; C.stage6 = s6; B.STAGES[6] = s6;
  B.FORM_ORDER = ['stage1', 'stage2', 'stage3', 'stage4', 'stage5', 'specimen007'];
  // the first official opponent: the same Leech, rebalanced so a Stage II creature can beat it by playing well
  const L = JSON.parse(JSON.stringify(C.leech));
  L.id = 'leechFirst'; L.name = 'THE LEECH'; L.sheetsFrom = 'leech'; L.dir = C.leech.dir; L.portrait = C.leech.portrait;
  Object.assign(L.stats, { hp: 54, stamina: 80, speed: 1.55, backSpeed: 1.3 });
  Object.values(L.moves).forEach(m => { m.dmg = Math.max(2, Math.round(m.dmg * 0.7)); if (m.vx) m.vx = m.vx.map(v => v * 0.8); m.stamina = Math.round(m.stamina * 1.2); });
  C.leechFirst = L;
  // the training worm (src/practice.js): the Leech again, with only a bite and a lash, wound up slowly enough to be read and blocked
  const W = JSON.parse(JSON.stringify(C.leech));
  W.id = 'worm'; W.name = 'TRAINING WORM'; W.short = 'WORM'; W.sheetsFrom = 'leech'; W.dir = C.leech.dir; W.portrait = C.leech.portrait;
  W.moves = { attack: W.moves.attack, low: W.moves.low };
  W.moves.attack.ticks = [10, 10, 14, 3, 4, 5, 5, 5]; W.moves.low.ticks = [8, 8, 8, 10, 3, 3, 3, 4, 4, 4, 4, 4];
  Object.values(W.moves).forEach(m => { m.dmg = 4; m.stamina = 1; });
  C.worm = W;
  Object.keys(C).forEach(k => { C[k].id = C[k].id || k; });
})();
