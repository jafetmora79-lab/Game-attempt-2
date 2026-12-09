/* SECTOR 02 - DRAINAGE WORKS (architectural rebuild of Phase 6A: environment only, no monsters, preview/dev only, not part of the campaign).
   Same data-driven Hunt engine as Sector 01, with its own renderer (src/drain.js) and art (assets/drain, data/drain_atlas.js: sprites addressed by NAME).

   THE FLOOR IS NOT FLAT ANY MORE. Every y in this file is an absolute world coordinate (y grows downward) and everything is resolved from the local geometry:
   - `terrain`  the ground profile, left to right with no gap. A segment is flat (y0 === y1) or a ramp. Where two segments meet at different heights that is a
                vertical face: a wall the specimen cannot walk through (it can jump onto a ledge no higher than its jump). Basins are simply terrain that dips.
   - `basins`   water volumes. The surface is a single y. The water fills every x where the ground lies below it; standing deeper than the surface is wading (damage).
   - `platforms` one-way decks (bridges, gantries, stair flights). `y` is the walking surface; a stair flight has y0/y1 (a sloped deck).
   - `rooms`    the five spaces: ceiling underside, wall material, openings, pilasters. Above the ceiling is solid mass, below the terrain is solid mass.
   - `foundations` concrete plinths on the rear apron that carry the machinery (set back from the walking plane, so nothing is walked through).
   Collision = terrain + platforms + ladders. Pipes, walls, machinery, props and water volumes never collide; hazards read basins/vents directly.
   Layout, rules and encounter slots: docs/DRAINAGE_WORKS_LAYOUT.md. Checked by tools/drain_check.js (geometry, attachments, reachability, hazards, extraction). */
