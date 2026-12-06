/* THE RAVAGER - Fight 06 of the championship (Stage V, arena: The Broken Cage). UNCHAINED INSTINCT: aggressive rushdown predator. Playable (some sheets are stand-ins built by tools/anim/standin_attacks.py); earlier note: not playable: BTK.LAB.champ has no available entry for it until the attack,
   special and block sheets are supplied (those sheets are PLACEHOLDERS: idle frame 0 repeated, see tools/anim/ravager.py). Values marked DESIGN are proposals to balance once the attack art exists.
   Engine move slots: attack = PREDATORY BITE (6) | high = CLAW RAKE (6) | low = LOW CLAW SWIPE (6) | special1 = FRENZIED PURSUIT (14, signature) | special2 = HUNTING POUNCE (10).
   DOUBLE RAKE (10), TAIL WHIP (8) and RETREATING SNAP (8) have no engine slot yet ('counter' sheet slot reserved for one of them); pending decision. Extra animations: run, dashprep, landing, heavyhit, exhaustion (after Frenzied Pursuit).
   Boxes are sprite pixels from the feet anchor, facing RIGHT. */
/* hp and damage were scaled after simulating the fight (tools/ladder_sim.js). */
window.BTK = window.BTK || {};
BTK.creatures.ravager = {
  name: 'THE RAVAGER', short: 'RAVAGER', dir: 'assets/sprites/ravager/', nativeFacing: 1, cell: [240, 150], anchor: [120, 138], lazy: true,
 
  portrait: 'assets/ui/portrait_ravager.png', shadow: 56, bright: 1.1, arena: 'brokencage',
  ai: { aggression: 0.4, block: 0.1, think: 3 },
  // DESIGN targets: vitality medium-high, strength very high, armor low, agility exceptional, endurance high, metabolism very high
  stats: { hp: 108, stamina: 120, bio: 100, bioStart: 50, speed: 2.0, backSpeed: 1.3, jumpV: 6.4, gravity: 0.4, jumpCost: 8, staminaRegen: 0.2, blockDrain: 0.1 },
  col: { push: { stand: { x: -34, w: 74, h: 62 }, crouch: { x: -36, w: 78, h: 46 } },
         hurt: { stand: [{ x: -74, y: -96, w: 124, h: 96 }, { x: 36, y: -118, w: 50, h: 70 }], crouch: [{ x: -76, y: -76, w: 150, h: 76 }] } },
  anims: {
    idle: { frames: 8, ticks: 5, loop: true }, walk: { frames: 10, ticks: 3, loop: true }, run: { frames: 10, ticks: 2, loop: true }, retreat: { frames: 8, ticks: 3, loop: true }, crouch: { frames: 4, ticks: 3 }, dashprep: { frames: 6, ticks: 3 },
    jump: { frames: 8, ticks: 5 }, landing: { frames: 6, ticks: 3 }, hit: { frames: 4, ticks: 3 }, heavyhit: { frames: 6, ticks: 4 }, exhaustion: { frames: 8, ticks: 8, loop: true }, guardbreak: { frames: 6, ticks: 7 },
    intro: { frames: 10, ticks: 8 }, victory: { frames: 10, ticks: 7, loop: true }, ko: { frames: 10, ticks: 8 },
    attack: { frames: 6 }, high: { frames: 6 }, low: { frames: 6 }, special1: { frames: 14 }, special2: { frames: 10 }, block: { frames: 6, ticks: 3 }, lowblock: { frames: 6, ticks: 3 }, counter: { frames: 8 } },
  moves: {
    // DESIGN: PREDATORY BITE - rapid forward bite
    attack: { anim: 'attack', name: 'PREDATORY BITE', level: 'mid', seq: [0,1,2,3,4,5], ticks: [5,3,2,3,5,7], active: [2,2], vx: [0,0,1.4,0.8,0,0], box: { x: 50, y: -92, w: 76, h: 44 }, dmg: 6, hitstun: 14, blockstun: 9, kb: 2.0, hitstop: 5, stamina: 7, bio: 5, sfx: 'chomp' },
    // DESIGN: CLAW RAKE - one front claw sweeps across
    high: { anim: 'high', name: 'CLAW RAKE', level: 'mid', seq: [0,1,2,3,4,5], ticks: [5,4,2,3,5,8], active: [2,3], vx: [0,0,1.0,0.7,0,0], box: { x: 46, y: -80, w: 80, h: 50 }, dmg: 7, hitstun: 15, blockstun: 9, kb: 2.2, hitstop: 5, stamina: 8, bio: 5, sfx: 'whip' },
    // DESIGN: LOW CLAW SWIPE - low attack at the lower body
    low: { anim: 'low', name: 'LOW CLAW SWIPE', level: 'low', seq: [0,1,2,3,4,5], ticks: [6,4,2,3,5,9], active: [2,3], vx: [0,0,0.9,0.6,0,0], box: { x: 44, y: -26, w: 84, h: 26 }, dmg: 6, hitstun: 14, blockstun: 9, kb: 2.0, hitstop: 5, stamina: 8, bio: 5, sfx: 'whip' },
    // DESIGN: FRENZIED PURSUIT (signature) - low growl tell (frames 1-3, ~28 ticks), several advancing strikes (4 x 2 contact frames), a final pounce, then EXHAUSTION (long recovery, see 'exhaustion')
    special1: { anim: 'special1', name: 'FRENZIED PURSUIT', icon: 'assets/ui/icon_lunge.png', level: 'mid', seq: [0,1,2,3,4,5,6,7,8,9,10,11,12,13], ticks: [10,10,8,4,3,5,3,5,3,6,6,4,12,26], active: [4,4], active2: [6,6], vx: [0,0,0,1.8,1.8,0.8,2.0,0.8,1.4,0.4,0,4.0,0,0],
      box: { x: 44, y: -86, w: 84, h: 70 }, dmg: 5, hitstun: 12, blockstun: 8, kb: 1.8, hitstop: 4, stamina: 22, bioCost: 40, bio: 0, sfx: 'chomp', finisher: { frame: 11, dmg: 13, kb: 4 } },
    // DESIGN: HUNTING POUNCE - compresses the rear legs and leaps; very punishable when it misses
    special2: { anim: 'special2', name: 'HUNTING POUNCE', level: 'mid', seq: [0,1,2,3,4,5,6,7,8,9], ticks: [9,7,3,3,3,3,4,10,12,12], active: [3,5], lift: [0,0,10,26,34,30,12,0,0,0], vx: [0,0,0,3.4,3.6,3.0,1.0,0,0,0], box: { x: 30, y: -90, w: 90, h: 74 }, dmg: 11, hitstun: 20, blockstun: 12, kb: 3.4, hitstop: 8, stamina: 14, bioCost: 25, bio: 0, sfx: 'chomp' }
  }
};
BTK.creatures.ravager.id = 'ravager';
