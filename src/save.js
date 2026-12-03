/* Minimal progression save: stage, biomass and money are separate; the structure is ready for a lab/shop later. */
(function () {
  const B = window.BTK, KEY = 'btk.save.v1';
  const fresh = () => ({ stage: 1, biomass: 0, money: 0, trained: false, evolved: false, firstFight: 'pending', wins: 0, losses: 0, unlocked: { stages: [1] }, items: [], upgrades: [], inv: {}, hunts: 0, contractsDone: [], extractions: 0 });
  B.Save = {
    data: fresh(),
    load() { try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && d.stage) { this.data = Object.assign(fresh(), d); return true; } } catch (e) {} return false; },
    has() { try { return !!JSON.parse(localStorage.getItem(KEY)); } catch (e) { return false; } },
    save() { try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch (e) {} },
    reset() { this.data = fresh(); this.save(); },
    // where "continue" resumes
    next() { const d = this.data; return d.stage === 1 ? 'hunt' : d.firstFight !== 'won' ? 'fight' : 'hunt'; }
  };
})();
