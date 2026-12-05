/* Lightweight data-driven research contracts + the first evolution requirement. Respect the current form: `needs` lists abilities the form must have. */
window.BTK = window.BTK || {};
BTK.CONTRACTS = [
  { id: 'popctl', name: 'POPULATION CONTROL', text: 'DEFEAT 8 CRAWLERS', kind: 'kill', type: 'crawler', n: 8, bonus: 50, minStage: 1 },
  { id: 'armor', name: 'ARMOR RESEARCH', text: 'DEFEAT 3 SHELLBACKS', kind: 'kill', type: 'shellback', n: 3, bonus: 90, minStage: 1 },
  { id: 'defense', name: 'DEFENSIVE RESEARCH', text: 'BLOCK 5 ATTACKS', kind: 'block', n: 5, bonus: 80, minStage: 2, needs: ['block'] },
  { id: 'predator', name: 'PREDATOR TRIAL', text: 'DEFEAT 4 SKITTERS', kind: 'kill', type: 'skitter', n: 4, bonus: 140, minStage: 1 },
  { id: 'breach', name: 'CONTAINMENT BREACH', text: 'SURVIVE 90 SECONDS', kind: 'survive', n: 90, bonus: 70, minStage: 1 }
];
// what a form can do (Stage I cannot block or use high/low strikes)
BTK.FORM_ABILITIES = { 1: [], 2: ['block', 'high', 'low', 'jump'], 3: ['block', 'high', 'low', 'jump'], 4: ['block', 'high', 'low', 'jump'], 5: ['block', 'high', 'low', 'jump'] };
/** the next contract to offer: first not-yet-completed contract this form can actually perform */
BTK.nextContract = (stage, done) => BTK.CONTRACTS.find(c => !(done || []).includes(c.id) && c.minStage <= stage && (c.needs || []).every(a => (BTK.FORM_ABILITIES[stage] || []).includes(a))) || null;
// Stage I -> II costs harvested materials (the rest of what you carry is surplus to sell)
BTK.EVO_REQ = { 1: { biomass: 7, bone: 2 } };
