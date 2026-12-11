/* THE SOVEREIGN - Fight 08 (final) of the championship (Stage VI, arena: The Ascension Chamber). THE PERFECT ORGANISM: intelligent adaptive champion. Playable (some sheets are stand-ins built by tools/anim/standin_attacks.py); earlier note: not playable: no available entry in BTK.LAB.champ until
   the attack, special and block sheets are supplied (those sheets are PLACEHOLDERS: idle frame 0 repeated, see tools/anim/sovereign.py). Values marked DESIGN are proposals, not tuned.
   Engine move slots: attack = PRECISION STRIKE (6) | high = DOUBLE EXECUTION (10) | low = LOW TENDRIL SWEEP (8) | special1 = EXTINCTION PROTOCOL (16, signature) | special2 = CORE DISCHARGE (10, projectile).
   TENDRIL IMPALEMENT (10, anim 'impale'), ASCENDANT LEAP (10, 'leap'), PHANTOM STEP (8, 'phantom') and ADAPTIVE COUNTER (8, 'counter') have no engine slot yet; the PHASE TRANSITION animation ('phase') is ready.
   Phases (DESIGN, behaviour driven, no blanket damage/speed multipliers): I observation 100-65% | II adaptation 65-30% (Extinction Protocol enters) | III survival <30%. Implemented in the AI profile, not here.
   Boxes are sprite pixels from the feet anchor, facing RIGHT. */
