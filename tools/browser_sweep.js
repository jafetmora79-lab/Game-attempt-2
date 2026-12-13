// Plays every fight, expedition floor, screen and cinematic with real drawing and records any error or unbalanced canvas. Run before publishing:
// serve the repo, open index.html, then in the console: eval(await (await fetch("tools/browser_sweep.js")).text()); and wait for SW.done; SW.errs must be empty.
window.SW = { done: false, at: '', errs: {}, ran: [] };
(async () => {
  const g = window.game, B = BTK, S = window.SW; g.frame = function () {};
  const note = m => { const k = S.at + ' :: ' + String(m).slice(0, 220); S.errs[k] = (S.errs[k] || 0) + 1; };
  console.error = (...a) => note(a.map(x => x && x.stack || x).join(' ')); window.addEventListener('error', e => note(e.message)); window.addEventListener('unhandledrejection', e => note('rejection ' + (e.reason && e.reason.stack || e.reason)));
  const depth = new Map(), P = CanvasRenderingContext2D.prototype, sv = P.save, rs = P.restore; P.save = function () { depth.set(this, (depth.get(this) || 0) + 1); sv.call(this); }; P.restore = function () { depth.set(this, (depth.get(this) || 0) - 1); rs.call(this); };
  const main = g.canvas.getContext('2d'), wait = ms => new Promise(r => setTimeout(r, ms));
  let n = 0;
  const step = async () => { try { g.tick(); if (B.Arena && B.Arena.s && g.match) B.Arena.stepOnce(); depth.clear(); g.draw(); const d = depth.get(main) || 0; if (d) note('canvas left unbalanced by ' + d); } catch (e) { note(e.stack || e); } if (++n % 400 === 0) await wait(0); };
  const run = async k => { for (let i = 0; i < k; i++) await step(); };
  const fresh = (stage, lineage) => { B.Save.reset(); const d = B.Save.data; d.named = true; d.name = 'STRAIN'; d.prologue = 1; d.stage = stage; d.lineage = lineage || null; d.money = 2000; d.hunts = 5; d.tut = { on: false, legacy: 1, f: {} }; d.seen = { health: 1 }; if (lineage) B.Lineage.apply(lineage); g.introSeen = {}; g.toLab(); return d; };
  B.Lab.canEnter = () => true;
  const forms = [[1], [2], [3], [4], [5], [6, 'devourer'], [6, 'juggernaut'], [6, 'nightmare']];
  try {
    for (const e of B.LAB.champ) {
      const mine = forms.filter(f => f[0] === e.stage || (e.stage === 6 || e.stage === 5 ? f[0] === 6 : f[0] === e.stage + 1));
      for (const f of mine) {
        S.at = 'fight ' + e.id + ' as stage ' + f[0] + ' ' + (f[1] || ''); const d = fresh(f[0], f[1]);
        g.loadingOpp = false; g.startFight(e); for (let i = 0; i < 100 && (g.loadingOpp || (g.state !== 'match' && g.state !== 'intro')); i++) await wait(100);
        for (let i = 0; i < 1500 && g.state === 'intro'; i++) { if (i % 60 === 59) g.nextIntro(); await step(); } for (let i = 0; i < 100 && g.state !== 'match'; i++) await wait(100);
        if (g.state !== 'match') { note('fight never started, state ' + g.state); continue; }
        const m = g.match, ai0 = new B.AI(m, 0, 'hard'); g.hooks.input = () => ai0.input(); S.ran.push(S.at + ' [' + (B.Arena && B.Arena.id || 'default') + ']');
        for (let i = 0; i < 2400 && g.state === 'match'; i++) { const [a, b] = m.fighters; a.hp = Math.max(a.hp, a.stats.hp * 0.5); b.hp = Math.max(b.hp, b.stats.hp * 0.5);
          if (i % 800 === 0) { const x = [60, 560, 1050][(i / 800) | 0]; a.x = x; b.x = x + 110; g.cam.snap(m.fighters); }
          if (i % 190 === 95) { const who = i % 380 < 190 ? a : b, mv = (i % 570 < 285) ? 'special1' : 'special2'; if (who.def.moves[mv] && who.state !== 'ko' && m.phase === 'fight') { who.state = 'idle'; who.lift = 0; who.y = who.ground; who.bio = who.stats.bio; who.startMove(mv); } }
          await step(); }
        g.hooks.input = null;
        for (let i = 0; i < 6000 && g.state === 'match'; i++) { const b = m.fighters[1], a = m.fighters[0]; if (m.phase === 'fight') { b.hp = Math.min(b.hp, 1); a.x = b.x - 70; if (i % 30 === 0) { a.state = 'idle'; a.startMove('attack'); } } await step(); }
        await run(200);
        for (let i = 0; i < 12 && g.state === 'cine'; i++) { await run(200); }
      }
    }
    for (const e of B.LAB.champ) { S.at = 'lose to ' + e.id; fresh(e.stage, e.stage === 6 ? 'devourer' : null); g.fightEntry = e; const def = B.creatures[e.creature]; await B.Render.loadOpponent(def, e); g.introSeen[e.id] = true; g.state = 'lab'; g.loadingOpp = false; g.startFight(e); for (let i = 0; i < 100 && g.state !== 'match'; i++) await wait(100); const m = g.match;
      for (let i = 0; i < 8000 && g.state === 'match'; i++) { if (m.phase === 'fight') { m.fighters[0].hp = Math.min(m.fighters[0].hp, 0.5); m.fighters[1].x = m.fighters[0].x + 70; if (i % 30 === 0) { const b = m.fighters[1]; b.state = 'idle'; b.startMove('attack'); } } await step(); } await run(300); }
    for (const level of [1, 2, 3]) { const floors = 3; for (let floor = 1; floor <= floors; floor++) { S.at = 'expedition sector ' + level + ' floor ' + floor; fresh(6, 'devourer'); g.exp = null; g.startExpedition({ level, seed: 100 * level + floor, floor: 1, intro: false }); await wait(2500); if (floor > 1) { const ch = g.exp && g.exp.chain; if (!ch) break; g.startExpedition({ level, chain: ch, floor, seed: 100 * level + floor, short: true }); await wait(2500); }
          if (g.state !== 'exped') { note('expedition never started, state ' + g.state); continue; } S.ran.push(S.at);
          const run_ = g.exp; for (let i = 0; i < 1500 && g.state === 'exped'; i++) { run_.robot.battery = run_.S.battery; run_.robot.hull = run_.S.hull; if (i % 120 === 0) { const list = [...run_.enemies, ...run_.cells || []].filter(q => !q.dead); const t = list[(i / 120) % (list.length || 1) | 0]; if (t) { run_.robot.x = t.x + 30; run_.robot.y = t.y; } } if (i === 700 && run_.boss) { run_.saw = true; run_.lock = null; run_.sealed.clear(); const q = run_.boss.box; run_.robot.x = (q.x0 + q.x1) / 2; run_.robot.y = (q.y0 + q.y1) / 2; } if (i === 1300 && run_.boss) run_.finishBoss(); await step(); } } }
    S.at = 'title'; fresh(1); g.state = 'title'; await run(300);
    for (const st of [1, 3, 6]) { fresh(st, st === 6 ? 'nightmare' : null); for (const where of ['terminal', 'medical']) for (const tab of ['champ', 'contracts', 'feed', 'hunt', 'market', 'msgs', 'status', 'train']) { S.at = 'lab stage ' + st + ' ' + where + ' ' + tab; B.Lab.ui.open = where; B.Lab.ui.tab[where] = tab; await run(40); } B.Lab.ui.open = null; S.at = 'lab room ' + st; await run(200); }
    S.at = 'controls'; fresh(3); g.from = 'title'; g.state = 'controls'; await run(100); for (const fam of ['xbox', 'ps', 'switch']) { B.Pad.page = true; B.Pad.connected = true; B.Pad.family = fam; await run(60); } B.Pad.page = false;
    S.at = 'training'; fresh(3); g.startTraining(); await wait(1500); await run(900); S.ran.push('training ' + g.state);
    S.at = 'hunt'; fresh(3); try { g.startHunt(); await wait(1500); await run(600); } catch (e) { note(e.stack || e); }
    S.at = 'evolve'; fresh(2); g.startEvolve(); await run(900);
    for (const id of Object.keys(B.Cine.defs)) for (const lin of id === 'ending' ? ['devourer'] : [null]) { S.at = 'cinematic ' + id; fresh(6, lin || 'devourer'); B.Cine.preload(B.Cine.defs[id]); await wait(1500); let over = false; g.beginCine(id, () => { over = true; }); for (let i = 0; i < 9000 && !over && g.state === 'cine'; i++) { await step(); if (i % 60 === 0) await wait(30); } S.ran.push(S.at + (over ? '' : ' (not finished)')); g.endCine && g.endCine(); }
  } catch (e) { note('sweep stopped: ' + (e.stack || e)); }
  S.done = true;
})();
'started'
