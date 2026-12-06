/* THE BASTION - Fight 05 of the championship (Stage V, arena: The Foundry). THE LIVING FORTRESS: defensive tank and counterattacker. Playable (some sheets are stand-ins built by tools/anim/standin_attacks.py); earlier note: not playable: its entry in BTK.LAB.champ is available:false
   until the attack, special and block sheets are supplied (the sheets for those slots are PLACEHOLDERS: idle frame 0 repeated, see tools/anim/bastion.py). Everything below marked DESIGN is a
   proposed value to balance against the existing combat system once the attack art exists; nothing here has been tuned or play-tested.
   Art: the approved full-size art mirrored to face right and reduced with a box filter (tools/anim/final4_base.py); non-attack animations are rigged locally (tools/anim/bastion.py).
   Engine move slots are attack / high / low / special1 / special2. Mapping of the nine designed attacks:
     attack   = HORN JAB (6)            high     = CRUSHING BITE (6)         low      = LOW HORN SWEEP (8)
     special1 = SEISMIC CRUSH (12, signature)                                  special2 = FORTRESS CHARGE (10)
     CARAPACE BASH (8) and COUNTER CRUSH (8) have no engine slot yet: sprite slots exist (bash uses 'attack' variants later, 'counter' sheet reserved); the engine needs a counter-after-block trigger. Pending decision.
   Boxes are sprite pixels from the feet anchor, facing RIGHT. */
/* hp and damage were scaled after simulating the fight (tools/ladder_sim.js). */
window.BTK = window.BTK || {};
BTK.creatures.bastion = {
  name: 'THE BASTION', short: 'BASTION', dir: 'assets/sprites/bastion/', nativeFacing: 1, cell: [240, 150], anchor: [120, 138], lazy: true,
  portrait: 'assets/ui/portrait_bastion.png', shadow: 70, bright: 1.1, arena: 'foundry',
  ai: { aggression: 0.05, block: 0.4, think: 6 },
  // DESIGN targets: vitality very high, strength high, agility very low, endurance exceptional
  stats: { hp: 129, stamina: 130, bio: 100, bioStart: 20, speed: 0.8, backSpeed: 0.7, jumpV: 4.4, gravity: 0.4, jumpCost: 16, staminaRegen: 0.2, blockDrain: 0.05 },
  col: { push: { stand: { x: -44, w: 92, h: 70 }, crouch: { x: -46, w: 96, h: 56 } },
         hurt: { stand: [{ x: -84, y: -112, w: 150, h: 112 }, { x: 52, y: -100, w: 44, h: 100 }], crouch: [{ x: -86, y: -92, w: 168, h: 92 }] } },
  anims: {
    idle: { frames: 8, ticks: 8, loop: true }, walk: { frames: 4, ticks: 10, loop: true }, retreat: { frames: 8, ticks: 6, loop: true }, crouch: { frames: 4, ticks: 3 }, dashprep: { frames: 6, ticks: 4 },
    jump: { frames: 8, ticks: 6 }, landing: { frames: 6, ticks: 4 }, hit: { frames: 4, ticks: 3 }, heavyhit: { frames: 6, ticks: 4 }, guardbreak: { frames: 6, ticks: 7 }, intro: { frames: 10, ticks: 8 },
    victory: { frames: 8, ticks: 8, loop: true }, ko: { frames: 10, ticks: 8 },
    // PENDING SHEETS (placeholders, idle frame 0): attack, high, low, special1, special2(charge), block, lowblock, counter
    attack: { frames: 6 }, high: { frames: 6 }, low: { frames: 8 }, special1: { frames: 12 }, special2: { frames: 10 }, block: { frames: 6, ticks: 3 }, lowblock: { frames: 6, ticks: 3 }, counter: { frames: 8 } },
  moves: {
    // DESIGN: HORN JAB - lowers the head and thrusts the main horn
    attack: { anim: 'attack', name: 'HORN JAB', level: 'mid', seq: [0,1,2,3,4,5], ticks: [9,6,3,4,7,11], active: [2,3], vx: [0,0,0.7,0.7,0,0], box: { x: 70, y: -80, w: 92, h: 44 }, dmg: 7, hitstun: 16, blockstun: 10, kb: 2.2, hitstop: 6, stamina: 9, bio: 5, sfx: 'whip' },
    // DESIGN: CRUSHING BITE - mandibles snap shut
    high: { anim: 'high', name: 'CRUSHING BITE', level: 'mid', seq: [0,1,2,3,4,5], ticks: [10,6,3,3,8,12], active: [3,3], vx: [0,0,0,0.4,0,0], box: { x: 58, y: -60, w: 64, h: 50 }, dmg: 10, hitstun: 19, blockstun: 12, kb: 2.6, hitstop: 7, stamina: 12, bio: 6, sfx: 'chomp' },
    // DESIGN: LOW HORN SWEEP - horn sweeps close to the ground; a long recovery
    low: { anim: 'low', name: 'LOW HORN SWEEP', level: 'low', seq: [0,1,2,3,4,5,6,7], ticks: [8,8,4,3,3,7,9,12], active: [3,4], vx: [0,0,0,0.5,0.6,0,0,0], box: { x: 58, y: -30, w: 110, h: 30 }, dmg: 8, hitstun: 18, blockstun: 11, kb: 2.8, hitstop: 7, stamina: 13, bio: 6, sfx: 'whip' },
    // DESIGN: SEISMIC CRUSH (signature) - rears up, underside exposed (frames 3-5, the weak point), slams down: a ground shockwave that can be jumped; a long recovery
    special1: { anim: 'special1', name: 'SEISMIC CRUSH', icon: 'assets/ui/icon_lunge.png', level: 'low', seq: [0,1,2,3,4,5,6,7,8,9,10,11], ticks: [10,8,8,16,6,3,4,8,12,12,10,8], active: [6,7], vx: [0,0,0,0,0,0,0,0,0,0,0,0],
      box: { x: 20, y: -34, w: 190, h: 34 }, dmg: 15, hitstun: 26, blockstun: 16, kb: 4.5, hitstop: 10, stamina: 20, bioCost: 40, bio: 0, sfx: 'chomp', exposed: [3, 5] },
    // DESIGN: FORTRESS CHARGE - lowers, braces, charges forward
    special2: { anim: 'special2', name: 'FORTRESS CHARGE', level: 'mid', seq: [0,1,2,3,4,5,6,7,8,9], ticks: [10,8,6,4,3,3,4,10,12,12], active: [4,5], vx: [0,0,0,0,2.8,3.0,1.0,0,0,0], box: { x: 40, y: -90, w: 130, h: 82 }, dmg: 12, hitstun: 22, blockstun: 14, kb: 3.8, hitstop: 9, stamina: 18, bioCost: 25, bio: 0, sfx: 'chomp' }
  }
};
BTK.creatures.bastion.id = 'bastion';
