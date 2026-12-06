/* COMBAT TRAINING: an optional, rewardless practice room against a passive dummy (the first-fight Leech). Voluntary: started from the COMBAT TRAINING button in The Pit tab of the computer terminal,
   left from the pause menu (BACK TO THE LAB). The checklist only contains mechanics the player's current form actually has, and each step completes from a REAL event in the match stats
   (a connected hit, a real block, a real punish...), never from a key press. Key names always come from the player's current bindings. Nothing is granted; only `d.trained` is saved (default off). */
(function () {
  const B = window.BTK, R = B.Render, K = B.K, G = B.Game.prototype, In = B.Input, P = B.Practice = {};
  const key = a => '[' + In.label(a).replace(/Shift(Left|Right)/g, 'SHIFT').replace('SHIFT/SHIFT', 'SHIFT') + ']';
  /** the checklist for a given hero definition: [id, label, key action, done(stats)] */
  P.steps = def => {
    const mv = def.moves, ab = B.FORM_ABILITIES[B.Save.data.stage || 1] || [], out = [];
    out.push(['atk', 'ATTACK', 'atk', s => s.hits.atk >= 1]);
    if (mv.high) out.push(['high', 'HIGH ATTACK', 'high', s => s.hits.high >= 1]);
    if (mv.low) out.push(['low', 'LOW ATTACK', 'low', s => s.hits.low >= 1]);
    if (ab.includes('block')) out.push(['block', 'BLOCK ITS STRIKE', 'block', s => s.blocks >= 1]);
    out.push(['punish', 'PUNISH A MISS', 'atk', s => s.punishes >= 1]);
    out.push(['combo', 'CHAIN 2 HITS', 'atk', s => s.combo >= 2]);
    if (mv.special1) out.push(['sp1', 'USE A SPECIAL', 'sp1', s => s.specials >= 1]);
    return out;
  };
  /** the passive dummy: stands still, and every few seconds throws one attack so blocking and punishing can be practised */
  P.dummy = (m, side) => {
    const i = B.emptyInput(), me = m.fighters[side], o = m.fighters[1 - side]; if (m.phase !== 'fight') return i;
    P.n = (P.n || 0) + 1; if (P.n % 170 === 0 && me.state === 'idle' && Math.abs(me.x - o.x) < 150) { i.atk = true; i.pressed.atk = true; }
    return i;
  };
  G.beginPractice = function () {
    const d = this.S(); this.player = this.heroDef(d.stage); this.enemy = B.creatures.leechFirst; P.n = 0;
    this.newMatch({ story: false, timer: 999, rounds: 1, infiniteHp: [true, true], infiniteSt: [false, true] }); this.mode = 'practice'; this.back = 'match'; this.dummy = P.dummy;
    this.practice = { steps: P.steps(this.player), done: {}, announced: false };
  };
  P.tick = function (g) {
    const p = g.practice, m = g.match; if (!p || !m) return; const s = m.stats[0];
    p.steps.forEach(st => { if (!p.done[st[0]] && st[3](s)) { p.done[st[0]] = 1; B.sound('ok'); } });
    if (!p.announced && p.steps.every(st => p.done[st[0]])) { p.announced = true; const d = g.S(); if (!d.trained) { d.trained = 1; B.Save.save(); } B.UI.notify('TRAINING COMPLETE. Keep practising or leave from the pause menu.', B.UI.C.grn, null); B.sound('victory'); }
  };
  P.draw = function (ctx, g) {
    const p = g.practice; if (!p || g.mode !== 'practice' || (g.match && g.match.phase === 'intro')) return; const w = 148, x = 328, y = 62, h = 14 + p.steps.length * 10;
    ctx.fillStyle = 'rgba(8,16,12,0.82)'; ctx.fillRect(x, y, w, h); ctx.fillStyle = '#2f8a60'; ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y + h - 1, w, 1);
    R.text(ctx, 'COMBAT TRAINING', x + 5, y + 3, '#6fd8a0', { shadow: false });
    p.steps.forEach((st, i) => { const ok = p.done[st[0]], yy = y + 14 + i * 10; R.text(ctx, (ok ? 'X ' : '- ') + st[1], x + 5, yy, ok ? '#6fd8a0' : '#d8f0e0', { shadow: false }); if (!ok) R.text(ctx, key(st[2]), x + w - 4, yy, '#f5b53a', { align: 'right', shadow: false }); });
  };
})();
