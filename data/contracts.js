/* Lightweight data-driven research contracts + the first evolution requirement. Respect the current form: `needs` lists abilities the form must have. */
window.BTK = window.BTK || {};
/* drone orders: the terminal shows a BOARD of five from this pool (src/lab.js refreshBoard), judged when an expedition extracts (src/expedition.js judge).
   kind: cargo (type, n) | clean (no hits, n items) | cull (n biomass cut from creatures) | swift (n items within `secs`) | deep (extract from floor n with `items`) | boss (bring up something cut off a boss) | bosstime (kill the boss of `level` within `secs`).
   GATES: minStage / maxStage retire cheap orders as the specimen grows, `level` needs that sector open to the drone, `saw` needs the bone saw. Pay is per run (one order at a time) and stays low before Stage IV. */
BTK.CONTRACTS = [
  // early (Stages I-II): $50-110
  { id: 'protein', name: 'PROTEIN ORDER', text: 'EXTRACT WITH 6 BIOMASS', kind: 'cargo', type: 'biomass', n: 6, bonus: 50, minStage: 1, maxStage: 2 },
  { id: 'salvage', name: 'SALVAGE ORDER', text: 'EXTRACT WITH 5 SCRAP', kind: 'cargo', type: 'scrap', n: 5, bonus: 60, minStage: 1, maxStage: 2 },
  { id: 'quiet', name: 'SILENT RUN', text: 'UNHURT RUN WITH 4 ITEMS', kind: 'clean', n: 4, bonus: 80, minStage: 1, maxStage: 2 },
  { id: 'marrow', name: 'MARROW ORDER', text: 'EXTRACT WITH 4 BONE', kind: 'cargo', type: 'bone', n: 4, bonus: 70, minStage: 1, maxStage: 2 },
  { id: 'cull', name: 'LIVE SAMPLES', text: '2 BIOMASS FROM CREATURES', kind: 'cull', n: 2, bonus: 70, minStage: 1, maxStage: 2 },
  { id: 'swift', name: 'QUICK TURNAROUND', text: '6 ITEMS OUT IN 2 MINUTES', kind: 'swift', n: 6, secs: 120, bonus: 75, minStage: 1, maxStage: 2 },
  { id: 'organ', name: 'BOSS ORDER', text: 'CUT A PIECE OFF A BOSS', kind: 'boss', n: 1, bonus: 110, minStage: 2, maxStage: 2, saw: true },
  // middle (Stage III): $90-160
  { id: 'bulk', name: 'BULK PROTEIN', text: 'EXTRACT WITH 12 BIOMASS', kind: 'cargo', type: 'biomass', n: 12, bonus: 90, minStage: 3, maxStage: 3 },
  { id: 'tissue', name: 'MUSCLE ORDER', text: 'EXTRACT WITH 4 MUSCLE', kind: 'cargo', type: 'muscle', n: 4, bonus: 110, minStage: 3, maxStage: 3 },
  { id: 'scrapyard', name: 'SCRAPYARD ORDER', text: 'EXTRACT WITH 10 SCRAP', kind: 'cargo', type: 'scrap', n: 10, bonus: 100, minStage: 3, maxStage: 3 },
  { id: 'cull2', name: 'PEST CONTROL', text: '4 BIOMASS FROM CREATURES', kind: 'cull', n: 4, bonus: 120, minStage: 3, maxStage: 3 },
  { id: 'ghost', name: 'GHOST RUN', text: 'UNHURT RUN WITH 8 ITEMS', kind: 'clean', n: 8, bonus: 140, minStage: 3, maxStage: 3 },
  { id: 'deeper', name: 'DEEP SURVEY', text: '8 ITEMS FROM FLOOR 2', kind: 'deep', n: 2, items: 8, bonus: 130, minStage: 3, maxStage: 3 },
  { id: 'frostclock', name: 'FROSTBACK TRIAL', text: 'KILL FROSTBACK IN 50 SEC', kind: 'bosstime', level: 1, secs: 50, bonus: 160, minStage: 3, maxStage: 4, saw: true },
  // late (Stage IV on): $150-260
  { id: 'ossuary', name: 'OSSUARY ORDER', text: 'EXTRACT WITH 10 BONE', kind: 'cargo', type: 'bone', n: 10, bonus: 150, minStage: 4 },
  { id: 'neuro', name: 'NEURAL ORDER', text: 'EXTRACT WITH 5 NEURAL', kind: 'cargo', type: 'genetic', n: 5, bonus: 180, minStage: 4, level: 2 },
  { id: 'cull3', name: 'EXTERMINATION', text: '6 BIOMASS FROM CREATURES', kind: 'cull', n: 6, bonus: 160, minStage: 4 },
  { id: 'phantom', name: 'PHANTOM RUN', text: 'UNHURT RUN WITH 12 ITEMS', kind: 'clean', n: 12, bonus: 200, minStage: 4 },
  { id: 'abyss', name: 'ABYSS SURVEY', text: '10 ITEMS FROM FLOOR 3', kind: 'deep', n: 3, items: 10, bonus: 210, minStage: 4 },
  { id: 'express', name: 'EXPRESS HAUL', text: '14 ITEMS OUT IN 3 MINUTES', kind: 'swift', n: 14, secs: 180, bonus: 170, minStage: 4 },
  { id: 'broodclock', name: 'BROOD MOTHER TRIAL', text: 'KILL BROOD MOTHER IN 60 S', kind: 'bosstime', level: 2, secs: 60, bonus: 220, minStage: 4, saw: true },
  { id: 'vault', name: 'VAULT ORDER', text: 'EXTRACT 2 RARE SAMPLES', kind: 'cargo', type: 'sample', n: 2, bonus: 240, minStage: 4, level: 3 },
  { id: 'wardenclock', name: 'WARDEN TRIAL', text: 'KILL THE WARDEN IN 70 SEC', kind: 'bosstime', level: 3, secs: 70, bonus: 260, minStage: 4, level: 3, saw: true }
];
BTK.BOARD_SIZE = 5;
// the old side-scrolling hunt's orders (the hunt is no longer reachable from the game; the dev room and its tests still use them)
BTK.HUNT_CONTRACTS = [
  { id: 'popctl', name: 'POPULATION CONTROL', text: 'DEFEAT 8 CRAWLERS', kind: 'kill', type: 'crawler', n: 8, bonus: 50, minStage: 1 },
  { id: 'armor', name: 'ARMOR RESEARCH', text: 'DEFEAT 3 SHELLBACKS', kind: 'kill', type: 'shellback', n: 3, bonus: 90, minStage: 1 },
  { id: 'defense', name: 'DEFENSIVE RESEARCH', text: 'BLOCK 5 ATTACKS', kind: 'block', n: 5, bonus: 80, minStage: 2, needs: ['block'] },
  { id: 'predator', name: 'PREDATOR TRIAL', text: 'DEFEAT 4 SKITTERS', kind: 'kill', type: 'skitter', n: 4, bonus: 140, minStage: 1 },
  { id: 'breach', name: 'CONTAINMENT BREACH', text: 'SURVIVE 90 SECONDS', kind: 'survive', n: 90, bonus: 70, minStage: 1 }
];
// what a form can do (Stage I cannot block or use high/low strikes)
BTK.FORM_ABILITIES = { 1: [], 2: ['block', 'high', 'low', 'jump'], 3: ['block', 'high', 'low', 'jump'], 4: ['block', 'high', 'low', 'jump'], 5: ['block', 'high', 'low', 'jump'] };
/** the next contract to offer: first not-yet-completed contract this form can actually perform */
BTK.nextContract = (stage, done) => BTK.HUNT_CONTRACTS.find(c => !(done || []).includes(c.id) && c.minStage <= stage && (c.needs || []).every(a => (BTK.FORM_ABILITIES[stage] || []).includes(a))) || null;
// Stage I -> II costs harvested materials (the rest of what you carry is surplus to sell)
BTK.EVO_REQ = { 1: { biomass: 7, bone: 2 } };
