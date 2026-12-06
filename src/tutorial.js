/* First-time tutorial, built into the real campaign (no separate mode). It is a flag machine: every step has a flag that is set by a REAL event
   (inspected the chamber, started a hunt, moved, jumped, attacked, collected a drop, extracted, fed the specimen, evolved, read the invitation).
   The current step is the first one whose flag is not set, and setting a flag also sets every earlier one, so doing things out of order never traps the player.
   Nothing is granted and no control is ever disabled: the tutorial only shows prompts. State: save.tut = { on, flags:{}, legacy? }. Old saves get { on:false, legacy:1 }. */
(function () {
  const B = window.BTK, R = B.Render, K = B.K, U = B.UI, In = B.Input, L = B.Lab, T = B.Tutorial = {};
  const ORDER = ['opened', 'read', 'hunting', 'moved', 'jumped', 'attacked', 'collected', 'extracted', 'treated', 'fed', 'invested', 'evolved', 'invited', 'briefed'];
  T.ORDER = ORDER;
  T.ensure = d => { if (!d.tut) d.tut = { on: false, legacy: 1, f: {} }; if (!d.tut.f) d.tut.f = {}; const f = d.tut.f; if (f.fed && !f.treated) f.treated = 1; if (f.evolved && !f.invested) f.invested = 1; if (f.invited && !f.briefed && (d.beaten || []).includes('leech')) f.briefed = 1; return d.tut; };      // saves made before these two steps existed reconcile with what they already did
  T.begin = d => { d.tut = { on: true, f: {} }; d.msgs = {}; d.anticipated = 0; };
  T.active = d => { const t = T.ensure(d); return t.on; };
  T.skip = d => { const t = T.ensure(d); t.on = false; t.skipped = 1; B.Save.save(); U.notify('Tutorial skipped. Objectives still guide you.', U.C.dim, null); };
  T.mark = (d, flag) => { const t = T.ensure(d), i = ORDER.indexOf(flag); if (i < 0) return; for (let k = 0; k <= i; k++) t.f[ORDER[k]] = 1; if (T.cur(d) === null) { t.on = false; t.done = 1; } B.Save.save(); };
  T.cur = d => { const t = T.ensure(d); return ORDER.find(k => !t.f[k]) || null; };
  /** called by the Game when the campaign starts or the lab is entered after the intro cinematic: the lab begins mostly powered down and comes up over a few seconds */
  T.enterLab = g => { if (!T.active(L.d())) return; L.power = 0.16; L.powerTarget = 1; L.ui.t0 = g.t; B.sound('power'); };
  T.prompt = (key) => '[' + In.label(key).replace(/Shift(Left|Right)/g, 'SHIFT').replace('SHIFT/SHIFT', 'SHIFT') + ']';
  /** the one-line text for the current step: { where:'lab'|'hunt', text, obj } */
  T.info = d => {
    if (!T.active(d)) return null; const s = T.cur(d); if (!s) return null;
    switch (s) {
      case 'opened': return { where: 'lab', obj: 'Inspect Specimen 007. Click the containment chamber.', target: 'chamber', tab: 'status' };
      case 'read': return { where: 'chamber', obj: 'Inspect Specimen 007. Close the panel when you are done.' };
      case 'hunting': return { where: 'lab', obj: 'Obtain nutrients. Use the terminal and send the drone into Cold Storage.', target: 'terminal', tab: 'hunt', text: '007 is too valuable to risk on sample runs. Send the salvage drone from the HUNT tab.' };
      case 'moved': return { where: 'hunt', text: 'MOVE with ' + T.prompt('left') + ' and ' + T.prompt('right') + '. Hold ' + T.prompt('sprint') + ' to sprint.' };
      case 'jumped': return { where: 'hunt', text: 'JUMP with ' + T.prompt('jump') + '. Climb onto ledges to reach more.' };
      case 'attacked': return { where: 'hunt', text: 'A creature is near. BITE with ' + T.prompt('atk') + ', LASH ' + T.prompt('high') + ', LUNGE ' + T.prompt('low') + '. Start with the bite.' };
      case 'collected': return { where: 'hunt', text: 'Defeated creatures drop materials. Walk over them to collect.' };
      case 'extracted': return { where: 'hunt', text: 'Reach the glowing EXTRACTION POINT and press ' + T.prompt('evolve') + ' to bank your materials. Nothing is kept if you fall.' };
      case 'treated': return { where: 'lab', obj: 'Visit the medical station. Basic recovery is free; complete recovery costs funds.', target: 'medical', text: 'The medical station restores health between hunts and fights. Basic recovery is free and brings health to ' + Math.round(B.LAB.medical.basicFloor * 100) + '%. Nothing is charged unless you choose complete recovery.' };
      case 'fed': return { where: 'lab', obj: 'Feed Specimen 007. Open the chamber, FEED tab, and choose what to give it.', target: 'chamber', tab: 'feed', text: 'You choose the feed. Nothing is given automatically.' };
      case 'invested': return { where: 'lab', obj: 'Strengthen the specimen. Open the genetic analyzer and buy an upgrade.', target: 'analyzer', text: 'MARA: "We cannot dictate exactly what it becomes. But we can influence its development. Strengthen the traits you believe will help it survive. Its biology will take care of the rest." Upgrades are permanent.' };
      case 'evolved': return { where: 'lab', obj: null };      // the regular objective already says what the next evolution needs
      case 'invited': return { where: 'lab', obj: 'A message is waiting at the computer terminal.', target: 'terminal', tab: 'msgs' };
      case 'briefed': return { where: 'lab', obj: 'Enter The Pit from the computer terminal.', target: 'terminal', tab: 'champ', text: 'MARA: "Your specimen is registered. The rules are simple: survive, win, get paid." Practice first with COMBAT TRAINING in The Pit tab if you like. A knockout means medical treatment before the next deployment; nothing else is taken from you.' };
    }
  };
  const TIPS = ['HEALTH: how much punishment he survives.', 'GROWTH: fills as he eats. It brings evolution closer.', 'FEEDING: hunted materials become growth.'];
  T.tip = (d, n) => (T.active(d) && T.cur(d) === 'read') ? TIPS[Math.floor(n / 170) % TIPS.length] : null;
  /** per-tick fact collection (lab and hunt). cheap: a handful of comparisons */
  T.tick = function (g) {
    const d = L.d(); if (!d || !T.active(d)) return; const t = T.ensure(d);
    if (g.state === 'lab') {
      L.stepPower();
      const o = L.ui.open; if (o === 'chamber') { t.openT = (t.openT || 0) + 1; T.mark(d, 'opened'); } else if (t.openT) { if (t.f.opened) T.mark(d, 'read'); t.openT = 0; }
      if (o === 'medical' && T.cur(d) === 'treated') T.mark(d, 'treated');
      if (L.stageInvest(1) > 0 || L.totalInvest() > 0) T.mark(d, 'invested');
      if (L.stage() >= 2) T.mark(d, 'evolved');
    } else if (g.state === 'hunt' && g.hunt) {
      const h = g.hunt, f = h.f; if (!t.f.hunting) T.mark(d, 'hunting'); if (t.hx == null) t.hx = f.x;
      if (!t.f.moved && Math.abs(f.x - t.hx) > 36) T.mark(d, 'moved');
      if (h.heldCount > 0) T.mark(d, 'collected');
    }
  };
  T.input = function (g, inp) {          // hunt only
    const d = L.d(); if (!T.active(d)) return;
    if (inp.pressed.jump && L.stage() >= 1 && T.cur(d) === 'jumped') T.mark(d, 'jumped');
    if ((inp.pressed.atk || inp.pressed.high || inp.pressed.low) && ORDER.indexOf(T.cur(d)) >= ORDER.indexOf('attacked')) T.mark(d, 'attacked');
  };
  /** drawn on top of the lab or hunt */
  T.draw = function (ctx, g, where) {
    const d = L.d(), inf = T.info(d); if (!inf || !inf.text) return; if (inf.where !== where && !(where === 'lab' && inf.where === 'chamber' && L.ui.open === 'chamber') && !(where === 'lab' && inf.where === 'lab' && !L.ui.open)) return;
    const lines = U.wrapLines(inf.text, 300), w = 316, h = 17 + lines.length * 10, x = 240 - w / 2, y = where === 'hunt' ? 110 : K.H - h - 8;
    ctx.fillStyle = 'rgba(8,16,12,0.9)'; ctx.fillRect(x, y, w, h); ctx.fillStyle = '#2f8a60'; ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y + h - 1, w, 1); ctx.fillRect(x, y, 1, h); ctx.fillRect(x + w - 1, y, 1, h);
    R.text(ctx, 'TUTORIAL', x + 6, y + 3, '#6fd8a0', { shadow: false }); lines.forEach((l, i) => R.text(ctx, l, x + 6, y + 13 + i * 10 - 10 + 10, '#d8f0e0', { shadow: false }));
    const bw = 62; if (where === 'lab') U.btn(ctx, x + w - bw - 4, y + 2, bw, 11, 'SKIP', () => T.skip(d));
  };
  // ---------------------------------------------------------------- first evolution: anticipation and the analysis report
  T.anticipate = function (g) {            // called each lab tick: fires once when the real Stage II requirements are first met
    const d = L.d(), ui = L.ui; if (d.anticipated || L.stage() !== 1 || g.state !== 'lab') return; if (!L.evoStatus().ok) return;
    d.anticipated = 1; B.Save.save(); ui.ant = { t: 0, dur: 300 };
  };
  T.stepAnt = function () {
    const a = L.ui.ant; if (!a) return; a.t++;
    if (a.t === 1) B.sound('evoReady'); if (a.t === 70 || a.t === 150 || a.t === 220) B.sound('heartbeat'); if (a.t === 120) B.sound('bubbles'); if (a.t === 160) B.sound('alarm'); if (a.t === 230) B.sound('bubbles');
    if (a.t > 40 && a.t % 35 < 3) L.power = Math.max(0.55, 1 - 0.4 * Math.sin(a.t * 0.2) ** 2); else if (L.power < 1) L.power = Math.min(1, L.power + 0.05);
    if (a.t % 9 === 0 && L.ui.bub.length < 40) for (let i = 0; i < 3; i++) L.ui.bub.push({ x: 160 + Math.random() * 120, y: 188, v: 0.6 + Math.random(), r: Math.random() < 0.4 ? 2 : 1 });
    if (a.t >= a.dur) { L.ui.ant = null; L.power = 1; }
  };
  T.drawAnt = function (ctx) {
    const a = L.ui.ant; if (!a) return; const s = a.t;
    if (s > 30 && s < 260 && Math.floor(s / 24) % 2 === 0) { ctx.fillStyle = 'rgba(190,24,20,0.10)'; ctx.fillRect(0, 21, K.W, K.H - 21); }
    if (s > 40 && s < 280) { const w = 180, x = 362 - w / 2; ctx.fillStyle = 'rgba(30,6,6,0.9)'; ctx.fillRect(x, 28, w, 22); ctx.fillStyle = '#ff5a40'; ctx.fillRect(x, 28, w, 1); ctx.fillRect(x, 49, w, 1);
      R.text(ctx, 'WARNING', 362, 31, '#ff6a50', { align: 'center', shadow: false }); R.text(ctx, 'CHAMBER PRESSURE RISING', 362, 40, '#ffd0a0', { align: 'center', shadow: false }); }
  };
  /** after the first evolution animation: three lines, typed, over the lab. Never blocks input. */
  T.analysis = null;
  T.afterEvolve = g => { T.analysis = { t: 0 }; };
  T.drawAnalysis = function (ctx) {
    const a = T.analysis; if (!a) return; a.t++; if (a.t > 560) { T.analysis = null; return; }
    const lines = ['GENETIC ANALYSIS COMPLETE', 'Unprecedented adaptive growth detected.', 'Specimen 007 has exceeded its projected biological limitations.'], w = 330, x = 240 - w / 2, y = 28, k = Math.min(1, a.t / 20) * Math.min(1, (560 - a.t) / 30);
    ctx.globalAlpha = k; ctx.fillStyle = 'rgba(6,20,14,0.93)'; ctx.fillRect(x, y, w, 44); ctx.fillStyle = '#2f8a60'; ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y + 43, w, 1);
    let used = 0; lines.forEach((s, i) => { const t0 = 20 + (i ? 70 + (i - 1) * 90 : 0), n = Math.max(0, Math.min(s.length, Math.floor((a.t - t0) * 0.9))); if (n) R.text(ctx, s.slice(0, n), 240, y + 6 + i * 12 + (i ? 2 : 0), i ? '#cfe8d8' : '#9affc4', { align: 'center', shadow: false }); });
    ctx.globalAlpha = 1;
  };
})();
