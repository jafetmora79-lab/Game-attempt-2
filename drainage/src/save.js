/* Minimal progression save: stage, biomass and money are separate; the structure is ready for a lab/shop later. */
(function () {
  const B = window.BTK, KEY = 'btk.save.v1';
  const fresh = () => ({ stage: 1, biomass: 0, money: 0, trained: false, evolved: false, firstFight: 'pending', beaten: [], wins: 0, losses: 0, unlocked: { stages: [1] }, items: [], upgrades: [], inv: {}, hunts: 0, contractsDone: [], extractions: 0, contract: null, claim: [], lab: { level: 1, growth: 0, hp: 1, adapt: {}, prog: {}, seenEvo: {}, spent: 0 } });
  B.Save = {
    data: fresh(),
    load() { try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && d.stage) { this.data = Object.assign(fresh(), d); this.data.lab = Object.assign(fresh().lab, d.lab || {}); this.migrate(Array.isArray(d.beaten)); return true; } } catch (e) {} return false; },
    /** save v1 -> campaign progression: rematch counts no longer matter, unique opponents do. Anyone who already reached stage N is credited with the opponents below it (they cannot be re-locked). */
    migrate(had) { const d = this.data; if (!had) { d.beaten = []; const ladder = (B.LAB && B.LAB.champ) || []; ladder.forEach(e => { if ((e.id === 'leech' && d.firstFight === 'won') || (e.stage && e.stage < (d.stage || 1))) if (!d.beaten.includes(e.id)) d.beaten.push(e.id); }); } },
    has() { try { const d = JSON.parse(localStorage.getItem(KEY)); return !!(d && typeof d === 'object' && d.stage); } catch (e) { return false; } },
    save() { try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch (e) {} },
    reset() { this.data = fresh(); this.save(); },
    // where "continue" resumes
    next() { return 'lab'; }
  };
})();
