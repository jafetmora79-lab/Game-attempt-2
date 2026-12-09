/* The campaign endings: one separate reality per lineage, plus the true ending that opens once all three have been cleared.
   Also the FIGHTING-STYLE GRADE: each lineage is graded on what that lineage is for (Juggernaut: defence and punishment, Devourer: balance and feeding, Nightmare: damage and tempo).
   Scene art is optional: assets/ending/<name>.png (480x270) is drawn when it exists; until then a tinted dark backdrop stands in.
   Run totals are kept in the save (d.run, filled by B.Endings.addRun after every championship fight); finished endings are kept in a separate meta record that survives a new campaign. */
(function () {
  const B = window.BTK, R = B.Render, S = 60;
  const MARA = ['MARA', '#f5b53a'], VOSS = ['DR. VOSS', '#ff8a6a'], LAB = ['LAB SYSTEM', '#9affc4'], INTERCOM = ['DR. VOSS (INTERCOM)', '#ff8a6a'];
  const clamp = (v, a, b) => Math.max(a == null ? 0 : a, Math.min(b == null ? 1 : b, v));
  const LETTERS = [[97, 'A+'], [93, 'A'], [90, 'A-'], [87, 'B+'], [83, 'B'], [80, 'B-'], [77, 'C+'], [73, 'C'], [70, 'C-'], [67, 'D+'], [63, 'D'], [60, 'D-'], [0, 'F']];
  const letter = s => LETTERS.find(x => s >= x[0])[1];
  const band = s => s >= 90 ? 0 : s >= 80 ? 1 : s >= 70 ? 2 : s >= 60 ? 3 : 4;

  // ------------------------------------------------------------------------------------------------ meta (survives a new campaign)
  const META = 'btk.meta.v1';
  const meta = { load() { try { const m = JSON.parse(localStorage.getItem(META)); return m && typeof m === 'object' ? m : {}; } catch (e) { return {}; } }, save(m) { try { localStorage.setItem(META, JSON.stringify(m)); } catch (e) {} } };

  // ------------------------------------------------------------------------------------------------ grading
  const FLAVOR = {
    juggernaut: ['A wall with a grudge. Nothing got through, and everything that tried paid for it.', 'Solid. A few cracks, and a few chances to make them regret it left on the table.', 'It held, but it flinched. A fortress should not flinch.', 'More of a bruised wall than a fortress. It lasted on stubbornness alone.', 'It was built to endure, and you made it bleed. The armor deserved a better handler.'],
    devourer: ['A perfect appetite. It took what each fight offered and wasted nothing.', 'Well fed and well rounded. A few courses went uneaten.', 'It ate, but not always what it needed. Balance is a skill.', 'A hungry animal and an unfocused hand.', 'It was built to adapt, and you taught it one trick. It went hungry.'],
    nightmare: ['It never stopped, and neither did the damage. Nothing had time to answer.', 'Fast and vicious, but a few of them were allowed to breathe.', 'A hunter that stalked more than it struck.', 'It circled. Predators that circle too long end up as the meal.', 'A Nightmare that waits to be hit is only a loud animal.']
  };
  const ROWS = {
    juggernaut: ['GUARD', 'ENDURANCE', 'RETRIBUTION'], devourer: ['BALANCE', 'APPETITE', 'VERSATILITY'], nightmare: ['DAMAGE', 'COMBOS', 'TEMPO']
  };
  const BLANK = () => ({ fights: 0, dealt: 0, taken: 0, blocks: 0, perfect: 0, evades: 0, healed: 0, punish: 0, counters: 0, gotHit: 0, frames: 0, whiffs: 0, bestCombo: 0, hits: { atk: 0, high: 0, low: 0, special: 0, aerial: 0 } });
  /** the run totals for the current campaign, from one finished championship fight (m.stats[0] is the player) */
  function addRun(d, m) {
    const r = d.run = Object.assign(BLANK(), d.run || {}); r.hits = Object.assign(BLANK().hits, r.hits || {}); const s = m.stats[0], o = m.stats[1];
    r.fights++; r.dealt += s.dealt || 0; r.taken += s.taken || 0; r.blocks += s.blocks || 0; r.perfect += s.perfectBlocks || 0; r.evades += s.evades || 0; r.healed += s.healed || 0; r.punish += s.punishes || 0; r.counters += s.counters || 0;
    r.gotHit += Object.keys(o.hits).reduce((a, k) => a + (o.hits[k] || 0), 0); r.frames += m.fightFrames || 0; r.whiffs += Object.keys(s.whiffs).reduce((a, k) => a + (s.whiffs[k] || 0), 0);
    Object.keys(r.hits).forEach(k => { r.hits[k] += (s.hits[k] || 0); }); r.bestCombo = Math.max(r.bestCombo, s.combo || 0);
  }
  /** score 0-100 and the three graded criteria for a lineage. With no fights recorded (developer preview) a plausible demo result is returned and flagged. */
  function grade(d, lin) {
    lin = lin || d.lineage || 'devourer'; const r = Object.assign(BLANK(), d.run || {}), n = Math.max(1, r.fights), demo = !r.fights;
    const ratio = r.dealt + r.taken > 0 ? r.dealt / (r.dealt + r.taken) : 0.5, blockRate = r.blocks + r.gotHit > 0 ? r.blocks / (r.blocks + r.gotHit) : 0, minutes = Math.max(0.05, r.frames / 3600);
    let f;
    if (lin === 'juggernaut') f = [clamp(blockRate / 0.55), clamp((ratio - 0.4) / 0.35), clamp((r.perfect + r.counters + r.punish) / n / 3)];
    else if (lin === 'nightmare') f = [clamp(r.dealt / minutes / 600), clamp(r.bestCombo / 5), clamp((80 - (r.frames / 60) / n) / 60)];
    else {
      const tot = Object.keys(r.hits).reduce((a, k) => a + r.hits[k], 0) || 1, simpson = 1 / Math.max(1e-6, Object.keys(r.hits).reduce((a, k) => a + Math.pow(r.hits[k] / tot, 2), 0));
      f = [1 - clamp(Math.abs(ratio - 0.62) / 0.25), clamp(r.healed / n / 10), clamp((simpson - 1) / 2.2)];
    }
    const W = [0.4, 0.3, 0.3]; let score = 100 * f.reduce((a, v, i) => a + v * W[i], 0) - Math.min(20, 4 * (d.losses || 0));
    if (demo) { f = [0.82, 0.7, 0.76]; score = 81; }
    score = Math.round(clamp(score, 0, 100)); const L = letter(score);
    const txt = lin === 'juggernaut' ? [Math.round(blockRate * 100) + '% blocked', Math.round(ratio * 100) + '% of damage ours', ((r.perfect + r.counters + r.punish) / n).toFixed(1) + ' punishes per fight']
      : lin === 'nightmare' ? [Math.round(r.dealt / minutes) + ' damage per minute', 'best combo ' + r.bestCombo, Math.round((r.frames / 60) / n) + ' s per fight']
        : [Math.round(ratio * 100) + '% of damage ours', Math.round(r.healed / n) + ' healed per fight', 'moves used evenly']
    return { lineage: lin, score, letter: L, rows: ROWS[lin].map((name, i) => ({ name, frac: f[i], text: demo ? '(preview)' : txt[i] })), flavor: FLAVOR[lin][band(score)], demo };
  }

  // ------------------------------------------------------------------------------------------------ the scripts
  // Each scene: { art, tint, lines:[[speaker, text, waitTicksBefore?]], sfx:[[tick, name]] } or { card:[...] } or { summary:true } or { closing:[...] }
  // Speakers: MARA (the pit promoter, quick and dry, always counting), VOSS (the old director: precise, proud, never cruel), LAB (the lab's own reports). The player is never seen and never speaks.
  const OPEN = { open: ['CHAMPIONSHIP COMPLETE', 'SPECIMEN 007 - CHAMPION'] };
  const SCRIPT = {
    devourer: { tint: '#3a2a0c', scenes: [OPEN,
      { art: 'dev_1', lines: [[MARA, 'That is the bell. That is the BELL. Doc, it is over. It is not getting up.'], [MARA, 'Listen to that. Eleven thousand people bet against us tonight, and not one of them is sitting down.'], [MARA, 'The purse is in. My half is in. Your half is in. I counted it twice, and I never count twice.'], [MARA, 'Now come on. The Pit wants the body out of the ring, and the prize clause says it is ours.', 30]], sfx: [[10, 'cineHit']] },
      { art: 'dev_2', lines: [[LAB, 'FOREIGN TISSUE DETECTED.'], [LAB, 'THE SPECIMEN IS NOT REJECTING IT.', 20], [MARA, 'I have watched you feed it for a year. I have never once watched it look pleased about it.', 30], [MARA, 'That plating on its shoulder is the Sovereign\'s. It has been in there four minutes.']], sfx: [[20, 'tank'], [120, 'heartbeat']] },
      { art: 'dev_3', lines: [[VOSS, 'I told the board you would not last the spring.'], [MARA, 'Lovely. Do come in.', 10], [VOSS, 'I had the numbers. People who fund this kind of work want a pet. Something they can point at and call theirs.'], [VOSS, 'You did not build a pet.', 30], [VOSS, 'That is the Sovereign\'s armor.'], [MARA, 'It was this afternoon.'], [VOSS, 'Twenty years I spent on a perfect organism. You have made something that does not need to be perfect. It simply takes whatever it is missing.', 20], [VOSS, 'I was wrong about you. I would like that on record somewhere.'], [MARA, 'I can have it notarized by Friday. There is a fee.']], sfx: [[8, 'door']] },
      { art: 'dev_4', lines: [[MARA, '...Doc? How much does it eat, exactly?'], [VOSS, 'I do not know.', 50], [VOSS, 'I would like to be standing here when we find out.']], sfx: [[30, 'growl']] },
      { card: ['Voss Biotech funded Program 007 for the next ten years.', 'Nobody ever wrote down what it ate.'] },
      { summary: true }, { closing: ['They built a perfect organism.', 'You fed one.'] }] },
    nightmare: { tint: '#3a0e0c', scenes: [OPEN,
      { art: 'nm_1', lines: [[MARA, 'Doc, congratulations. You beat the Sovereign. I mean it, I will cry about it later.'], [MARA, 'Why is your lab alarm going off?', 20], [MARA, 'I am looking at the camera feed. Nobody is in the building. The tank is not just open. The glass is out on the floor, and it fell outward.'], [MARA, 'Please tell me you did that on purpose.', 40]], sfx: [[30, 'vent']] },
      { art: 'nm_2', lines: [[INTERCOM, 'This is Augustin Voss. I am standing in your laboratory. Your lock is a joke, incidentally.'], [MARA, 'Oh, wonderful. He broke in.', 10], [INTERCOM, 'There is a vent shaft here the width of a dinner plate. The specimen weighs six hundred pounds.'], [MARA, 'Then it is a very flexible dinner plate.'], [INTERCOM, 'I watched every round on the feed. I have bred champions for twenty years, and I have never seen anything move like that.', 20], [INTERCOM, 'If it comes back, I will sign the funding. Double. No conditions.'], [MARA, 'Did you hear that? "No conditions." Somebody write that down.'], [INTERCOM, '...It is not coming back, is it.', 40]], sfx: [[8, 'msg'], [200, 'cineGlitch']] },
      { art: 'nm_3', lines: [[MARA, 'Wherever it is going, it is not in a hurry. That is the part that bothers me.'], [MARA, 'Hey. Doc.', 40], [MARA, 'If you ever hear from it...'], [MARA, 'we split the winnings.', 30]], sfx: [[20, 'vent']] },
      { card: ['The funding request is still on Voss\'s desk. Unsigned.', 'He leaves the window open.'] },
      { summary: true }, { closing: ['They built cages.', 'You raised something that never needed one.'] }] },
    juggernaut: { tint: '#1a2630', scenes: [OPEN,
      { art: 'jug_0', lines: [[MARA, 'Voss wants a final review. Tonight, in the Vault, just the three of us. He called it a formality.'], [MARA, 'In my experience, nobody says "formality" who means it.'], [MARA, 'You do not have to go. You won. The money is yours either way.', 30]], sfx: [[10, 'door']] },
      { art: 'jug_2', lines: [[VOSS, 'Standard load test. Pressure first. We stop when something gives.'], [MARA, 'Doc, that dial tops out at four hundred.', 30], [VOSS, 'It is at three-sixty. Increase it.'], [VOSS, 'Flooding. Increase it.', 40], [VOSS, 'Heat. Increase it.', 40], [MARA, 'It is just standing there.'], [MARA, 'Boss. You have run out of numbers.', 30], [VOSS, '...Stop the test.', 40]], sfx: [[10, 'hum'], [150, 'tank'], [300, 'cineRise']] },
      { art: 'jug_3', lines: [[VOSS, 'Every machine in this room has a breaking point. I know all of them. I wrote them down.'], [VOSS, 'I signed the termination order myself. You will have noticed I never signed the disposal order.'], [MARA, 'We assumed you had forgotten.'], [VOSS, 'I do not forget things. I wanted to know how far it went, and somebody had to keep it long enough to find out.', 20], [VOSS, 'I underestimated you. Not once. Every year.', 30], [MARA, 'Lights, Doc?'], [VOSS, 'Leave them on. I would like to look at it a while longer.', 30]], sfx: [[20, 'hum']] },
      { card: ['They never found its limit.', 'In time, they stopped looking.'] },
      { summary: true }, { closing: ['They built tests.', 'You raised something that passed every one.'] }] },
    true: { tint: '#0c1a1c', scenes: [{ open: ['THREE RUNS', 'ONE SPECIMEN'] },
      { art: 'true_1', lines: [[VOSS, 'Three tanks. Same strain. Same lab, same budget cut, same fool who would not sell.'], [MARA, 'There is one tank in this room, Boss.'], [VOSS, 'Is there?', 40], [VOSS, 'One ate everything it fought. One was gone before anyone thought to ask it to stay. And one simply refused to break.', 20], [MARA, 'You are talking as if all three of those happened.'], [VOSS, 'Did they not?', 40]], sfx: [[10, 'hum'], [90, 'tank'], [200, 'heartbeat']] },
      { art: 'true_2', lines: [[VOSS, 'For thirty years I believed the animal decides what it becomes. The genome. The line. A good specimen finds its own shape.'], [VOSS, 'Then I put three outcomes from one specimen on my desk, and the only thing that had changed was the hand on the controls.', 20], [MARA, 'Doc. I think that was almost a compliment.'], [VOSS, 'It was an apology. Try to keep up.', 20], [VOSS, 'I called your work commercially unviable. That was accurate. You were never doing research. You were raising something.', 20]], sfx: [[10, 'hum']] },
      { art: 'true_3', lines: [[VOSS, 'I will fund whatever you do next. Before I do, I want to ask the thing I should have asked at the start.'], [MARA, 'Careful. He is actually listening.', 10], [VOSS, 'What were you trying to prove?', 50]], sfx: [[10, 'cineRise']] },
      { summary: 'all' }, { closing: ['They engineered their champions.', 'You raised yours.', 'Three times.'] }] }
  };

  // ------------------------------------------------------------------------------------------------ building the cinematics
  const CPS = 0.8, HOLD = len => 56 + Math.round(len * 1.05), LEAD = 36, TAIL = 50;
  const sub = s => B.nameSub ? B.nameSub(s) : s;
  let LIN = 'true';      // the lineage of the ending being built (the shared finish leans toward it)
  /** every scene stacks the same way: dark tinted base, the painting (if any), its living light and particles, then the one shared finish */
  const backdrop = (tint, art) => { const lin = LIN, FX = () => B.EndingFX; return [{ kind: 'fn', draw: (ctx, t) => { ctx.fillStyle = '#050304'; ctx.fillRect(-40, -40, 560, 350); const g = ctx.createRadialGradient(240, 120, 10, 240, 120, 260); g.addColorStop(0, tint); g.addColorStop(1, '#050304'); ctx.fillStyle = g; ctx.fillRect(0, 0, 480, 270); } }]
    .concat(art ? [{ kind: 'img', src: 'assets/ending/' + art + '.png', x: 0, y: 0 }] : [])
    .concat([{ kind: 'fn', draw: (ctx, t) => { if (FX()) FX().scene(ctx, t, art, lin); } }, { kind: 'fn', draw: (ctx, t) => { if (FX()) FX().grade(ctx, t, lin); } }]); };
  const plan = lines => { let at = LEAD; return lines.map(([who, s, wait]) => { at += wait || 0; const o = { who, s, at, len: s.length }; at += Math.ceil(s.length / CPS) + HOLD(s.length); return o; }).concat([{ end: at + TAIL }]); };
  function dialogue(spec, tint) {
    const pl = plan(spec.lines), dur = pl[pl.length - 1].end, L = pl.slice(0, -1);
    return { dur, fadeIn: 30, fadeOut: 24, noBars: false, cam: { z: 1 }, layers: backdrop(tint, spec.art), sfx: (spec.sfx || []).map(([t, n]) => ({ t, n })),
      preload: spec.art ? ['assets/ending/' + spec.art + '.png'] : [],
      top: (ctx, t) => {
        let cur = null; for (let i = 0; i < L.length; i++) if (t >= L[i].at) cur = L[i]; if (!cur) return;
        ctx.fillStyle = 'rgba(5,3,4,0.82)'; ctx.fillRect(20, 184, 440, 64); ctx.fillStyle = cur.who[1]; ctx.fillRect(20, 184, 440, 1); ctx.fillRect(20, 247, 440, 1);
        R.text(ctx, cur.who[0], 30, 189, cur.who[1], { shadow: false });
        const full = sub(cur.s), shown = Math.min(full.length, Math.floor((t - cur.at) * CPS)); let used = 0;
        B.UI.wrapLines(full, 418).forEach((ln, i) => { const part = ln.slice(0, Math.max(0, shown - used)); used += ln.length + 1; if (part) R.text(ctx, part, 30, 203 + i * 12, '#f0e6d0', { shadow: false }); });
      } };
  }
  const card = (spec, tint) => ({ dur: 6 * S, fadeIn: 30, fadeOut: 40, noBars: true, cam: { z: 1 }, layers: backdrop(tint), sfx: [{ t: 30, n: 'cineDrone' }],
    top: (ctx, t) => { spec.card.forEach((s, i) => { const a = clamp((t - 30 - i * 110) / 40); if (a <= 0) return; ctx.globalAlpha = a; B.UI.wrapLines(sub(s), 380).forEach((ln, j) => R.text(ctx, ln, 240, 112 + i * 30 + j * 12, i ? '#ffe08a' : '#c8b088', { align: 'center', outline: true })); ctx.globalAlpha = 1; }); } });
  const open = (spec, tint) => ({ dur: 5 * S, fadeIn: 30, noBars: true, cam: { z: 1 }, layers: backdrop('#2a1808'), sfx: [{ t: 0, n: 'cineDrone' }, { t: 20, n: 'cineHit' }, { t: 80, n: 'evoReady' }],
    top: (ctx, t) => { ctx.globalAlpha = clamp(t / 40); R.text(ctx, spec.open[0], 240, 108, '#ffb040', { font: 'font_big', align: 'center', outline: true }); if (t > 80) { ctx.globalAlpha = clamp((t - 80) / 30); R.text(ctx, sub(spec.open[1]), 240, 130, '#e8dcc0', { align: 'center' }); } ctx.globalAlpha = 1; } });
  const closing = (spec, tint) => ({ dur: 7 * S, fadeOut: 60, noBars: true, cam: { z: 1 }, layers: backdrop(tint), sfx: [{ t: 20, n: 'cineRise' }, { t: 190, n: 'cineHit' }, { t: 195, n: 'cineGlitch' }],
    top: (ctx, t) => {
      const a = k => clamp((t - k) / 30), n = spec.closing.length;
      spec.closing.forEach((s, i) => { ctx.globalAlpha = a(20 + i * 80); R.text(ctx, s, 240, 92 + i * 16, i === n - 1 ? '#ffe08a' : '#c8b088', { align: 'center' }); });
      ctx.globalAlpha = a(190); R.text(ctx, 'BRED TO KILL', 240, 150, '#f5b53a', { font: 'font_big', align: 'center', outline: true }); ctx.globalAlpha = 1;
    } });
  const barDraw = (ctx, x, y, w, frac, col) => { ctx.fillStyle = '#10201a'; ctx.fillRect(x, y, w, 5); ctx.fillStyle = col; ctx.fillRect(x, y, Math.round(w * frac), 5); };
  const LCOL = { juggernaut: '#9ab0b8', devourer: '#f5b53a', nightmare: '#e0584a' }, LNAME = { juggernaut: 'JUGGERNAUT', devourer: 'DEVOURER', nightmare: 'NIGHTMARE' };
  const summary = (lin, tint) => ({ dur: 9 * S, fadeIn: 20, noBars: true, cam: { z: 1 }, layers: backdrop(tint), sfx: [{ t: 20, n: 'msg' }, { t: 120, n: 'evoReady' }],
    top: (ctx, t) => {
      const all = lin === 'all', d = (B.Save && B.Save.data) || {}, a = clamp((t - 10) / 30); ctx.globalAlpha = a; ctx.fillStyle = 'rgba(6,20,14,0.92)'; ctx.fillRect(70, 28, 340, 214); ctx.fillStyle = '#2f8a60'; ctx.fillRect(70, 28, 340, 1); ctx.fillRect(70, 241, 340, 1);
      R.text(ctx, all ? 'THREE LINES, THREE GRADES' : 'CAMPAIGN SUMMARY', 240, 36, '#9affc4', { align: 'center', shadow: false });
      if (all) {
        const rec = (meta.load().endings || {}), keys = ['devourer', 'nightmare', 'juggernaut'];
        keys.forEach((k, i) => { const x = 70 + 56 + i * 114, r = rec[k] || { letter: '?', score: 0 }; if (t < 40 + i * 30) return; R.text(ctx, LNAME[k], x, 62, LCOL[k], { align: 'center', shadow: false }); ctx.save(); ctx.scale(3, 3); R.text(ctx, r.letter, x / 3, 84 / 3, '#ffe08a', { font: 'font_big', align: 'center', outline: true }); ctx.restore(); R.text(ctx, r.score + ' / 100', x, 128, '#a0b8a8', { align: 'center', shadow: false }); });
        R.text(ctx, 'Same specimen. Three hands on the controls.', 240, 190, '#c8b088', { align: 'center', shadow: false });
      } else {
        const g = grade(d, lin), col = LCOL[lin];
        [['Lineage', LNAME[lin]], ['Final evolution', 'Stage ' + ['', 'I', 'II', 'III', 'IV', 'V', 'VI'][d.stage || 1]], ['Championship record', (d.wins || 0) + ' W   ' + (d.losses || 0) + ' L']].forEach(([k, v], i) => { if (t < 30 + i * 12) return; const y = 52 + i * 12; R.text(ctx, k, 84, y, '#a0b8a8', { shadow: false }); R.text(ctx, v, 396, y, '#f5e0a0', { align: 'right', shadow: false }); });
        if (t > 80) { ctx.save(); ctx.scale(3, 3); R.text(ctx, g.letter, 130 / 3, 104 / 3, '#ffe08a', { font: 'font_big', align: 'center', outline: true }); ctx.restore(); R.text(ctx, 'STYLE GRADE', 130, 92, col, { align: 'center', shadow: false }); R.text(ctx, g.score + ' / 100' + (g.demo ? '  (preview)' : ''), 130, 134, '#a0b8a8', { align: 'center', shadow: false }); }
        g.rows.forEach((r, i) => { if (t < 100 + i * 14) return; const y = 94 + i * 16; R.text(ctx, r.name, 190, y - 8, col, { shadow: false }); barDraw(ctx, 190, y + 1, 110, r.frac, col); R.text(ctx, r.text, 396, y - 8, '#a0b8a8', { align: 'right', shadow: false }); });
        if (t > 200) { ctx.globalAlpha = a * clamp((t - 200) / 40); B.UI.wrapLines(g.flavor, 300).forEach((ln, i) => R.text(ctx, ln, 240, 170 + i * 12, '#e8dcc0', { align: 'center', shadow: false })); }
      }
      ctx.globalAlpha = 1;
    } });

  function build(id) {
    const sp = SCRIPT[id], lin = id === 'true' ? 'all' : id; LIN = id;
    return { id: 'ending_' + id, cinema: true, smooth: true, ownAudio: true, music: 'ending_' + id, scenes: sp.scenes.map(s => s.open ? open(s, sp.tint) : s.card ? card(s, sp.tint) : s.summary ? summary(lin, sp.tint) : s.closing ? closing(s, sp.tint) : dialogue(s, sp.tint)) };
  }
  Object.keys(SCRIPT).forEach(id => { B.Cine.defs['ending_' + id] = build(id); });
  // the old single id keeps working (developer room, anything that asks for 'ending'): it plays the ending of the current lineage
  Object.defineProperty(B.Cine.defs, 'ending', { configurable: true, enumerable: true, get() { const l = (B.Save && B.Save.data && B.Save.data.lineage) || 'devourer'; return B.Cine.defs['ending_' + (SCRIPT[l] ? l : 'devourer')]; } });

  B.Endings = {
    SCRIPT, FLAVOR, ROWS, letter, grade, addRun, BLANK,
    /** the final victory: freeze this campaign's grade into the meta record. Returns the grade. */
    finish(d) { const lin = d.lineage || 'devourer', g = grade(d, lin), m = meta.load(); m.endings = m.endings || {}; const old = m.endings[lin]; if (!old || g.score >= old.score) m.endings[lin] = { letter: g.letter, score: g.score }; meta.save(m); d.grade = { letter: g.letter, score: g.score }; return g; },
    cleared() { return Object.keys(meta.load().endings || {}); },
    /** the true ending is due once all three lineages have a recorded ending and it has not been shown yet */
    trueDue() { const m = meta.load(), e = m.endings || {}; return !m.trueSeen && ['devourer', 'nightmare', 'juggernaut'].every(k => e[k]); },
    markTrue() { const m = meta.load(); m.trueSeen = 1; meta.save(m); },
    meta
  };
})();
