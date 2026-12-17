/* FIGHT STYLE: one earned description of how a won match was fought, plus one or two metrics for the lineage.
   Pure functions of the match telemetry (Match.stats): nothing here is stored, scored or paid, and nothing is invented.
   A distinction is only given when its own counters pass a threshold; otherwise there is none. */
(function () {
  const B = window.BTK;
  const acc = s => { const h = s.hits.atk + s.hits.high + s.hits.low + s.hits.special + s.hits.aerial, w = s.whiffs.atk + s.whiffs.high + s.whiffs.low + s.whiffs.special + s.whiffs.aerial; return { h, n: h + w, r: h + w ? h / (h + w) : 0 }; };
  const F = B.FightStyle = {
    /** { id, name, why } for a victory, or null. side = the player's side */
    style(m, side) {
      side = side || 0; if (!m.result || m.result.winner !== side) return null;
      const me = m.stats[side], f = m.fighters[side], max = f.stats.hp, left = f.hp / max, taken = me.taken / max, a = acc(me), hit = Math.round(me.taken);
      const c = [
        { id: 'immovable', name: 'THE IMMOVABLE', s: Math.max((me.retals || 0) / 2, (me.soaks || 0) / 4, (me.blocks + 2 * me.perfectBlocks) >= 10 && taken <= 0.35 ? 1.1 : 0), why: (me.retals ? me.retals + ' retaliation' + (me.retals > 1 ? 's' : '') : me.blocks + ' blocks') + ', ' + hit + ' damage taken' },
        { id: 'predator', name: 'RELENTLESS PREDATOR', s: Math.max(me.combo / 5, (me.pursuitHits || 0) / 2, me.comboHits / 8), why: 'best combo ' + me.combo + (me.pursuitHits ? ', ' + me.pursuitHits + ' dash follow-up' + (me.pursuitHits > 1 ? 's' : '') : '') },
        { id: 'survivor', name: 'THE SURVIVOR', s: (me.healed || 0) >= 8 && taken >= 0.5 ? Math.max(1, (me.healed || 0) / 12) : 0, why: 'fed back ' + Math.round(me.healed || 0) + ' HP while taking ' + hit },
        { id: 'hunter', name: 'COUNTER HUNTER', s: (me.counters + me.punishes) / 6, why: me.counters + ' counter hits, ' + me.punishes + ' punishes' },
        { id: 'untouchable', name: 'UNTOUCHABLE', s: taken <= 0.15 && me.dealt > 0 ? 1.15 - taken : 0, why: 'only ' + hit + ' damage taken' },
        { id: 'clinical', name: 'CLINICAL EXECUTION', s: a.n >= 10 && a.r >= 0.8 ? a.r + 0.2 : 0, why: a.h + ' of ' + a.n + ' attacks connected' },
        { id: 'breath', name: 'LAST BREATH', s: left > 0 && left <= 0.12 ? 1.5 : 0, why: 'won with ' + Math.max(1, Math.round(f.hp)) + ' HP left' }
      ].filter(x => x.s >= 1).sort((x, y) => y.s - x.s);
      return c[0] || null;
    },
    /** one or two metric lines for the lineage, only when its ability really was used; [] otherwise */
    metrics(m, side) {
      side = side || 0; const me = m.stats[side], lin = B.LineageCues && B.LineageCues.lineageOf ? B.LineageCues.lineageOf(m.fighters[side].def) : null, out = [];
      if (lin === 'juggernaut' && (me.soaks || 0) > 0) { out.push('HITS ABSORBED ' + me.soaks + '   RETALIATIONS ' + (me.retals || 0)); if (me.retals) out.push('RETALIATION DAMAGE ' + Math.round(me.retalDmg)); }
      else if (lin === 'nightmare' && (me.pursuits || 0) > 0) out.push('DASH FOLLOW-UPS ' + (me.pursuitHits || 0) + '/' + me.pursuits + '   LONGEST COMBO ' + me.combo);
      else if (lin === 'devourer' && (me.feeds || 0) > 0) out.push('HEALTH RECOVERED ' + Math.round(me.healed) + '   FEEDING BITES ' + me.feeds);
      return out;
    }
  };
})();
