/* THE MYCELIARCH - Fight 07 of the championship (Stage VI, arena: Laboratory Zero). THE FUNGAL OVERLORD: territorial controller with limited regeneration. Not playable yet: no available entry in BTK.LAB.champ until the
   special sheets are supplied (idle, walk, jump, the three attacks, both blocks, damage and crouch come from the user's sheets, tools/anim/myceliarch_import.py) (those sheets are PLACEHOLDERS: idle frame 0 repeated, see tools/anim/myceliarch.py). Values marked DESIGN are proposals, not tuned.
   Engine move slots: attack = MAW BITE (6) | high = BLOOM STRIKE (8) | low = ROOT SWEEP (8) | special1 = SPORE ECLIPSE (14, signature) | special2 = SPORE SHOT (8, projectile).
   TOXIC BLOOM (10, anim 'bloom') and REGENERATIVE PULSE (10, uses the 'regen' loop) have no engine slot yet. Regeneration must be finite or on a cooldown (DESIGN: a pool of regen charges, interrupted by damage).
   Spore clouds, eruption growths and the projectile are independent effects, never baked into the sprites. Boxes are sprite pixels from the feet anchor, facing RIGHT. */
window.BTK = window.BTK || {};
BTK.creatures.myceliarch = {
  name: 'THE MYCELIARCH', short: 'MYCELIARCH', dir: 'assets/sprites/myceliarch/', nativeFacing: 1, cell: [260, 150], anchor: [130, 138], lazy: true, pending: true,
  pendingAnims: ['special1', 'special2', 'spore', 'bloom', 'eruption'],
  portrait: 'assets/ui/portrait_myceliarch.png', shadow: 60, bright: 1.1, arena: 'labzero',
  ai: { aggression: 0.1, block: 0.25, think: 5 },
  // DESIGN targets: vitality very high, strength high, armor medium, agility low, endurance high, metabolism exceptional
  stats: { hp: 170, stamina: 120, bio: 100, bioStart: 40, speed: 0.9, backSpeed: 0.8, jumpV: 4.6, gravity: 0.4, jumpCost: 14, staminaRegen: 0.18, blockDrain: 0.07 },
  col: { push: { stand: { x: -34, w: 70, h: 78 }, crouch: { x: -36, w: 74, h: 62 } },
         hurt: { stand: [{ x: -62, y: -114, w: 118, h: 114 }, { x: 34, y: -66, w: 46, h: 54 }], crouch: [{ x: -64, y: -76, w: 134, h: 76 }] } },
  anims: {
    idle: { frames: 8, ticks: 9, loop: true }, walk: { frames: 8, ticks: 6, loop: true }, retreat: { frames: 8, ticks: 6, loop: true }, crouch: { frames: 4, ticks: 3 }, dashprep: { frames: 6, ticks: 4 },
    jump: { frames: 8, ticks: 6 }, landing: { frames: 6, ticks: 4 }, hit: { frames: 4, ticks: 3 }, heavyhit: { frames: 6, ticks: 4 }, regen: { frames: 8, ticks: 7, loop: true }, guardbreak: { frames: 6, ticks: 7 },
    intro: { frames: 12, ticks: 8 }, victory: { frames: 10, ticks: 8, loop: true }, ko: { frames: 12, ticks: 8 },
    attack: { frames: 6 }, high: { frames: 8 }, low: { frames: 8 }, special1: { frames: 14 }, special2: { frames: 10 }, block: { frames: 4, ticks: 3 }, lowblock: { frames: 4, ticks: 3 }, spore: { frames: 8 }, bloom: { frames: 10 }, eruption: { frames: 10 } },
  moves: {
    // MAW BITE - the flower mouth opens, reaches out on its stalk, snaps and pulls back (same startup / active / recovery as the planned ROOT SLAM)
    attack: { anim: 'attack', name: 'MAW BITE', level: 'mid', seq: [0,1,2,3,4,5], ticks: [12,10,3,3,12,13], active: [2,3], vx: [0,0,0.3,0.3,0,0], box: { x: 40, y: -84, w: 74, h: 44 }, dmg: 10, hitstun: 17, blockstun: 10, kb: 2.4, hitstop: 6, stamina: 10, bio: 6, sfx: 'whip' },
    // DESIGN: BLOOM STRIKE - opens the flower appendage and strikes forward
    high: { anim: 'high', name: 'BLOOM STRIKE', level: 'mid', seq: [0,1,2,3,4,5,6,7], ticks: [9,6,4,3,3,6,9,10], active: [3,4], vx: [0,0,0,0.4,0.4,0,0,0], box: { x: 44, y: -86, w: 86, h: 54 }, dmg: 9, hitstun: 16, blockstun: 10, kb: 2.2, hitstop: 6, stamina: 9, bio: 6, sfx: 'whip' },
    // ROOT SWEEP - drops flat and sweeps slime along the floor (the user's low attack art; the targeted ROOT ERUPTION idea has no art)
    low: { anim: 'low', name: 'ROOT SWEEP', level: 'low', seq: [0,1,2,3,4,5,6,7], ticks: [10,9,8,4,4,6,9,12], active: [3,5], vx: [0,0,0,0.5,0.5,0.2,0,0], box: { x: 40, y: -40, w: 84, h: 40 }, dmg: 11, hitstun: 20, blockstun: 12, kb: 2.6, hitstop: 7, stamina: 14, bio: 7, sfx: 'whip' },
    // DESIGN: SPORE ECLIPSE (signature) - anchors, caps expand, a wave of spores leaves contaminated zones with SAFE gaps; glow dims afterwards (frames 11-13): the counterattack window
    special1: { anim: 'special1', name: 'SPORE ECLIPSE', icon: 'assets/ui/icon_lunge.png', level: 'mid', seq: [0,1,2,3,4,5,6,7,8,9,10,11,12,13], ticks: [12,10,10,14,6,4,4,6,8,10,12,14,16,14], active: [5,6], box: { x: 10, y: -90, w: 170, h: 90 }, dmg: 12, hitstun: 20, blockstun: 12, kb: 2.6, hitstop: 7, stamina: 22, bioCost: 40, bio: 0, sfx: 'chomp', zones: 'safeGaps', dim: [11, 13] },
    // DESIGN: SPORE SHOT - a concentrated spore projectile
    special2: { anim: 'spore', name: 'SPORE SHOT', level: 'mid', proj: true, seq: [0,1,2,3,4,5,6,7], ticks: [9,7,5,3,3,6,8,10], active: [3,3], box: { x: 50, y: -70, w: 30, h: 24 }, dmg: 8, hitstun: 14, blockstun: 9, kb: 1.8, hitstop: 5, stamina: 11, bioCost: 15, bio: 0, sfx: 'swing' }
  }
};
BTK.creatures.myceliarch.id = 'myceliarch';
