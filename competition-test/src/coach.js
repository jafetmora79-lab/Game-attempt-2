/* Post-fight feedback. Pure functions of the match telemetry (Match.stats): every line is backed by counters that were actually recorded, with a minimum amount of
   evidence before it is said at all, so it can never make something up. No drawing here (see ui_screens.drawEnd). */
(function () {
  const B = window.BTK, L = a => (B.Input && B.Input.label ? B.Input.label(a) : a);
  const sum = o => Object.keys(o).reduce((a, k) => a + o[k], 0), secs = f => (f / 60).toFixed(0) + 's';
  B.Coach = {
    /** returns [{id, sev, text, tip}] strongest first (at most 3). side = the player's side. ctx.lab = B.Lab (optional, adds adaptation progress to a tip). */
    analyze(m, side, ctx) {
      const me = m.stats[side], op = m.stats[1 - side], out = [], dur = Math.max(1, m.fightFrames), lab = ctx && ctx.lab, add = (id, sev, text, tip) => out.push({ id, sev, text, tip });
      const taken = sum(op.hits), landedHeavy = me.hits.high + me.hits.special + me.hits.aerial, missedHeavy = me.whiffs.high + me.whiffs.special + me.whiffs.aerial;
      // 1. stamina
      if (me.exhaustT && (op.guardBreaks >= 1 || me.tired >= 2)) add('stamina', 2 + op.guardBreaks * 1.5 + me.tired * 0.3, 'You ran out of stamina at ' + secs(me.exhaustT) + ' of ' + secs(dur) + (op.guardBreaks ? ' and were guard-broken ' + op.guardBreaks + 'x' : '') + (me.tired ? ', ' + me.tired + ' moves failed as TIRED' : '') + '.',
        'Every block and swing costs stamina. Back off or crouch to recover, and spend it on attacks that connect.');
      // 2. unblocked lows
      if (op.hits.low >= 2 && taken > 0 && op.hits.low / taken >= 0.3) add('lows', op.hits.low * 0.9, 'Low attacks hit you ' + op.hits.low + ' of ' + taken + ' times.', 'Hold down + back to guard low, or jump over the sweep.');
      // 3. jumps punished
      if (me.airHit >= 2 || (me.jumps >= 3 && me.airHit / me.jumps >= 0.4)) add('jumps', me.airHit * 1.3, me.airHit + ' of your ' + me.jumps + ' jumps were hit in the air.', 'Jump from outside their reach, or press ' + L('jump') + ' + ' + L('atk') + ' together for an air attack of your own.');
      // 4. heavy attacks missing
      if (missedHeavy >= 3 && missedHeavy / (missedHeavy + landedHeavy) >= 0.5) add('whiff', missedHeavy * 0.8, missedHeavy + ' of your ' + (missedHeavy + landedHeavy) + ' heavy attacks (high, special, air) missed.', 'They are slow. Use them after a block or right after the opponent swings and misses.');
      // 5. defensive development
      if (taken >= 5 && me.blocks / (me.blocks + taken) < 0.15) {
        const a = lab && B.LAB ? B.LAB.adapt.find(x => x.id === 'carapace') : null, p = a && lab.lab().prog[a.id] != null ? lab.lab().prog[a.id] : null;
        add('defense', taken * 0.45, 'You blocked ' + me.blocks + ' of the ' + (me.blocks + taken) + ' attacks that landed.', 'Hold back as the opponent winds up' + (a && p != null && p < a.goal ? '. Blocking also builds ' + a.name + ' (' + p + '/' + a.goal + ').' : '.'));
      }
      // 6. what this opponent specifically did, and what the lineage failed to use: every line quotes a recorded counter
      const id = m.fighters[side ^ 1].def.id, oh = op.hits, big = oh.special + oh.high, mine = Object.values(me.hits).reduce((x, y) => x + y, 0);
      const lin = B.LineageCues && B.LineageCues.lineageOf ? B.LineageCues.lineageOf(m.fighters[side].def) : null;
      if (lin === 'juggernaut' && me.soakMiss >= 2) add('soak', 4 + me.soakMiss, 'You had enough bio for Carapace Guard during ' + me.soakMiss + ' of the hits you took.', 'Press ' + L('sp1') + ' / ' + L('sp2') + ' just before a hit lands: the shell soaks it and counters for 1.5X.');
      if (lin === 'nightmare' && me.hits.special >= 2 && !me.pursuits) add('pursuit', 4 + me.hits.special, 'Your dash connected ' + me.hits.special + ' times and you never followed up.', 'Press ' + L('atk') + ' or ' + L('low') + ' while PURSUIT shows, right after the dash lands.');
      if (lin === 'devourer' && !me.feeds && taken >= 5) add('feed', 5, 'Ravenous Bite never landed, so you never recovered health.', 'Bite when you are hurt and close: a bite that lands feeds you.');
      const champ = {
        leechFirst: [oh.special, 'The Leech\'s lunge hit you ' + oh.special + ' times.', 'Hold back when BLOCK appears, then strike while it recovers.'],
        leech: [oh.special, 'The Leech\'s lunge hit you ' + oh.special + ' times.', 'Hold back when BLOCK appears, then strike while it recovers.'],
        spitter: [big, 'Spit and barrages hit you ' + big + ' times.', 'Close the distance, or jump the spit and guard the barrage.'],
        butcher: me.airHit >= 2 ? [me.airHit, 'The Butcher caught you during ' + me.airHit + ' of your jumps.', 'Wait for the cleaver to fall, then strike its recovery.'] : [big, 'The Butcher\'s heavy swings hit you ' + big + ' times.', 'Survive the swing: block it, then punish the recovery.'],
        vesper: [oh.special, 'Vesper\'s diving strikes hit you ' + oh.special + ' times.', 'Back away or block the dive, then punish her landing.'],
        bastion: [oh.special, 'Seismic Crush hit you ' + oh.special + ' times.', 'It is a low attack: crouch guard (down + back), then hit back.'],
        ravager: [oh.special + oh.atk, 'The Ravager\'s bursts hit you ' + (oh.special + oh.atk) + ' times.', 'Block through the burst and hit back when it tires.'],
        myceliarch: [oh.special, 'Rotmaw\'s spores hit you ' + oh.special + ' times.', 'Stay out of its reach and punish the exposed recovery.']
      }[id];
      if (champ && champ[0] >= 3) add('champ', 3 + champ[0] * 0.8, champ[1], champ[2]);
      if (id === 'sovereign' && mine >= 8) { const top = Object.keys(me.hits).sort((a, b) => me.hits[b] - me.hits[a])[0]; if (me.hits[top] / mine >= 0.6) add('habit', 6, 'Most of your hits (' + me.hits[top] + ' of ' + mine + ') were the same kind of attack.', 'The Sovereign adapts. Mix highs, lows, blocks and specials.'); }
      return out.sort((a, b) => b.sev - a.sev).slice(0, 3);
    }
  };
})();
