/* Creature manifests. The engine knows nothing about a specific creature: everything here is data.
   Box coordinates are in sprite pixels relative to the feet anchor, creature facing RIGHT (x forward, y up is negative).
   Moves: seq = animation frame indices in play order, ticks = 60 Hz ticks each, active = [first,last] seq indices that can damage. */
window.BTK = window.BTK || {}; BTK.VERSION = 247;
BTK.creatures = {
  specimen007: {
    name: 'SPECIMEN 007', short: '007', dir: 'assets/sprites/specimen007/', nativeFacing: -1, cell: [263, 145], anchor: [131, 126],
    portrait: 'assets/ui/portrait_specimen007.png', shadow: 40, bright: 1.3,
    stats: { hp: 100, stamina: 100, bio: 100, bioStart: 0, speed: 1.55, backSpeed: 1.25, jumpV: 7.6, gravity: 0.4, jumpCost: 8, staminaRegen: 0.13, blockDrain: 0.14 },
    col: { push: { stand: { x: -22, w: 44, h: 58 }, crouch: { x: -24, w: 48, h: 42 } },
           hurt: { stand: [{ x: -30, y: -78, w: 58, h: 78 }, { x: 2, y: -96, w: 34, h: 26 }], crouch: [{ x: -32, y: -50, w: 62, h: 50 }] } },
    anims: {
      idle: { frames: 8, ticks: 5, loop: true },
      walk: { frames: 8, ticks: 3, loop: true },
      crouch: { frames: 3, ticks: 3 },
      jump: { frames: 8, ticks: 5 },
      attack: { frames: 8 },
      high: { frames: 8 },
      low: { frames: 8 },
      special1: { frames: 10 },
      special2: { frames: 9 },
      block: { frames: 3, ticks: 3 },
      lowblock: { frames: 3, ticks: 3 },
      hit: { frames: 5, ticks: 3 },
      guardbreak: { frames: 5, ticks: 6 },
      ko: { frames: 7, ticks: 7 },
      victory: { frames: 36, ticks: 5, loop: true }, vidle: { frames: 16, ticks: 5, loop: true } },
    moves: {
      attack:   { anim: 'attack', level: 'mid', seq: [0,1,2,3,4,5,6,7], ticks: [3,3,2,2,3,3,3,3], active: [2,3], vx: [0,0.3,1.4,1.8,0.8,0,0,0], box: { x: 16, y: -57, w: 114, h: 60 }, dmg: 6, hitstun: 15, blockstun: 10, kb: 2.2, hitstop: 5, stamina: 9, bio: 5, sfx: 'bite' },
      high:     { anim: 'high', level: 'high', seq: [0,1,2,3,4,5,6,7], ticks: [3,3,3,3,3,3,3,3], active: [2,4], vx: [0,0.2,0.8,1.0,0.5,0,0,0], box: { x: 16, y: -96, w: 114, h: 34 }, dmg: 9, hitstun: 20, blockstun: 13, kb: 3, hitstop: 7, stamina: 14, bio: 7, sfx: 'whip' },
      low:      { anim: 'low', level: 'low', seq: [0,1,2,3,4,5,6,7], ticks: [3,3,2,2,3,3,3,3], active: [2,3], vx: [0,0.2,0.9,1.0,0.4,0,0,0], box: { x: 16, y: -26, w: 111, h: 42 }, dmg: 8, hitstun: 18, blockstun: 12, kb: 3, hitstop: 6, stamina: 13, bio: 6, sfx: 'whip' },
      special1: { anim: 'special1', name: 'RAVENOUS BITE', icon: 'assets/ui/icon_bite.png', level: 'mid', seq: [0,1,2,3,4,5,6,7,8,9], ticks: [4,4,3,2,2,3,3,4,4,5], active: [4,6], vx: [0,0,0,1.2,2.2,2.2,1.0,0,0,0], box: { x: 16, y: -66, w: 114, h: 62 }, dmg: 14, heal: 7, hitstun: 24, blockstun: 16, kb: 4, hitstop: 9, stamina: 12, bioCost: 40, bio: 0, guardDmg: 8, sfx: 'chomp' },
      special2: { anim: 'special2', name: 'TENDRIL LASH', icon: 'assets/ui/icon_lash.png', level: 'mid', seq: [0,1,2,3,4,5,6,7,8], ticks: [3,3,3,2,2,2,3,4,4], active: [3,5], box: { x: 16, y: -76, w: 114, h: 40 }, dmg: 11, hitstun: 20, blockstun: 13, kb: 4.5, hitstop: 8, stamina: 14, bioCost: 30, bio: 0, sfx: 'whip', trail: true }
    }
  },
  leech: {
    name: 'THE LEECH', short: 'LEECH', dir: 'assets/sprites/leech/', nativeFacing: 1, noCrouch: true, cell: [200, 104], anchor: [82, 96],
    portrait: 'assets/ui/portrait_leech.png', shadow: 34,
    stats: { hp: 90, stamina: 100, bio: 100, bioStart: 20, speed: 2.1, backSpeed: 1.8, jumpV: 7.2, gravity: 0.4, jumpCost: 8, staminaRegen: 0.15, blockDrain: 0.14 },
    col: { push: { stand: { x: -34, w: 68, h: 44 }, crouch: { x: -36, w: 72, h: 38 } },
           hurt: { stand: [{ x: -48, y: -62, w: 94, h: 62 }, { x: 14, y: -74, w: 34, h: 20 }], crouch: [{ x: -50, y: -52, w: 98, h: 52 }] } },
    anims: {
      idle: { frames: 16, ticks: 4, loop: true }, walk: { frames: 4, ticks: 4, loop: true }, retreat: { frames: 4, ticks: 4, loop: true }, crouch: { frames: 3, ticks: 3 }, jump: { frames: 6, ticks: 5 },
      attack: { frames: 8 }, high: { frames: 7 }, low: { frames: 9 }, special1: { frames: 7 },
      block: { frames: 4, ticks: 3 }, lowblock: { frames: 4, ticks: 3 }, hit: { frames: 5, ticks: 3 }, guardbreak: { frames: 4, ticks: 8 }, ko: { frames: 9, ticks: 6 }, victory: { frames: 16, ticks: 4, loop: true } },
    moves: {
      attack:   { anim: 'attack', level: 'mid', seq: [0,1,2,3,4,5,6,7], ticks: [1,1,2,2,3,2,2,2], active: [3,4], box: { x: 22, y: -54, w: 52, h: 32 }, dmg: 4, hitstun: 12, blockstun: 8, kb: 1.8, hitstop: 4, stamina: 6, bio: 4, sfx: 'bite' },
      high:     { anim: 'high', level: 'high', seq: [0,1,2,3,4,5,6,6], ticks: [3,3,2,3,3,3,3,3], active: [3,4], lift: [0,6,16,30,34,24,10,0], box: { x: 18, y: -52, w: 52, h: 30 }, dmg: 7, hitstun: 18, blockstun: 12, kb: 2.4, hitstop: 6, stamina: 10, bio: 6, sfx: 'chomp' },
      low:      { anim: 'low', level: 'low', seq: [0,1,2,3,4,5,6,7,8,5,2,0], ticks: [1,2,2,1,2,2,2,2,2,2,2,2], active: [4,6], box: { x: 18, y: -20, w: 58, h: 20 }, dmg: 6, hitstun: 16, blockstun: 11, kb: 2.2, hitstop: 5, stamina: 8, bio: 5, sfx: 'whip' },
      special1: { anim: 'special1', name: 'PARASITIC LUNGE', icon: 'assets/ui/icon_lunge.png', level: 'mid', seq: [0,1,2,3,4,4,5,6,6], ticks: [4,4,4,3,3,3,5,6,7], active: [3,5], vx: [0,0,0,4.6,4.6,4.2,0.8,0,0], box: { x: 10, y: -58, w: 68, h: 42 }, dmg: 9, drain: 5, hitstun: 20, blockstun: 14, kb: 3.2, hitstop: 8, stamina: 12, bioCost: 35, bio: 0, guardDmg: 6, sfx: 'chomp' }
    }
  }
};
