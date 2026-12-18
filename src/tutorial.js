/* First-time tutorial, built into the real campaign (no separate mode). It is a flag machine: every step has a flag that is set by a REAL event
   (inspected the chamber, sent the drone, drove it, harvested, stunned, extracted, fed the specimen, took a contract, evolved, read the invitation, trained).
   The current step is the first one whose flag is not set, and setting a flag also sets every earlier one, so doing things out of order never traps the player.
   Nothing is granted. While a step has something to point at, the screen dims around it and only it answers (plus closing a panel, the menu and SKIP);
   if the thing is not on screen, nothing is blocked. State: save.tut = { on, f:{}, brief, legacy? }. Old saves get { on:false, legacy:1 }. */
(function () {
  const B = window.BTK, R = B.Render, K = B.K, U = B.UI, In = B.Input, L = B.Lab, T = B.Tutorial = {};
  const ORDER = ['opened', 'read', 'hunting', 'moved', 'collected', 'pulsed', 'extracted', 'modules', 'treated', 'fed', 'contracted', 'invested', 'evolved', 'invited', 'trained', 'briefed'];
  T.ORDER = ORDER;
  T.ensure = d => { if (!d.tut) d.tut = { on: false, legacy: 1, f: {} }; if (!d.tut.f) d.tut.f = {}; const f = d.tut.f; if (f.fed && !f.treated) f.treated = 1; if (f.treated && !f.modules) f.modules = 1; if (f.evolved && !f.invested) f.invested = 1; if (f.invested && !f.contracted) f.contracted = 1; if (f.extracted) f.pulsed = 1; if (f.briefed) f.trained = 1; if (f.invited && !f.briefed && (d.beaten || []).includes('leech')) f.briefed = 1; return d.tut; };      // saves made before these two steps existed reconcile with what they already did
  T.begin = d => { d.tut = { on: true, f: {} }; d.msgs = {}; d.anticipated = 0; };
  T.active = d => { const t = T.ensure(d); return t.on; };
  T.skip = d => { const t = T.ensure(d); t.on = false; t.skipped = 1; B.Save.save(); U.notify('Tutorial skipped. Objectives still guide you.', U.C.dim, null); };
  /** the first practice run just ended: the only way on is back to the lab (the next lessons are there), so the summary offers nothing else */
  T.labFirst = d => T.active(d) && !!d.tut.f.extracted && ['modules', 'treated', 'fed'].includes(T.cur(d));
  T.mark = (d, flag) => { const t = T.ensure(d), i = ORDER.indexOf(flag); if (i < 0) return; for (let k = 0; k <= i; k++) t.f[ORDER[k]] = 1; if (T.cur(d) === null) { t.on = false; t.done = 1; } B.Save.save(); };
  T.cur = d => { const t = T.ensure(d); return ORDER.find(k => !t.f[k]) || null; };
  /** called by the Game when the campaign starts or the lab is entered after the intro cinematic: the lab begins mostly powered down and comes up over a few seconds */
  T.enterLab = g => { if (!T.active(L.d())) return; if (B.Cine && B.Cine.img) ART.forEach(art); L.power = 0.16; L.powerTarget = 1; L.ui.t0 = g.t; B.sound('power'); };
  T.prompt = (key) => '[' + In.label(key).replace(/Shift(Left|Right)/g, 'SHIFT').replace('SHIFT/SHIFT', 'SHIFT') + ']';
  T.info = d => {
    if (!T.active(d)) return null; const s = T.cur(d); if (!s) return null;
    switch (s) {
      case 'opened': return { where: 'lab', obj: 'Inspect Specimen 007. Click the containment chamber.', target: 'chamber', tab: 'status' };
      case 'read': return { where: 'chamber', obj: 'Inspect Specimen 007. Close the panel when you are done.' };
      case 'hunting': return { where: 'lab', obj: 'Obtain nutrients. Use the terminal and send the drone into Cold Storage.', target: 'terminal', tab: 'hunt' };
      // the drone lessons are shown inside the practice expedition itself (src/expedition_ui.js)
      case 'moved': case 'collected': case 'pulsed': case 'extracted': return { where: 'lab', obj: 'Finish the drone practice run. Send the drone into Cold Storage again.', target: 'terminal', tab: 'hunt' };
      case 'modules': return { where: 'lab', obj: 'Learn the drone upgrades. Terminal, EXPLORE tab, MODULES.', target: 'terminal', tab: 'hunt' };
      case 'treated': return { where: 'lab', obj: 'Visit the medical station. Basic recovery is free; complete recovery costs funds.', target: 'medical' };
      case 'fed': return { where: 'lab', obj: 'Feed Specimen 007. Open the chamber, FEED tab, and choose what to give it.', target: 'chamber', tab: 'feed' };
      case 'contracted': return { where: 'lab', obj: 'Contracts pay cash. Accept one at the computer terminal, CONTRACTS tab.', target: 'terminal', tab: 'contracts' };
      case 'invested': { const p = L.genePlan(); if (!p) return { where: 'lab', obj: null };
        if (p.kind !== 'buy' && L.claimable().length) return { where: 'lab', obj: 'A contract is done. Claim your pay at the terminal.', target: 'terminal', tab: 'contracts' };
        return { where: 'lab', obj: L.geneText(p), target: p.kind === 'buy' ? 'analyzer' : 'terminal', tab: p.kind === 'sell' ? 'market' : p.kind === 'gather' ? 'hunt' : undefined }; }
      case 'evolved': return { where: 'lab', obj: null };      // the regular objective already says what the next evolution needs
      case 'invited': return { where: 'lab', obj: 'A message is waiting at the computer terminal.', target: 'terminal', tab: 'msgs' };
      case 'trained': return { where: 'lab', obj: 'Practise on the training worm: computer terminal, TRAINING tab.', target: 'terminal', tab: 'train' };
      case 'briefed': return { where: 'lab', obj: 'Enter The Pit from the computer terminal.', target: 'terminal', tab: 'champ' };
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
      // jam pacing: the medical, contract and training lessons are no longer forced; the stations explain themselves and the loop (drone, feed, evolve, Pit) stays guided
      { const c = T.cur(d); if (c === 'treated' || c === 'contracted' || c === 'trained') T.mark(d, c); }
      if (T.cur(d) === 'modules') { if (L.ui.tab.bay) t.bayT = 1; else if (t.bayT) { T.mark(d, 'modules'); t.bayT = 0; } }
      if (L.stageInvest(1) > 0 || L.totalInvest() > 0) T.mark(d, 'invested');
      if (L.stage() >= 2 && !t.f.evolved) { T.mark(d, 'evolved'); U.notify('First lessons complete. Next: prepare for The Pit.', U.C.grn, null); } else if (L.stage() >= 2) T.mark(d, 'evolved');
    }
  };
  T.input = function () {};      // the old hunt reported key presses here; the drone lessons read the run itself
  // ---------------------------------------------------------------- the guide: what to click next, said in one line
  const NUM = { opened: 1, read: 1, hunting: 2, moved: 2, collected: 2, pulsed: 2, extracted: 2, modules: 3, treated: 4, fed: 4, contracted: 5, invested: 5, evolved: 6, invited: 7, trained: 7, briefed: 7 }, STEPS = 6;
  /** { say, st: station id } or { say, ids: [button ids] }, or null when the player is free to do as they like */
  const READ = 240;      // ticks the invitation must stay open before CONTINUE unlocks (4 s)
  T.READ = READ;
  const bayStep = d => (d.tut && d.tut.bayStep) || 0;
  T.bayNext = d => { if (d.tut) d.tut.bayStep = bayStep(d) + 1; };
  T.guide = (d, ui) => {
    if (!T.active(d)) return null; const s = T.cur(d), o = ui.open; if (!s || o === 'menu') return null;
    const at = (station, say) => o === station ? null : o ? { say: 'Close this panel first.', ids: ['close'] } : { say, st: station };
    const btn = (say, ...ids) => ({ say, ids });
    if (ui.haul && !o && !ui.droneUp) return { say: 'Expedition results. Click OK.', ids: ['haulok'], rect: ui.haulRect || null, n: NUM[s] };      // the haul popup is the first thing after a run: say so, and keep it readable
    const term = (tab, say, then) => at('terminal', say) || (ui.tab.terminal !== tab ? btn('Open the ' + { market: 'MARKET', contracts: 'CONTRACTS', hunt: 'EXPLORE', msgs: 'MAIL', train: 'TRAINING', champ: 'THE PIT' }[tab] + ' tab.', 'tab:' + tab) : then);
    const send = say => term('hunt', say, btn('Send the drone into Cold Storage.', 'send1'));
    const out = (() => {
      switch (s) {
        case 'opened': return at('chamber', 'Your one shot at The Pit. Click the tank.');
        case 'read': return o === 'chamber' ? btn('Its health and growth. Now close the panel.', 'close') : at('chamber', 'Click the tank again.');
        case 'hunting': case 'moved': case 'collected': case 'pulsed': case 'extracted': return send('It must grow to fight. Open the terminal.');
        case 'modules': return term('hunt', 'Your drone can be upgraded. Open the terminal.', !ui.tab.bay ? btn('Open MODULES: the parts your drone can take.', 'bay')
          : bayStep(d) === 0 ? btn('BONE SAW: needed to cut a boss. Click it.', 'info:saw')      // two things to know, one click each
          : bayStep(d) === 1 && L.nextDrone() ? btn('BUILD: a whole new drone. Click it.', 'info:build')
          : btn('Parts cost money and scrap. Press BACK.', 'bay'));
        case 'treated': return at('medical', 'The medical station heals it. Take a look.');
        case 'fed': if (!B.MAT_ORDER.some(m => (L.inv()[m] || 0) > 0)) return send('Nothing to feed it. Open the terminal.');
          { const m = ['muscle'].concat(B.MAT_ORDER).find(k => (L.inv()[k] || 0) > 0), goal = L.evoStatus().req ? L.evoStatus().req.growth : 12;
            return at('chamber', 'Feed it what the drone brought back.') || (ui.tab.chamber !== 'feed' ? btn('Open the FEED tab.', 'tab:feed') : btn('Press FEED ALL on ' + B.MATERIALS[m].short + ': it needs ' + goal + ' growth.', 'fall:' + m)); }
        case 'contracted': return term('contracts', 'Contracts pay cash. Open the terminal.', btn('Accept one, then fill it on a drone run.', ...L.contractList().filter(c => L.contractState(c) === 'open').map(c => 'accept:' + c.id)));
        case 'invested': { const p = L.genePlan(); if (!p) return null;
          if (p.kind !== 'buy' && L.claimable().length) return term('contracts', 'Your contract is done. Open the terminal.', btn('CLAIM your pay.', ...L.claimable().map(id => 'claim:' + id)));
          if (p.kind === 'gather') return null;      // out of reach: play on, the objective box says what is missing
          if (p.kind === 'sell') return term('market', 'Upgrades cost money. Open the terminal.', btn('Sell spare ' + B.MATERIALS[p.sell].short.toLowerCase() + ' for money: $' + d.money + ' of $' + p.cost.money + '.', 'sell:' + p.sell));
          return at('analyzer', 'Upgrades win fights. Open the analyzer.') || btn('Buy one upgrade. It is permanent.', 'buy'); }
        case 'evolved': if (!L.evoStatus().ok) return null;
          return at('chamber', 'Stage II gets it in the Pit. Go to the tank.') || (ui.tab.chamber !== 'evolve' ? btn('Open the EVOLVE tab.', 'tab:evolve') : btn('EVOLVE it.', 'evolve'));
        case 'invited': if (!d.msgs || !d.msgs.invitePit) return null;
          if (ui.mailOpen === 'invitePit' && o === 'terminal') return { say: (ui.mailT || 0) >= READ ? 'Done reading? Press CONTINUE under the letter.' : 'Read the letter. It tells you what comes next.', ids: [] };      // nothing is dimmed while you read
          return term('msgs', 'You have mail. Open the terminal.', ui.mailOpen && ui.mailOpen !== 'invitePit' ? btn('Back to the inbox.', 'mailback') : btn('Read the letter from the Pit.', 'mail:invitePit'));
        case 'trained': return term('train', 'Let it practise first. Open the terminal.', btn('Practise on the training worm.', 'train'));
        case 'briefed': if (!L.canEnter(B.LAB.champ[0])) return null; return term('champ', 'Time to fight. Open the terminal.', btn('Enter The Pit. Survive, win, get paid.', 'fight:leech'));
      }
      return null;
    })();
    if (out) out.n = NUM[s];
    return out;
  };
  const rect = (ctx, c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
  /** dims everything but the target, frames it, points at it and says what to do. Returns the rectangles that may be clicked (null = block nothing) */
  T.coach = function (ctx, g, ui, ST) {
    const q = ui.guide, panel = !!ui.open, rs = q.rect ? [q.rect] : q.st ? [ST[q.st]] : ui.btns.filter(b => b.on !== false && q.ids.indexOf(b.id) >= 0), t = ui.t, no = ui.nope > 0 ? ui.nope-- : 0;
    if (rs.length) {
      const x0 = Math.min(...rs.map(r => r.x)) - 2, y0 = Math.max(0, Math.min(...rs.map(r => r.y)) - 2), x1 = Math.max(...rs.map(r => r.x + r.w)) + 2, y1 = Math.max(...rs.map(r => r.y + r.h)) + 2;
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, w = x1 - x0, h = y1 - y0, round = w / Math.max(1, h) < 1.7;      // squarish targets get a circle, long ones a pill
      const hole = g2 => { const rx = w / 2 + 5 + g2, ry = h / 2 + 5 + g2; if (round) { ctx.moveTo(cx + rx, cy); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); } else { const r = Math.min(ry, 18 + g2), l = cx - rx, tp = cy - ry; ctx.moveTo(l + r, tp); ctx.arcTo(l + 2 * rx, tp, l + 2 * rx, tp + 2 * ry, r); ctx.arcTo(l + 2 * rx, tp + 2 * ry, l, tp + 2 * ry, r); ctx.arcTo(l, tp + 2 * ry, l, tp, r); ctx.arcTo(l, tp, l + 2 * rx, tp, r); ctx.closePath(); } };
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, K.W, K.H); hole(0); ctx.fillStyle = 'rgba(4,2,4,' + (panel ? 0.58 : 0.64) + ')'; ctx.fill('evenodd'); ctx.restore();      // the dimmed room with a round hole over the target
      const col = no ? '#ff5a40' : '#ffc860', beat = (t % 60) / 60;
      ctx.save(); ctx.lineWidth = 2; ctx.strokeStyle = col; ctx.globalAlpha = 0.55 + 0.35 * Math.sin(t * 0.12); ctx.beginPath(); hole(0); ctx.stroke();      // a steady ring that breathes
      ctx.globalAlpha = (1 - beat) * 0.6; ctx.lineWidth = 1; ctx.beginPath(); hole(beat * 12); ctx.stroke(); ctx.restore();      // and a ripple that leaves it
      // a bouncing pointer above the ring (below it when there is no room above)
      const ry = h / 2 + 5, up = cy - ry < 44, ax = Math.round(cx), bob = Math.round(Math.sin(t * 0.14) * 2), ay = up ? Math.round(cy + ry) + 4 + bob : Math.round(cy - ry) - 12 - bob;
      for (let i = 0; i < 6; i++) { const ww = up ? 1 + i * 2 : 11 - i * 2; rect(ctx, '#0a0608', ax - (ww >> 1) - 1, ay + i, ww + 2, 2); } for (let i = 0; i < 6; i++) { const ww = up ? 1 + i * 2 : 11 - i * 2; rect(ctx, col, ax - (ww >> 1), ay + i, ww, 1); }
    }
    const sx = no ? Math.round(Math.sin(no * 1.6) * 3) : 0, skip = () => T.skip(L.d());
    // the instruction plate never sits on something the player has to use: it tries a few places and keeps the one that covers the least
    const hit = (c, o) => { const w = Math.min(c.x + c.w, o.x + o.w) - Math.max(c.x, o.x), h = Math.min(c.y + c.h, o.y + o.h) - Math.max(c.y, o.y); return w > 0 && h > 0 ? w * h : 0; };
    const avoid = ui.btns.filter(b => b.id !== 'skip' && b.w * b.h < 14000).concat(rs.map(r => ({ x: r.x - 8, y: r.y - 8, w: r.w + 16, h: r.h + 16 }))).concat(panel ? [] : Object.keys(ST).map(k => ST[k]).filter(r => r && r.w > 0));
    const place = (cands, w, h) => { let best = null, bs = Infinity; cands.forEach(([x, y]) => { const c = { x, y, w, h }, sc = avoid.reduce((a2, o) => a2 + hit(c, o), 0); if (sc < bs - 0.5) { bs = sc; best = c; } }); return best; };
    if (panel) {      // inside a panel: a plate at the foot (or wherever it covers nothing)
      const w = Math.min(354, R.textW(q.say) + 80), h = 26, c = place((U.hasNote() ? [[6, 241]] : []).concat([[240 - w / 2, 241], [6, 241], [K.W - 6 - w, 241], [240 - w / 2, 2], [6, 2], [K.W - 6 - w, 2]]), w, h), x = c.x + sx, y = c.y; U.coachRect = { x, y, w, h }; U.plateBox(ctx, x, y, w, h); if (no) { ctx.fillStyle = 'rgba(120,20,12,0.35)'; ctx.fillRect(x + 6, y + 6, w - 12, 15); }
      R.text(ctx, q.say, x + 12, y + 10, '#ffe9b8', { shadow: false }); U.btn(ctx, x + w - 58, y + 6, 46, 14, 'SKIP', skip, { id: 'skip' });
    } else {          // in the room: a plate along the floor, under every station
      const w = 380, hh = 48, c = place([[240 - w / 2, 216], [240 - w / 2, 22]], w, hh), x = c.x + sx, y = c.y; U.coachRect = { x, y, w, h: hh }; U.plateBox(ctx, x, y, w, hh); if (no) { ctx.fillStyle = 'rgba(120,20,12,0.35)'; ctx.fillRect(x + 8, y + 7, w - 16, hh - 14); }
      R.text(ctx, q.n > STEPS ? 'NEXT: THE PIT' : 'STEP ' + q.n + ' OF ' + STEPS, x + 14, y + 11, '#f5b53a', { shadow: false }); R.text(ctx, q.say, x + 14, y + 27, '#fff0cc', { shadow: false });
      U.btn(ctx, x + w - 104, y + 8, 92, 15, 'SKIP TUTORIAL', skip, { id: 'skip' });
    }
    return rs.length ? rs.map(r => ({ x: r.x - 2, y: r.y - 2, w: r.w + 4, h: r.h + 4 })) : null;
  };
  // ---------------------------------------------------------------- the quick intro: the whole game on one card, once
  T.modCard = (d, ui) => T.active(d) && T.cur(d) === 'modules' && !d.tut.modSeen && ui.open === 'terminal' && !!ui.tab.bay;      // the drone modules explained, once, the first time the list is opened
  T.briefing = (d, ui) => (T.active(d) && !d.tut.brief && !ui.naming && !ui.open && T.cur(d) === 'opened') || T.modCard(d, ui);
  T.closeBriefing = (d, ui) => { if (T.modCard(d, ui)) d.tut.modSeen = 1; else d.tut.brief = 1; ui.briefing = false; B.Save.save(); B.sound('ok'); };
  const PLAN = [['1  SALVAGE', 'Your drone brings', 'tissue. Sell it or', 'fill contracts.'], ['2  BREED', 'Feed the specimen,', 'upgrade its genes', 'and evolve it.'], ['3  FIGHT', 'Win in The Pit.', 'The prize money', 'keeps you alive.']];
  const art = path => B.Cine && B.Cine.img(path);
  const ART = ['assets/expedition/dronebay_room.png', 'assets/expedition/robot.png', 'assets/lab/lab_bg.png', 'assets/arena/cage/world.png', 'assets/sprites/leech/idle.png'];
  /** a 124 x 72 window per step: a crop of that place's painting with its inhabitant alive in it */
  function scene(ctx, t, i, x, y) {
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, 124, 72); ctx.clip();
    const back = (path, sx, sy) => { const im = art(path); if (im) ctx.drawImage(im, sx, sy, 124, 72, x, y, 124, 72); };
    if (i === 0) {      // the drone drives out, snips a piece of tissue and drives back with it
      back(ART[0], 178, 150);
      const im = art(ART[1]), S = B.EXPEDITION_ROBOT, c = t % 240, out = Math.min(1, c / 70), ret = Math.max(0, Math.min(1, (c - 130) / 70));
      const dx = Math.round(-26 + 40 * out - 40 * ret), row = c < 70 ? 2 : c < 130 ? 4 : c < 200 ? 6 : 4, fr = c < 70 || (c >= 130 && c < 200) ? 1 + (Math.floor(c / 6) % 4) : c >= 80 && c < 120 ? 5 + (Math.floor(c / 8) % 2) : 0;
      if (c < 100) ctx.drawImage(U.icon('muscle'), x + 72, y + 56);
      if (im && S) ctx.drawImage(im, fr * S.w, row * S.h, S.w, S.h, x + 62 + dx - S.ax, y + 58 - S.ay, S.w, S.h);
      if (c >= 100 && c < 200) ctx.drawImage(U.icon('muscle'), x + 57 + dx, y + 18 - (c < 112 ? (c - 100) >> 1 : 6));
    } else if (i === 1) {      // the specimen in its tank, food sinking down to it
      back(ART[2], 183, 108);
      const def = B.STAGES[L.stage()], sh = def.sheets && def.sheets.idle, c = t % 110;
      if (sh) { const a = def.anims.idle, fi = Math.floor(t / (a.ticks || 4)) % a.frames, cw = def.cell[0], ch = def.cell[1]; ctx.drawImage(sh, fi * cw, 0, cw, ch, x + 62 - def.anchor[0], y + 63 - def.anchor[1], cw, ch); }
      const food = ['muscle', 'bone', 'neural'][Math.floor(t / 110) % 3];
      if (c < 60) ctx.drawImage(U.icon(food), x + 57 + Math.round(Math.sin(c * 0.12) * 4), y - 8 + Math.round(c * 0.62));
      else if (c < 84) for (let k = 0; k < 3; k++) { const px = x + 44 + k * 18, py = y + 32 - ((c - 60) >> 1) - (k % 2) * 5; rect(ctx, '#8affb0', px, py - 2, 1, 5); rect(ctx, '#8affb0', px - 2, py, 5, 1); }
    } else {      // the first opponent waiting in the cage
      back(ART[3], 538, 176);
      const im = art(ART[4]), d = B.creatures.leech;
      if (im && d) { const a = d.anims.idle, fi = Math.floor(t / (a.ticks || 4)) % a.frames, [cw, ch] = d.cell, [ax, ay] = d.anchor; ctx.translate(x + 62, y + 72); ctx.scale(-1, 1); ctx.drawImage(im, fi * cw, 0, cw, ch, -ax, -ay, cw, ch); }
    }
    ctx.restore();
  }
  T.drawBriefing = function (ctx, g, ui) {
    ui.modalAt = ui.btns.length; rect(ctx, 'rgba(3,2,4,0.8)', 0, 0, K.W, K.H);
    if (T.modCard(L.d(), ui)) {      // what modules are
      U.plateBox(ctx, 60, 56, 360, 150); R.text(ctx, 'DRONE MODULES', 240, 68, '#f5b53a', { align: 'center', font: 'font_big', outline: true });
      ['Modules are permanent parts for your drone.', 'Get the BONE SAW first: without it nothing can be cut from a boss. The others add cargo, battery, hull and speed.', 'Parts cost money and scrap. BUILD makes a whole new drone once you bring up a level keycard.'].forEach((s, i) => U.wrapLines(s, 320).forEach((ln, j) => R.text(ctx, ln, 240, 92 + i * 30 + j * 10, i ? '#d8ccb4' : '#fff0cc', { align: 'center', shadow: false })));
      U.btn(ctx, 180, 180, 120, 18, 'GOT IT', () => T.closeBriefing(L.d(), ui), { kind: 'primary', id: 'brief' }); return;
    }
    R.panel(ctx, 30, 36, 420, 198);
    U.titleBar(ctx, 130, 41, 220); R.text(ctx, 'HOW YOU STAY ALIVE', 240, 43, '#f5b53a', { align: 'center', font: 'font_big', outline: true });
    const step = Math.floor(ui.t / 80) % 3;      // the three steps light up in turn
    PLAN.forEach((p, i) => {
      const x = 40 + i * 136, cx = x + 64, on = step === i;
      if (on) rect(ctx, '#f5b53a', x - 1, 67, 130, 132);
      U.inset(ctx, x, 68, 128, 130, on ? '#2a1e10' : '#181012');
      scene(ctx, ui.t, i, x + 2, 70);
      if (!on) rect(ctx, 'rgba(6,3,5,0.34)', x + 2, 70, 124, 72);
      R.text(ctx, p[0], cx, 147, on ? '#fff0b0' : '#ffe08a', { align: 'center' }); for (let k = 1; k < 4; k++) R.text(ctx, p[k], cx, 148 + k * 12, on ? '#f6ead0' : '#c8bca4', { align: 'center', shadow: false });
      if (i < 2) { const ax = x + 130, lit = step === i + 1; for (let k = 0; k < 4; k++) { rect(ctx, '#0a0608', ax + k, 101 + k, 4, 9 - 2 * k); } for (let k = 0; k < 4; k++) rect(ctx, lit ? '#ffe08a' : '#8a5a30', ax + k, 102 + k, 2, 7 - 2 * k); }
    });
    U.btn(ctx, 180, 205, 120, 21, 'START', () => T.closeBriefing(L.d(), ui), { kind: 'primary', id: 'brief' });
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
    const lines = ['GENETIC ANALYSIS COMPLETE', 'Unprecedented adaptive growth detected.', 'Specimen 007 has exceeded its projected biological limitations.', 'Previously dormant genetic structures are now active.', 'Evolutionary potential remains undetermined.'], w = 330, x = 240 - w / 2, y = 28, k = Math.min(1, a.t / 20) * Math.min(1, (560 - a.t) / 30);
    ctx.globalAlpha = k; ctx.fillStyle = 'rgba(6,20,14,0.93)'; ctx.fillRect(x, y, w, 68); ctx.fillStyle = '#2f8a60'; ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y + 67, w, 1);
    let used = 0; lines.forEach((s, i) => { const t0 = 20 + (i ? 70 + (i - 1) * 90 : 0), n = Math.max(0, Math.min(s.length, Math.floor((a.t - t0) * 0.9))); if (n) R.text(ctx, s.slice(0, n), 240, y + 6 + i * 12 + (i ? 2 : 0), i ? '#cfe8d8' : '#9affc4', { align: 'center', shadow: false }); });
    ctx.globalAlpha = 1;
  };
})();
