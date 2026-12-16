/* THE LEECH, readable. Two things drawn over the fight. The one thing this file changes: it opens the double-damage punish (m.punishT, src/combat.js):
   1. every PARASITIC LUNGE: BLOCK while it is announced, STRIKE over the Leech while it recovers from a lunge that did not land;
   2. once per save, in the first championship fight: a one-line lesson that follows what the player does: block, strike back, keep hitting. */
(function () {
  const B = window.BTK, R = B.Render;
  const OPEN = 60, DONE = 120;      // ticks the STRIKE marker lasts, and the closing line of the lesson
  let st = null;
  const isLeech = (g, m) => g.mode === 'story' && m && m.fighters[1] && m.fighters[1].def.id === 'leechFirst';
  function track(g, m) {
    if (st && st.m === m) return st;
    const d = g.S(), fresh = !d.lessonPunish && !(d.beaten || []).includes('leech');
    st = { m, lunging: false, landed: 0, taken: 0, blocks: 0, step: fresh ? 1 : 0, t: 0, hits: 0 };
    return st;
  }
  const hitsOn = s => s.hits.atk + s.hits.high + s.hits.low + s.hits.aerial + s.hits.special;
  const finish = g => { const d = g.S(); if (!d.lessonPunish) { d.lessonPunish = 1; B.Save.save(); } };
  const L = B.LeechLesson = {
    state: () => st,
    /** after every match step */
    step(g) {
      const m = g.match; if (!isLeech(g, m)) return; const s = track(g, m), p = m.fighters[0], l = m.fighters[1];
      const lunge = l.state === 'move' && l.moveId === 'special1';
      if (lunge && !s.lunging) { s.lunging = true; s.landed = m.stats[1].hits.special; s.recovering = false; }
      if (lunge && !s.recovering && l.seq > l.moveDef.active[1]) { s.recovering = true; if (m.stats[1].hits.special === s.landed && m.phase === 'fight') { m.punishT = OPEN; B.sound('ready'); } }
      if (!lunge) s.lunging = false;
      if (m.punishT > 0 && (m.phase !== 'fight' || (l.state === 'move' && !lunge) || l.state === 'block' || p.state === 'hit')) m.punishT = 0;      // the chance is gone
      // the lesson: 1 block, 2 strike back, 3 keep hitting, 4 done. It never pauses the fight and never takes a key.
      const blocks = m.stats[0].blocks, hits = hitsOn(m.stats[0]);
      if (s.step === 1 && blocks > s.blocks) { s.step = 2; s.t = 0; }
      else if (s.step === 2) { if (hits > s.hits) { s.step = 3; s.t = 0; } else if (++s.t > 75) s.step = 1; }
      else if (s.step === 3) { if (hits > s.hits && p.state === 'move') { s.step = 4; s.t = DONE; finish(g); } else if (++s.t > 60) s.step = 1; }
      else if (s.step === 4 && --s.t <= 0) s.step = 0;
      s.blocks = blocks; s.hits = hits;
      if (m.phase === 'over' && s.step) finish(g);      // one fight is all it gets: a rematch is left alone
    },
    /** the words on screen right now (also what the test reads) */
    cues(g) {
      const m = g.match, out = {}; if (!isLeech(g, m) || !st || st.m !== m || (m.phase !== 'fight')) return out;
      const p = m.fighters[0], l = m.fighters[1], key = a => B.Input.label(a), away = key(l.x >= p.x ? 'left' : 'right');
      const c = B.SpecialFX && B.SpecialFX.state() && B.SpecialFX.state().m === m && B.SpecialFX.state().cast;
      if (c && c.side === 1) out.block = 'BLOCK!  HOLD ' + away;
      else if (m.punishT > 0) out.strike = 'STRIKE!  X2';
      if (!c && st.step) out.lesson = [null, 'BLOCK ITS ATTACK: HOLD ' + away, 'BLOCKED! STRIKE BACK: ' + key('atk'), 'KEEP HITTING: ' + key('atk'), 'THAT IS IT: BLOCK, THEN PUNISH.'][st.step];
      return out;
    },
    draw(ctx, g) {
      const c = L.cues(g); if (!c.block && !c.strike && !c.lesson) return; const m = g.match, l = m.fighters[1];
      if (c.block) R.text(ctx, c.block, 240, 40, '#9cd0ff', { font: 'font_big', align: 'center', outline: true });      // under the cut-in's top bar, above both creatures
      if (c.strike) {      // above the Leech's back, blinking
        const x = Math.max(34, Math.min(446, Math.round(l.x - g.cam.ix))), y = Math.round(l.y - l.lift) - 108;
        R.text(ctx, c.strike, x, y, Math.floor(g.t / 6) % 2 ? '#fff0a0' : '#ffb040', { font: 'font_big', align: 'center', outline: true });
      }
      if (c.lesson) { const w = R.textW(c.lesson) + 32, x = (480 - w) >> 1; R.panel(ctx, x, 246, w, 22); R.text(ctx, c.lesson, 240, 254, '#ffe9b8', { align: 'center', shadow: false }); }      // along the floor, under the fighters' feet
    }
  };
})();
