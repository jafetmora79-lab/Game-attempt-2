/* SECTOR 01 - THE FEEDING GROUNDS (Phase 3.5 redesign). One handcrafted, data-driven hunting level; the engine (src/hunt.js) reads everything from here.
   World units are native pixels; the floor top is y=236. Art atlas: data/feeding_atlas.js (terrain/props ids, see docs/PHASE_3_5_REPORT.md for the picture).
   COLLISION IS SEPARATE FROM ART: only `solids` (the gate), `platforms` (one-way decks) and `ladders` affect movement; walls, pipes, props, doors and decals never do.
   EVERYTHING in this file lives in world coordinates and scrolls at 1.00. Only the painted backdrop layers parallax, so a door can never drift away from its wall.
   Five sections, connected: A entry containment -> B feeding chamber -> C maintenance corridors (deck, mezzanine, ladders) -> D breached containment -> E deep containment (gate opens after D).
   Stage I jumps 36 px: every deck is <= 28 px above the surface it is reached from, or has a ladder (checked by tools/reach_test.js). */
window.BTK = window.BTK || {};
BTK.feedingLevel = {
  id: 'S01', name: 'SECTOR 01 - THE FEEDING GROUNDS', ground: 236, tile: 36, main: 1920, width: 2880, top: -40,
  // painted set for this sector (the engine loads whatever a sector names here) and hazards/contracts the sector offers. hazards: [] = none in S01 (the engine has no hazard types yet)
  art: { dir: 'assets/feeding', atlas: 'feedingAtlas', layers: ['layer1_far', 'layer2_mid', 'layer3_rear', 'layer5_fg'] }, hazards: [], contracts: ['popctl', 'armor', 'predator', 'breach'],
  // scroll factors; world (everything you can stand on, every door, wall, ladder) is always 1.0
  parallax: { far: 0.15, mid: 0.35, rear: 0.65, world: 1.0, fg: 1.10 },
  zones: [{ name: 'ENTRY CONTAINMENT', x0: 0, x1: 420, safe: true }, { name: 'FEEDING CHAMBER', x0: 420, x1: 900 }, { name: 'MAINTENANCE CORRIDORS', x0: 900, x1: 1500 }, { name: 'BREACHED CONTAINMENT', x0: 1500, x1: 1920 }, { name: 'DEEP CONTAINMENT', x0: 1920, x1: 2880, deep: true }],
  floorVariants: { 6: 4, 15: 2, 16: 3, 21: 5, 22: 6, 27: 4, 33: 3, 40: 7, 41: 8, 47: 2, 52: 4, 56: 3, 60: 5, 63: 6, 70: 4, 76: 2, 77: 3, 85: 7, 90: 4 },
  // structural wall band behind the fighters: panels tiled from terrain ids, rows high, a cornice on top and pilasters between bays. style picks the panel set.
  walls: [
    { x0: 0, x1: 420, rows: 2, style: 'clean' }, { x0: 420, x1: 900, rows: 2, style: 'chamber' }, { x0: 900, x1: 1500, rows: 3, style: 'pipes' },
    { x0: 1500, x1: 1650, rows: 2, style: 'damaged' }, { x0: 1700, x1: 1900, rows: 2, style: 'damaged' }, { x0: 1920, x1: 2880, rows: 3, style: 'deep' }
  ],
  // one-way decks: x, sprite (18 long 141w, 19 medium 93w, 20 short 36w), h = deck top above the floor
  platforms: [
    { id: 'p1', x: 640, sprite: 19, h: 28 }, { id: 'p2', x: 731, sprite: 20, h: 56 },
    { id: 'c1', x: 775, sprite: 18, h: 84 }, { id: 'c2', x: 914, sprite: 18, h: 84 }, { id: 'c3', x: 1053, sprite: 18, h: 84 }, { id: 'c4', x: 1192, sprite: 18, h: 84 },
    { id: 'm1', x: 1078, sprite: 19, h: 140, base: 'c3' },                       // mezzanine: ladder only
    { id: 'p3', x: 1420, sprite: 19, h: 28 }, { id: 'p4', x: 1560, sprite: 19, h: 28 }, { id: 'p5', x: 1651, sprite: 20, h: 56 },
    // deep containment
    { id: 'd1', x: 2050, sprite: 19, h: 28 }, { id: 'd2', x: 2141, sprite: 20, h: 56 }, { id: 'd3', x: 2190, sprite: 18, h: 84 }, { id: 'd4', x: 2339, sprite: 18, h: 84 },
    { id: 'd5', x: 2600, sprite: 19, h: 28 }, { id: 'd6', x: 2691, sprite: 20, h: 56 }
  ],
  // ladders: climb with the jump key (up) and crouch key (down) while standing at one. from/to are 'floor' or platform ids; x is the rail centre and lies inside the upper deck.
  ladders: [{ id: 'L1', x: 1100, from: 'c3', to: 'm1' }, { id: 'L2', x: 1318, from: 'floor', to: 'c4' }, { id: 'L3', x: 2290, from: 'floor', to: 'd3' }],
  solids: [{ id: 'gate', x: 1896, w: 14, h: 80, closed: true }],
  bounds: { l: 24, r: 1888, deepR: 2856 },
  // how organisms get in. door: slides up, then the organism walks out. vent: grate rattles, then it drops onto whatever is below. nest: the mass swells and bursts. tank: the glass glows, cracks, shatters.
  entrances: {
    A1: { kind: 'door', x: 520 }, A2: { kind: 'door', x: 830 }, V1: { kind: 'vent', x: 655, y: 146 },
    B1: { kind: 'door', x: 968 }, B2: { kind: 'door', x: 1250 }, V2: { kind: 'vent', x: 1165, y: 100 },
    N1: { kind: 'nest', x: 1450 }, N2: { kind: 'nest', x: 1585 }, T1: { kind: 'tank', x: 1700 },
    D1: { kind: 'door', x: 1930 }, D2: { kind: 'door', x: 2540 }, D3: { kind: 'door', x: 2735 }, V3: { kind: 'vent', x: 2400, y: 100 }, N3: { kind: 'nest', x: 2215 }
  },
  // things the player can smash for a little material: x, s = prop sprite, loot = [[kind, chance]], hp = bites
  breakables: [
    { id: 'b1', s: 4, x: 910, hp: 2, loot: [['biomass', 1], ['bone', 0.4]], name: 'WASTE CONTAINER' }, { id: 'b2', s: 5, x: 585, hp: 2, loot: [['biomass', 1]], name: 'CRATE' },
    { id: 'b3', s: 5, x: 1380, hp: 2, loot: [['biomass', 1], ['muscle', 0.35]], name: 'CRATE' }, { id: 'b4', s: 1, x: 1507, hp: 3, loot: [['muscle', 1], ['neural', 0.5]], name: 'BROKEN TANK' },
    { id: 'b5', s: 5, x: 2488, hp: 2, loot: [['bone', 1], ['neural', 0.4]], name: 'CRATE' }
  ],
  // art-only props (never block). layer 'back' sits behind the fighters, 'front' in front. y omitted = standing on the floor
  props: [
    // A: entry containment
    { s: 2, x: 20, layer: 'back', note: 'laboratory door' }, { s: 6, x: 175, layer: 'back', extract: 'X0' }, { s: 11, x: 105, y: 150, layer: 'back' }, { s: 8, x: 262, y: 134, layer: 'back' }, { s: 13, x: 310, y: 146, layer: 'back' }, { s: 12, x: 350, y: 132, layer: 'back' },
    // B: feeding chamber
    { s: 0, x: 430, layer: 'back', sample: 'S1' }, { s: 7, x: 600, y: 128, layer: 'back' }, { s: 12, x: 700, y: 128, layer: 'back' }, { s: 10, x: 780, y: 100, layer: 'back' }, { s: 9, x: 560, y: 140, layer: 'back' },
    // C: maintenance corridors
    { s: 13, x: 920, y: 98, layer: 'back' }, { s: 18, x: 1010, y: 100, layer: 'back' }, { s: 10, x: 1260, y: 100, layer: 'back' }, { s: 0, x: 1120, y: 13, layer: 'back', sample: 'S2' }, { s: 8, x: 1040, y: 100, layer: 'back' }, { s: 8, x: 1370, y: 134, layer: 'back' }, { s: 16, x: 1430, y: 110, layer: 'back' },
    // D: breached containment
    { s: 7, x: 1520, y: 128, layer: 'back' }, { s: 7, x: 1690, y: 120, layer: 'back' }, { s: 29, x: 1520, y: 224, layer: 'back' }, { s: 30, x: 1625, y: 224, layer: 'back' }, { s: 2, x: 1790, layer: 'back', extract: 'X1' },
    // E: deep containment
    { s: 1, x: 1995, layer: 'back', sample: 'S3' }, { s: 7, x: 2000, y: 120, layer: 'back' }, { s: 0, x: 2420, y: 69, layer: 'back', sample: 'S4' }, { s: 7, x: 2230, y: 100, layer: 'back' }, { s: 7, x: 2600, y: 120, layer: 'back' }, { s: 31, x: 2400, layer: 'back' }, { s: 2, x: 2790, layer: 'back', extract: 'X2' }
  ],
  railings: [],
  // encounters: triggered by walking into the section. [entrance, type, delay ticks, variant]. Mixed on purpose: a Stage I hunter is never faced by more than one Skitter at a time early on.
  waves: [
    { id: 1, name: 'FEEDING CHAMBER - PREY', x: 450, spawns: [['A1', 'crawler', 0], ['A1', 'crawler', 70], ['V1', 'skitter', 170], ['A2', 'crawler', 210], ['A2', 'crawler', 290]] },
    { id: 2, name: 'MAINTENANCE - SHELLBACKS AND SKITTERS', x: 930, spawns: [['B1', 'shellback', 0], ['V2', 'crawler', 40], ['B2', 'crawler', 100], ['V2', 'skitter', 190], ['B1', 'shellback', 270], ['B2', 'crawler', 320, 'rare']] },
    { id: 3, name: 'BREACHED CONTAINMENT - NESTS', x: 1470, spawns: [['N1', 'crawler', 0], ['N2', 'crawler', 40], ['T1', 'shellback', 120], ['N1', 'skitter', 190], ['N2', 'crawler', 230], ['N2', 'skitter', 320, 'rare']] },
    { id: 4, name: 'DEEP CONTAINMENT - IMPROVED REWARDS', x: 1960, deep: true, bonus: 1.5, spawns: [['D1', 'skitter', 0], ['D2', 'shellback', 50], ['V3', 'skitter', 110], ['N3', 'crawler', 160], ['D3', 'shellback', 220], ['D1', 'skitter', 290], ['V3', 'crawler', 330, 'rare'], ['D2', 'skitter', 390], ['N3', 'shellback', 450, 'rare']] }
  ],
  gateAfter: 2,                                   // clearing this encounter (index) opens the deep gate
  // optional harvest sites: hold the feed key beside a tank; each gives one sample per hunt
  samples: { S1: 'muscle', S2: 'neural', S3: 'muscle', S4: 'rare' },
  steam: [{ x: 410, y: 130 }, { x: 905, y: 98 }, { x: 1335, y: 90 }, { x: 1712, y: 140 }, { x: 2398, y: 100 }],
  start: { x: 120 }, extract: [{ id: 'X0', x: 200 }, { id: 'X1', x: 1834 }, { id: 'X2', x: 2834 }],
  // sector registry fields (see data/sectors.js)
  sector: { n: 1, minStage: 1, difficulty: 1, enemies: ['crawler', 'shellback', 'skitter'], resources: ['biomass', 'muscle', 'bone', 'neural', 'rare'] }
};
