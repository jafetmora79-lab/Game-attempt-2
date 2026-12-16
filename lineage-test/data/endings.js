/* The campaign endings: one separate reality per lineage, plus the true ending that opens once all three have been cleared.
   Also the FIGHTING-STYLE GRADE: each lineage is graded on what that lineage is for (Juggernaut: defence and punishment, Devourer: balance and feeding, Nightmare: damage and tempo).
   Scene art is optional: assets/ending/<name>.png (480x270) is drawn when it exists; until then a tinted dark backdrop stands in.
   Run totals are kept in the save (d.run, filled by B.Endings.addRun after every championship fight); finished endings are kept in a separate meta record that survives a new campaign. */
(function () {
  const B = window.BTK, R = B.Render, S = 60;
  const MARA = ['MARA', '#f5b53a'], VOSS = ['DR. VOSS', '#ff8a6a'], LAB = ['LAB SYSTEM', '#9affc4'], NARRATION = ['NARRATION', '#c8b088'];
  const clamp = (v, a, b) => Math.max(a == null ? 0 : a, Math.min(b == null ? 1 : b, v));
  const LETTERS = [[97, 'A+'], [93, 'A'], [90, 'A-'], [87, 'B+'], [83, 'B'], [80, 'B-'], [77, 'C+'], [73, 'C'], [70, 'C-'], [67, 'D+'], [63, 'D'], [60, 'D-'], [0, 'F']];
  const letter = s => LETTERS.find(x => s >= x[0])[1];
  const band = s => s >= 90 ? 0 : s >= 80 ? 1 : s >= 70 ? 2 : s >= 60 ? 3 : 4;

  // ------------------------------------------------------------------------------------------------ meta (survives a new campaign)
  const META = 'btk.meta.v1';
  const meta = { load() { try { const m = JSON.parse(localStorage.getItem(META)); return m && typeof m === 'object' ? m : {}; } catch (e) { return {}; } }, save(m) { try { localStorage.setItem(META, JSON.stringify(m)); } catch (e) {} } };

  // ------------------------------------------------------------------------------------------------ grading
  const FLAVOR = {
    juggernaut: ["An immovable defense. Every attempt to break it created another opportunity for retaliation.", "A formidable fortress with a few missed opportunities to punish aggression.", "It endured, though its defensive potential remained underused.", "It relied on durability more than deliberate defense.", "Its armor kept it alive when its defensive technique could not."],
    devourer: ["It adapted to every opponent and wasted nothing. An extraordinary balance of instinct and control.", "A versatile predator. It found answers to most of the challenges placed before it.", "It survived, but its potential for adaptation was not fully explored.", "A capable organism held back by predictable habits.", "It possessed the tools to adapt. Its training rarely allowed it to use them."],
    nightmare: ["Relentless precision. Its opponents barely had time to recognize the threat.", "A dangerous hunter that occasionally surrendered its advantage.", "It moved well, but hesitation interrupted its momentum.", "Its speed was rarely translated into sustained pressure.", "An organism built to control the pace, too often forced to follow it."]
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
  // Speakers: MARA (the Pit's manager and the researcher's partner), VOSS (the former funder; appears only in the Devourer ending), LAB (the lab's own reports), NARRATION (the researcher's internal reflection). The player is never seen and never speaks aloud.
  const OPEN = { open: ['CHAMPIONSHIP COMPLETE', 'SPECIMEN 007 - CHAMPION'] };
  const SCRIPT = {
    devourer: { tint: '#3a2a0c', scenes: [OPEN,
      { art: 'dev_1', lines: [[MARA, "That's the bell."], [MARA, "Doc. Look at me. It's over."], [MARA, "The Sovereign isn't getting up."], [MARA, "Listen to them.", 18], [MARA, "Half that crowd spent the evening telling me we didn't stand a chance."], [MARA, "I'd go and collect a few apologies, but the money will do."], [MARA, "Come on. The prize clause gives us the remains. I assume you've already got plans for them.", 18]], sfx: [[10, 'cineHit']] },
      { art: 'dev_2', lines: [[LAB, "FOREIGN TISSUE DETECTED."], [LAB, "INTEGRATION IN PROGRESS."], [LAB, "NO REJECTION OBSERVED."], [MARA, "That's the Sovereign's armor.", 18], [MARA, "It was lying on the arena floor an hour ago."], [MARA, "I've watched you feed this thing since it could barely survive a fight.", 18], [MARA, "And every time I think I've seen what it can do, it does something worse."], [MARA, "Or better. I'm still getting those two confused.", 18]], sfx: [[20, 'tank'], [120, 'heartbeat']] },
      { art: 'dev_3', lines: [[MARA, "Doc. We've got a visitor."], [VOSS, "I watched the championship."], [MARA, "Did you enjoy it?"], [VOSS, "No."], [VOSS, "I spent the following night reviewing the recordings.", 18], [VOSS, "I couldn't explain how your specimen recovered. Or how it responded to an opponent specifically engineered to overcome it."], [VOSS, "Then I saw your laboratory reports.", 18], [MARA, "Careful. You're starting to sound impressed."], [VOSS, "For thirty years, I believed that creating a superior organism meant eliminating its imperfections."], [VOSS, "You understood something I didn't."], [VOSS, "An organism doesn't need to be perfect if it can become whatever survival demands of it.", 18], [VOSS, "I dismissed your work because I couldn't predict its results."], [VOSS, "That was precisely what made it valuable."], [VOSS, "I was wrong.", 18], [VOSS, "About the research. About the specimen."], [VOSS, "And about you."], [MARA, "Well. That's going in the laboratory records."]], sfx: [[8, 'door']] },
      { art: 'dev_4', lines: [[VOSS, "I've spoken to the board."], [VOSS, "If you'll accept it, we'd like to restore your funding."], [VOSS, "Your laboratory. Your research. Your decisions."], [MARA, "And your money."], [VOSS, "Yes. Our money."], [MARA, "That's the best thing you've said all evening.", 18], [VOSS, "May I ask one question?", 18], [VOSS, "How much further do you think it can evolve?"], [MARA, "That's the trouble with Doc.", 18], [MARA, "He won't stop until he finds out."]], sfx: [[30, 'growl']] },
      { card: ["Voss Biotech restored funding to Program 007.", "The researcher retained control of the project, with Mara overseeing its independent operations.", "For the first time, the scientific community was paying attention."] },
      { summary: true }, { closing: ["They tried to engineer perfection.", "You created something that could surpass it."] }] },
    nightmare: { tint: '#3a0e0c', scenes: [OPEN,
      { art: 'nm_1', lines: [[MARA, "You did it, Doc."], [MARA, "I've been running that arena for years, and I've never seen the Sovereign look so helpless."], [MARA, "Now, about the winnings-", 18], [MARA, "Wait.", 18], [MARA, "Why is the containment alarm going off?"], [LAB, "WARNING. CONTAINMENT FAILURE."], [LAB, "SPECIMEN LOCATION UNCONFIRMED."], [MARA, "Pull up the laboratory cameras."], [MARA, "Oh, no.", 18], [MARA, "Look at the glass."], [MARA, "It didn't break inward."]], sfx: [[30, 'vent']] },
      { art: 'nm_2', lines: [[LAB, "REVIEWING SECURITY RECORDING."], [MARA, "There. Stop."], [MARA, "Go back a few frames."], [MARA, "That's it?", 18], [MARA, "That's all the camera caught?"], [LAB, "EXTERNAL VENTILATION ACCESS COMPROMISED."], [MARA, "How did it get through that?"], [MARA, "Of course.", 18], [MARA, "Every time something got in its way, we taught it to find a way around it."], [MARA, "Apparently, that included us.", 18], [LAB, "TRACKING SIGNAL LOST."], [MARA, "Doc."], [MARA, "We need to find it."]], sfx: [[8, 'msg'], [200, 'cineGlitch']] },
      { art: 'nm_3', lines: [[MARA, "I've called the night crews. They're checking the warehouses and the old service tunnels."], [MARA, "Nobody goes in alone."], [MARA, "There's a residential district beyond those factories.", 18], [MARA, "And it's going to get hungry."], [MARA, "We know how it hunts. We know what it responds to.", 18], [MARA, "We've got a better chance of finding it than anyone else."], [MARA, "Get the drone ready.", 18], [MARA, "We're not leaving this for somebody else to deal with."]], sfx: [[20, 'vent']] },
      { card: ["Three days after the containment breach, the first disappearances were reported.", "Authorities closed several industrial districts after further sightings.", "The researcher and Mara continued the hunt.", "Specimen 007 remained at large."] },
      { summary: true }, { closing: ["You taught it how to hunt.", "Now the world must learn how to survive it."] }] },
    juggernaut: { tint: '#1a2630', scenes: [OPEN,
      { art: 'jug_0', lines: [[MARA, "Look at the Sovereign."], [MARA, "Now look at ours."], [MARA, "Not a scratch worth mentioning.", 18], [MARA, "I've seen creatures win championships and spend the next six months learning how to walk again."], [MARA, "007 looks like it could go another round."], [MARA, "You're thinking about testing it, aren't you?", 18], [MARA, "I know that look."], [MARA, "Fine. I'll help you set up the chamber.", 18], [MARA, "But when we find its limit, we stop."]], sfx: [[10, 'door']] },
      { art: 'jug_2', lines: [[LAB, "PRESSURE TEST INITIATED."], [MARA, "Three hundred."], [MARA, "Three-fifty."], [MARA, "Four hundred.", 18], [MARA, "That's the machine's limit, Doc."], [LAB, "MAXIMUM RATED PRESSURE EXCEEDED."], [MARA, "Not even a fracture.", 18], [MARA, "All right. Temperature."], [LAB, "THERMAL TEST INITIATED."], [LAB, "STRUCTURAL STRESS DETECTED.", 18], [MARA, "That's coming from the chamber."], [LAB, "WARNING. EQUIPMENT FAILURE IMMINENT.", 18], [MARA, "Doc, enough."], [MARA, "The floor is giving way."], [MARA, "It's just standing there.", 18], [MARA, "Waiting for you."], [LAB, "EMERGENCY SHUTDOWN."]], sfx: [[10, 'hum'], [150, 'tank'], [300, 'cineRise']] },
      { art: 'jug_3', lines: [[MARA, "Well."], [MARA, "That's going to be expensive."], [MARA, "Look at it.", 18], [MARA, "Not even frightened."], [MARA, "We built stronger walls every time it got bigger.", 18], [MARA, "Upgraded the glass. Reinforced the doors."], [MARA, "I thought we were making the laboratory safer."], [MARA, "But those things aren't keeping it in anymore, are they?", 18], [MARA, "That tank. Those doors. This entire building.", 18], [MARA, "If it wanted to leave, we couldn't stop it."], [MARA, "Could we?", 18], [MARA, "Right.", 18], [MARA, "That's what I thought."]], sfx: [[20, 'hum']] },
      { art: 'jug_3', lines: [[MARA, "Funny thing."], [MARA, "The chamber failed. The doors are open."], [MARA, "And it hasn't moved."], [MARA, "It's waiting for you to tell it what happens next.", 18], [MARA, "All those nights you spent feeding it. Fixing it up after fights. Sitting beside the tank when you thought nobody was watching.", 18], [MARA, "Maybe it learned something from you besides how to survive."], [MARA, "Let's not give it a reason to forget that.", 18], [MARA, "Come on, Doc.", 18], [MARA, "Leave the lights on."]], sfx: [[10, 'hum']] },
      { card: ["No subsequent test established the Juggernaut's physical limits.", "The researcher discontinued destructive testing.", "Its containment chamber was never locked again.", "It never attempted to leave."] },
      { summary: true }, { closing: ["Nothing could hold it.", "And yet, it stayed."] }] },
    true: { tint: '#0c1a1c', scenes: [{ open: ['THREE PATHS', 'ONE SPECIMEN'] },
      { art: 'true_1', lines: [[NARRATION, "One organism."], [NARRATION, "Three possibilities."], [NARRATION, "One survived by taking what it needed from everything it fought.", 18], [NARRATION, "One became faster than anything that could threaten it."], [NARRATION, "One endured until the world around it gave way."], [NARRATION, "Each began with the same biological material.", 18], [NARRATION, "Each faced the same challenges."], [NARRATION, "And each became something entirely different."]], sfx: [[10, 'hum'], [90, 'tank'], [200, 'heartbeat']] },
      { art: 'true_2', lines: [[MARA, "You know what I find strange?"], [MARA, "Looking at these three outcomes, I'd never believe they came from the same little thing you showed me at the beginning."], [MARA, "Same organism. Same starting point.", 18], [MARA, "All that potential, just waiting for someone to give it a direction."], [MARA, "When we started, I thought you were trying to breed the perfect fighter.", 18], [MARA, "Something that could win every match."], [MARA, "But there isn't a perfect fighter, is there?", 18], [MARA, "There's just whatever survives the next fight."], [MARA, "I suppose that's why you never liked the word 'finished.'", 18]], sfx: [[10, 'hum']] },
      { art: 'true_3', lines: [[MARA, "So."], [MARA, "We've proved that it can adapt."], [MARA, "We've seen what happens when we push it in different directions."], [MARA, "And we've learned a few things I probably would have preferred not to know."], [MARA, "What's next, Doc?", 18], [NARRATION, "I began this research believing that evolution had limitations we could overcome.", 18], [NARRATION, "I was wrong."], [NARRATION, "The limitations were never in the organism.", 18], [NARRATION, "They were in the things I asked it to become."], [NARRATION, "For years, I taught it how to survive.", 18], [NARRATION, "Perhaps it was time to learn something from it."]], sfx: [[10, 'cineRise']] },
      { summary: 'all' }, { closing: ["They bred their creatures to win.", "You bred yours to become."] }] }
  };

  // ------------------------------------------------------------------------------------------------ building the cinematics
  const CPS = 0.9, HOLD = len => 44 + Math.round(len * 0.9), LEAD = 36, TAIL = 50;
  const sub = s => B.nameSub ? B.nameSub(s) : s;
  let LIN = 'true';      // the lineage of the ending being built (the shared finish leans toward it)
  /** every scene stacks the same way: dark tinted base, the painting (if any), its living light and particles, then the one shared finish */
  const backdrop = (tint, art) => { const lin = LIN, FX = () => B.EndingFX; return [{ kind: 'fn', draw: (ctx, t) => { ctx.fillStyle = '#050304'; ctx.fillRect(-40, -40, 560, 350); const g = ctx.createRadialGradient(240, 120, 10, 240, 120, 260); g.addColorStop(0, tint); g.addColorStop(1, '#050304'); ctx.fillStyle = g; ctx.fillRect(0, 0, 480, 270); } }]
    .concat(art ? [{ kind: 'img', src: 'assets/ending/' + art + '.png', x: 0, y: 0 }, { kind: 'fn', draw: (ctx, t) => { if (B.EndingLife) B.EndingLife.draw(ctx, art, t); } }] : [])
    .concat([{ kind: 'fn', draw: (ctx, t) => { if (FX()) FX().scene(ctx, t, art, lin); } }, { kind: 'fn', draw: (ctx, t) => { if (FX()) FX().grade(ctx, t, lin); } }]); };
  const plan = lines => { let at = LEAD; return lines.map(([who, s, wait]) => { at += wait || 0; const o = { who, s, at, len: s.length }; at += Math.ceil(s.length / CPS) + HOLD(s.length); return o; }).concat([{ end: at + TAIL }]); };
  const TALK_ON_TOP = { dev_1: true, jug_0: true, jug_3: true };
  function dialogue(spec, tint) {
    const pl = plan(spec.lines), dur = pl[pl.length - 1].end, L = pl.slice(0, -1);
    return { dur, beats: L.map(o => ({ at: o.at, full: o.at + Math.ceil(o.len / CPS) })), fadeIn: 30, fadeOut: 24, noBars: false, cam: { z: 1 }, layers: backdrop(tint, spec.art), sfx: (spec.sfx || []).map(([t, n]) => ({ t, n })),
      preload: spec.art ? ['assets/ending/' + spec.art + '.png'] : [],
      top: (ctx, t) => {
        let cur = null; for (let i = 0; i < L.length; i++) if (t >= L[i].at) cur = L[i]; if (!cur) return;
        // the plate is only as tall as this scene's longest line, and moves to the top where the creature stands low in the painting
        const rows = Math.max.apply(null, L.map(o => B.UI.wrapLines(sub(o.s), 418).length)), h = 36 + rows * 12, y = TALK_ON_TOP[spec.art] ? 20 : 253 - h;
        B.UI.plateBox(ctx, 16, y, 448, h); B.UI.inset(ctx, 24, y + 7, 432, h - 14, '#0c0a0a');      // the same metal plate as every other box in the game
        R.text(ctx, cur.who[0], 30, y + 10, cur.who[1], { shadow: false });
        const full = sub(cur.s), shown = Math.min(full.length, Math.floor((t - cur.at) * CPS)); let used = 0;
        B.UI.wrapLines(full, 418).forEach((ln, i) => { const part = ln.slice(0, Math.max(0, shown - used)); used += ln.length + 1; if (part) R.text(ctx, part, 30, y + 24 + i * 12, '#f0e6d0', { shadow: false }); });
      } };
  }
  const card = (spec, tint) => { const STEP = 90, n = spec.card.length;
    return { dur: 30 + n * STEP + 150, beats: [{ at: 0, full: 30 + (n - 1) * STEP + 40 }], fadeIn: 30, fadeOut: 40, noBars: true, cam: { z: 1 }, layers: backdrop(tint), sfx: [{ t: 30, n: 'cineDrone' }],
      top: (ctx, t) => { const wr = spec.card.map(s => B.UI.wrapLines(sub(s), 380)), tot = wr.reduce((a, l) => a + l.length * 12 + 12, -12); let y = Math.round(135 - tot / 2); ctx.globalAlpha = clamp(t / 30); B.UI.plateBox(ctx, 30, y - 16, 420, tot + 32); B.UI.inset(ctx, 37, y - 9, 406, tot + 18, '#0c0a0a'); ctx.globalAlpha = 1;
        wr.forEach((ls, i) => { const a = clamp((t - 30 - i * STEP) / 40); if (a > 0) { ctx.globalAlpha = a; ls.forEach((ln, j) => R.text(ctx, ln, 240, y + j * 12, i === n - 1 ? '#ffe08a' : '#c8b088', { align: 'center', outline: true })); } y += ls.length * 12 + 12; }); ctx.globalAlpha = 1; } }; };
  const open = (spec, tint) => ({ dur: 5 * S, beats: [{ at: 0, full: 110 }], fadeIn: 30, noBars: true, cam: { z: 1 }, layers: backdrop('#2a1808'), sfx: [{ t: 0, n: 'cineDrone' }, { t: 20, n: 'cineHit' }, { t: 80, n: 'evoReady' }],
    top: (ctx, t) => { ctx.globalAlpha = clamp(t / 40); R.text(ctx, spec.open[0], 240, 108, '#ffb040', { font: 'font_big', align: 'center', outline: true }); if (t > 80) { ctx.globalAlpha = clamp((t - 80) / 30); R.text(ctx, sub(spec.open[1]), 240, 130, '#e8dcc0', { align: 'center' }); } ctx.globalAlpha = 1; } });
  const closing = (spec, tint) => ({ dur: 7 * S, beats: [{ at: 0, full: 220 }], fadeOut: 60, noBars: true, cam: { z: 1 }, layers: backdrop(tint), sfx: [{ t: 20, n: 'cineRise' }, { t: 190, n: 'cineHit' }, { t: 195, n: 'cineGlitch' }],
    top: (ctx, t) => {
      const a = k => clamp((t - k) / 30), n = spec.closing.length; ctx.globalAlpha = a(10); B.UI.plateBox(ctx, 90, 74, 300, 104); B.UI.inset(ctx, 97, 81, 286, 90, '#0c0a0a'); ctx.globalAlpha = 1;
      spec.closing.forEach((s, i) => { ctx.globalAlpha = a(20 + i * 80); R.text(ctx, s, 240, 92 + i * 16, i === n - 1 ? '#ffe08a' : '#c8b088', { align: 'center' }); });
      ctx.globalAlpha = a(190); R.text(ctx, 'BRED TO KILL', 240, 150, '#f5b53a', { font: 'font_big', align: 'center', outline: true }); ctx.globalAlpha = 1;
    } });
  /** a gauge: ink frame, dark track, filled in the lineage colour with a lit top edge and a shaded bottom, notches every tenth */
  const shade = (hex, k) => '#' + [1, 3, 5].map(j => Math.max(0, Math.min(255, Math.round(parseInt(hex.substr(j, 2), 16) * k))).toString(16).padStart(2, '0')).join('');
  const barDraw = (ctx, x, y, w, frac, col) => {
    ctx.fillStyle = '#050a07'; ctx.fillRect(x - 1, y - 1, w + 2, 9); ctx.fillStyle = '#0d1a13'; ctx.fillRect(x, y, w, 7);
    const f = Math.round(w * Math.max(0, Math.min(1, frac)));
    if (f > 0) { ctx.fillStyle = shade(col, 0.62); ctx.fillRect(x, y, f, 7); ctx.fillStyle = col; ctx.fillRect(x, y + 1, f, 4); ctx.fillStyle = shade(col, 1.35); ctx.fillRect(x, y, f, 1); }
    ctx.fillStyle = 'rgba(5,10,7,0.75)'; for (let k = 1; k < 10; k++) ctx.fillRect(x + Math.round(w * k / 10), y, 1, 7);
  };
  const LCOL = { juggernaut: '#9ab0b8', devourer: '#f5b53a', nightmare: '#e0584a' }, LNAME = { juggernaut: 'JUGGERNAUT', devourer: 'DEVOURER', nightmare: 'NIGHTMARE' };
  const summary = (lin, tint) => ({ dur: 9 * S, beats: [{ at: 0, full: 260 }], fadeIn: 20, noBars: true, cam: { z: 1 }, layers: backdrop(tint), sfx: [{ t: 20, n: 'msg' }, { t: 120, n: 'evoReady' }],
    top: (ctx, t) => {
      const all = lin === 'all', d = (B.Save && B.Save.data) || {}, a = clamp((t - 10) / 30); ctx.globalAlpha = a; B.UI.plateBox(ctx, 70, 24, 340, 222); B.UI.inset(ctx, 77, 31, 326, 208, '#08140e');
      R.text(ctx, all ? 'THREE PATHS. ONE ORIGIN.' : 'CAMPAIGN SUMMARY', 240, 36, '#9affc4', { align: 'center', shadow: false });
      if (all) {
        const rec = (meta.load().endings || {}), keys = ['devourer', 'nightmare', 'juggernaut'];
        keys.forEach((k, i) => { const x = 70 + 56 + i * 114, r = rec[k] || { letter: '?', score: 0 }; if (t < 40 + i * 30) return; R.text(ctx, LNAME[k], x, 62, LCOL[k], { align: 'center', shadow: false }); B.TitleArt.steel(ctx, r.letter, x, 84, 3); R.text(ctx, r.score + ' / 100', x, 128, '#a0b8a8', { align: 'center', shadow: false }); });
        B.UI.wrapLines('One specimen. Three possibilities. Every choice shaped what it became.', 320).forEach((ln, i) => R.text(ctx, ln, 240, 190 + i * 12, '#c8b088', { align: 'center', shadow: false }));
      } else {
        const g = grade(d, lin), col = LCOL[lin], grow = u => clamp(u);
        [['Lineage', LNAME[lin]], ['Final evolution', 'Stage ' + ['', 'I', 'II', 'III', 'IV', 'V', 'VI'][d.stage || 1]], ['Championship record', (d.wins || 0) + ' W   ' + (d.losses || 0) + ' L']].forEach(([k, v], i) => { if (t < 30 + i * 12) return; const y = 48 + i * 13; R.text(ctx, k, 90, y, '#a0b8a8', { shadow: false }); R.text(ctx, v, 390, y, '#f5e0a0', { align: 'right', shadow: false }); });
        ctx.fillStyle = '#2f5a45'; ctx.fillRect(88, 88, 304, 1);
        if (t > 70) { ctx.globalAlpha = a * clamp((t - 70) / 20); R.text(ctx, 'STYLE GRADE', 138, 98, col, { align: 'center', shadow: false }); B.TitleArt.steel(ctx, g.letter, 138, 112, 3); R.text(ctx, g.score + ' / 100' + (g.demo ? ' (preview)' : ''), 138, 150, '#a0b8a8', { align: 'center', shadow: false }); ctx.globalAlpha = a; }
        ctx.fillStyle = '#2f5a45'; ctx.fillRect(196, 96, 1, 62);
        g.rows.forEach((r, i) => { if (t < 100 + i * 14) return; const y = 96 + i * 21; R.text(ctx, r.name, 208, y, col, { shadow: false }); R.text(ctx, r.text, 386, y, '#a0b8a8', { align: 'right', shadow: false }); barDraw(ctx, 208, y + 10, 178, r.frac * grow((t - 100 - i * 14) / 40), col); });
        if (t > 200) { ctx.globalAlpha = a * clamp((t - 200) / 40); ctx.fillStyle = '#2f5a45'; ctx.fillRect(88, 168, 304, 1); B.UI.wrapLines(g.flavor, 290).forEach((ln, i) => R.text(ctx, ln, 240, 180 + i * 12, '#e8dcc0', { align: 'center', shadow: false })); }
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
