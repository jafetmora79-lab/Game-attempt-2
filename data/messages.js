/* Terminal mail: plain data, unlocked by real campaign milestones (see src/msgs.js), shown by src/mailui.js.
   from: a key of BTK.SENDERS (name, address, signature). title = the subject. text = the body ('\n' starts a new line).
   `cine` = the short form the opening shows on screen (data/cine_intro.js). `when(d, L)` is evaluated against the live save. go = [station, tab, button label] gives the mail a button that takes the player there.
   To add a future event: append an entry here. Nothing else needs to change. */
(function () {
  const B = window.BTK, cleared = (d, n) => !!(((d.expedition || {}).cleared || {})[n]);
  B.MAILBOX = 'you@backroom.lab';
  B.SENDERS = {
    voss: { name: 'DR. AUGUSTIN VOSS', short: 'DR. VOSS', email: 'a.voss@vossbiotech.corp', role: 'Research Director, Voss Biotech', sig: ['A. Voss, Research Director', 'VOSS BIOTECH. Nothing left to chance.'] },
    mara: { name: 'MARA', short: 'MARA', email: 'mara@thepit.reg', role: 'Arena Promoter', sig: ['Mara, arena promoter at The Pit', 'We split the winnings. Not negotiable.'] },
    pit: { name: 'PIT REGISTRY', short: 'PIT REGISTRY', email: 'entries@thepit.reg', sig: ['THE PIT, OFFICE OF ENTRIES', 'Automated notice. Replies are not read.'] },
    lab: { name: 'LAB SYSTEM', short: 'LAB SYSTEM', email: 'system@backroom.lab', sig: ['Automated report from your own equipment.'] },
    drone: { name: 'SALVAGE DRONE', short: 'DRONE', email: 'drone@backroom.lab', sig: ['Field uplink. Recovered below ground.'] }
  };
  B.MESSAGES = [
    // the four that open the campaign, oldest first: why you are broke, where to look, what you have, what it has to do next
    { id: 'termination', from: 'voss', kind: 'NOTICE', title: 'PROGRAM 007 - TERMINATED', col: '#ff8a6a', early: true, when: () => true, cine: ['After reviewing your results, we are withdrawing all financial support. Your research is no longer commercially viable.'],
      text: 'After reviewing your results, we are withdrawing all financial support.\nYour research is no longer commercially viable.' },
    { id: 'maraTip', from: 'mara', kind: 'LEAD', title: 'ONE LAST CHANCE', col: '#f5b53a', early: true, when: () => true,
      cine: ['There\'s an unusual organism beneath the old excavation site. Nobody\'s claimed it yet. Turn it into something that can fight, and I\'ll get you into the arena. We split the winnings.'],
      text: 'There\'s an unusual organism beneath the old excavation site. Nobody\'s claimed it yet.\nTurn it into something that can fight, and I\'ll get you into the arena. We split the winnings.' },
    { id: 'diag007', from: 'lab', kind: 'DIAGNOSTIC', title: 'SPECIMEN 007 REPORT', col: '#9affc4', when: () => true,
      text: 'Commercial viability: rejected.\nBiological stability: unconfirmed.\nDisposal status: pending.\nForeign tissue detected, and the specimen is not rejecting it. Cell activity no longer matches the failure report.' },
    { id: 'maraHello', from: 'mara', kind: 'OFFER', title: 'WELCOME TO THE PIT', col: '#f5b53a', early: true, when: () => true,
      cine: ['I\'ve secured you a spot in the preliminary fights. Get your creature to its second evolutionary stage, and we can start making money. Don\'t disappoint me, Doc.'],
      text: 'I\'ve secured you a spot in the preliminary fights.\nGet your creature to its second evolutionary stage, and we can start making money.\nDon\'t disappoint me, Doc.' },
    { id: 'firstHunt', from: 'drone', kind: 'FIELD', title: 'CARGO ANALYSED', col: '#f5b53a', when: d => (d.extractions || 0) >= 1,
      text: 'The material I brought back is compatible with the specimen.\nBiomass feeds growth. Muscle, bone and neural tissue shape what it can become.', go: ['chamber', 'feed', 'FEED IT'] },
    { id: 'lab2', from: 'lab', kind: 'LABORATORY', title: 'UPGRADE REQUIREMENTS MET', col: '#f5b53a', when: (d, L) => { const n = B.LAB.levels[L.level() + 1]; return !!n && L.afford(n.cost) && (d.extractions || 0) >= 1; },
      text: 'Funds and materials on hand cover the next laboratory upgrade.\nBetter equipment supports bigger forms and stronger adaptations. Open the upgrades station to install it.', go: ['lab', null, 'UPGRADES'] },
    { id: 'evo2', from: 'lab', kind: 'EVOLUTION', title: 'GENETIC ANALYSIS COMPLETE', col: '#ff9a5a', when: (d, L) => L.stage() >= 2,
      text: 'GENETIC ANALYSIS COMPLETE.\nUnprecedented adaptive growth detected. Specimen 007 has exceeded its projected biological limitations.' },
    { id: 'evo4combat', from: 'lab', kind: 'EVOLUTION', title: 'NEW COMBAT CAPABILITY', col: '#9cd0ff', when: (d, L) => L.stage() >= 4,
      text: 'COMBAT ANALYSIS: LAUNCHER ONLINE.\nA clean opening HIGH attack throws a grounded opponent into the air. Follow with JUMP + ATTACK before it lands.\nOnce per combo. The follow-up counts toward the combo limit.' },
    { id: 'adapt2combat', from: 'lab', kind: 'GENETICS', title: 'LEVEL 2 ADAPTATIONS IN COMBAT', col: '#9affc4', when: (d, L) => Object.keys((d.lab && d.lab.adapt) || {}).some(k => d.lab.adapt[k] >= 2),
      text: 'LEVEL 2 ADAPTATIONS CHANGE HOW IT FIGHTS.\nVITALITY: wake sooner after a launch. STRENGTH: opening HIGH staggers longer.\nARMOR: one heavy hit is braced. AGILITY: cheaper bio cancel. ENDURANCE: cheaper chained moves. METABOLISM: HIGH adds toxin.\nHover an adaptation in the analyzer for details.', go: ['analyzer', null, 'ANALYZER'] },
    { id: 'geneInvest', from: 'mara', kind: 'ADVICE', title: 'ON DIRECTING GROWTH', col: '#9affc4', when: (d) => (d.extractions || 0) >= 1,
      text: 'You cannot dictate what it becomes. You can lean on it.\nStrengthen the traits you think will keep it alive, at the genetic analyzer. Its biology does the rest.', go: ['analyzer', null, 'ANALYZER'] },
    { id: 'geneStable', from: 'mara', kind: 'WARNING', title: 'BEFORE THE NEXT MUTATION', col: '#ff9a5a', when: (d, L) => L.stage() === 2 && (d.beaten || []).includes('leech'),
      text: 'The next mutation fixes its line for good. It cannot be undone, and nobody knows the result until it happens.\nWhat you invest now steers it. Spend with care.', go: ['analyzer', null, 'ANALYZER'] },
    { id: 'invitePit', from: 'pit', kind: 'INVITATION', title: 'CHAMPIONSHIP INVITATION', col: '#ff6a5a', when: (d, L) => { const e = B.LAB.champ[0]; return L.canEnter(e) && !L.beaten(e.id); },
      text: 'Your specimen has been registered for preliminary biological combat.\nIndependent breeders are eligible to compete in The Pit. Each victory pays a purse and opens the next fight. Win your debut.', go: ['terminal', 'champ', 'THE PIT'] },
    { id: 'winDebut', from: 'mara', kind: 'RESULT', title: 'I HAD MONEY ON THE WORM', col: '#9affc4', when: (d, L) => L.beaten(B.LAB.champ[0].id),
      text: 'Well. That is embarrassing. I had money on the worm.\nThe purse is yours; my share is already counted. Put it into the lab, because the next one is worse.' },
    { id: 'spitterWin', from: 'mara', kind: 'RESULT', title: 'CONTENDER STATUS', col: '#9affc4', when: (d, L) => L.beaten('spitter'),
      text: 'Two wins. The registry has stopped calling it a stray.\nThe Spitter is down and 007 is listed as a contender. People are asking who you are. I am not telling them.' },
    { id: 'vossData', from: 'voss', kind: 'DEMAND', title: 'YOUR MUTATION RECORDS', col: '#ff8a6a', when: d => !!d.lineage && (d.stage || 1) >= 3,
      text: 'That specimen should not be capable of this level of development.\nSend me your mutation records. They were made with my money.\n\n[Reply sent: The records stay in this laboratory.]' },
    { id: 'butcherWin', from: 'lab', kind: 'WARNING', title: 'CONTAINMENT NEAR ITS LIMIT', col: '#f5b53a', when: (d, L) => L.beaten('butcher') && L.level() < 3,
      text: 'CONTAINMENT CAPACITY APPROACHING LIMIT.\nFurther development requires an upgraded containment facility. The prize money for the Butcher has been credited.', go: ['lab', null, 'UPGRADES'] },
    { id: 'vesperWin', from: 'voss', kind: 'PERSONAL', title: 'UNNATURAL SELECTION', col: '#ff8a6a', when: (d, L) => L.beaten('vesper'),
      text: 'You beat Vesper. Yes, she was mine: built, not grown.\nAdaptation is unpredictable. A champion cannot be left to chance.\n\n[Reply sent: That is why yours never learned to adapt.]' },
    // files the drone pulls out of a level: each arrives once that level's boss is down, so they never reveal places the player cannot reach
    { id: 'logCold', from: 'drone', kind: 'FILE', title: 'RECOVERED: FREEZER LOG', col: '#9ad8ff', when: d => cleared(d, 1),
      text: 'Freezer 9, week 40. The rejects were meant to be dead. Reduced metabolism kept them alive in the ice.\nThe board has been told they were destroyed.' },
    { id: 'logHatch', from: 'drone', kind: 'FILE', title: 'RECOVERED: HATCHERY NOTE', col: '#d0a0ff', when: d => cleared(d, 2),
      text: 'She lays without being fed and without a mate. Director Voss wants the process, not the animal.\nSeal the wing. Do not seal it with anyone you like inside.' },
    { id: 'logVault', from: 'drone', kind: 'FILE', title: 'RECOVERED: VAULT MEMO', col: '#ff8a6a', when: d => cleared(d, 3),
      text: 'Project 007 was not a failure. It was the only one that kept changing.\nTerminate the program on paper. Let the researcher keep it. We will collect what it becomes.' }
  ];
})();
