/* LINEAGE ABILITIES, taught once.
   1. A short card in the lab the first time a form has Carapace Guard or Predatory Dash.
   2. One guided moment in the first championship fight that suits it: the camera leans in, the fight is shown in slow motion and one line says what to press.
      Slow motion is presentation only (some ticks are not stepped); damage, timing windows and input rules are the ordinary ones.
   3. A Skills sheet in both pause menus, for the abilities the current form really has.
   Save: d.abil = { jugCard, jugDone, jugTries, nmCard, nmDone, nmTries } - additive, so older saves load unchanged. */
(function () {
  const B = window.BTK, R = B.Render;
  const TRIES = 3;      // missed moments before the game stops offering it (the Skills sheet still explains it)
  const READ = 90;      // ticks a player gets to answer the guard prompt, however quick the hit (a jab arrives in 4)
  const SLOW = { prompt: 6, soaked: 2, rush: 3, follow: 8, bite: 3, fed: 2 };
  const key = a => B.Input.label(a);
  const flags = g => { const d = g.S(); return d.abil || (d.abil = {}); };
  const save = () => { if (B.Save) B.Save.save(); };
  const carapaceSlot = def => ['special1', 'special2'].find(k => def.moves[k] && def.moves[k].carapace);
  const dashSlot = def => ['special1', 'special2'].find(k => def.moves[k] && def.moves[k].name === 'PREDATORY DASH');
  const biteSlot = def => ['special1', 'special2'].find(k => def.moves[k] && def.moves[k].name === 'RAVENOUS BITE');
  const keyOf = slot => key(slot === 'special1' ? 'sp1' : 'sp2');
  // ---------------------------------------------------------------- what each ability is (the card and the Skills sheet read the same words)
  const INFO = {
    guard: { when: 'Press just before a hit lands. This is not ordinary blocking (holding back).', payoff: 'Soaks most of the hit. The automatic counter then does 1.5X damage; no second press.', limit: 'No soak, no bonus. Ordinary blocks never counter. The counter can be blocked.' },
    'PREDATORY DASH': { when: 'From a short distance, to rush in.', payoff: 'If it connects, press ATTACK or LOW for a follow-up.', limit: 'A missed dash gives no follow-up and leaves you open.' },
    'RAVENOUS BITE': { when: 'Close to the opponent.', payoff: 'A bite that lands gives you health back.', limit: 'No health back if it misses or is blocked.' } };
  const A = B.Abilities = {
    /** the lineage abilities this form has, and nothing it does not have yet */
    list(def) {
      return ['special1', 'special2'].map(slot => {
        const mv = def && def.moves && def.moves[slot]; if (!mv) return null;
        const info = mv.carapace ? INFO.guard : INFO[mv.name]; if (!info) return null;
        return Object.assign({ name: mv.name, key: keyOf(slot), cost: mv.bioCost || 0 }, info);
      }).filter(Boolean);
    },
    // ---------------------------------------------------------------- the card in the lab
    /** a ui.confirm for the lab, or null. Drawn by U.confirm (src/ui.js) */
    card(d, def) {
      const slot = carapaceSlot(def), dash = dashSlot(def), bite = biteSlot(def), f = d.abil || {};
      const which = slot && !f.jugCard && !f.jugDone ? 'jug' : dash && !f.nmCard && !f.nmDone ? 'nm' : bite && !f.dvCard && !f.dvDone ? 'dv' : null; if (!which) return null;
      const s = which === 'jug' ? slot : which === 'nm' ? dash : bite, item = A.list(def).find(i => i.name === def.moves[s].name);
      const seen = skip => () => { const t = d.abil || (d.abil = {}); t[which + 'Card'] = 1; if (skip) t[which + 'Done'] = 1; save(); B.sound('ok'); };
      return { note: true, skill: true, title: 'NEW ABILITY', item, text: 'You will try it in your next fight in The Pit.', ok: 'GOT IT', fn: seen(false), skip: seen(true) };
    },
    /** one ability, written out. Returns the y under the last line */
    drawItem(ctx, U, item, x, y, w) {
      const C = U.C, line = (s, col) => { R.text(ctx, s, x, y, col, { shadow: false }); y += 10; };
      line(item.name, C.hi); line('PRESS ' + item.key + '     ' + item.cost + ' BIO', C.amb);
      [['WHEN', item.when], ['PAYOFF', item.payoff], ['LIMIT', item.limit]].forEach(([h, s]) => U.wrapLines(s, w - 46).forEach((l, i) => { if (!i) R.text(ctx, h, x, y, C.dim, { shadow: false }); R.text(ctx, l, x + 46, y, C.txt, { shadow: false }); y += 10; }));
      return y;
    },
    // ---------------------------------------------------------------- the Skills sheet: pages of what this form can really do (nothing it has not unlocked)
    page: 0,
    pages: def => def && def.moves && def.moves.attack ? ['basics', 'moves'].concat(A.list(def).length ? ['lineage'] : []) : [],
    /** ENTER on the sheet: the next page; true = it was the last, so the sheet closes */
    next(def) { const n = A.pages(def).length; if (A.page + 1 >= n) { A.page = 0; return true; } A.page++; return false; },
    /** [heading, text] pairs for a page. Keys are read from the live bindings, so remapped controls and gamepad labels show correctly */
    entries(def, which) {
      const d = B.Save && B.Save.data, ad = (d && d.lab && d.lab.adapt) || {}, mine = ((B.LAB && B.LAB.adapt) || []).filter(a => ad[a.id] >= 1).map(a => a.name + ' ' + ad[a.id]);
      const stage = def.stageNo || def.stage || 0, K = B.K || {};
      if (which === 'basics') return [
        ['ATTACK ' + key('atk') + '   HIGH ' + key('high') + '   LOW ' + key('low'), 'Attack is quick. High hits harder but recovers slower, and lands on a crouching body. Low sweeps beat a standing guard.'],
        ['GUARD', 'Hold back (away from the enemy) to block high and mid. Hold ' + key('crouch') + ' and back to block low and mid. Crouching alone ducks under mid attacks.'],
        ['PERFECT BLOCK ' + key('block'), 'Tap just before a hit lands. It costs less stamina and leaves the attacker open for a moment.'],
        ['PUNISH', 'Strike while the opponent recovers from a swing, a miss or a block.']];
      if (which === 'moves') return [].concat(
        [['COMBO CHAINS', 'A connected attack can cancel into the next one. Strings are capped at ' + (K.COMBO_LIMIT || 3) + ' hits.'],
         ['BIO CANCEL', 'After a full string, ' + ((K.POLISH && K.POLISH.bioCancelCost) || 20) + ' bio extends the combo with one more cancel.'],
         ['AERIAL ' + key('jump') + ' + ' + key('atk'), 'Jump and attack together. A missed air attack leaves you open on landing.']],
        K.LAUNCH && stage >= K.LAUNCH.minStage ? [['LAUNCHER ' + key('high'), 'A clean opening High pops the opponent up once per combo. Follow with an air attack.']] : [],
        mine.length ? [['ADAPTATIONS', mine.join(', ') + '. Details are in the Analyzer.']] : []);
      return [];
    },
    drawSheet(ctx, U, def) {
      const pages = A.pages(def), which = pages[Math.min(A.page, pages.length - 1)] || 'lineage', w = 320, x = 80;
      let h, body;
      if (which === 'lineage') { const items = A.list(def); h = 56 + Math.max(1, items.length) * 84; body = y => { let cy = y + 26; if (!items.length) R.text(ctx, 'NOTHING LEARNED YET', 240, cy + 20, U.C.dim, { align: 'center' }); items.forEach(i => { A.drawItem(ctx, U, i, x + 18, cy, w - 36); cy += 84; }); }; }
      else { const es = A.entries(def, which).map(e => [e[0], U.wrapLines(e[1], w - 36)]); h = 56 + es.reduce((n, e) => n + 14 + e[1].length * 10, 0); body = y => { let cy = y + 26; es.forEach(e => { R.text(ctx, e[0], x + 18, cy, U.C.hi, { shadow: false }); cy += 10; e[1].forEach(l => { R.text(ctx, l, x + 18, cy, U.C.txt, { shadow: false }); cy += 10; }); cy += 4; }); }; }
      const y = (270 - h) >> 1, last = A.page + 1 >= pages.length, title = { basics: 'SKILLS: BASICS', moves: 'SKILLS: COMBOS AND MOVES', lineage: 'SKILLS: LINEAGE ABILITIES' }[which];
      ctx.fillStyle = 'rgba(10,6,8,0.7)'; ctx.fillRect(0, 0, 480, 270); R.panel(ctx, x, y, w, h); R.text(ctx, title, 240, y + 10, U.C.amb, { align: 'center' }); body(y);
      R.text(ctx, (pages.length > 1 ? (A.page + 1) + '/' + pages.length + '   ' : '') + (last ? 'ENTER OR ESC: BACK' : 'ENTER: NEXT   ESC: BACK'), 240, y + h - 16, '#8a7660', { align: 'center' });
    },
    // ---------------------------------------------------------------- the guided moment in a fight
    st: null,
    active: () => !!(A.st && A.st.phase && A.st.phase !== 'miss' && A.st.phase !== 'done'),
    skip(g) { const s = A.st; if (!A.active()) return; flags(g)[s.which + 'Done'] = 1; save(); s.phase = null; B.sound('ok'); },
    /** true = do not step the fight this tick (slow motion). Presses made meanwhile are handed to the next stepped tick */
    gate(g, inp) {
      const s = A.st; if (!s || s.m !== g.match) return false;
      const n = s.phase === 'prompt' && s.which === 'jug' ? s.slow : SLOW[s.phase] || 0;
      if (n && g.t % n) { s.held = s.held || {}; Object.keys(inp.pressed || {}).forEach(k => { if (inp.pressed[k]) s.held[k] = true; }); return true; }
      if (s.held) { Object.assign(inp.pressed, s.held); s.held = null; }
      return false;
    },
    track(g) {
      const m = g.match; if (A.st && A.st.m === m) return A.st;
      const def = m.fighters[0].def, slot = carapaceSlot(def), dash = dashSlot(def);
      return A.st = { m, which: slot ? 'jug' : dash ? 'nm' : biteSlot(def) ? 'dv' : null, slot: slot || dash || biteSlot(def), phase: null, offered: false, t: 0, held: null, k: 0 };
    },
    /** may the moment start? (the player is free, can pay, and there is something to use it on) */
    ready(g, s) {
      const m = s.m, p = m.fighters[0], l = m.fighters[1], mv = p.def.moves[s.slot];
      if (!['idle', 'walk', 'crouch', 'block'].includes(p.state) || p.y < p.ground - 0.5 || p.bio < (mv.bioCost || 0) || p.st < p.cost(mv.stamina)) return false;
      if (s.which === 'jug') {      // a hit that really is on its way: in reach, and soon enough that pressing at once soaks it
        const eta = B.LineageCues.arrival(m), lm = l.state === 'move' ? l.moveDef : null; if (eta === null || eta < 4 || eta > 18) return false;
        return !lm || !!lm.spawn || !lm.box || Math.abs(l.x - p.x) <= lm.box.x + lm.box.w + 12;
      }
      if (s.which === 'dv') {      // hurt, able to pay, and the opponent standing within the bite's reach: the health really can come back
        const rb = mv.box.x + mv.box.w + (mv.vx || []).reduce((a, v, i) => a + (i <= mv.active[1] ? v * mv.ticks[i] : 0), 0), dd = Math.abs(l.x - p.x);
        return p.hp <= p.stats.hp * 0.8 && ['idle', 'walk', 'crouch'].includes(l.state) && l.y >= l.ground - 0.5 && !(l.invuln > 0) && dd >= 20 && dd <= rb - 6;
      }
      const reach = mv.box.x + mv.box.w + (mv.vx || []).reduce((a, v, i) => a + (i <= mv.active[1] ? v * mv.ticks[i] : 0), 0), dx = Math.abs(l.x - p.x);
      return ['idle', 'walk', 'crouch'].includes(l.state) && l.y >= l.ground - 0.5 && !(l.invuln > 0) && dx >= 50 && dx <= reach;
    },
    go(s, phase) { s.phase = phase; s.t = 0; },
    finish(g, s, ok) {
      const f = flags(g); if (ok) f[s.which + 'Done'] = 1; else { f[s.which + 'Tries'] = (f[s.which + 'Tries'] || 0) + 1; if (f[s.which + 'Tries'] >= TRIES) f[s.which + 'Done'] = 1; }
      save();
    },
    /** after every match step */
    step(g) {
      const m = g.match; if (!m || g.mode !== 'story' || !m.fighters[1]) return; const s = A.track(g); if (!s.which) return;
      const p = m.fighters[0], l = m.fighters[1], st = m.stats[0], special = st.hits.special, plain = st.hits.atk + st.hits.low, mv = p.state === 'move' ? p.moveDef : null;
      const using = !!(mv && mv === p.def.moves[s.slot]);
      s.t++; if (m.phase !== 'fight') { if (s.phase === 'prompt' || s.phase === 'rush' || s.phase === 'follow') s.phase = null; return; }
      if (!s.phase) {
        if (!s.offered && !flags(g)[s.which + 'Done'] && A.ready(g, s)) { s.offered = true; if (s.which === 'jug') s.slow = Math.max(6, Math.min(20, Math.ceil(READ / B.LineageCues.arrival(m)))); A.go(s, 'prompt'); s.hp = p.hp; s.special = special; s.pressed = false; m.sfx('ready'); }
      } else if (s.which === 'jug') A.stepGuard(g, s, p, special, using);
      else if (s.which === 'dv') A.stepBite(g, s, p, l, using);
      else A.stepDash(g, s, p, l, special, plain, using);
      if ((s.phase === 'miss' || s.phase === 'done') && s.t > 150) s.phase = null;
    },
    stepGuard(g, s, p, special, using) {
      const m = s.m;
      if (s.phase === 'prompt') {
        if (using) { s.pressed = true; s.special = special; }
        if (p.soaked) { A.finish(g, s, true); A.go(s, 'soaked'); }
        else if (p.hp < s.hp - 0.01) { A.finish(g, s, false); s.why = 'MISSED. PRESS ' + keyOf(s.slot) + ' JUST BEFORE THE HIT.'; A.go(s, 'miss'); }
        else if (!using && B.LineageCues.arrival(m) === null) {      // nothing landed: a swing that fell short costs nothing and is offered again; a guard raised too early is a miss
          if (s.pressed) { A.finish(g, s, false); s.why = 'TOO EARLY. WAIT FOR THE HIT.'; A.go(s, 'miss'); } else { s.offered = false; s.phase = null; }
        }
        s.hp = Math.min(s.hp, p.hp);
      } else if (s.phase === 'soaked') {
        if (special > s.special) { s.paid = true; A.go(s, 'done'); }
        else if (!using) { s.paid = false; A.go(s, 'done'); }
      }
    },
    stepBite(g, s, p, l, using) {
      const m = s.m, healed = m.stats[0].healed, miss = why => { A.finish(g, s, false); s.why = why; A.go(s, 'miss'); };
      if (s.phase === 'prompt') {
        if (using) { s.healed = healed; A.go(s, 'bite'); }
        else if (s.t > 90 || Math.abs(l.x - p.x) < 20 || p.state === 'hit') miss('NEXT TIME: PRESS ' + keyOf(s.slot) + ' TO BITE.');
      } else if (s.phase === 'bite') {
        if (healed > s.healed + 0.01) { s.gain = healed - s.healed; A.finish(g, s, true); A.go(s, 'fed'); m.sfx('ready'); }
        else if (!using) miss('NO HEALTH BACK. A BITE MUST LAND TO FEED.');
      } else if (s.phase === 'fed' && s.t > 45) A.go(s, 'done');
    },
    stepDash(g, s, p, l, special, plain, using) {
      const m = s.m, miss = why => { A.finish(g, s, false); s.why = why; A.go(s, 'miss'); };
      if (s.phase === 'prompt') {
        if (using) { s.special = special; s.blocks = m.stats[1].blocks; A.go(s, 'rush'); }
        else if (s.t > 60 || Math.abs(l.x - p.x) < 30 || p.state === 'hit') miss('NEXT TIME: PRESS ' + keyOf(s.slot) + ' TO RUSH IN.');
      } else if (s.phase === 'rush') {
        if (special > s.special) { s.plain = plain; A.go(s, 'follow'); m.sfx('ready'); }
        else if (!using) miss(m.stats[1].blocks > s.blocks ? 'BLOCKED. NO FOLLOW-UP THIS TIME.' : 'THE DASH MISSED. NO FOLLOW-UP.');
      } else if (s.phase === 'follow') {
        if (plain > s.plain && l.combo >= 2) { A.finish(g, s, true); s.paid = true; A.go(s, 'done'); m.sfx('counter'); }
        else if (!using && l.state !== 'hit' && l.state !== 'blockstun') miss('TOO LATE. PRESS AS THE DASH HITS.');
      }
    },
    /** what the guided moment says right now: [line, smaller line] (the test reads this too) */
    words() {
      const s = A.st; if (!s || !s.phase) return null; const k = s.slot && keyOf(s.slot), mv = s.m.fighters[0].def.moves[s.slot], follow = key('atk') + ' OR ' + key('low');
      if (s.phase === 'miss') return [s.why, ''];
      if (s.which === 'jug') {
        if (s.phase === 'prompt') return ['PRESS ' + k + ' AS THE HIT ARRIVES', 'CARAPACE GUARD COSTS ' + mv.bioCost + ' BIO'];
        if (s.phase === 'soaked') return ['SOAKED! THE COUNTER IS AUTOMATIC', 'SOAKED  >  COUNTER  >  1.5X DAMAGE'];
        return [s.paid ? '1.5X DAMAGE! THAT IS THE PAYOFF.' : 'SOAKED. THE COUNTER DID NOT LAND.', 'SOAK FIRST, AND THE COUNTER HITS 1.5X'];
      }
      if (s.which === 'dv') {
        if (s.phase === 'prompt') return ['PRESS ' + k + ' TO BITE', 'RAVENOUS BITE COSTS ' + mv.bioCost + ' BIO'];
        if (s.phase === 'bite') return ['BITING...', 'A BITE THAT LANDS HEALS YOU'];
        if (s.phase === 'fed') return ['FED +' + Math.ceil(s.gain || 0) + ' HP! THAT IS THE PAYOFF.', 'BITE WHEN HURT TO FEED'];
        return ['KEEP FEEDING WHEN HURT.', ''];
      }
      if (s.phase === 'prompt') return ['PRESS ' + k + ' TO RUSH IN', 'PREDATORY DASH COSTS ' + mv.bioCost + ' BIO'];
      if (s.phase === 'rush') return ['RUSHING...', 'WHEN IT CONNECTS, PRESS ' + follow];
      if (s.phase === 'follow') return ['IT CONNECTED! PRESS ' + follow, 'ATTACK OR LOW, NOW'];
      return ['FOLLOW-UP! DASH, THEN KEEP ATTACKING.', ''];
    },
    /** lean the camera toward the two creatures: call inside the same save() as the other zooms */
    zoom(ctx, m, camX) {
      const s = A.st; if (!s || s.m !== m) return; if (B.SpecialFX && B.SpecialFX.state() && B.SpecialFX.state().cast) return;
      s.k += ((A.active() ? 1 : 0) - s.k) * 0.12; if (s.k < 0.01) return;
      const z = 1 + 0.22 * s.k, p = m.fighters[0], l = m.fighters[1], x = (p.x + l.x) / 2 - camX, y = p.ground - 50;
      const vx = Math.max(0, Math.min(480 - 480 / z, x - 240 / z)), vy = Math.max(0, Math.min(270 - 270 / z, y - 135 / z));
      ctx.scale(z, z); ctx.translate(-vx, -vy);
    },
    draw(ctx, g) {
      const s = A.st; if (!s || s.m !== g.match) return; const w = A.words(); if (!w) return;
      const width = Math.max(R.textW(w[0]), R.textW(w[1]), 180) + 36, x = (480 - width) >> 1, hot = s.phase === 'prompt' || s.phase === 'follow';
      R.panel(ctx, x, 234, width, w[1] ? 34 : 22); R.text(ctx, w[0], 240, 241, hot && Math.floor(g.t / 8) % 2 ? '#fff6c8' : '#ffc860', { align: 'center', shadow: false });
      if (w[1]) R.text(ctx, w[1], 240, 253, '#d8d0c0', { align: 'center', shadow: false });
      if (A.active()) R.text(ctx, key('pause') + ': SKIP', 476, 258, '#b09a6a', { align: 'right' });
    }
  };
})();
