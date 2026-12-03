/* Creature manifests. The engine knows nothing about a specific creature: everything here is data.
   Box coordinates are in sprite pixels relative to the feet anchor, creature facing RIGHT (x forward, y up is negative).
   Moves: seq = animation frame indices in play order, ticks = 60 Hz ticks each, active = [first,last] seq indices that can damage. */
window.BTK = window.BTK || {}; BTK.VERSION = 10;
BTK.creatures = {
  specimen007: {
    name: 'SPECIMEN 007', short: '007', dir: 'assets/sprites/specimen007/', nativeFacing: -1, cell: [200, 120], anchor: [113, 106],
    portrait: 'assets/ui/portrait_specimen007.png', shadow: 40, bright: 1.3,
    stats: { hp: 100, stamina: 100, bio: 100, bioStart: 0, speed: 1.55, backSpeed: 1.25, jumpV: 7.6, gravity: 0.4, jumpCost: 8, staminaRegen: 0.13, blockDrain: 0.14 },
    col: { push: { stand: { x: -22, w: 44, h: 58 }, crouch: { x: -24, w: 48, h: 42 } },
           hurt: { stand: [{ x: -30, y: -78, w: 58, h: 78 }, { x: 2, y: -96, w: 34, h: 26 }], crouch: [{ x: -32, y: -50, w: 62, h: 50 }] } },
    anims: {
      idle: { frames: 16, ticks: 6, loop: true }, walk: { frames: 8, ticks: 5, loop: true }, crouch: { frames: 4, ticks: 3 }, jump: { frames: 7, ticks: 4 },
      attack: { frames: 9 }, high: { frames: 9 }, low: { frames: 9 }, special1: { frames: 9 }, special2: { frames: 9 },
      block: { frames: 4, ticks: 3 }, lowblock: { frames: 4, ticks: 3 }, hit: { frames: 5, ticks: 3 }, guardbreak: { frames: 4, ticks: 8 }, ko: { frames: 9, ticks: 6 }, victory: { frames: 16, ticks: 4, loop: true } },
    moves: {
      attack:   { anim: 'attack', level: 'mid', seq: [0,1,2,3,4,5,6,5,3,1], ticks: [1,2,2,2,2,3,2,3,3,3], active: [4,5], box: { x: 18, y: -70, w: 56, h: 44 }, dmg: 6, hitstun: 15, blockstun: 10, kb: 2.2, hitstop: 5, stamina: 9, bio: 5, sfx: 'bite' },
      high:     { anim: 'high', level: 'high', seq: [0,1,2,3,4,5,6,7,6,3,1], ticks: [2,2,2,2,2,2,3,3,3,3,3], active: [5,6], box: { x: 14, y: -96, w: 58, h: 34 }, dmg: 9, hitstun: 20, blockstun: 13, kb: 3, hitstop: 7, stamina: 14, bio: 7, sfx: 'whip' },
      low:      { anim: 'low', level: 'low', seq: [0,1,2,3,4,5,6,7,5,2,0], ticks: [2,2,2,2,2,2,3,3,3,3,3], active: [4,5], box: { x: 16, y: -24, w: 56, h: 24 }, dmg: 8, hitstun: 18, blockstun: 12, kb: 3, hitstop: 6, stamina: 13, bio: 6, sfx: 'whip' },
      special1: { anim: 'special1', name: 'RAVENOUS BITE', icon: 'assets/ui/icon_bite.png', level: 'mid', seq: [0,1,2,3,4,5,6,7,8,7,5,3,1], ticks: [4,4,3,3,3,3,3,3,3,4,4,4,5], active: [4,6], vx: [0,0,0,0.8,1.9,1.9,1.4,0,0,0,0,0,0], box: { x: 16, y: -78, w: 58, h: 58 }, dmg: 14, heal: 7, hitstun: 24, blockstun: 16, kb: 4, hitstop: 9, stamina: 12, bioCost: 40, bio: 0, guardDmg: 8, sfx: 'chomp' },
      special2: { anim: 'special2', name: 'TENDRIL LASH', icon: 'assets/ui/icon_lash.png', level: 'mid', seq: [0,1,2,3,4,5,6,7,8,6,4,2,0], ticks: [3,3,3,3,2,2,2,2,3,3,4,4,4], active: [5,7], box: { x: 40, y: -66, w: 84, h: 24 }, dmg: 11, hitstun: 20, blockstun: 13, kb: 4.5, hitstop: 8, stamina: 14, bioCost: 30, bio: 0, sfx: 'whip', trail: true }
    }
  },
  leech: {
    name: 'THE LEECH', short: 'LEECH', dir: 'assets/sprites/leech/', nativeFacing: 1, cell: [140, 90], anchor: [68, 78],
    portrait: 'assets/ui/portrait_leech.png', shadow: 34,
    stats: { hp: 90, stamina: 100, bio: 100, bioStart: 20, speed: 2.1, backSpeed: 1.8, jumpV: 7.2, gravity: 0.4, jumpCost: 8, staminaRegen: 0.15, blockDrain: 0.14 },
    col: { push: { stand: { x: -34, w: 68, h: 44 }, crouch: { x: -36, w: 72, h: 38 } },
           hurt: { stand: [{ x: -48, y: -62, w: 94, h: 62 }, { x: 14, y: -74, w: 34, h: 20 }], crouch: [{ x: -50, y: -52, w: 98, h: 52 }] } },
    anims: {
      idle: { frames: 16, ticks: 4, loop: true }, walk: { frames: 8, ticks: 4, loop: true }, crouch: { frames: 3, ticks: 3 }, jump: { frames: 6, ticks: 5 },
      attack: { frames: 7 }, high: { frames: 7 }, low: { frames: 9 }, special1: { frames: 7 },
      block: { frames: 4, ticks: 3 }, lowblock: { frames: 4, ticks: 3 }, hit: { frames: 5, ticks: 3 }, guardbreak: { frames: 4, ticks: 8 }, ko: { frames: 9, ticks: 6 }, victory: { frames: 16, ticks: 4, loop: true } },
    moves: {
      attack:   { anim: 'attack', level: 'mid', seq: [0,1,2,3,2,1,0], ticks: [2,2,2,3,2,2,2], active: [2,3], box: { x: 22, y: -54, w: 40, h: 32 }, dmg: 4, hitstun: 12, blockstun: 8, kb: 1.8, hitstop: 4, stamina: 6, bio: 4, sfx: 'bite' },
      high:     { anim: 'high', level: 'high', seq: [0,1,2,3,3,2,1,0], ticks: [3,3,2,3,3,3,3,3], active: [3,4], lift: [0,6,16,30,34,24,10,0], box: { x: 18, y: -52, w: 44, h: 30 }, dmg: 7, hitstun: 18, blockstun: 12, kb: 2.4, hitstop: 6, stamina: 10, bio: 6, sfx: 'chomp' },
      low:      { anim: 'low', level: 'low', seq: [0,1,2,3,4,5,6,7,8,5,2,0], ticks: [1,2,2,1,2,2,2,2,2,2,2,2], active: [4,6], box: { x: 18, y: -20, w: 48, h: 20 }, dmg: 6, hitstun: 16, blockstun: 11, kb: 2.2, hitstop: 5, stamina: 8, bio: 5, sfx: 'whip' },
      special1: { anim: 'special1', name: 'PARASITIC LUNGE', icon: 'assets/ui/icon_lunge.png', level: 'mid', seq: [0,1,2,3,3,3,2,1,0], ticks: [4,4,4,3,3,3,5,6,7], active: [3,5], vx: [0,0,0,4.6,4.6,4.2,0.8,0,0], box: { x: 10, y: -58, w: 56, h: 42 }, dmg: 9, drain: 5, hitstun: 20, blockstun: 14, kb: 3.2, hitstop: 8, stamina: 12, bioCost: 35, bio: 0, guardDmg: 6, sfx: 'chomp' }
    }
  }
};
