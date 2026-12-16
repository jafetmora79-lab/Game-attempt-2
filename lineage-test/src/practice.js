/* COMBAT TRAINING: a rewardless practice room against the training worm. Started from the TRAINING tab of the computer terminal, left from the pause menu (BACK TO THE LAB).
   The worm stands, blocks or hits back ([1] [2] [3]). The panel lists the moves the player's current form actually has, which of them chain into each other, and the best combo of the session.
   Each checklist step completes from a REAL event in the match stats (a connected hit, a real block, a real punish...), never from a key press. Key names always come from the player's current bindings.
   Nothing is granted; only `d.trained` is saved (default off). */
(function () {
  const B = window.BTK, R = B.Render, G = B.Game.prototype, In = B.Input, P = B.Practice = {};
  const key = a => a === 'block' ? '[BACK]' : '[' + In.label(a).replace(/Shift(Left|Right)/g, 'SHIFT').replace('SHIFT/SHIFT', 'SHIFT') + ']';
  const ACT = { attack: 'atk', high: 'high', low: 'low', special1: 'sp1', special2: 'sp2' }, SHORT = { attack: 'ATTACK', high: 'HIGH', low: 'LOW', special1: 'SPECIAL', special2: 'SPECIAL 2' };
  P.MODES = ['STANDS', 'BLOCKS', 'HITS BACK']; P.mode = 0;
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
  /** what the move list shows: the moves this form has, then the combos (the basic attack cancels into these on hit) */
  P.moveList = def => {
    const M = def.moves, out = [];
    ['attack', 'high', 'low', 'special1', 'special2'].forEach(k => { if (M[k]) out.push({ text: M[k].name || SHORT[k], keys: key(ACT[k]) }); });
    const sp = ['special1', 'special2'].filter(k => M[k] && !M[k].utility && !M[k].air);      // the player's specials link from any landed attack
    (M.attack.cancel || []).filter(k => !sp.includes(k)).concat(sp).forEach(k => out.push({ text: 'COMBO: ATTACK, ' + SHORT[k], keys: key('atk') + ' ' + key(ACT[k]) }));
    return out;
  };
  /** the worm: stays put, holds its guard, or crawls into reach and strikes every couple of seconds (two bites, then a lash) */
  P.dummy = (m, side) => {
    const i = B.emptyInput(), me = m.fighters[side], o = m.fighters[1 - side]; if (m.phase !== 'fight') return i;
    if (P.mode === 1) i.block = true;
    if (P.mode === 2) { P.n = (P.n || 0) + 1; const gap = o.x - me.x;
      if (Math.abs(gap) > 85) { if (me.state !== 'move') i[gap > 0 ? 'right' : 'left'] = true; }
      else if (P.n >= 100 && (me.state === 'idle' || me.state === 'walk')) { const a = (P.swing = (P.swing || 0) + 1) % 3 === 0 ? 'low' : 'atk'; i[a] = true; i.pressed[a] = true; P.n = 0; } }
    return i;
  };
  P.setMode = n => { if (n === P.mode) return; P.mode = n; P.n = 60; B.sound('ui'); };
  /** the practice room opens with the first evolution (Stage II) */
  P.open = d => (d.stage || 1) >= 2;
  P.cycle = () => P.setMode((P.mode + 1) % P.MODES.length);
  G.beginPractice = function () {
    const d = this.S(), def = B.creatures.worm; if (!P.open(d)) return;
    if (!def.sheets && R.loadOpponent) { if (this.loadingOpp) return; this.loadingOpp = true; R.loadOpponent(def).catch(() => {}).then(() => { this.loadingOpp = false; def._loaded = true; this.beginPractice(); }); return; }
    this.player = this.heroDef(d.stage); this.enemy = def; P.mode = 0; P.n = 0; P.swing = 0;
    this.newMatch({ story: false, timer: 999, rounds: 1, infiniteHp: [true, true], infiniteSt: [false, true] }); this.mode = 'practice'; this.back = 'match'; this.dummy = P.dummy;
    if (B.Tutorial && B.Tutorial.active(d) && B.Tutorial.cur(d) === 'trained') B.Tutorial.mark(d, 'trained');
    const tu = B.Tutorial ? B.Tutorial.ensure(d) : null; this.practice = { steps: P.steps(this.player), done: {}, announced: false, moves: P.moveList(this.player), tip: tu && !tu.comboTip && !tu.legacy ? { t: 0 } : null };
  };
  P.tick = function (g) {
    const p = g.practice, m = g.match; if (!p || !m) return; const s = m.stats[0];
    [1, 2, 3].forEach(n => { if (In.down && In.down.has('Digit' + n)) P.setMode(n - 1); });
    p.steps.forEach(st => { if (!p.done[st[0]] && st[3](s)) { p.done[st[0]] = 1; B.sound('ok'); } });
    if (!p.announced && p.steps.every(st => p.done[st[0]])) { p.announced = true; const d = g.S(); if (!d.trained) { d.trained = 1; B.Save.save(); } B.UI.notify('TRAINING COMPLETE. Keep practising or leave from the pause menu.', B.UI.C.grn, null); B.sound('victory'); }
  };
  /** the first time in the practice room: what a combo is and that evolving brings more. Fades after the first 2-hit chain (or a while). */
  const tipDraw = (ctx, g) => {
    const p = g.practice, tip = p.tip; if (!tip) return; tip.t++; if (tip.t === 2) { const tu = B.Tutorial.ensure(g.S()); tu.comboTip = 1; B.Save.save(); }
    if (p.done.combo && !tip.end) tip.end = tip.t + 150; if (tip.t > 2400 || (tip.end && tip.t > tip.end)) { p.tip = null; return; }
    const k = Math.min(1, tip.t / 20) * (tip.end ? Math.max(0, Math.min(1, (tip.end - tip.t) / 30 + 0.0)) : 1), U = B.UI;
    const lines = U.wrapLines('COMBOS: hit with ATTACK, then press the next move right away to chain it. Practise on the worm.', 320).concat(U.wrapLines('Further evolutions unlock special abilities and more.', 320)), h = 12 + lines.length * 10;
    ctx.globalAlpha = k; U.plateBox(ctx, 70, 22, 340, h); lines.forEach((l, i) => R.text(ctx, l, 240, 29 + i * 10, i < lines.length - 1 ? '#ffe9b8' : '#9affc4', { align: 'center', shadow: false })); ctx.globalAlpha = 1;
  };
  const box = (ctx, x, y, w, h) => { ctx.fillStyle = 'rgba(8,16,12,0.82)'; ctx.fillRect(x, y, w, h); ctx.fillStyle = '#2f8a60'; ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y + h - 1, w, 1); };
  P.draw = function (ctx, g) {
    const p = g.practice; if (!p || g.mode !== 'practice' || (g.match && g.match.phase === 'intro')) return;
    const line = (s, x, y, c, o) => R.text(ctx, s, x, y, c, Object.assign({ shadow: false }, o));
    // right: the checklist
    const w = 148, x = 328, y = 76, h = 14 + p.steps.length * 10; box(ctx, x, y, w, h); line('COMBAT TRAINING', x + 5, y + 3, '#6fd8a0');
    p.steps.forEach((st, i) => { const ok = p.done[st[0]], yy = y + 14 + i * 10; line((ok ? 'X ' : '- ') + st[1], x + 5, yy, ok ? '#6fd8a0' : '#d8f0e0'); if (!ok) line(key(st[2]), x + w - 4, yy, '#f5b53a', { align: 'right' }); });
    // left: the move list and the best combo
    const st = g.match.stats[0], mh = 58 + p.moves.length * 10; box(ctx, 4, y, 168, mh); line('MOVES', 9, y + 3, '#6fd8a0');
    p.moves.forEach((mv, i) => { const yy = y + 14 + i * 10; line(mv.text, 9, yy, '#d8f0e0'); line(mv.keys, 168, yy, '#f5b53a', { align: 'right' }); });
    line('TAP BACK ON IMPACT: PARRY', 9, y + mh - 42, '#9dc9b2');
    line('HIT THEN PRESS NEXT MOVE', 9, y + mh - 32, '#9dc9b2');
    line(B.K.POLISH.enabled ? 'AFTER 3 HITS: ' + (g.player.combatGenes && g.player.combatGenes.precision ? '14' : '20') + ' BIO CANCEL' : '3 HIT COMBO LIMIT', 9, y + mh - 22, '#9dc9b2');
    line(st.combo >= 2 ? 'BEST COMBO ' + st.combo + ' HITS, ' + Math.round(st.comboDmg) + ' DMG' : 'BEST COMBO: NONE YET', 9, y + mh - 11, '#f5b53a');
    tipDraw(ctx, g);
    // bottom: what the worm does
    const bw = 300, bx = 240 - bw / 2, by = 238; box(ctx, bx, by, bw, 13); line(B.Pad && B.Pad.active ? B.Pad.name(8) + ':' : 'WORM', bx + 6, by + 3, '#6fd8a0');
    P.MODES.forEach((m, i) => line((B.Pad && B.Pad.active ? '' : '[' + (i + 1) + '] ') + m, bx + 52 + i * 78, by + 3, i === P.mode ? '#ffe08a' : '#7a9a88'));
  };
})();
