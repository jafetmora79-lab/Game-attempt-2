/* THE TRAINING DUMMY: the practice room's opponent. Art is drawn by tools/build_dummy.py (cell, anchor and frame counts must match it). It cannot walk; src/practice.js decides what it does.
   Boxes are in sprite pixels from the feet anchor, facing RIGHT. Loaded on demand (`lazy`). */
window.BTK = window.BTK || {};
BTK.creatures.dummy = {
  name: 'TRAINING DUMMY', short: 'DUMMY', dir: 'assets/sprites/dummy/', nativeFacing: 1, cell: [128, 112], anchor: [56, 106], lazy: true,
  portrait: 'assets/ui/portrait_dummy.png', shadow: 30,
  stats: { hp: 100, stamina: 100, bio: 100, bioStart: 0, speed: 1, backSpeed: 1, jumpV: 5, gravity: 0.4, jumpCost: 999, staminaRegen: 0.5, blockDrain: 0.02 },
  col: { push: { stand: { x: -18, w: 36, h: 80 }, crouch: { x: -18, w: 36, h: 62 } },
         hurt: { stand: [{ x: -19, y: -96, w: 38, h: 90 }], crouch: [{ x: -19, y: -82, w: 38, h: 76 }] } },
  anims: {
    idle: { frames: 4, ticks: 10, loop: true }, walk: { frames: 1, ticks: 8, loop: true }, retreat: { frames: 1, ticks: 8, loop: true }, crouch: { frames: 1, ticks: 3 }, jump: { frames: 1, ticks: 8 },
    attack: { frames: 6 }, low: { frames: 6 }, block: { frames: 2, ticks: 4 }, lowblock: { frames: 2, ticks: 4 }, hit: { frames: 4, ticks: 4 }, guardbreak: { frames: 4, ticks: 8 }, ko: { frames: 6, ticks: 7 }, victory: { frames: 2, ticks: 12, loop: true } },
  moves: {
    attack: { anim: 'attack', name: 'MACE SWING', level: 'mid', seq: [0, 1, 2, 3, 4, 5], ticks: [12, 10, 12, 4, 8, 14], active: [3, 3], box: { x: 20, y: -74, w: 46, h: 34 }, dmg: 4, hitstun: 12, blockstun: 9, kb: 2, hitstop: 5, stamina: 1, bio: 0, sfx: 'swing' },
    low: { anim: 'low', name: 'LOW SWING', level: 'low', seq: [0, 1, 2, 3, 4, 5], ticks: [12, 10, 12, 4, 8, 14], active: [3, 4], box: { x: 20, y: -30, w: 52, h: 30 }, dmg: 4, hitstun: 12, blockstun: 9, kb: 2, hitstop: 5, stamina: 1, bio: 0, sfx: 'swing' }
  }
};
BTK.creatures.dummy.id = 'dummy';
