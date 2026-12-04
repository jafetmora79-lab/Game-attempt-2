/* Terminal messages: plain data, unlocked by real campaign milestones (see src/msgs.js). No dialogue engine, no voices, no characters on screen.
   kind: DIAGNOSTIC / RESEARCH / EVOLUTION / INVITATION / RESULT / LABORATORY. `when(d, L)` is evaluated against the live save.
   To add a future event: append an entry here. Nothing else needs to change. */
(function () {
  const B = window.BTK;
  B.MESSAGES = [
    { id: 'diag007', kind: 'DIAGNOSTIC', title: 'SPECIMEN 007 REPORT', col: '#9affc4', when: () => true,
      text: 'SPECIMEN 007. Commercial viability: rejected. Biological stability: unconfirmed. Disposal status: pending. Recorded cell activity does not match the original failure report.' },
    { id: 'firstHunt', kind: 'RESEARCH', title: 'FIELD SAMPLES ANALYSED', col: '#f5b53a', when: d => (d.extractions || 0) >= 1,
      text: 'Material from the Feeding Grounds is compatible with the specimen. Biomass feeds growth. Muscle, bone and neural tissue shape what it can become.' },
    { id: 'lab2', kind: 'LABORATORY', title: 'UPGRADE REQUIREMENTS MET', col: '#f5b53a', when: (d, L) => { const n = B.LAB.levels[L.level() + 1]; return !!n && L.afford(n.cost) && (d.extractions || 0) >= 1; },
      text: 'Funds and materials on hand satisfy the next laboratory upgrade. Open the upgrades station to install it.' },
    { id: 'evo2', kind: 'EVOLUTION', title: 'GENETIC ANALYSIS COMPLETE', col: '#ff9a5a', when: (d, L) => L.stage() >= 2,
      text: 'GENETIC ANALYSIS COMPLETE. Unprecedented adaptive growth detected. Specimen 007 has exceeded its projected biological limitations.' },
    { id: 'invitePit', kind: 'INVITATION', title: 'CHAMPIONSHIP INVITATION', col: '#ff6a5a', when: (d, L) => { const e = B.LAB.champ[0]; return L.canEnter(e) && !L.beaten(e.id); },
      text: 'Your specimen has been registered for preliminary biological combat. Independent breeders are eligible to compete in The Pit. Win your debut match and prove your specimen belongs in the arena.' },
    { id: 'winDebut', kind: 'RESULT', title: 'DEBUT MATCH RECORDED', col: '#9affc4', when: (d, L) => L.beaten(B.LAB.champ[0].id),
      text: 'Debut match won. The registry now lists Specimen 007 as an active independent entry. Prize money has been credited to your account.' }
  ];
})();
