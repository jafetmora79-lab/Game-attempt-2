/* Lightweight data-driven research contracts + the first evolution requirement. Respect the current form: `needs` lists abilities the form must have. */
window.BTK = window.BTK || {};
/* drone orders: judged when an expedition extracts (src/expedition.js settle). kind: cargo (type, n) | clean (extract unhurt with at least n items) | boss (bring up an organ) */
BTK.CONTRACTS = [
  { id: 'protein', name: 'PROTEIN ORDER', text: 'EXTRACT WITH 6 BIOMASS', kind: 'cargo', type: 'biomass', n: 6, bonus: 50, minStage: 1 },
  { id: 'salvage', name: 'SALVAGE ORDER', text: 'EXTRACT WITH 5 SCRAP', kind: 'cargo', type: 'scrap', n: 5, bonus: 60, minStage: 1 },
  { id: 'quiet', name: 'SILENT RUN', text: 'EXTRACT UNHURT WITH 4 ITEMS', kind: 'clean', n: 4, bonus: 90, minStage: 1 },
  { id: 'marrow', name: 'MARROW ORDER', text: 'EXTRACT WITH 4 BONE', kind: 'cargo', type: 'bone', n: 4, bonus: 100, minStage: 1 },
  { id: 'organ', name: 'ORGAN ORDER', text: 'BRING UP A BOSS ORGAN', kind: 'boss', n: 1, bonus: 200, minStage: 2 }
];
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
