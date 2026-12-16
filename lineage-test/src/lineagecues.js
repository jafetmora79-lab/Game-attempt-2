/* LINEAGE IDENTITY, made readable. Reads the match and writes feedback; it never changes the fight.
   A lineage is recognised by the ability the player's form really has:
   JUGGERNAUT  Carapace Guard soaks a hit, then its own strike is the retaliation.
   NIGHTMARE   Predatory Dash connects, and the next button follows it.
   DEVOURER    Ravenous Bite feeds: health comes back.
   At the start of a fight one line says what the lineage is good and bad at. */
(function () {
  const B = window.BTK, R = B.Render;
  const LINE = {
    juggernaut: { text: '+ GUARD SOAKS A HIT, THEN HITS BACK   - SLOW', col: '#b8ccd6' },
    nightmare: { text: '+ DASH IN, THEN KEEP ATTACKING   - FRAGILE', col: '#ff9a8a' },
    devourer: { text: '+ BITE HEALS YOU   - COSTS 40 BIO', col: '#ffd070' } };
  const lineageOf = def => {
    const names = ['special1', 'special2'].map(k => def.moves[k] || {});
    return names.some(mv => mv.carapace) ? 'juggernaut' : names.some(mv => mv.name === 'PREDATORY DASH') ? 'nightmare' : names.some(mv => mv.name === 'RAVENOUS BITE') ? 'devourer' : null;
  };
  let st = null;
  function track(m) {
    if (st && st.m === m) return st;
    const s = m.stats[0];
    return st = { m, lin: lineageOf(m.fighters[0].def), hp: m.fighters[0].hp, special: s.hits.special, plain: s.hits.atk + s.hits.low + s.hits.high, healed: s.healed || 0, soaked: false, chain: false };
  }
  const C = B.LineageCues = {
    lineageOf, state: () => st,
    /** after every match step */
    step(g) {
      const m = g.match; if (!m || g.mode === 'practice') return; const t = track(m); if (!t.lin) return;
      const p = m.fighters[0], l = m.fighters[1], s = m.stats[0], mv = p.state === 'move' ? p.moveDef : null;
      const special = s.hits.special, plain = s.hits.atk + s.hits.low + s.hits.high, healed = s.healed || 0;
      if (t.lin === 'juggernaut') {
        const shell = mv && mv.carapace;
        if (!shell) t.soaked = false;
        else if (!t.soaked && p.hp < t.hp - 0.01 && p.seq >= mv.carapace[0] && p.seq <= mv.carapace[1]) { t.soaked = true; m.callout('SOAKED IT! HITTING BACK', '#e8d8a8', 3); m.sfx('brace'); m.shake(2); m.burst(p.x + p.facing * 20, p.y - 40, p.facing, 10, '#e8d8a8', 1); }
        if (t.soaked && special > t.special) { t.soaked = false; m.callout('RETALIATION!', '#ffb040', 4); m.sfx('counter'); m.shake(3); m.burst(l.x, l.y - 40, p.facing, 14, '#ffb040', 1); }
      } else if (t.lin === 'nightmare') {
        if (mv && mv.name === 'PREDATORY DASH' && special > t.special) { t.chain = true; m.callout('KEEP ATTACKING!', '#ff7a6a', 3); }
        else if (t.chain && plain > t.plain && l.combo >= 2) { t.chain = false; m.callout('FOLLOW-UP!', '#ffb0a0', 4); m.sfx('counter'); m.burst(l.x, l.y - 40, p.facing, 10, '#ff7a6a', 1); }
        else if (t.chain && l.state !== 'hit' && l.state !== 'blockstun') t.chain = false;
      } else if (healed > t.healed + 0.01 && mv && mv.name === 'RAVENOUS BITE') {
        m.callout('FED  +' + Math.ceil(healed - t.healed) + ' HP', '#6ee8a0', 4); m.burst(p.x, p.y - 40, 0, 14, '#4ed08a', 1);
      }
      t.hp = p.hp; t.special = special; t.plain = plain; t.healed = healed;
    },
    /** the opening line: during the introduction and the count, gone when the fight starts */
    line(g) {
      const m = g.match; if (!m || g.mode === 'practice') return null; const t = track(m);
      return t.lin && (m.phase === 'intro' || m.phase === 'count') && (m.round || 1) === 1 ? LINE[t.lin] : null;
    },
    draw(ctx, g) {
      const c = C.line(g); if (!c) return;      // over the ability card, which cannot be used yet: below both creatures
      const w = R.textW(c.text) + 16; R.panel(ctx, (480 - w) >> 1, 249, w, 16); R.text(ctx, c.text, 240, 254, c.col, { align: 'center', shadow: false });
    }
  };
})();
