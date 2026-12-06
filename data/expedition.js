/* REMOTE EXPEDITIONS (prototype, branch prototype/topdown-expeditions).
   Every tunable number of the top-down expedition lives here. All values are PROVISIONAL balancing numbers for the playtest, not design decisions.
   Units: pixels, ticks (60 per second) unless a name says seconds. Nothing in this file touches fighting, evolution or the save format.

   Resource mapping (existing systems are reused, nothing new is added to the save):
     biomass  -> B.MATERIALS.biomass (the lab's COMMON BIOMASS: feeding, evolution catalysts, market)
     genetic  -> B.MATERIALS.neural  (NEURAL TISSUE: the lab's genetic-sample material, used by adaptations and evolution)
     scrap    -> money               (there is no scrap material in the lab, so scrap is sold to the lab at once: $ per unit below) */
window.BTK = window.BTK || {};
BTK.EXPEDITION = {
  tile: 16,                               // logical tile (collision / generator)
  zoom: 2,                                // the world is drawn at this integer zoom: 16 logical px = a 32 px art tile
  room: { w: 20, h: 13 },                 // tiles per room (320 x 208 px)
  grid: { w: 4, h: 3 },                   // rooms are placed on this grid
  rooms: { min: 5, max: 8 },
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
    extractTime: 80,                      // ticks standing on the pad with the extract key held
    hurtGrace: 40                         // invulnerable ticks after being hit
  },
  // battery use per SECOND (applied per tick / 60): the clock of the whole run (~5 minutes of continuous movement)
  drain: { idle: 0.12, move: 0.2, harvest: 0.15 },
  // collectible resources: weight = cargo units used by one unit, value = lab value shown on the HUD
  resources: {
    biomass: { name: 'BIOMASS', short: 'BIO', weight: 1, col: '#c8553a', lab: 'biomass', amount: [3, 5] },
    genetic: { name: 'GENETIC SAMPLE', short: 'GEN', weight: 2, col: '#b070d0', lab: 'neural', amount: [1, 2] },
    scrap: { name: 'SCRAP METAL', short: 'SCR', weight: 2, col: '#9aa4b0', lab: 'money', moneyPer: 14, amount: [1, 3] }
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
    extraction: { nodes: [0, 1], predators: [0, 0], scavengers: [0, 1], pools: [0, 0], stamps: [2, 3] }
  },
  // the rooms between entrance and extraction: required templates first, then weighted filler
  filler: { standard: 0.4, resource: 0.25, hazard: 0.15, hostile: 0.2 }
};
