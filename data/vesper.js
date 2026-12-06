/* VESPER - Fight 04 of the championship (Stage IV, arena: The Hollow). A fast aerial predator: two blade-arms, short bursts, wing-borne dives and crossovers.
   Art: the approved artwork reduced to the native pixel grid (tools/vesper/extract.py) and re-assembled frame by frame from whole-pixel layers (tools/vesper/build_frames.py): no PixelLab, no rig, no rotation, no stretching.
   Flight is a MOVE (lift array: the sprite and its hurtboxes rise by `lift` px per frame), so it obeys the same hit, stun, block, stamina and bio rules as every other attack. Loaded on demand (`lazy`).
   Boxes are in sprite pixels from the feet anchor, creature facing RIGHT. `active2` = a second, separate strike window inside one move (the double slash). */
window.BTK = window.BTK || {};
BTK.creatures.vesper = {
  name: 'VESPER', short: 'VESPER', dir: 'assets/sprites/vesper/', nativeFacing: 1, cell: [190, 146], anchor: [84, 133], lazy: true,
  portrait: 'assets/ui/portrait_vesper.png', shadow: 46, bright: 1.12, arena: 'hollow',
  ai: { aggression: 0.1, block: 0.12, think: 5 },
  stats: { hp: 118, stamina: 100, bio: 100, bioStart: 40, speed: 1.4, backSpeed: 1.2, jumpV: 5.0, gravity: 0.4, jumpCost: 999, staminaRegen: 0.16, blockDrain: 0.09 },
  col: { push: { stand: { x: -28, w: 58, h: 70 }, crouch: { x: -30, w: 62, h: 52 } },
         hurt: { stand: [{ x: -34, y: -98, w: 86, h: 98 }, { x: 32, y: -92, w: 56, h: 50 }, { x: 36, y: -54, w: 52, h: 54 }], crouch: [{ x: -36, y: -80, w: 96, h: 80 }] } },
  anims: {
    idle: { frames: 8, ticks: 7, loop: true }, walk: { frames: 8, ticks: 4, loop: true }, retreat: { frames: 8, ticks: 4, loop: true }, crouch: { frames: 4, ticks: 3 }, jump: { frames: 8, ticks: 6 },
    attack: { frames: 7 }, high: { frames: 10 }, special1: { frames: 9 }, special2: { frames: 8 },
    block: { frames: 4, ticks: 3 }, lowblock: { frames: 4, ticks: 3 }, hit: { frames: 4, ticks: 3 }, guardbreak: { frames: 4, ticks: 8 }, ko: { frames: 8, ticks: 8 }, victory: { frames: 6, ticks: 8, loop: true }, intro: { frames: 6, ticks: 10 } },
  moves: {
    // BLADE SLASH: the blade pulls back (1), the body prepares (2), the blade sweeps (3) - CONTACT on frame 3 - follow-through and recovery.
    attack: { anim: 'attack', name: 'BLADE SLASH', level: 'mid', seq: [0,1,2,3,4,5,6], ticks: [6,5,4,3,4,6,9], active: [3,3], vx: [0,0,0,0.9,0.6,0,0], box: { x: 50, y: -70, w: 70, h: 52 }, dmg: 8, hitstun: 15, blockstun: 9, kb: 2.4, hitstop: 5, stamina: 8, bio: 5, sfx: 'whip', trail: true },
    // DOUBLE SLASH: front blade (contact on frame 3), a visible reset (frames 4-6, 21 ticks), then the back blade (contact on frame 7). The second strike never comes instantly.
    high: { anim: 'high', name: 'DOUBLE SLASH', level: 'mid', seq: [0,1,2,3,4,5,6,7,8,9], ticks: [8,6,4,3,8,7,6,3,6,10], active: [3,3], active2: [7,7], vx: [0,0,0,0.9,0.4,0,0,1.0,0.5,0], box: { x: 50, y: -70, w: 70, h: 52 }, dmg: 7, hitstun: 14, blockstun: 9, kb: 2.2, hitstop: 5, stamina: 12, bio: 4, sfx: 'whip', trail: true },
    // DIVING STRIKE: crouch (0), take-off (1-2), climb to the hover (3), the blades rise - the 14-tick tell (4), the dive (5), IMPACT (6), a long landing recovery with the legs absorbing it (7-8).
    special1: { anim: 'special1', name: 'DIVING STRIKE', icon: 'assets/ui/icon_lunge.png', level: 'mid', seq: [0,1,2,3,4,5,6,7,8], ticks: [10,5,6,6,14,8,5,18,10], active: [6,6], lift: [0,10,30,52,60,36,0,0,0], vx: [0,0,0,0,0,5.5,3.5,0,0],
      box: { x: 24, y: -78, w: 78, h: 78 }, dmg: 16, hitstun: 24, blockstun: 14, kb: 4, hitstop: 9, stamina: 14, bioCost: 35, bio: 0, sfx: 'chomp' },
    // WING GLIDE (crossover / repositioning): no hitbox. Take-off, a long glide at height over the opponent, landing behind them. Costs stamina; the landing is a real recovery.
    special2: { anim: 'special2', name: 'WING GLIDE', level: 'mid', proj: true, utility: true, seq: [0,1,2,3,4,5,6,7], ticks: [6,5,6,22,6,5,8,6], active: [3,3], lift: [0,10,34,66,66,30,0,0], vx: [0,0,0,3.0,3.0,1.5,0,0],
      box: { x: 0, y: -10, w: 1, h: 1 }, dmg: 0, hitstun: 0, blockstun: 0, kb: 0, hitstop: 0, stamina: 12, bio: 0, sfx: 'swing' }
  }
};
BTK.creatures.vesper.id = 'vesper';
