/* AI personalities (data only). Every number is a weight the utility AI reads in src/ai.js; nothing here changes a creature's stats, damage or resources, so a profile can
   never give an opponent an unfair advantage - it only changes WHICH legal action the opponent prefers. Difficulty (B.DIFFICULTY) decides how well it executes them.
     w        action weights (approach hold retreat reg high low antiair aerial special1 special2 recover bait punish evade)
     range    preferred spacing as a share of the regular attack's reach        aggression  added to the difficulty aggression
     learn    how strongly it adapts to the player's habits (0 none .. 1 a lot)  woundedAggro  extra aggression as its own health runs out (a choice, not a stat bonus)
     engage   {on:[min,max] ticks, off:[min,max], burst} short engagements: it fights in bursts, then disengages
     enabled  false = design requirements only: the fight does not exist yet and must not be enabled until the monster is built (no placeholder fights) */
window.BTK = window.BTK || {};
BTK.AI_ALIAS = { leechFirst: 'leech', butcher: 'butcher', spitter: 'spitter', vesper: 'vesper', bastion: 'bastion', ravager: 'ravager', myceliarch: 'myceliarch', sovereign: 'sovereign' };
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
    zoner: { keepAway: 120, bite: 78, spit: [95, 330], barrage: [150, 330], fleeMax: 50, fleeCd: 90, cd: { high: [150, 300], special1: [320, 500] }, gap: [70, 140], gapOn: ['high', 'special1'] },
    w: { approach: 0.9, hold: 1.0, retreat: 1.0, reg: 1, high: 1.0, low: 0, antiair: 0.4, aerial: 0, special1: 1.0, special2: 0, recover: 0.5, bait: 0.4, punish: 1.0, evade: 0.3 },
    teaches: 'It wants distance: walk it down. Block or jump the spit, back off or jump the barrage, and rush in when it commits - it bites hard when cornered, so do not stop at point-blank.' },
  // ------------------------------------------------------------------ DESIGN REQUIREMENTS ONLY (the monsters are not built; nothing here is playable)
  vesper: { name: 'VESPER', enabled: true, tag: 'fast blades, bursts, dives from above, crossovers', aggression: 0.1, learn: 0.55, retreatHp: 0.1, range: 1.0, woundedAggro: 0.25, patience: 0.9,
    engage: { on: [90, 150], off: [40, 80], burst: 3 },
    // flyer: dive/glide = the distance bands each aerial move is offered in; cd = its own randomized cooldown (ticks); gap = minimum ticks between two aerial moves. Dive costs 35 bio and glide 12 stamina, so there is no aerial chain.
    flyer: { dive: [90, 230], glide: [30, 150], cd: { special1: [380, 600], special2: [220, 360] }, gap: [90, 160], gapOn: ['special1', 'special2'] },
    w: { approach: 1.0, hold: 1.2, retreat: 0.9, reg: 1.2, high: 1.0, low: 0, antiair: 1.1, aerial: 0, special1: 1.0, special2: 1.0, recover: 0.8, bait: 1.4, punish: 1.4, evade: 0.6 },
    teaches: 'She strikes in bursts, then backs off. Block the first blade and wait for the second; when she rises, look for the landing and punish it. A glide only repositions her - turn and face her.' },
  bastion: { name: 'THE BASTION', enabled: true, tag: 'holds its ground and punishes', aggression: 0.2, learn: 0.4, retreatHp: 0.05, range: 0.8, woundedAggro: 0.35,
    w: { approach: 1.5, hold: 0.8, retreat: 0.1, reg: 1, high: 1, low: 1, antiair: 1, aerial: 0, special1: 1, special2: 1, recover: 0.6, bait: 0.6, punish: 1.5, evade: 0.1 },
    teaches: 'It waits for your mistake. Poke low, never leave a heavy swing hanging.' },
  ravager: { name: 'THE RAVAGER', enabled: true, tag: 'rushdown, frenzy, pounce', aggression: 0.4, learn: 0.35, retreatHp: 0.1, range: 0.8, woundedAggro: 0.2,
    w: { approach: 1.6, hold: 0.4, retreat: 0.2, reg: 1.3, high: 1, low: 1, antiair: 1, aerial: 0.6, special1: 1, special2: 1, recover: 0.6, bait: 0.6, punish: 1, evade: 0.5 },
    teaches: 'It never waits. Block, let it spend itself, answer when it stops.' },
  myceliarch: { name: 'THE MYCELIARCH', enabled: true, tag: 'territorial, spits from range', aggression: 0.2, learn: 0.55, retreatHp: 0.05, range: 1.15, woundedAggro: 0.3,
    w: { approach: 1.3, hold: 0.9, retreat: 0.45, reg: 1, high: 1, low: 1, antiair: 1, aerial: 0, special1: 1, special2: 1.4, recover: 0.6, bait: 0.6, punish: 1, evade: 0.5 },
    teaches: 'It controls the floor. Jump the spit and punish the overload.' },
  sovereign: { name: 'THE SOVEREIGN', enabled: true, tag: 'complete fighter, learns your habits', aggression: 0.3, learn: 0.9, retreatHp: 0.05, range: 0.9, woundedAggro: 0.2,
    w: { approach: 1, hold: 1, retreat: 0.5, reg: 1, high: 1, low: 1, antiair: 1, aerial: 0.3, special1: 1, special2: 1, recover: 0.6, bait: 1.0, punish: 1.4, evade: 1.0 },
    teaches: 'It adapts. Mix high, low and specials.' }
});
