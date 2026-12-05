/* Evolutionary lineages (data only). Stages I and II are shared; from Stage III the form is resolved from the lineage (src/lineage.js).
   forms[stage] = id of a form in B.creatures. A lineage is selectable only when `ready` is true (every asset and move of its Stage III exists); the divergence event
   happens only when at least two lineages are ready, otherwise the specimen develops as a Devourer exactly as before. Future stages stay hidden until reached. */
window.BTK = window.BTK || {};
BTK.LINEAGE_ORDER = ['juggernaut', 'devourer', 'nightmare'];
BTK.LINEAGES = {
  juggernaut: { id: 'juggernaut', name: 'JUGGERNAUT', kind: 'DEFENSIVE LINEAGE', motto: 'BUILT TO ENDURE.', col: '#9ab0b8', forms: { 3: 'jug3', 4: 'jug4', 5: 'jug5', 6: 'jug6' }, ready: false, needs: 'STAGE III COMBAT SET',
    strong: ['HIGH HEALTH AND ARMOR', 'HEAVY STRIKES', 'STRONG GUARD PRESSURE'], weak: ['SLOW MOVEMENT', 'LIMITED AIR CONTROL', 'LONG ATTACK RECOVERY'],
    ability: { name: 'CARAPACE GUARD', text: 'A REINFORCED STANCE THAT ABSORBS PRESSURE FOR STAMINA.' }, style: 'WEAR THEM DOWN AND PUNISH HEAVY COMMITMENTS.' },
  devourer: { id: 'devourer', name: 'DEVOURER', kind: 'BALANCED LINEAGE', motto: 'BUILT TO CONSUME.', col: '#f5b53a', forms: { 3: 'stage3', 4: 'stage4', 5: 'stage5', 6: 'stage6' }, ready: true,
    strong: ['BALANCED STATS', 'FEEDING RECOVERY', 'VERSATILE TENTACLES'], weak: ['NO EXTREME STRENGTH', 'MODERATE SPEED'],
    ability: { name: 'RAVENOUS BITE', text: 'A BITE THAT DRAINS HEALTH FROM THE TARGET.' }, style: 'ADAPT TO EVERY OPPONENT AND FEED TO RECOVER.' },
  nightmare: { id: 'nightmare', name: 'NIGHTMARE', kind: 'AGILITY LINEAGE', motto: 'BUILT TO HUNT.', col: '#e0584a', forms: { 3: 'nm3', 4: 'nm4', 5: 'nm5', 6: 'nm6' }, ready: false, needs: 'STAGE III COMBAT SET',
    strong: ['HIGH AGILITY', 'LONG BLADE REACH', 'AERIAL COMBAT'], weak: ['LOW HEALTH', 'NO NATURAL ARMOR', 'HEAVY HITS PUNISH IT'],
    ability: { name: 'PREDATORY DASH', text: 'A FAST CONTROLLED BURST. NOT INVULNERABLE.' }, style: 'STRIKE, EVADE AND NEVER STAND STILL.' }
};
/* Genetic compatibility. Counters live in save.lab.gene and are only ever raised by successful events: every counter is capped per fight (cap) and per lifetime (goal),
   rematches count half, and nothing rewards idle input, damage taken or repeating a trivial action. A lineage's score is the weighted share of its goals reached (0..100). */
BTK.GENE = {
  counters: {                      // cap = most one fight or hunt can add, goal = value at which the signal is full
    block: { cap: 8, goal: 24 }, guardBreak: { cap: 3, goal: 6 }, heavy: { cap: 6, goal: 16 },
    feed: { cap: 2, goal: 12 }, varied: { cap: 4, goal: 12 }, extract: { cap: 1, goal: 3 },
    evade: { cap: 6, goal: 18 }, aerial: { cap: 5, goal: 10 }, punish: { cap: 4, goal: 10 } },
  adapt: { juggernaut: ['carapace', 'regen'], devourer: ['muscle', 'metab'], nightmare: ['reflex'] },     // adaptation levels (0-2 each) add to the lineage score
  weights: {
    juggernaut: { block: 3, guardBreak: 2, heavy: 2, adapt: 2 },
    devourer: { feed: 3, varied: 2, extract: 1, adapt: 2 },
    nightmare: { evade: 3, aerial: 2, punish: 2, adapt: 2 } },
  minFights: 2,                    // fewer recorded fights or hunts than this: the three paths are shown neutrally
  margin: 8, floor: 20             // a lineage is recommended only if it leads by this many points and reaches this score
};
