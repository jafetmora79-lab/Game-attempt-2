/* REMOTE EXPEDITIONS (prototype, branch prototype/topdown-expeditions).
   Every tunable number of the top-down expedition lives here. All values are PROVISIONAL balancing numbers for the playtest, not design decisions.
   Units: pixels, ticks (60 per second) unless a name says seconds. Nothing in this file touches fighting, evolution or the save format.

   Resources map onto the lab's own materials (see `resources.lab`); scrap has no lab material, so it is sold at once ($ per unit below).
   LEVELS: each level only yields its own materials, so repeating an early level can never pay for the later evolutions. */
window.BTK = window.BTK || {};
BTK.EXPEDITION = {
  tile: 16,                               // logical tile (collision / generator)
  zoom: 1.5,                              // exploration camera: 16 logical px = a 24 px screen tile
  room: { w: 20, h: 13 },                 // tiles per room (320 x 208 px)
  grid: { w: 4, h: 3 },                   // rooms are placed on this grid
  rooms: { min: 6, max: 9 },
  doorWidth: 3,                           // tiles
  // room shapes (weights) and rooms inside rooms; fog of war radius
  shapes: { rect: 0.18, L: 0.2, cross: 0.12, octagon: 0.16, pillars: 0.14, cave: 0.2 },
  chambers: { chance: 0.9, w: [3, 5], h: [2, 3], nodes: [1, 2], guard: 0.4 },
  vision: { radius: 5 },
  // the robot (a vulnerable collector, not a fighter)
  robot: {
    hull: 100, battery: 100, cargo: 20,
    speed: 1.5,                           // px per tick at full input (90 px/s)
    accel: 0.2, decel: 0.28,              // px per tick^2
    size: 12,                             // collision box (the track footprint)
    harvestTime: 54,                      // ticks to harvest one node at harvestSpeed 1 (0.9 s)
    harvestSpeed: 1,
    harvestReach: 22,                     // px from the robot centre to a node / stunned creature
    pulseCooldown: 360, pulseRadius: 58, pulseCost: 7, pulseStun: 110, pulsePush: 9,
    lures: 0,                             // decoys per run (only the DECOY LURE module gives any)
    extractTime: 80,                      // ticks standing on the pad with the extract key held
    hurtGrace: 40                         // invulnerable ticks after being hit
  },
  // battery use per SECOND (applied per tick / 60): the clock of the whole run (about 1 battery per second of driving)
  drain: { idle: 0.35, move: 0.65, harvest: 0.4 },
  // THE DRONE comes in three builds (bought at the EXPLORE tab with money and scrap). Its battery number is also its seconds of steady driving.
  drones: [null,
    { name: 'MK I', hull: 60, battery: 100, cargo: 10 },
    { name: 'MK II', hull: 100, battery: 150, cargo: 14, cost: { money: 300, scrap: 10 } },
    { name: 'MK III', hull: 150, battery: 200, cargo: 20, cost: { money: 800, scrap: 20 } }],
  // DRONE MODULES (bought in the drone bay with money and scrap, three levels each; level N needs the MK N drone). They stack on the MK tier. add = flat bonus, mul = multiplier.
  modules: [
    { id: 'arm', desc: 'Harvests faster', name: 'HARVESTER ARM', key: 'harvestSpeed', mul: [1.25, 1.5, 1.75], fmt: 'HARVEST SPEED', cost: [{ money: 120, scrap: 6 }, { money: 260, scrap: 14 }, { money: 450, scrap: 24 }] },
    { id: 'rack', desc: 'Carries more loot per run', name: 'CARGO RACK', key: 'cargo', add: [3, 6, 10], fmt: 'CARGO', cost: [{ money: 100, scrap: 5 }, { money: 240, scrap: 12 }, { money: 420, scrap: 22 }] },
    { id: 'cap', desc: 'Bigger battery, so you stay out longer', name: 'CAPACITOR', key: 'battery', add: [20, 40, 60], fmt: 'BATTERY', cost: [{ money: 110, scrap: 6 }, { money: 250, scrap: 13 }, { money: 430, scrap: 23 }] },
    { id: 'coil', desc: 'Your pulse is ready again sooner', name: 'PULSE COIL', key: 'pulseCooldown', mul: [0.8, 0.65, 0.5], fmt: 'PULSE RECHARGE', cost: [{ money: 130, scrap: 7 }, { money: 270, scrap: 15 }, { money: 470, scrap: 26 }] },
    { id: 'scan', desc: 'See farther in the dark', name: 'SCANNER', key: 'vision', add: [1, 2, 3], fmt: 'VIEW RANGE', cost: [{ money: 140, scrap: 8 }, { money: 280, scrap: 16 }, { money: 480, scrap: 28 }] },
    { id: 'lure', desc: 'Drops a beacon that draws hunters away', name: 'DECOY LURE', key: 'lures', add: [1, 2, 3], fmt: 'DECOYS PER RUN', cost: [{ money: 150, scrap: 8 }, { money: 300, scrap: 16 }, { money: 500, scrap: 26 }] },     // a new ACTION: drop a noisy beacon that draws hunters away from you
    { id: 'plate', desc: 'The drone survives more damage', name: 'HULL PLATING', key: 'hull', add: [15, 30, 50], fmt: 'HULL', cost: [{ money: 120, scrap: 6 }, { money: 260, scrap: 14 }, { money: 440, scrap: 24 }] }],
  extractor: { name: 'TISSUE EXTRACTOR', cost: { money: 200, scrap: 10 } },      // cut one muscle or bone from a hunter the pulse has stunned
  saw: { name: 'BONE SAW', cost: { money: 150, scrap: 5 } },          // without it nothing can be cut from a boss
  lure: { cost: 4, time: 420, radius: 150, speed: 1.15 },               // the decoy: battery to drop it, ticks it lasts, how far its noise carries, how fast hunters go to it
  cache: { extra: 2, noise: 300 },                                       // the TRAPPED CACHE: one extra-rich pod in one chamber per level; cracking it sets off every hunter this close
  cells: { count: 2, charge: 30 },                                       // spare battery cells lying in side rooms
  relayTime: 150, relayNoise: 260,                                       // starting a power relay takes this long and draws every hunter this close
  repeatPay: 0.5,                                                        // a boss killed again gives this share of its haul
  // collectible resources: weight = cargo units used by one unit, value = lab value shown on the HUD
  resources: {
    biomass: { name: 'BIOMASS', short: 'BIO', weight: 1, col: '#c8553a', lab: 'biomass', use: 'The basic food of 007.', amount: [3, 5] },
    muscle: { name: 'MUSCLE TISSUE', short: 'MUS', weight: 2, col: '#d4607a', lab: 'muscle', use: 'Rich food, and a catalyst for evolving.', amount: [1, 2] },
    bone: { name: 'BONE', short: 'BONE', weight: 2, col: '#e0d4b0', lab: 'bone', use: 'Food, and a catalyst for evolving.', amount: [1, 3] },
    genetic: { name: 'NEURAL TISSUE', short: 'NEU', weight: 2, col: '#8fd0f0', lab: 'neural', use: 'Food, and the catalyst of the later forms.', amount: [1, 2] },     // level 2 only
    sample: { name: 'RARE SAMPLE', short: 'RARE', weight: 3, col: '#f0d060', lab: 'rare', use: 'The richest food, needed for the final form.', amount: [1, 1] },     // level 3 only
    scrap: { name: 'SCRAP METAL', short: 'SCR', weight: 1, col: '#9aa4b0', lab: 'scrap', use: 'Builds and upgrades the drone and its bone saw. Not food.', amount: [1, 3] }          // builds and upgrades the drone
  },
  // `lore` is the approved level description (DEFINITIVE NARRATIVE REVISION). No screen has a description slot yet, so it is data only (kept in the story bible).
  // level 1: what lies on the floor (weights), what the hidden chambers hold, and which boss waits at the far end
  levels: [null, { id: 1, name: 'COLD STORAGE', lore: "Once used to preserve biological specimens awaiting disposal, these chambers have remained frozen since the facility was abandoned. The organisms inside have adapted to temperatures that should have killed them. Some are no longer confined to their original storage units.", mix: { biomass: 0.4, muscle: 0.24, bone: 0.2, scrap: 0.16 }, chamberMix: { muscle: 0.4, bone: 0.4, scrap: 0.2 }, boss: 'frostback', part: 'FROZEN ORGAN', danger: 2, lock: { relays: 2 } },
    // level 2: neural tissue; more toxic rooms; the drone needs level 1's keycard (`needs`)
    { id: 2, name: 'INCUBATION WING', lore: "A discontinued research facility dedicated to accelerated biological reproduction. Its nutrient systems continued operating long after the personnel evacuated. Something inside has been breeding ever since.", mix: { biomass: 0.36, genetic: 0.4, scrap: 0.24 }, chamberMix: { genetic: 0.75, scrap: 0.25 }, boss: 'broodmother', part: 'EGG SAC', danger: 3, needs: 1, lock: { elite: true },
      filler: { standard: 0.3, resource: 0.25, hazard: 0.3, hostile: 0.15 } },
    // level 3: rare samples; hunters (predators that see further, run faster and give up late) and a battery that drains faster; clearing it ends the expeditions
    { id: 3, name: "VOSS'S VAULT", lore: "Formerly the most restricted section of Voss Biotech's underground research network. The facility was sealed after repeated attempts to contain rapidly adapting organisms ended in failure. Its surviving experiments have spent years learning how to overcome the systems designed to imprison them.", mix: { biomass: 0.52, sample: 0.1, scrap: 0.38 }, chamberMix: { sample: 0.3, scrap: 0.7 }, boss: 'warden', part: 'ARMOUR PLATE', danger: 5, needs: 2, lock: { relays: 2, elite: true, alarm: true },
      filler: { standard: 0.2, resource: 0.15, hazard: 0.1, hostile: 0.55 }, predator: { detect: 108, giveUp: 180, leash: 240, chaseSpeed: 1.35, damage: 20 }, drain: 1.5,
      extraHunters: 3, rare: [0, 0, 0.06, 0.12] }],      // extraHunters: added on every floor; rare: this level's own share of ordinary nodes turned into samples, per floor,
  /* THE FROSTBACK: the robot cannot hurt it head on. It lines up and charges; a charge that ends in a wall or pillar leaves it stunned, and the robot cuts one piece off (harvest key: level 1's are the frozen organs in its back; `plates` counts them). Three cuts kill it.
     `plate` goes into the haul for every plate, `core` on the kill, `first` only the first time the level is ever cleared (with the keycard to the next level). */
  boss: {
    frostback: { name: 'THE FROSTBACK', title: 'WHAT THE FREEZERS KEPT', plates: 3, size: 22, stalkSpeed: 0.55, windup: 48, chargeSpeed: 3.3, stun: 170, minCharge: 28, recover: 50, damage: 22, touch: 10, cutTime: 70, rage: 0.12, chill: 1.5,      // CHILL: the battery drains 1.5x inside its lair while it is awake
      plate: { bone: 2, muscle: 1 }, core: { muscle: 3, bone: 2 }, first: { rare: 1, money: 150 } },
    /* THE BROOD MOTHER: the same fight, plus eggs. While awake she lays one every `every` ticks; an egg left alone hatches into a small predator after `hatch` ticks. A pulse crushes the eggs in range. */
    broodmother: { name: 'THE BROOD MOTHER', title: 'SHE NEVER STOPPED BREEDING', plates: 3, size: 22, stalkSpeed: 0.64, windup: 40, chargeSpeed: 3.6, stun: 140, minCharge: 28, recover: 42, damage: 26, touch: 11, cutTime: 70, rage: 0.16,
      eggs: { every: 150, hatch: 240, max: 4, bite: 8, yolk: 6 }, plate: { neural: 1, biomass: 2 }, core: { neural: 3 }, first: { rare: 1, money: 250 } },
    // THE WARDEN: the plain charge fight, faster and harder hitting; its three power cores are what gets cut
    warden: { name: 'THE WARDEN', title: "VOSS'S LAST LOCK", plates: 3, size: 22, stalkSpeed: 0.74, windup: 36, chargeSpeed: 3.9, stun: 118, minCharge: 28, recover: 36, damage: 31, touch: 14, cutTime: 70, rage: 0.2, double: 2,      // OVERLOAD: with one power core left it charges twice in a row
      plate: { biomass: 3 }, core: { rare: 1 }, first: { rare: 3, money: 500 } }
  },
  // MULTI-FLOOR EXPEDITIONS: after the first evolution a lift at the end of each floor offers EXTRACT or DESCEND. All tuning is here; set enabled:false for the old single-floor trips.
  descent: {
    enabled: true, floors: 3,
    transfer: [0, 6, 8, 12],                 // cargo SPACE (by weight, per drone tier) that can be sent up to the lab at each intermediate lift
    battery: 0.15,                           // share of the maximum battery the lift restores on each descent (no hull repair)
    names: [null, ['STORAGE SECTOR', 'FROZEN CONTAINMENT', 'DEEP FREEZE'], ['INCUBATION SECTOR', 'EXPERIMENTAL HATCHERY', 'BREEDING CHAMBER'], ['SECURITY SECTOR', 'RESTRICTED RESEARCH', 'CLASSIFIED CONTAINMENT']],
    // per floor (index = floor): threat = extra hunters (share of the floor's own count), mat = material amount multiplier, rare = share of ordinary nodes turned into the level's best material, drain = battery drain multiplier, dark = extra fog
    floor: [null, { threat: 1, mat: 1, rare: 0, drain: 1 }, { threat: 1.15, mat: 1.25, rare: 0.15, drain: 1.08, boss: { windup: 0.94, chargeSpeed: 1.05, damage: 1.1 } }, { threat: 1.35, mat: 1.5, rare: 0.3, drain: 1.18, boss: { windup: 0.88, chargeSpeed: 1.1, damage: 1.2, stalkSpeed: 1.08 } }],
    best: [null, 'bone', 'genetic', 'sample'],   // the level's richest ordinary material
    danger: [null, 'LOW', 'MODERATE', 'HIGH'], reward: [null, 'STANDARD', 'RICHER', 'RICHEST']
  },
  // hostile organisms
  scavenger: { speed: 0.55, flee: 1.35, fleeRange: 70, calmRange: 120, biomass: 2, stunMul: 1.4, size: 8 },
  predator: {
    patrolSpeed: 0.6, chaseSpeed: 1.15, returnSpeed: 1.0, detect: 78, giveUp: 130, leash: 160, territory: 72,
    attackRange: 17, windup: 22, damage: 14, cooldown: 70, calm: 150, push: 6, size: 12
  },
  hazard: { dps: 6 },                      // hull per second standing in toxic fluid
  // which room templates appear, and what each one contains (the layout always has an entrance and an extraction chamber)
  templates: {
    entrance: { nodes: [1, 1], predators: [0, 0], scavengers: [0, 0], pools: [0, 0], stamps: [2, 4] },
    resource: { nodes: [3, 5], predators: [0, 0], scavengers: [0, 1], pools: [0, 0], stamps: [3, 6] },
    standard: { nodes: [1, 2], predators: [0, 0], scavengers: [0, 2], pools: [0, 0], stamps: [4, 8] },
    hazard: { nodes: [2, 3], predators: [0, 0], scavengers: [0, 1], pools: [2, 4], stamps: [1, 3] },
    hostile: { nodes: [2, 3], predators: [1, 2], scavengers: [0, 1], pools: [0, 0], stamps: [2, 5] },
    extraction: { nodes: [0, 1], predators: [0, 0], scavengers: [0, 1], pools: [0, 0], stamps: [2, 3] },
    boss: { nodes: [0, 0], predators: [0, 0], scavengers: [0, 0], pools: [0, 0], stamps: [0, 0] }
  },
  // the rooms between entrance and extraction: required templates first, then weighted filler
  filler: { standard: 0.4, resource: 0.25, hazard: 0.15, hostile: 0.2 }
};
