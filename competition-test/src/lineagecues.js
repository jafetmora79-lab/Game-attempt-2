/* LINEAGE IDENTITY, made readable. Reads the match and writes feedback; it never changes the fight.
   A lineage is recognised by the ability the player's form really has:
   JUGGERNAUT  Carapace Guard soaks a hit, then its own strike is the retaliation.
   DEVOURER    Ravenous Bite feeds: health comes back.
   At the start of a fight one line says what the lineage is good and bad at. How to use an ability is taught once, in src/abilities.js. */
(function () {
  const B = window.BTK, R = B.Render;
  const LINE = {
    juggernaut: { text: '+ SPECIAL SOAKS A HIT, COUNTERS HARDER   - SLOW', col: '#b8ccd6' },
    nightmare: { text: '+ DASH IN, THEN KEEP ATTACKING   - FRAGILE', col: '#ff9a8a' },
    devourer: { text: '+ BITE HEALS YOU   - COSTS 40 BIO', col: '#ffd070' } };
  const lineageOf = def => {
    const names = ['special1', 'special2'].map(k => def.moves[k] || {});
    return names.some(mv => mv.carapace) ? 'juggernaut' : names.some(mv => mv.name === 'PREDATORY DASH') ? 'nightmare' : names.some(mv => mv.name === 'RAVENOUS BITE') ? 'devourer' : null;
  };
  /** ticks until the opponent's swing or spit can reach the player, or null */
  function arrival(m) {
    const p = m.fighters[0], l = m.fighters[1], dx = Math.abs(l.x - p.x); let best = null;
    const take = n => { if (n >= 0 && (best === null || n < best)) best = n; };
    const mv = l.state === 'move' ? l.moveDef : null;
    if (mv && mv.active) {
      const until = seq => { let n = -l.tick; for (let i = l.seq; i < seq; i++) n += mv.ticks[i]; return n; };
      if (mv.spawn) { const sp = mv.spawn[0]; if (l.seq < sp.seq) take(until(sp.seq) + Math.max(0, dx - sp.x - 25) / Math.max(1, Math.abs(sp.vx))); }
      else if (l.seq < mv.active[0] && mv.box && dx <= mv.box.x + mv.box.w + 30 + (mv.vx || []).reduce((a, v) => a + v, 0) * 3) take(until(mv.active[0]));
    }
    for (const q of m.projectiles || []) if (q.side === 1 && (p.x - q.x) * q.vx > 0) take(Math.max(0, Math.abs(p.x - q.x) - 25) / Math.max(0.1, Math.abs(q.vx)));
    return best;
  }
  let st = null;
  function track(m) {
    if (st && st.m === m) return st;
    const s = m.stats[0];
    return st = { m, lin: lineageOf(m.fighters[0].def), hp: m.fighters[0].hp, bio: m.fighters[0].bio, special: s.hits.special, plain: s.hits.atk + s.hits.low + s.hits.high, healed: s.healed || 0, soaked: false, fed: null, hit: 0, pur: null, ph: 0, motes: [], mark: 0 };
  }
  const C = B.LineageCues = {
    lineageOf, arrival, state: () => st,
    /** a soaked shell still on its way to the counter (combat.js sets f.soaked; spent when the counter lands, over when the move ends) */
    armored: f => !!(f.side === 0 && f.soaked && f.state === 'move' && f.moveDef && f.moveDef.carapace),
    /** after every match step */
    step(g) {
      const m = g.match; if (!m || g.mode === 'practice') return; const t = track(m); if (!t.lin) return;
      const p = m.fighters[0], l = m.fighters[1], s = m.stats[0], mv = p.state === 'move' ? p.moveDef : null;
      const special = s.hits.special, plain = s.hits.atk + s.hits.low + s.hits.high, healed = s.healed || 0;
      if (t.lin === 'juggernaut') {
        const shell = mv && mv.carapace;
        if (!shell && p.hp < t.hp - 0.01 && t.bio >= (Object.values(p.def.moves).find(q => q && q.carapace) || { bioCost: 1e9 }).bioCost) s.soakMiss = (s.soakMiss || 0) + 1;      // a hit taken with the bio to guard it (read by the defeat coaching)
        if (!shell) t.soaked = false;
        else if (!t.soaked && p.hp < t.hp - 0.01 && p.seq >= mv.carapace[0] && p.seq <= mv.carapace[1]) { t.soaked = true; if (g.S) { const d = g.S(); d.soaks = (d.soaks || 0) + 1; if (B.Save) B.Save.save(); } m.callout('SOAKED!  AUTO COUNTER', '#e8d8a8', 3); m.sfx('brace'); m.shake(2); m.burst(p.x + p.facing * 20, p.y - 40, p.facing, 10, '#e8d8a8', 1); }
        if (t.soaked && special > t.special) { t.soaked = false; t.hit = 10; m.callout('1.5X COUNTER!', '#ffb040', 4); m.sfx('counter'); m.shake(3); m.burst(l.x, l.y - 40, p.facing, 14, '#ffb040', 1); }
      } else if (t.lin === 'nightmare') {
        // PURSUIT: the dash connected and a follow-up is legal right now. The bar is the real cancel window (cancelInto runs every tick the dash has hit and is still moving)
        const ids = mv && mv.name === 'PREDATORY DASH' && p.moveHit && l.state !== 'ko' && l.combo < B.K.COMBO_LIMIT ? (mv.cancel || []).filter(id => { const nm = p.def.moves[id]; return nm && (nm.bioCost || 0) <= p.bio && p.st >= p.cost(nm.stamina); }) : [];
        if (ids.length) { let left = -p.tick; for (let i = p.seq; i < mv.ticks.length; i++) left += mv.ticks[i]; if (!t.pur) { t.pur = { max: Math.max(1, left), dir: p.facing }; m.sfx('pursuit'); m.burst(p.x + p.facing * 14, p.y - 40, p.facing, 8, '#ff4a3a', 1); } t.pur.left = Math.max(0, left); }
        else t.pur = null;
        const ph = s.pursuitHits || 0; if (ph > t.ph) { t.mark = 40; m.callout('PURSUIT!', '#ff5a4a', 3); m.shake(2); m.burst(l.x, l.y - 40, p.facing, 10, '#ff4a3a', 1); }
        t.ph = ph;
      } else if (healed > t.healed + 0.01 && mv && mv.name === 'RAVENOUS BITE') {
        const hp = p.stats.hp; t.fed = { from: Math.max(0, p.hp - (healed - t.healed)) / hp, to: p.hp / hp, t: 75 }; t.motes = Array.from({ length: 12 }, (_, i) => ({ x0: l.x + (i % 3 - 1) * 8, y0: l.y - 30 - (i % 4) * 9, d: 18 + (i * 7) % 14, a: i })); t.moteT = 0; m.sfx('feed'); m.callout('FED  +' + Math.ceil(healed - t.healed) + ' HP', '#6ee8a0', 4); m.burst(p.x, p.y - 40, 0, 14, '#4ed08a', 1);
      }
      if (t.fed && --t.fed.t <= 0) t.fed = null;
      if (t.hit > 0) t.hit--; if (t.mark > 0) t.mark--; if (t.motes.length && ++t.moteT > 34) t.motes = [];
      t.hp = p.hp; t.bio = p.bio; t.special = special; t.plain = plain; t.healed = healed;
    },
    /** the opening line: during the introduction and the count, gone when the fight starts */
    line(g) {
      const m = g.match; if (!m || g.mode === 'practice') return null; const t = track(m);
      return t.lin && (m.phase === 'intro' || m.phase === 'count') && (m.round || 1) === 1 ? LINE[t.lin] : null;
    },
    draw(ctx, g) {
      const m = g.match, t = m && st && st.m === m ? st : null;
      if (t && t.hit > 0 && t.hit % 4 > 1) { ctx.fillStyle = 'rgba(255,200,90,0.22)'; ctx.fillRect(0, 0, 480, 270); }      // the counter lands: two gold blinks
      if (t && C.armored(m.fighters[0])) { const on = Math.floor(g.t / 6) % 2; ctx.fillStyle = on ? '#ffc040' : '#8a6420'; ctx.fillRect(149, 57, 39, 12); ctx.fillStyle = '#140c08'; ctx.fillRect(150, 58, 37, 10); R.text(ctx, 'SOAKED', 169, 60, on ? '#fff0b0' : '#ffc040', { align: 'center', shadow: false }); }      // inside the player's plate, right of the BIO bar
      if (t && t.fed && t.fed.t % 16 > 4) {      // the health just eaten flashes on the bar (src/render.js R.hud: the player's health channel starts at x 68, y 34)
        const im = R.img && R.img.hud_fill_hp, w = im ? im.width : 140, x0 = 68 + Math.round(w * t.fed.from), x1 = 68 + Math.round(w * t.fed.to); ctx.fillStyle = '#7dffa8'; ctx.fillRect(x0, 34, Math.max(3, x1 - x0), im ? im.height : 8);
      }
      if (t && t.pur) {      // PURSUIT: red energy streaks trail the dash, and a small tag with the follow-up window as a draining bar sits where SOAKED sits
        const p = m.fighters[0], px = Math.round(p.x - g.cam.ix), py = Math.round(p.y - p.lift), f = t.pur.left / t.pur.max, on = Math.floor(g.t / 4) % 2;
        for (let i = 0; i < 4; i++) { ctx.fillStyle = 'rgba(255,' + (60 + i * 20) + ',50,' + (0.55 * f + 0.1).toFixed(2) + ')'; ctx.fillRect(px - p.facing * (22 + i * 9) - (p.facing > 0 ? 18 - i * 3 : 0), py - 62 + i * 14, 18 - i * 3, 2); }
        ctx.fillStyle = on ? '#ff6a50' : '#8a2a22'; ctx.fillRect(149, 57, 45, 15); ctx.fillStyle = '#140c08'; ctx.fillRect(150, 58, 43, 13); R.text(ctx, 'PURSUIT', 171, 59, on ? '#ffd0c0' : '#ff6a50', { align: 'center', shadow: false }); ctx.fillStyle = '#ff6a50'; ctx.fillRect(152, 68, Math.max(1, Math.round(39 * f)), 2);
      }
      if (t && t.mark > 0 && t.mark % 6 > 1) { ctx.fillStyle = 'rgba(255,60,40,0.12)'; ctx.fillRect(0, 0, 480, 270); }
      if (t && t.motes.length) {      // feeding: organic motes travel from the opponent to the player's mouth
        const p = m.fighters[0], tx = p.x + p.facing * 14 - g.cam.ix, ty = p.y - 44;
        t.motes.forEach(q => { const k = Math.max(0, Math.min(1, (t.moteT - q.a * 1.2) / q.d)); if (k <= 0 || k >= 1) return; const e = k * k * (3 - 2 * k), x = (q.x0 - g.cam.ix) + (tx - (q.x0 - g.cam.ix)) * e, y = q.y0 + (ty - q.y0) * e - Math.sin(k * Math.PI) * 14; ctx.fillStyle = q.a % 2 ? '#6ee8a0' : '#2f9a64'; ctx.fillRect(Math.round(x), Math.round(y), 3, 3); });
      }
      const c = C.line(g); if (!c) return;      // over the ability card, which cannot be used yet: below both creatures
      const w = R.textW(c.text) + 32; R.panel(ctx, (480 - w) >> 1, 244, w, 22); R.text(ctx, c.text, 240, 252, c.col, { align: 'center', shadow: false });
    }
  };
})();