/* hp and damage were scaled after simulating the fight (tools/ladder_sim.js). */
window.BTK = window.BTK || {};
BTK.creatures.sovereign = {
  defeatFX: { extra: 110 },      // the final defeat: after the collapse, a zoom on the heap while the core gem shatters (src/specialfx.js)
  blend: 1,      // idle <-> float use the painted start/stop strips (src/render.js); no cross-fade
  name: 'THE SOVEREIGN', short: 'SOVEREIGN', dir: 'assets/sprites/sovereign/', nativeFacing: 1, cell: [170, 150], anchor: [85, 142], lazy: true,
 
  portrait: 'assets/ui/portrait_sovereign.png', shadow: 50, bright: 1.1, arena: 'ascension',
  ai: { aggression: 0.15, block: 0.3, think: 3 },
  // DESIGN targets: vitality very high, strength very high, armor high, agility very high, endurance very high, metabolism high
  stats: { hp: 135, stamina: 140, bio: 100, bioStart: 40, speed: 1.6, backSpeed: 1.3, jumpV: 6.2, gravity: 0.4, jumpCost: 10, staminaRegen: 0.22, blockDrain: 0.07 },
  col: { push: { stand: { x: -22, w: 48, h: 96 }, crouch: { x: -26, w: 56, h: 66 } },
         hurt: { stand: [{ x: -26, y: -124, w: 54, h: 124 }, { x: 20, y: -80, w: 52, h: 60 }], crouch: [{ x: -34, y: -96, w: 76, h: 96 }] } },
  anims: {
    idle: { frames: 6, ticks: 12, loop: true }, walk: { frames: 12, ticks: 3, loop: true }, retreat: { frames: 12, ticks: 3, loop: true }, run: { frames: 8, ticks: 3, loop: true }, crouch: { frames: 4, ticks: 3 }, dashprep: { frames: 6, ticks: 3 },
    jump: { frames: 10, ticks: 5 }, landing: { frames: 6, ticks: 3 }, hit: { frames: 4, ticks: 3 }, heavyhit: { frames: 6, ticks: 4 }, guardbreak: { frames: 6, ticks: 7 }, phase: { frames: 6, ticks: 14 },
    intro: { frames: 12, ticks: 9 }, victory: { frames: 10, ticks: 8, loop: true }, ko: { frames: 12, ticks: 8 }, down: { frames: 12, ticks: 8 }, gem: { frames: 8, ticks: 11 }, start: { frames: 4, ticks: 3, cell: [230, 150], anchor: [105, 142] }, stop: { frames: 4, ticks: 3, cell: [230, 150], anchor: [105, 142] }, rstart: { frames: 4, ticks: 3, cell: [230, 150], anchor: [105, 142] }, rstop: { frames: 4, ticks: 3, cell: [230, 150], anchor: [105, 142] },
    attack: { frames: 6 }, high: { frames: 10 }, low: { frames: 8 }, special1: { frames: 6 }, special2: { frames: 6 }, block: { frames: 6, ticks: 3 }, lowblock: { frames: 6, ticks: 3 }, impale: { frames: 6 }, leap: { frames: 3, ticks: 6 }, phantom: { frames: 8 }, counter: { frames: 8 } },
  moves: {
    // DESIGN: PRECISION STRIKE - fast, controlled claw strike
    attack: { anim: 'attack', name: 'PRECISION STRIKE', level: 'mid', seq: [0,1,2,3,4,5], ticks: [6,5,4,3,5,8], active: [3,3], vx: [0,0,1.2,0.6,0,0], box: { x: 30, y: -100, w: 41, h: 54 }, dmg: 6, hitstun: 15, blockstun: 9, kb: 2.2, hitstop: 5, stamina: 8, bio: 5, sfx: 'whip' },
    // DESIGN: DOUBLE EXECUTION - two alternating precision strikes with a visible reset between them
    high: { anim: 'high', name: 'DOUBLE EXECUTION', level: 'mid', seq: [0,1,2,3,4,5,6,7,8,9], ticks: [6,4,3,3,8,6,3,3,6,10], active: [2,2], active2: [6,6], vx: [0,0,1,0.5,0,0,0.9,0.5,0,0], box: { x: 30, y: -100, w: 64, h: 54 }, dmg: 6, hitstun: 14, blockstun: 9, kb: 2.2, hitstop: 5, stamina: 12, bio: 5, sfx: 'whip' },
    // DESIGN: LOW TENDRIL SWEEP - a rear tendril sweeps the floor
    low: { anim: 'low', name: 'LOW TENDRIL SWEEP', level: 'low', seq: [0,1,2,3,4,5,6,7], ticks: [7,6,3,3,4,6,8,10], active: [3,4], vx: [0,0,0,0.3,0.3,0,0,0], box: { x: 20, y: -26, w: 46, h: 26 }, dmg: 6, hitstun: 16, blockstun: 10, kb: 2.4, hitstop: 6, stamina: 10, bio: 5, sfx: 'whip' },
    // DESIGN: EXTINCTION PROTOCOL (signature) - stationary; core intensifies, tendrils spread; a telegraphed sequence of tendril and energy strikes ending in a discharge. NOT invulnerable. After it: core dims,
    // posture unstable, defensive efficiency down (frames 12-15 = the counterattack window)
    special1: { anim: 'special1', name: 'EXTINCTION PROTOCOL', icon: 'assets/ui/icon_lunge.png', level: 'mid', seq: [0,1,2,3,4,5], ticks: [16,12,8,8,10,26], active: [2,3], active2: [4,4],
      box: { x: 10, y: -110, w: 150, h: 110 }, dmg: 7, hitstun: 16, blockstun: 10, kb: 2.4, hitstop: 6, stamina: 26, bioCost: 50, bio: 0, sfx: 'chomp', recovery: { open: [5, 5] }, finisher: { frame: 4, dmg: 13, kb: 4.5 } },
    // DESIGN: CORE DISCHARGE - a concentrated energy projectile
    special2: { anim: 'special2', name: 'CORE DISCHARGE', level: 'mid', proj: true, projKind: 'void', seq: [0,1,2,3,4,5], ticks: [8,7,7,8,6,16], active: [4,4], box: { x: 44, y: -88, w: 300, h: 40 }, dmg: 7, hitstun: 15, blockstun: 9, kb: 2.0, hitstop: 5, stamina: 12, bioCost: 20, bio: 0, sfx: 'swing',
      spawn: [{ seq: 4, x: 110, y: -74, vx: 3.6, w: 22, h: 22 }] }
  }
};
BTK.creatures.sovereign.id = 'sovereign';
