/* Evolutionary lineages (data only). Stages I and II are shared; from Stage III the form is resolved from the lineage (src/lineage.js).
   forms[stage] = id of a form in B.creatures. A lineage is selectable only when `ready` is true (every asset and move of its Stage III exists); the divergence event
   happens only when at least two lineages are ready, otherwise the specimen develops as a Devourer exactly as before. Future stages stay hidden until reached. */
window.BTK = window.BTK || {};
BTK.LINEAGE_ORDER = ['juggernaut', 'devourer', 'nightmare'];
BTK.LINEAGES = {
  juggernaut: { id: 'juggernaut', name: 'JUGGERNAUT', kind: 'DEFENSIVE LINEAGE', motto: 'BUILT TO ENDURE.', col: '#9ab0b8', forms: { 3: 'jug3', 4: 'jug4', 5: 'jug5', 6: 'jug6' }, ready: true,
    strong: ['HIGH HEALTH AND ARMOR', 'HEAVY STRIKES', 'STRONG GUARD PRESSURE'], weak: ['SLOW MOVEMENT', 'LIMITED AIR CONTROL', 'LONG ATTACK RECOVERY'],
    ability: { name: 'CARAPACE GUARD', text: 'A REINFORCED STANCE THAT ABSORBS PRESSURE FOR STAMINA.' }, style: 'WEAR THEM DOWN AND PUNISH HEAVY COMMITMENTS.' },
  devourer: { id: 'devourer', name: 'DEVOURER', kind: 'BALANCED LINEAGE', motto: 'BUILT TO CONSUME.', col: '#f5b53a', forms: { 3: 'stage3', 4: 'stage4', 5: 'stage5', 6: 'stage6' }, ready: true,
    strong: ['BALANCED STATS', 'FEEDING RECOVERY', 'VERSATILE TENTACLES'], weak: ['NO EXTREME STRENGTH', 'MODERATE SPEED'],
    ability: { name: 'RAVENOUS BITE', text: 'A BITE THAT DRAINS HEALTH FROM THE TARGET.' }, style: 'ADAPT TO EVERY OPPONENT AND FEED TO RECOVER.' },
  nightmare: { id: 'nightmare', name: 'NIGHTMARE', kind: 'AGILITY LINEAGE', motto: 'BUILT TO HUNT.', col: '#e0584a', forms: { 3: 'nm3', 4: 'nm4', 5: 'nm5', 6: 'nm6' }, ready: true,
    strong: ['HIGH AGILITY', 'LONG BLADE REACH', 'AERIAL COMBAT'], weak: ['LOW HEALTH', 'NO NATURAL ARMOR', 'HEAVY HITS PUNISH IT'],
    ability: { name: 'PREDATORY DASH', text: 'A FAST CONTROLLED BURST. NOT INVULNERABLE.' }, style: 'STRIKE, EVADE AND NEVER STAND STILL.' }
};
/* Hidden genetic compatibility. The lineage is decided ONLY by the permanent attribute levels the player bought (normalised: level / level cap, so caps and prices cannot tilt it): weights[lineage][attribute id].
   Ids: regen = VITALITY, muscle = STRENGTH, carapace = ARMOR, reflex = AGILITY, tendril = ENDURANCE, metab = METABOLISM. Devourer also earns `balance` x (mean investment x how even it is).
   Tie rule: scores within `tie` of the best go to the first of `order` (Devourer, Juggernaut, Nightmare), so identical and evenly balanced investments always give Devourer. Base stats, temporary effects, growth and combat telemetry are never read.
   notes = the laboratory's vague remarks (never a lineage, form or number). */
BTK.GENE = {
  weights: {
    juggernaut: { carapace: 3, regen: 3, tendril: 1.5 },
    devourer: { muscle: 3, metab: 3 },
    nightmare: { reflex: 3, tendril: 1.5, muscle: 0.75 } },
  balance: 2, tie: 0.015, order: ['devourer', 'juggernaut', 'nightmare'],
  notes: {
    carapace: 'Accelerated skeletal mineralization detected.', regen: 'Cellular regeneration is outpacing tissue damage.', muscle: 'Muscular tissue density is increasing.',
    reflex: 'Unusual neural response activity detected.', tendril: 'Respiratory and stamina reserves exceed projections.', metab: 'Metabolic efficiency has exceeded previous projections.',
    balanced: 'Development is proceeding evenly across all tissue systems.' }
};
