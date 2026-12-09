/* THE SPITTER - Fight 02 of the championship (Stage III). A ranged biological predator: it keeps its distance, spits corrosive glands, and bites when cornered.
   Art: pose sheets generated from the approved artwork (assets/source/spitter_sheet_a/b/c/d.png) and cut by tools/anim/spitter_import.py.
   Loaded on demand (`lazy`). Boxes are in sprite pixels from the feet anchor, creature facing RIGHT.
   Projectiles are separate engine effects (src/combat.js spawnProj): `spawn` lists the release frame (seq), the start and flight of every glob. `mouth` only moves where the glob is DRAWN as it leaves; hits use x/y. */
window.BTK = window.BTK || {};
BTK.creatures.spitter = {
  name: 'THE SPITTER', short: 'SPITTER', dir: 'assets/sprites/spitter/', nativeFacing: 1, cell: [220, 188], anchor: [100, 154], lazy: true,
  portrait: 'assets/ui/portrait_spitter.png', shadow: 51, bright: 1.08, arena: 'corrosion',
  ai: { aggression: 0, block: 0.1, think: 6 },
  stats: { hp: 88, stamina: 100, bio: 100, bioStart: 45, speed: 1.0, backSpeed: 1.0, jumpV: 5.0, gravity: 0.4, jumpCost: 999, staminaRegen: 0.15, blockDrain: 0.09 },
  col: { push: { stand: { x: -38, w: 76, h: 50 }, crouch: { x: -39, w: 78, h: 38 } },
         hurt: { stand: [{ x: -72, y: -82, w: 110, h: 80 }, { x: 36, y: -54, w: 44, h: 44 }], crouch: [{ x: -74, y: -70, w: 114, h: 70 }] } },
  anims: {
    idle: { frames: 8, ticks: 7, loop: true }, walk: { frames: 12, ticks: 3, loop: true }, retreat: { frames: 12, ticks: 3, loop: true }, crouch: { frames: 4, ticks: 3 },
    attack: { frames: 8 }, high: { frames: 8 }, special1: { frames: 10 },
    block: { frames: 4, ticks: 3 }, lowblock: { frames: 4, ticks: 3 }, hit: { frames: 4, ticks: 3 }, guardbreak: { frames: 4, ticks: 8 }, ko: { frames: 8, ticks: 8 }, victory: { frames: 6, ticks: 8, loop: true } },
  moves: {
    // BITE: head draws back (frames 0-1), lunges (2-3), CONTACT on frame 4 (jaw closes), snaps back. Only exists for the cornered / point-blank case.
    attack: { anim: 'attack', level: 'mid', seq: [0,1,2,3,4,5,6,7], ticks: [8,8,6,4,4,3,8,8], active: [4,4], vx: [0,0,0,1.6,1.4,0,0,0], box: { x: 51, y: -58, w: 51, h: 40 }, dmg: 8, hitstun: 16, blockstun: 10, kb: 2.8, hitstop: 6, stamina: 8, bio: 5, sfx: 'chomp' },
    // ACID SPIT: lowers its stance, head back, sacs swell, jaw opens (frames 0-3), head thrusts and the glob LEAVES THE MOUTH on frame 4, recovery 5-7. Mid level: block it or jump it.
    high: { anim: 'high', name: 'ACID SPIT', level: 'mid', proj: true, seq: [0,1,2,3,4,5,6,7], ticks: [8,6,6,5,3,5,6,10], active: [4,4], box: { x: 46, y: -52, w: 300, h: 28 }, dmg: 5, hitstun: 14, blockstun: 9, kb: 2.0, hitstop: 5, stamina: 10, bio: 4, sfx: 'whip',
      spawn: [{ seq: 4, mouth: [63, -43], x: 82, y: -26, vx: 3.9, vy: -0.45, g: 0.012, w: 12, h: 10 }] },
    // CHEMICAL BARRAGE: a long, readable tell (head up, sacs swollen, 45 ticks), then three globs on three frames - flat (block), a lob that falls from above (crouch-guard fails, move or jump), a low glob (crouch-guard / jump) - then a long recovery.
    special1: { anim: 'special1', name: 'CHEMICAL BARRAGE', icon: 'assets/ui/icon_lunge.png', level: 'mid', proj: true, seq: [0,1,2,3,4,5,6,7,8,9], ticks: [10,9,9,9,8,4,6,6,14,18], active: [5,7], box: { x: 46, y: -76, w: 300, h: 64 }, dmg: 5, hitstun: 16, blockstun: 10, kb: 2.4, hitstop: 6, stamina: 16, bioCost: 40, bio: 0, sfx: 'whip',
      spawn: [{ seq: 5, mouth: [62, -31], x: 80, y: -40, vx: 4.4, vy: -0.4, g: 0.014, w: 12, h: 10, level: 'mid' }, { seq: 6, mouth: [59, -69], x: 77, y: -60, vx: 2.2, vy: -4.2, g: 0.12, w: 14, h: 12, level: 'high' }, { seq: 7, mouth: [62, -20], x: 80, y: -18, vx: 5.0, vy: 0, g: 0, w: 12, h: 9, level: 'low' }] }
  }
};
BTK.creatures.spitter.id = 'spitter';