window.BTK = window.BTK || {};
(function () {
  const F = 236, U = 196, BF = 292, WS = 270, GY = 176;          // main floor, canal landings, basin floor, water surface, gantry deck
  const D1 = 510, D2 = 1830, D3 = 2580, D4 = 3420, W = 3800;       // doorways (centres) and level width
  const terrain = [
    { x0: 0, x1: 600, y0: F, y1: F, k: 'floor' },
    { x0: 600, x1: 690, y0: F, y1: U, k: 'ramp' },                 // the entrance corridor climbs into the canal hall
    { x0: 690, x1: 790, y0: U, y1: U, k: 'landing' },
    { x0: 790, x1: 950, y0: U, y1: BF, k: 'bank' },                // sloped service bank down into the canal basin
    { x0: 950, x1: 1620, y0: BF, y1: BF, k: 'basin' },
    { x0: 1620, x1: 1680, y0: U, y1: U, k: 'landing' },            // vertical quay wall at x=1620
    { x0: 1680, x1: 1760, y0: U, y1: F, k: 'ramp' },
    { x0: 1760, x1: 2790, y0: F, y1: F, k: 'floor' },              // pumping station floor continues under the filtration stairs
    { x0: 2790, x1: 2870, y0: F, y1: BF, k: 'bank' },
    { x0: 2870, x1: 3202, y0: BF, y1: BF, k: 'basin' },            // filtration reservoir
    { x0: 3202, x1: W, y0: F, y1: F, k: 'floor' }
  ];
  const rooms = [
    { id: 'entrance', name: 'DRAINAGE ENTRANCE', x0: 0, x1: D1, ceil: 124, wall: 'panel', mood: 'security corridor' },
    { id: 'canal', name: 'WASTEWATER CANAL', x0: D1, x1: D2, ceil: -10, wall: 'brick', mood: 'flooded arcade hall' },
    { id: 'pump', name: 'PUMPING STATION', x0: D2, x1: D3, ceil: 14, wall: 'mixed', mood: 'machine hall' },
    { id: 'filter', name: 'FILTRATION CHAMBER', x0: D3, x1: D4, ceil: 34, wall: 'brick', mood: 'reservoir room' },
    { id: 'extract', name: 'EMERGENCY EXTRACTION', x0: D4, x1: W, ceil: 112, wall: 'panel', mood: 'reinforced security chamber' }
  ];
  window.BTK.drainLevel = {
    id: 'S02', name: 'SECTOR 02 - DRAINAGE WORKS', intro: 'SECTOR 02 - DRAINAGE WORKS', ground: F, tile: 36, main: W, width: W, top: -70, maxY: 60, camFeet: 236, geo: 2,
    // camera: over the two water basins the view drops so the walkway sits in the upper part of the screen and the water below it stays visible
    camBias: [{ x0: 790, x1: 1620, dy: 62 }, { x0: 2790, x1: 3202, dy: 62 }],
    renderer: 'drain', openAtStart: true, quiet: true, preview: true,
    art: { dir: 'assets/drain', atlas: 'drainAtlas', layers: ['layer_deep', 'layer_mid', 'layer_mid', 'layer_fg'] }, contracts: [],
    parallax: { far: 0.15, mid: 0.40, rear: 0.65, world: 1.0, fg: 1.15 },
    levels: { F, U, BF, WS, GY },
    zones: rooms.map((r, i) => ({ name: r.name, x0: r.x0, x1: r.x1, safe: i === 0 || i === 4 })),
    terrain, rooms,
    walls: rooms.map(r => ({ x0: r.x0, x1: r.x1, top: r.ceil })),
    // water volumes: the surface is `surface`; the basin floor is the terrain beneath
    basins: [{ id: 'B1', name: 'canal', x0: 790, x1: 1620, surface: WS, floor: BF }, { id: 'B2', name: 'reservoir', x0: 2790, x1: 3202, surface: WS, floor: BF }],
    // openings cut through the back wall: the painted flooded hall shows (and scrolls) behind. arch:true rounds the top.
    openings: [{ x0: 560, x1: 808, y0: -4, y1: 104, arch: true }, { x0: 872, x1: 1138, y0: -4, y1: 104, arch: true }, { x0: 1202, x1: 1468, y0: -4, y1: 104, arch: true }, { x0: 1532, x1: 1780, y0: -4, y1: 104, arch: true }],
    // pilasters: structural piers built into the back wall (they carry the vault, they are not on the walking plane)
    pilasters: [{ x: 840 }, { x: 1170 }, { x: 1500 }],
    // doorways between the rooms: a partition pier on each side, a lintel and the door unit. Each stands on a flat stretch of floor.
    doors: [{ id: 'D1', x: D1, kind: 'blast', label: 'CANAL' }, { id: 'D2', x: D2, kind: 'airlock', label: 'PUMPING' }, { id: 'D3', x: D3, kind: 'grate', label: 'FILTRATION' }, { id: 'D4', x: D4, kind: 'gate', label: 'EXTRACTION' }],
    // concrete plinths along the rear apron: machinery stands on these (30 px above the walking floor, set back from it)
    foundations: [{ id: 'pl1', x0: 2040, x1: 2500, y: 206 }, { id: 'pl2', x0: 2622, x1: 2718, y: 206 }, { id: 'pl3', x0: 3272, x1: 3372, y: 206 }],
    // pipe network. run: horizontal line (y = centre). drop: tee on a run with a vertical branch ending at a machine connection (y1). riseTo: tee on a run with a vertical branch into the
    // ceiling. cap: where a run turns and enters a wall or the ceiling (elbow). Every run starts and ends at a wall, a machine, a spout or a ceiling collar.
    pipes: [
      { t: 'run', id: 'e1', x0: 0, x1: 470, y: 170 },
      { t: 'run', id: 'c1', x0: 520, x1: 1046, y: 170, to: 'spout:O1' }, { t: 'run', id: 'c2', x0: 1444, x1: 1820, y: 170, to: 'spout:O2' },
      { t: 'run', id: 'p1', x0: 1830, x1: 2580, y: 30 },
      { t: 'drop', run: 'p1', x: 2110, y1: 126 }, { t: 'drop', run: 'p1', x: 2187, y1: 128 }, { t: 'drop', run: 'p1', x: 2353, y1: 150 },
      { t: 'run', id: 'f1', x0: 2580, x1: 2911, y: 107, to: 'spout:O3' }, { t: 'drop', run: 'f1', x: 2670, y1: 134, end: 'manifold' },
      { t: 'run', id: 'f2', x0: 3144, x1: 3420, y: 107, to: 'spout:O4' }, { t: 'drop', run: 'f2', x: 3316, y1: 130 },
      { t: 'run', id: 'x1', x0: 3420, x1: W, y: 124 }
    ],
    platforms: [
      // canal bridge: one continuous stone bridge on arched piers with two collapsed sections (28-30 px gaps, jumpable)
      { id: 'br1', kind: 'bridge', x: 790, w: 305, y: U, piers: [880, 1030, 1095] }, { id: 'br2', kind: 'bridge', x: 1125, w: 244, y: U, piers: [1125, 1282, 1369] }, { id: 'br3', kind: 'bridge', x: 1397, w: 223, y: U, piers: [1397, 1510] },
      // pumping station: one stair flight and one gantry over the machine floor (ladder at the far end)
      { id: 'sp', kind: 'stair', x: 1876, w: 62, y0: F, y1: GY, flip: true }, { id: 'gp', kind: 'gantry', x: 1938, w: 412, y: GY, piers: [1990, 2140, 2290, 2338] },
      // filtration chamber: the upper maintenance route crosses the reservoir on a steel gantry between two stair flights
      { id: 'sf1', kind: 'stair', x: 2728, w: 62, y0: F, y1: GY, flip: true }, { id: 'gf', kind: 'gantry', x: 2790, w: 412, y: GY, piers: [2840, 2990, 3150, 3190] },
      { id: 'sf2', kind: 'stair', x: 3202, w: 62, y0: GY, y1: F }
    ],
    ladders: [
      { id: 'L1', x: 1606, exit: 16, y0: BF, y1: U, note: 'canal basin up the quay wall to the right landing' }, { id: 'L2', x: 3190, exit: 14, y0: BF, y1: F, note: 'reservoir up the east wall' },
      { id: 'L3', x: 2336, y0: F, y1: GY, note: 'pump gantry down to the floor' }
    ],
    solids: [{ id: 'gate', x: -100, w: 0, h: 0, closed: false }],
    bounds: { l: 24, r: 3776, deepR: 3776 },
    entrances: {}, breakables: [], waves: [], samples: {}, gateAfter: 99,
    // ---- hazards. water: every basin; steam: timed floor vents (y = the floor the vent stands on).
    hazards: [
      { kind: 'water', id: 'W1', basin: 'B1' }, { kind: 'water', id: 'W2', basin: 'B2' },
      { kind: 'steam', id: 'V1', x: 2000, y: F, phase: 0 }, { kind: 'steam', id: 'V2', x: 2380, y: F, phase: 160 }
    ],
    // outfalls: the mouth (x,y,w) read off each outlet sprite (elbow pipe: 16 px bore; big culvert: 28 px) and the basin they land in. The surface and the bottom are resolved by drainGeo.fallGeom.
    falls: [{ id: 'O1', x: 1081, y: 123, w: 16, basin: 'B1' }, { id: 'O2', x: 1393, y: 123, w: 16, basin: 'B1' }, { id: 'O3', x: 2946, y: 60, w: 16, basin: 'B2' }, { id: 'O4', x: 3093, y: 60, w: 16, basin: 'B2' }, { id: 'O5', x: 1226, y: 152, w: 28, basin: 'B1' }],
    // props. `at`: floor | deck:ID | wall (y given) | ceil | chain (hangs `drop` px below the ceiling) | plinth:ID.  Checked by tools/drain_check.js.
    props: [
      // --- A. drainage entrance: reinforced security corridor, one terminal, one crate stack
      { s: 'airlock', x: 20, at: 'floor', extract: true, id: 'X0' }, { s: 'console', x: 128, at: 'floor' }, { s: 'crate_steel', x: 318, at: 'floor' }, { s: 'barrel', x: 372, at: 'floor' },
      { s: 'lamp_strip', x: 90, at: 'ceil' }, { s: 'lamp_strip', x: 300, at: 'ceil' }, { s: 'sign_bio', x: 236, at: 'wall', y: 128 }, { s: 'sign_arrow', x: 436, at: 'wall', y: 156 },
      // --- B. wastewater canal: outfalls, drain mouths at the waterline, lamps on chains, debris under the collapsed bridge sections
      { s: 'outlet_fall', x: 1040, at: 'wall', y: 104, id: 'O1' }, { s: 'outlet_fall', x: 1380, at: 'wall', y: 104, flip: true, id: 'O2' }, { s: 'outlet_big', x: 1210, at: 'wall', y: 106, id: 'O5' },
      { s: 'drain_round', x: 960, at: 'wall', y: 217 }, { s: 'drain_arch', x: 1330, at: 'wall', y: 216 },
      { s: 'lamp_amber_a', x: 675, at: 'chain', drop: 70 }, { s: 'lamp_amber_b', x: 1005, at: 'chain', drop: 70 }, { s: 'lamp_amber_a', x: 1335, at: 'chain', drop: 70 }, { s: 'lamp_amber_b', x: 1665, at: 'chain', drop: 70 },
      { s: 'sign_warn', x: 716, at: 'wall', y: 158 }, { s: 'sign_bio', x: 1640, at: 'wall', y: 158 }, { s: 'crate_steel', x: 700, at: 'floor' }, { s: 'barrel_bio', x: 1636, at: 'floor' },
      { s: 'rubble', x: 1070, at: 'floor' }, { s: 'rubble', x: 1348, at: 'floor' },
      // --- C. pumping station: machinery on the rear plinth, an open floor in front of it
      { s: 'pump', x: 2050, at: 'plinth:pl1' }, { s: 'boiler_ladder', x: 2146, at: 'plinth:pl1' }, { s: 'boiler', x: 2210, at: 'plinth:pl1' }, { s: 'generator', x: 2326, at: 'plinth:pl1' }, { s: 'tanks_twin', x: 2384, at: 'plinth:pl1' }, { s: 'gauge_cabinet', x: 2450, at: 'plinth:pl1' },
      { s: 'lamp_amber_a', x: 2010, at: 'chain', drop: 76 }, { s: 'lamp_amber_b', x: 2400, at: 'chain', drop: 76 }, { s: 'lamp_red', x: 1850, at: 'chain', drop: 56 }, { s: 'vent_grate', x: 1930, at: 'wall', y: 70 },
      // --- D. filtration chamber: tanks on the west side, reactor on the east, both piped into the reservoir
      { s: 'tanks_twin', x: 2640, at: 'plinth:pl2' }, { s: 'reactor', x: 3294, at: 'plinth:pl3' }, { s: 'outlet_fall', x: 2905, at: 'wall', y: 41, id: 'O3' }, { s: 'outlet_fall', x: 3080, at: 'wall', y: 41, flip: true, id: 'O4' },
      { s: 'lamp_amber_b', x: 2830, at: 'chain', drop: 60 }, { s: 'lamp_amber_a', x: 3115, at: 'chain', drop: 60 },
      // --- E. emergency extraction: terminal, one door, emergency lighting
      { s: 'console', x: 3490, at: 'floor', terminal: true }, { s: 'airlock', x: 3660, at: 'floor', extract: true, id: 'X1' }, { s: 'lamp_red', x: 3470, at: 'ceil' }, { s: 'lamp_red', x: 3720, at: 'ceil' }, { s: 'sign_c3', x: 3560, at: 'wall', y: 140 }
    ],
    // wall fans (blades animate), rotating emergency beacons, ceiling/pipe drips that land on the surface below them
    // filtration bank on the reservoir's rear wall (procedural steel tanks, fed by a header from the ceiling)
    filters: [{ x: 2985, y: 92, w: 48, h: 66 }, { x: 3037, y: 92, w: 48, h: 66 }],
    fans: [{ x: 2480, y: 52 }],
    beacons: [{ x: 3440, y: 128 }, { x: 3760, y: 128 }],
    drips: [{ x: 196, y: 136 }, { x: 330, y: 136 }, { x: 700, y: 14 }, { x: 1000, y: 14 }, { x: 1700, y: 14 }, { x: 1900, y: 32 }, { x: 2230, y: 32 }, { x: 2700, y: 54 }, { x: 3000, y: 54 }, { x: 3550, y: 126 }],
    railings: [],
    // future combat spaces (nothing spawns): kind, ground y and the clear width reserved. The graybox draws them.
    encounters: [
      { id: 'AQ1', kind: 'aquatic parasite', x0: 960, x1: 1600, y: BF, note: 'canal basin: water under the bridge, bank and ladder as exits' },
      { id: 'AQ2', kind: 'aquatic parasite', x0: 2880, x1: 3190, y: BF, note: 'filtration reservoir under the gantry' },
      { id: 'AP1', kind: 'armored patroller', x0: 1960, x1: 2540, y: F, note: 'open pump floor: stair and gantry on the west, rear plinth behind' },
      { id: 'AP2', kind: 'armored patroller', x0: 1125, x1: 1369, y: U, note: 'the middle bridge span between the two collapsed sections' }
    ],
    start: { x: 140 }, extract: [{ id: 'X0', x: 62 }, { id: 'X1', x: 3702 }],
    sector: { n: 2, minStage: 2, difficulty: 2, enemies: [], resources: [] }
  };
})();
