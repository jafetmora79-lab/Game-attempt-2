/* Terminal messages: plain data, unlocked by real campaign milestones (see src/msgs.js). No dialogue engine, no voices, no characters on screen.
   kind: DIAGNOSTIC / RESEARCH / EVOLUTION / INVITATION / RESULT / LABORATORY. `when(d, L)` is evaluated against the live save.
   To add a future event: append an entry here. Nothing else needs to change. */
(function () {
  const B = window.BTK, sectorOpen = id => { const x = (B.SECTORS || []).find(s => s.id === id); return !!(x && x.open); };
  B.MESSAGES = [
    { id: 'diag007', kind: 'DIAGNOSTIC', title: 'SPECIMEN 007 REPORT', col: '#9affc4', when: () => true,
      text: 'SPECIMEN 007. Commercial viability: rejected. Biological stability: unconfirmed. Disposal status: pending. Recorded cell activity does not match the original failure report.' },
    { id: 'firstHunt', kind: 'RESEARCH', title: 'FIELD SAMPLES ANALYSED', col: '#f5b53a', when: d => (d.extractions || 0) >= 1,
      text: 'Material from the Feeding Grounds is compatible with the specimen. Biomass feeds growth. Muscle, bone and neural tissue shape what it can become.' },
    { id: 'lab2', kind: 'LABORATORY', title: 'UPGRADE REQUIREMENTS MET', col: '#f5b53a', when: (d, L) => { const n = B.LAB.levels[L.level() + 1]; return !!n && L.afford(n.cost) && (d.extractions || 0) >= 1; },
      text: 'Funds and materials on hand satisfy the next laboratory upgrade. Open the upgrades station to install it.' },
    { id: 'evo2', kind: 'EVOLUTION', title: 'GENETIC ANALYSIS COMPLETE', col: '#ff9a5a', when: (d, L) => L.stage() >= 2,
      text: 'GENETIC ANALYSIS COMPLETE. Unprecedented adaptive growth detected. Specimen 007 has exceeded its projected biological limitations.' },
    { id: 'geneInvest', kind: 'RESEARCH', title: 'ON DIRECTING GROWTH', col: '#9affc4', when: (d) => (d.extractions || 0) >= 1,
      text: 'We cannot dictate exactly what it becomes. But we can influence its development. Strengthen the traits you believe will help it survive at the genetic analyzer. Its biology will take care of the rest.' },
    { id: 'geneStable', kind: 'EVOLUTION', title: 'BEFORE THE NEXT MUTATION', col: '#ff9a5a', when: (d, L) => L.stage() === 2 && (d.beaten || []).includes('leech'),
      text: 'Permanent genetic investment steers future mutations. The next one will stabilize its line for good: it cannot be undone, and we will not know the outcome until it happens. Invest with care.' },
    { id: 'invitePit', kind: 'INVITATION', title: 'CHAMPIONSHIP INVITATION', col: '#ff6a5a', when: (d, L) => { const e = B.LAB.champ[0]; return L.canEnter(e) && !L.beaten(e.id); },
      text: 'Your specimen has been registered for preliminary biological combat. Independent breeders are eligible to compete in The Pit. Win your debut match and prove your specimen belongs in the arena.' },
    { id: 'winDebut', kind: 'RESULT', title: 'DEBUT MATCH RECORDED', col: '#9affc4', when: (d, L) => L.beaten(B.LAB.champ[0].id),
      text: 'MARA: "Well. That\'s embarrassing. I had money on the worm." Debut match recorded. Specimen 007 is now an active independent entry. Prize money has been credited to your account.' },
    { id: 'spitterWin', kind: 'RESULT', title: 'CONTENDER STATUS', col: '#9affc4', when: (d, L) => L.beaten('spitter'),
      text: 'MARA: "Two wins. The registry has stopped calling it a stray." The Spitter is down. Specimen 007 is now listed as a contender.' },
    { id: 'vossData', kind: 'RESEARCH', title: 'REQUEST FROM DR. VOSS', col: '#ff8a6a', when: d => !!d.lineage && (d.stage || 1) >= 3,
      text: 'VOSS: "That specimen should not be capable of this level of development. Send me your mutation records." Your reply is already written: the records stay in this laboratory.' },
    { id: 'butcherWin', kind: 'LABORATORY', title: 'CONTAINMENT CAPACITY APPROACHING LIMIT', col: '#f5b53a', when: (d, L) => L.beaten('butcher') && L.level() < 3,
      text: 'CONTAINMENT CAPACITY APPROACHING LIMIT. Further biological development requires an upgraded containment facility. The Butcher\'s prize money has been credited.' },
    { id: 'vesperWin', kind: 'RESULT', title: 'UNNATURAL SELECTION', col: '#ff8a6a', when: (d, L) => L.beaten('vesper'),
      text: 'Sister Vesper was built, not grown. Championship records trace her forced mutation to Dr. Voss. VOSS: "Adaptation is unpredictable. A champion cannot be left to chance." YOU: "That\'s why yours never learned to adapt."' },
    // optional research logs: each appears only once its sector is open, so they never reveal places the player cannot reach
    { id: 'logFeeding', kind: 'RESEARCH', title: 'FEEDING GROUNDS - CONTAINMENT REPORT', col: '#f5b53a', when: () => sectorOpen('S01'),
      text: 'Discarded organisms continue to survive beyond their projected biological lifespan. Recovery operations have been suspended.' },
    { id: 'logDrain', kind: 'RESEARCH', title: 'DRAINAGE WORKS - INCIDENT REPORT', col: '#f5b53a', when: () => sectorOpen('S02'),
      text: 'Biological contamination has spread through the wastewater processing system. Personnel access is restricted.' },
    { id: 'logCold', kind: 'RESEARCH', title: 'COLD STORAGE - RESEARCH RECORD', col: '#f5b53a', when: () => sectorOpen('S03'),
      text: 'Reduced metabolic activity has allowed several unstable specimens to survive long-term preservation.' },
    { id: 'logInfest', kind: 'RESEARCH', title: 'INFESTATION - SECURITY REPORT', col: '#f5b53a', when: () => sectorOpen('S04'),
      text: 'Containment failure confirmed. The remaining organisms have established an uncontrolled biological population.' }
  ];
})();
