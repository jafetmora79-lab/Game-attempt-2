/* THE BUTCHER - second championship opponent (Stage III fight). Heavy, aggressive, slow: strong blocks and overhead hits, long recovery after every heavy swing.
   Sprites are built from the approved reference by tools/butcher_rig.py + tools/build_butcher.py (limb-cut rig, 0 PixelLab credits). Loaded on demand (`lazy`): only when the fight starts.
   Boxes are in sprite pixels relative to the feet anchor, creature facing RIGHT (same convention as data/creatures.js). */
window.BTK = window.BTK || {};
BTK.creatures.butcher = {
  name: 'THE BUTCHER', short: 'BUTCHER', dir: 'assets/sprites/butcher/', nativeFacing: 1, cell: [263, 134], anchor: [128, 120], lazy: true,
  portrait: 'assets/ui/portrait_butcher.png', shadow: 52, bright: 1.15,
  drips: { attack: [2, 3, 4], high: [4, 5, 6], low: [3, 4, 5], special1: [4, 5, 6] }, splat: { high: [5], low: [4] },
  ai: { aggression: 0.12, block: 0.18, think: 4, pick: ['atk', 'atk', 'high', 'high', 'low'] },
  stats: { hp: 116, stamina: 110, bio: 100, bioStart: 20, speed: 1.1, backSpeed: 0.9, jumpV: 6.0, gravity: 0.4, jumpCost: 10, staminaRegen: 0.18, blockDrain: 0.09 },
  col: { push: { stand: { x: -30, w: 64, h: 58 }, crouch: { x: -32, w: 68, h: 40 } },
         hurt: { stand: [{ x: -44, y: -76, w: 84, h: 76 }, { x: 24, y: -64, w: 38, h: 34 }], crouch: [{ x: -46, y: -58, w: 98, h: 58 }] } },
  anims: {
    idle: { frames: 8, ticks: 7, loop: true }, walk: { frames: 8, ticks: 5, loop: true }, crouch: { frames: 4, ticks: 3 }, jump: { frames: 6, ticks: 5 },
    attack: { frames: 6 }, high: { frames: 8 }, low: { frames: 8 }, special1: { frames: 8 },
    block: { frames: 4, ticks: 3 }, lowblock: { frames: 4, ticks: 3 }, hit: { frames: 4, ticks: 3 }, guardbreak: { frames: 4, ticks: 8 }, ko: { frames: 8, ticks: 8 }, victory: { frames: 8, ticks: 6, loop: true } },
  moves: {
    // short horizontal cleaver strike: 10-tick tell, 2 active frames at full reach, 13 ticks of recovery
    attack:   { anim: 'attack', level: 'mid', seq: [0,1,2,3,4,5], ticks: [8,6,2,4,6,10], active: [2,3], vx: [0,0,0.6,0.8,0,0], box: { x: 44, y: -58, w: 80, h: 46 }, dmg: 9, hitstun: 16, blockstun: 10, kb: 2.6, hitstop: 6, stamina: 10, bio: 5, sfx: 'whip' },
    // overhead cleaver: 30-tick tell with the blade raised, then a slam; 20 ticks of heavy recovery (a clear opening)
    high:     { anim: 'high', level: 'high', seq: [0,1,2,3,4,5,6,7], ticks: [6,7,9,8,3,4,8,14], active: [4,4], vx: [0,0,0,0,0.6,0.4,0,0], box: { x: 46, y: -92, w: 78, h: 40 }, dmg: 14, hitstun: 22, blockstun: 14, kb: 3.4, hitstop: 8, stamina: 15, bio: 7, sfx: 'chomp' },
    // ground sweep: crouch, wind back, sweep low; punishable on a jump or a block
    low:      { anim: 'low', level: 'low', seq: [0,1,2,3,4,5,6,7], ticks: [6,8,8,3,3,6,8,10], active: [3,4], vx: [0,0,0,0.6,0.8,0,0,0], box: { x: 40, y: -28, w: 94, h: 34 }, dmg: 10, hitstun: 18, blockstun: 12, kb: 3, hitstop: 7, stamina: 13, bio: 6, sfx: 'whip' },
    special1: { anim: 'special1', name: 'CRUSHING CHARGE', icon: 'assets/ui/icon_lunge.png', level: 'mid', seq: [0,1,2,3,4,5,6,7], ticks: [8,8,10,8,3,3,12,14], active: [4,5], vx: [0,0,0,0,3.2,3.4,0.8,0], box: { x: 18, y: -72, w: 114, h: 72 }, dmg: 17, hitstun: 26, blockstun: 18, kb: 4.8, hitstop: 10, stamina: 16, bioCost: 40, bio: 0, sfx: 'chomp', trail: true }
  }
};
BTK.creatures.butcher.id = 'butcher';
