/* AI personalities (data only). Every number is a weight the utility AI reads in src/ai.js; nothing here changes a creature's stats, damage or resources, so a profile can
   never give an opponent an unfair advantage - it only changes WHICH legal action the opponent prefers. Difficulty (B.DIFFICULTY) decides how well it executes them.
     w        action weights (approach hold retreat reg high low antiair aerial special1 special2 recover bait punish evade)
     range    preferred spacing as a share of the regular attack's reach        aggression  added to the difficulty aggression
     learn    how strongly it adapts to the player's habits (0 none .. 1 a lot)  woundedAggro  extra aggression as its own health runs out (a choice, not a stat bonus)
     engage   {on:[min,max] ticks, off:[min,max], burst} short engagements: it fights in bursts, then disengages
     enabled  false = design requirements only: the fight does not exist yet and must not be enabled until the monster is built (no placeholder fights) */
window.BTK = window.BTK || {};
BTK.AI_ALIAS = { leechFirst: 'leech', butcher: 'butcher', spitter: 'spitter' };
BTK.AI_PROFILES = Object.assign(BTK.AI_PROFILES || {}, {
  leech: { name: 'THE LEECH', enabled: true, tag: 'opportunistic, hit and run', aggression: 0.25, learn: 0.2, retreatHp: 0.15, range: 0.9, woundedAggro: 0,
    engage: { on: [110, 170], off: [30, 60], burst: 3 },
    w: { approach: 1.2, hold: 0.6, retreat: 0.5, reg: 1.2, high: 0.7, low: 0.8, antiair: 0.7, aerial: 0.7, special1: 1.3, special2: 0, recover: 0.6, bait: 0.9, punish: 1.0, evade: 0.8 },
    teaches: 'Its attacks come in short bursts from a steady distance: block the poke, step in after the lunge, and it gives the opening back when it disengages.' },
  butcher: { name: 'THE BUTCHER', enabled: true, tag: 'heavy pressure, commits to every swing', aggression: 0, learn: 0.45, retreatHp: 0.05, range: 0.8, woundedAggro: 0.3, patience: 0.7,
    w: { approach: 1.25, hold: 0.5, retreat: 0.15, reg: 0.8, high: 1.0, low: 1.1, antiair: 1.4, aerial: 0.1, special1: 1.1, special2: 0, recover: 0.5, bait: 0.15, punish: 1.0, evade: 0.35 },
    teaches: 'Every swing is slow and leaves a long recovery. Jumping into him is punished with the overhead; stay out of the sweep and hit him while he recovers.' },
  spitter: { name: 'THE SPITTER', enabled: true, tag: 'ranged pressure, keeps its distance, bites when cornered', aggression: 0, learn: 0.5, retreatHp: 0.1, range: 1.9, woundedAggro: 0.15, patience: 1.1,
    // zoner: keepAway = it steps back when you are closer than this; bite = point-blank reach; spit/barrage = distance bands; fleeMax/fleeCd = most ticks of backing off, then a pause; cd = projectile cooldown ranges; gap = minimum ticks between two projectile attacks
    zoner: { keepAway: 120, bite: 78, spit: [95, 330], barrage: [150, 330], fleeMax: 50, fleeCd: 90, cd: { high: [150, 300], special1: [320, 500] }, gap: [70, 140] },
    w: { approach: 0.9, hold: 1.0, retreat: 1.0, reg: 1, high: 1.0, low: 0, antiair: 0.4, aerial: 0, special1: 1.0, special2: 0, recover: 0.5, bait: 0.4, punish: 1.0, evade: 0.3 },
    teaches: 'It wants distance: walk it down. Block or jump the spit, back off or jump the barrage, and rush in when it commits - it bites hard when cornered, so do not stop at point-blank.' },
  // ------------------------------------------------------------------ DESIGN REQUIREMENTS ONLY (the monsters are not built; nothing here is playable)
  vesper: { name: 'SISTER VESPER', enabled: false, tag: 'planned: bait and counter, zoning', aggression: 0, learn: 0.55, range: 1.1,
    w: { approach: 0.7, hold: 1.3, retreat: 1.0, reg: 0.8, high: 0.8, low: 0.8, antiair: 1.0, aerial: 0.4, special1: 1.2, special2: 1.2, recover: 1, bait: 1.5, punish: 1.3, evade: 1.0 },
    design: 'Needs a ranged or area special so zoning is real, and a counter-stance animation. Would punish blocking and passive play.' },
  experiment: { name: 'THE EXPERIMENT', enabled: false, tag: 'planned: learns fast', aggression: 0.1, learn: 1.0, range: 0.85,
    w: { approach: 1, hold: 0.8, retreat: 0.6, reg: 1, high: 1, low: 1, antiair: 1.2, aerial: 0.8, special1: 1, special2: 1, recover: 0.9, bait: 0.8, punish: 1.2, evade: 1.0 },
    design: 'Adapts most strongly to the player\'s habits; needs several unusual moves so adaptation has something to choose from.' },
  champion: { name: 'THE CHAMPION', enabled: false, tag: 'planned: complete fighter, mixed learning', aggression: 0.1, learn: 0.6, range: 0.9,
    w: { approach: 1, hold: 1, retreat: 0.8, reg: 1, high: 1, low: 1, antiair: 1.2, aerial: 0.9, special1: 1.1, special2: 1.1, recover: 1, bait: 0.9, punish: 1.3, evade: 1.0 },
    design: 'Uses everything with discipline; learns a little about each habit. Needs its own animations and moves before any profile tuning is meaningful.' }
});
