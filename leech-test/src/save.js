/* Minimal progression save: stage, biomass and money are separate; the structure is ready for a lab/shop later. */
(function () {
  const BB = window.BTK;
  /** the player's name for the specimen ('' until named: the registry default is 007) and the text substitution used everywhere the UI says SPECIMEN 007 */
  BB.NAME_MAX = 8;      // keeps any name inside every plate, tank label and button
  BB.DEFAULT_NAME = 'STRAIN 7';
  BB.cleanName = t => String(t || '').toUpperCase().replace(/[^A-Z0-9 \-]/g, '').replace(/\s+/g, ' ').trim().slice(0, BB.NAME_MAX);
  BB.isNamed = () => { const d = BB.Save && BB.Save.data; return !!(d && d.named && d.name); };
  BB.specName = () => BB.isNamed() ? String(BB.Save.data.name).slice(0, BB.NAME_MAX) : BB.DEFAULT_NAME;
  /** every "Specimen 007" / "007" in any text becomes the player's name, or STRAIN 7 until the creature is named ("Program 007" is the research programme and stays) */
  BB.nameSub = s => { const n = BB.specName(), t = n.charAt(0) + n.slice(1).toLowerCase(); return s.replace(/SPECIMEN 007/g, n).replace(/Specimen 007/g, t).replace(/specimen 007/g, t).replace(/(?<!\w)(?<!PROGRAM )(?<!Project )(?<!Program )007(?!\w)/g, t); };
  const B = window.BTK, KEY = 'btk.save.v1';
  const fresh = () => ({ name: '', named: false, stage: 1, biomass: 0, money: 0, trained: false, evolved: false, firstFight: 'pending', lineage: null, divergence: null, mutation: null, beaten: [], wins: 0, losses: 0, unlocked: { stages: [1] }, items: [], upgrades: [], inv: {}, hunts: 0, contractsDone: [], extractions: 0, contract: null, claim: [], lab: { level: 1, growth: 0, hp: 1, adapt: {}, prog: {}, seenEvo: {}, spent: 0, gene: {} } });
  B.Save = {
    data: fresh(),
    load() { try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && d.stage) { this.data = Object.assign(fresh(), d); this.data.lab = Object.assign(fresh().lab, d.lab || {}); this.migrate(Array.isArray(d.beaten)); return true; } } catch (e) {} return false; },
    /** save v1 -> campaign progression: rematch counts no longer matter, unique opponents do. Anyone who already reached stage N is credited with the opponents below it (they cannot be re-locked). */
    migrate(had) { const d = this.data; if (d.lab && !d.lab.invest) { const ad = d.lab.adapt || {}, n = Object.keys(ad).reduce((t, k) => t + (ad[k] || 0), 0); d.lab.invest = n ? { [Math.max(1, d.stage || 1)]: n } : {}; }      // saves from before genetic development tracking: the levels already bought count toward the CURRENT stage only (levels carry over unchanged, nothing is refunded or charged again)
    if (!d.lineage && (d.stage || 1) >= 3 && !d.mutation) { d.lineage = 'devourer'; d.divergence = 'done'; } if (!had) { d.beaten = []; const ladder = (B.LAB && B.LAB.champ) || []; ladder.forEach(e => { if ((e.id === 'leech' && d.firstFight === 'won') || (e.stage && e.stage < (d.stage || 1))) if (!d.beaten.includes(e.id)) d.beaten.push(e.id); }); } },
    has() { try { const d = JSON.parse(localStorage.getItem(KEY)); return !!(d && typeof d === 'object' && d.stage); } catch (e) { return false; } },
    save() { try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch (e) {} },
    reset() { this.data = fresh(); this.save(); },
    // where "continue" resumes
    next() { return 'lab'; }
  };
})();
