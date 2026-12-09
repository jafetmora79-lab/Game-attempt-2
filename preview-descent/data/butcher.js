/* THE BUTCHER - second championship opponent (Stage III fight). Heavy, aggressive, slow: strong blocks and overhead hits, long recovery after every heavy swing.
   Sprites: pose sheets generated from the approved artwork (assets/source/butcher_sheet_*.png), cut by tools/anim/butcher_import.py into its own palette and outline. Loaded on demand (`lazy`): only when the fight starts.
   Boxes are in sprite pixels relative to the feet anchor, creature facing RIGHT (same convention as data/creatures.js). */
window.BTK = window.BTK || {};
BTK.creatures.butcher = {
  name: 'THE BUTCHER', short: 'BUTCHER', dir: 'assets/sprites/butcher/', nativeFacing: 1, cell: [263, 194], anchor: [128, 180], lazy: true,
  portrait: 'assets/ui/portrait_butcher.png', shadow: 52, bright: 1.15,
  drips: { attack: [6, 7, 8], high: [8, 9, 10], low: [6, 7, 8], special1: [4, 5, 6, 7, 8] }, splat: { high: [9], low: [7] },
  ai: { aggression: 0.12, block: 0.18, think: 4, pick: ['atk', 'atk', 'high', 'high', 'low'] },
  stats: { hp: 116, stamina: 110, bio: 100, bioStart: 20, speed: 1.1, backSpeed: 0.9, jumpV: 6.0, gravity: 0.4, jumpCost: 10, staminaRegen: 0.18, blockDrain: 0.09 },
  col: { push: { stand: { x: -30, w: 64, h: 58 }, crouch: { x: -32, w: 68, h: 40 } },
         hurt: { stand: [{ x: -44, y: -76, w: 84, h: 76 }, { x: 24, y: -64, w: 38, h: 34 }], crouch: [{ x: -46, y: -58, w: 98, h: 58 }] } },
  anims: {
    idle: { frames: 12, ticks: 5, loop: true }, walk: { frames: 12, ticks: 4, loop: true }, crouch: { frames: 4, ticks: 3 }, jump: { frames: 6, ticks: 5 },
    attack: { frames: 12 }, high: { frames: 12 }, low: { frames: 12 }, special1: { frames: 12 },
    block: { frames: 4, ticks: 3 }, lowblock: { frames: 4, ticks: 3 }, hit: { frames: 4, ticks: 3 }, guardbreak: { frames: 4, ticks: 8 }, ko: { frames: 10, ticks: 6 }, victory: { frames: 8, ticks: 6, loop: true } },
  moves: {
    // short horizontal cleaver strike: 10-tick tell, 2 active frames at full reach, 13 ticks of recovery
    attack:   { anim: 'attack', level: 'mid', seq: [0,1,2,3,4,5,6,7,8,9,10,11], ticks: [3,3,2,2,2,2,2,4,4,4,4,4], active: [6,7], vx: [0,0,0,0,0,0,0.6,0.8,0,0,0,0], box: { x: 44, y: -58, w: 80, h: 46 }, dmg: 11, hitstun: 16, blockstun: 10, kb: 2.6, hitstop: 6, stamina: 10, bio: 5, sfx: 'whip' },
    // overhead cleaver: 30-tick tell with the blade raised, then a slam; 20 ticks of heavy recovery (a clear opening)
    high:     { anim: 'high', level: 'high', seq: [0,1,2,3,4,5,6,7,8,9,10,11], ticks: [3,3,4,5,5,6,2,2,3,10,8,8], active: [8,8], vx: [0,0,0,0,0,0,0,0,0.6,0.16,0,0], box: { x: 46, y: -92, w: 78, h: 40 }, dmg: 16, carapace: [4, 7], carapaceMul: 0.75, hitstun: 22, blockstun: 14, kb: 3.4, hitstop: 8, stamina: 15, bio: 7, sfx: 'chomp' },
    // ground sweep: crouch, wind back, sweep low; punishable on a jump or a block
    low:      { anim: 'low', level: 'low', seq: [0,1,2,3,4,5,6,7,8,9,10,11], ticks: [3,3,4,4,4,4,3,3,6,6,6,6], active: [6,7], vx: [0,0,0,0,0,0,0.6,0.8,0,0,0,0], box: { x: 40, y: -28, w: 94, h: 34 }, dmg: 12, hitstun: 18, blockstun: 12, kb: 3, hitstop: 7, stamina: 13, bio: 6, sfx: 'whip' },
    special1: { anim: 'special1', name: 'CRUSHING CHARGE', icon: 'assets/ui/icon_lunge.png', level: 'mid', seq: [0,1,2,3,4,5,6,7,8,9,10,11], ticks: [6,8,10,10,2,1,1,2,12,5,4,5], active: [4,7], vx: [0,0,0,0,3.2,3.2,3.4,3.4,0.8,0,0,0], box: { x: 18, y: -72, w: 114, h: 72 }, dmg: 19, hitstun: 26, blockstun: 18, kb: 4.8, hitstop: 10, stamina: 16, bioCost: 40, bio: 0, sfx: 'chomp', trail: true }
  }
};
BTK.creatures.butcher.id = 'butcher';
