/* SECTOR 02 - DRAINAGE WORKS (Phase 6A: environment only, no monsters, preview/dev only, not part of the campaign).
   Same data-driven Hunt engine as Sector 01, with its own renderer (src/drain.js) and art (assets/drain, data/drain_atlas.js: sprites addressed by NAME).
   COLLISION is only `platforms` (one-way decks) and `ladders`; the floor is y=236 everywhere. Walls, pipes, props, water and doors never collide.
   HAZARDS (engine: Hunt.stepHazards in src/drain.js) are data: `water` spans on the floor and timed `steam` vents. They hurt but never knock out.
   Layout, rules and encounter slots: docs/DRAINAGE_WORKS_LAYOUT.md. Checked by tools/drain_check.js (attachments, reachability, hazards, extraction).
   Everything lives in world coordinates at scroll 1.00; only the painted far/mid layers and the foreground silhouettes parallax (0.15 / 0.40 / 1.15). */
window.BTK = window.BTK || {};
BTK.drainLevel = {
  id: 'S02', name: 'SECTOR 02 - DRAINAGE WORKS', ground: 236, tile: 36, main: 3800, width: 3800, top: -40,
  renderer: 'drain', openAtStart: true, quiet: true, preview: true,
  art: { dir: 'assets/drain', atlas: 'drainAtlas', layers: ['layer_deep', 'layer_mid', 'layer_mid', 'layer_fg'] }, contracts: [],
  parallax: { far: 0.15, mid: 0.40, rear: 0.65, world: 1.0, fg: 1.15 },
  zones: [
    { name: 'DRAINAGE ENTRANCE', x0: 0, x1: 520, safe: true }, { name: 'WASTEWATER CANAL', x0: 520, x1: 1720 }, { name: 'PUMPING STATION', x0: 1720, x1: 2520 },
    { name: 'FILTRATION CHAMBER', x0: 2520, x1: 3320 }, { name: 'EMERGENCY EXTRACTION', x0: 3320, x1: 3800, safe: true }
  ],
  // back walls: a band from `top` down to the floor. Openings are cut through it so the painted halls show (and scroll) behind the structure.
  walls: [
    { x0: 0, x1: 520, top: 44 }, { x0: 520, x1: 1720, top: 150 }, { x0: 1720, x1: 2520, top: 24 }, { x0: 2520, x1: 3320, top: 30 }, { x0: 3320, x1: 3800, top: 56 }
  ],
  // ceilings: `ceil` is the underside of the slab. kind 'vault' (canal) cuts one arch per bay between its columns; 'slab' is a flat ceiling with beams.
  rooms: [
    { x0: 0, x1: 520, ceil: 44, kind: 'slab' }, { x0: 520, x1: 1720, ceil: 30, kind: 'vault', spring: 112 }, { x0: 1720, x1: 2520, ceil: 24, kind: 'slab' },
    { x0: 2520, x1: 3320, ceil: 30, kind: 'slab' }, { x0: 3320, x1: 3800, ceil: 56, kind: 'slab' }
  ],
  // openings cut through a wall band (arch:true rounds the top). They are inside one wall band and clear of wall props (checked).
  openings: [
    { x0: 150, x1: 226, y0: 78, y1: 132 }, { x0: 330, x1: 430, y0: 84, y1: 236, arch: true },
    { x0: 1800, x1: 1900, y0: 66, y1: 150, arch: true }, { x0: 2240, x1: 2340, y0: 66, y1: 150, arch: true },
    { x0: 2580, x1: 2680, y0: 70, y1: 120, basin: true }, { x0: 2990, x1: 3150, y0: 70, y1: 134, arch: true, basin: true }, { x0: 3250, x1: 3310, y0: 70, y1: 120, basin: true }
  ],
  // columns stand between the ceiling and the floor; boundaries of the areas are doorways (posts, hazard lintel, dark opening)
  columns: [820, 1120, 1420, 1720, 2520, 3320],
  doorways: [{ x: 520, kind: 'grate', label: 'WASTEWATER CANAL' }, { x: 1720, kind: 'blast', label: 'PUMPING STATION' }, { x: 2520, kind: 'airlock', label: 'FILTRATION' }, { x: 3320, kind: 'gate', label: 'EMERGENCY EXTRACTION' }],
  // pipe runs: horizontal, start and end at a wall edge. risers go from a run down to a machine / deck.
  pipes: [{ x0: 0, x1: 520, y: 46 }, { x0: 1720, x1: 2520, y: 26 }, { x0: 1720, x1: 2520, y: 50 }, { x0: 2520, x1: 3320, y: 32 }, { x0: 3320, x1: 3800, y: 58 }],
  risers: [{ x: 2150, y0: 50, y1: 147 }, { x: 2262, y0: 50, y1: 152 }, { x: 2800, y0: 32, y1: 150 }],
  platforms: [
    // canal: bridges and broken sections over the contaminated water
    { id: 'k1', x: 735, w: 66, h: 28, kind: 'bridge' }, { id: 'k2', x: 790, w: 150, h: 56, kind: 'bridge' }, { id: 'k3', x: 960, w: 110, h: 56, kind: 'bridge' },
    { id: 'k4', x: 1130, w: 60, h: 28, kind: 'bridge' }, { id: 'k5', x: 1200, w: 140, h: 56, kind: 'bridge' }, { id: 'k6', x: 1355, w: 60, h: 28, kind: 'bridge' },
    { id: 'k7', x: 1475, w: 60, h: 28, kind: 'bridge' }, { id: 'k8', x: 1543, w: 110, h: 56, kind: 'bridge' },
    { id: 'm1', x: 1010, w: 100, h: 100, kind: 'catwalk', base: 'floor' },
    // pumping station: stairs-like steps to the gantry, then the high walkway over the machines
    { id: 'p1', x: 1760, w: 60, h: 28, kind: 'catwalk' }, { id: 'p2', x: 1820, w: 60, h: 56, kind: 'catwalk' }, { id: 'g1', x: 1880, w: 220, h: 84, kind: 'catwalk' }, { id: 'g2', x: 2120, w: 340, h: 112, kind: 'catwalk' },
    // filtration chamber: multi-elevation walkways, a broken section, an optional mezzanine
    { id: 'f1', x: 2540, w: 100, h: 28, kind: 'catwalk' }, { id: 'f2', x: 2650, w: 140, h: 56, kind: 'catwalk' }, { id: 'f3', x: 2800, w: 140, h: 84, kind: 'catwalk' },
    { id: 'f4', x: 2950, w: 150, h: 112, kind: 'catwalk' }, { id: 'f5', x: 3120, w: 100, h: 84, kind: 'catwalk' }, { id: 'f6', x: 3230, w: 60, h: 56, kind: 'catwalk' },
    { id: 'm3', x: 2820, w: 120, h: 150, kind: 'catwalk', base: 'f3' }
  ],
  ladders: [{ id: 'L1', x: 1098, from: 'floor', to: 'm1' }, { id: 'L2', x: 2440, from: 'floor', to: 'g2' }, { id: 'L3', x: 2830, from: 'floor', to: 'f3' }, { id: 'L4', x: 2830, from: 'f3', to: 'm3' }],
  solids: [{ id: 'gate', x: -100, w: 0, h: 0, closed: false }],
  bounds: { l: 24, r: 3776, deepR: 3776 },
  entrances: {}, breakables: [], waves: [], samples: {}, gateAfter: 99,
  // ---- hazards. water: contaminated wading depth on the floor (a deck keeps you out of it). steam: floor vents on a timed cycle.
  hazards: [
    { kind: 'water', id: 'W1', x0: 760, x1: 990 }, { kind: 'water', id: 'W2', x0: 1160, x1: 1410 }, { kind: 'water', id: 'W3', x0: 1490, x1: 1650 }, { kind: 'water', id: 'W4', x0: 2690, x1: 3150 },
    { kind: 'steam', id: 'V1', x: 1990, phase: 0 }, { kind: 'steam', id: 'V2', x: 2085, phase: 160 }, { kind: 'steam', id: 'V3', x: 2640, phase: 80 }, { kind: 'steam', id: 'V4', x: 3195, phase: 240 }
  ],
  // flowing outfalls into the canal and basins: x of the mouth, y of the mouth, surface it lands on
  falls: [{ x: 458, y: 148, to: 236, w: 16, small: true }, { x: 700, y: 132, to: 236, w: 22 }, { x: 1250, y: 132, to: 224, w: 26 }, { x: 1580, y: 132, to: 224, w: 22 }, { x: 2920, y: 118, to: 224, w: 18 }],
  // props. `at`: floor | deck:ID | wall (y given) | ceil | chain (lamp hanging from a ceiling chain). Checked by tools/drain_check.js.
  props: [
    // --- A. drainage entrance
    { s: 'airlock', x: 20, at: 'floor', extract: true, id: 'X0' }, { s: 'sign_bio', x: 100, at: 'wall', y: 96 }, { s: 'sign_warn', x: 262, at: 'wall', y: 96 }, { s: 'sign_arrow', x: 454, at: 'wall', y: 100 },
    { s: 'crate_steel', x: 170, at: 'floor' }, { s: 'crate_wood', x: 215, at: 'floor' }, { s: 'toolbox', x: 304, at: 'floor' }, { s: 'barrel', x: 262, at: 'floor' }, { s: 'console', x: 108, at: 'floor' },
    { s: 'lamp_strip', x: 90, at: 'ceil' }, { s: 'lamp_strip', x: 280, at: 'ceil' }, { s: 'cables', x: 205, at: 'ceil' }, { s: 'drain_round', x: 442, at: 'wall', y: 146 }, { s: 'lamp_cage', x: 288, at: 'wall', y: 74 },
    { s: 'barrier', x: 462, at: 'floor' },
    // --- B. wastewater canal: outfalls in the retaining wall, signs, lamps on the columns, debris on the dry stretches
    { s: 'outlet_fall', x: 690, at: 'wall', y: 160 }, { s: 'outlet_big', x: 1220, at: 'wall', y: 164 }, { s: 'drain_arch', x: 1550, at: 'wall', y: 182 }, { s: 'drain_moss', x: 582, at: 'wall', y: 160 },
    { s: 'sign_bio', x: 740, at: 'wall', y: 168 }, { s: 'sign_bio', x: 1145, at: 'wall', y: 168 }, { s: 'sign_bio', x: 1470, at: 'wall', y: 168 }, { s: 'sign_warn', x: 1660, at: 'wall', y: 172 },
    { s: 'rubble', x: 616, at: 'floor' }, { s: 'rocks', x: 1020, at: 'floor' }, { s: 'crate_moss', x: 1430, at: 'floor' }, { s: 'barrel_bio', x: 1448, at: 'floor' }, { s: 'rocks', x: 1650, at: 'floor' },
    { s: 'lamp_amber_a', x: 836, at: 'chain' }, { s: 'lamp_amber_b', x: 1136, at: 'chain' }, { s: 'lamp_amber_a', x: 1436, at: 'chain' },
    { s: 'valve', x: 1030, at: 'deck:m1' }, { s: 'gauge', x: 1062, at: 'deck:m1' },
    // --- C. pumping station
    { s: 'pump', x: 2135, at: 'floor' }, { s: 'boiler', x: 2235, at: 'floor' }, { s: 'generator', x: 2352, at: 'floor' }, { s: 'console', x: 2410, at: 'floor' },
    { s: 'gauge_cabinet', x: 1760, at: 'wall', y: 60 }, { s: 'gauge', x: 1930, at: 'wall', y: 90 }, { s: 'valve', x: 1965, at: 'wall', y: 90 }, { s: 'gauge', x: 2060, at: 'wall', y: 90 }, { s: 'valve', x: 2100, at: 'wall', y: 90 },
    { s: 'vent_grate', x: 2400, at: 'wall', y: 60 }, { s: 'lamp_red', x: 1740, at: 'wall', y: 66 }, { s: 'lamp_red', x: 2500, at: 'wall', y: 66 }, { s: 'panel_unit', x: 2362, at: 'wall', y: 100 },
    { s: 'sign_warn', x: 1920, at: 'wall', y: 40 }, { s: 'crate_big', x: 2468, at: 'floor' },
    // --- D. filtration chamber
    { s: 'tanks_twin', x: 2545, at: 'floor', id: 'broken' }, { s: 'reactor', x: 3215, at: 'floor' },
    { s: 'console', x: 2870, at: 'deck:f3' }, { s: 'console', x: 2878, at: 'deck:m3' }, { s: 'gauge_cabinet', x: 2940, at: 'wall', y: 40 },
    { s: 'sign_bio', x: 2700, at: 'wall', y: 140 }, { s: 'sign_warn', x: 3080, at: 'wall', y: 150 }, { s: 'lamp_amber_b', x: 2700, at: 'chain' }, { s: 'lamp_amber_a', x: 3100, at: 'chain' },
    { s: 'vent_grate', x: 2700, at: 'wall', y: 46 }, { s: 'junction', x: 3200, at: 'wall', y: 60 }, { s: 'rubble', x: 3000, at: 'floor' },
    // --- E. emergency extraction
    { s: 'console', x: 3480, at: 'floor', terminal: true }, { s: 'airlock', x: 3640, at: 'floor', extract: true, id: 'X1' }, { s: 'lamp_red', x: 3420, at: 'ceil' }, { s: 'lamp_red', x: 3700, at: 'ceil' },
    { s: 'sign_arrow', x: 3560, at: 'wall', y: 110 }, { s: 'sign_c3', x: 3440, at: 'wall', y: 110 }, { s: 'crate_steel', x: 3420, at: 'floor' }, { s: 'barrel', x: 3750, at: 'floor' }, { s: 'panel_unit', x: 3600, at: 'wall', y: 100 }
  ],
  // wall fans (blades animate), rotating emergency beacons, ceiling/pipe drips that land in the water or on the floor
  fans: [{ x: 2000, y: 34 }, { x: 2870, y: 40 }],
  beacons: [{ x: 3690, y: 58 }, { x: 3350, y: 58 }],
  drips: [{ x: 196, y: 46 }, { x: 300, y: 46 }, { x: 640, y: 30 }, { x: 905, y: 30 }, { x: 1205, y: 30 }, { x: 1505, y: 30 }, { x: 1790, y: 52 }, { x: 1955, y: 52 }, { x: 2205, y: 52 }, { x: 2590, y: 34 }, { x: 2760, y: 34 }, { x: 3060, y: 34 }, { x: 3490, y: 60 }],
  railings: [],
  // encounter slots for Phase 6B (no monsters now): where an aquatic parasite and an armored patroller will fit. Space is reserved; nothing spawns.
  encounters: [
    { id: 'AQ1', kind: 'aquatic parasite', x0: 1160, x1: 1410, note: 'W2 channel with bridge k5 above and dry island to the west' },
    { id: 'AQ2', kind: 'aquatic parasite', x0: 2690, x1: 3150, note: 'W4 filtration channel under the walkways' },
    { id: 'AP1', kind: 'armored patroller', x0: 1780, x1: 2110, note: 'open pump-station floor, steps and gantry on the left, machines on the right' },
    { id: 'AP2', kind: 'armored patroller', x0: 2520, x1: 2690, note: 'dry floor at the chamber entrance' }
  ],
  start: { x: 140 }, extract: [{ id: 'X0', x: 62 }, { id: 'X1', x: 3682 }],
  sector: { n: 2, minStage: 2, difficulty: 2, enemies: [], resources: [] }
};
