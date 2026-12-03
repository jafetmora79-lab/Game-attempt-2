/* The Feeding Grounds, Sector A: one handcrafted hunting level (not procedural).
   World units are native pixels; the floor top is y=236 (same as the arena). Art lives in data/feeding_atlas.js (terrain/props ids from tools/build_feeding.py).
   COLLISION IS SEPARATE FROM ART: `solids` (walls/gates) and `platforms` (one-way tops) are the only things that block; railings, supports, pipes and props never do.
   Stage I jumps 36 px high, so every platform is reachable from the one below by steps of <= 28 px with a horizontal gap <= 6 px (a Stage I jump travels only ~28 px; checked by tools/reach_test.js). */
window.BTK = window.BTK || {};
BTK.feedingLevel = {
  name: 'FEEDING GROUNDS - SECTOR A', ground: 236, tile: 36, main: 1920, width: 2880, top: -40,
  parallax: { far: 0.15, mid: 0.40, rear: 0.70, world: 1.0, fg: 1.25 },
  zones: [{ name: 'ENTRY CHAMBER', x0: 0, x1: 430, safe: true }, { name: 'HUNTING FLOOR', x0: 430, x1: 1000 }, { name: 'CONTAINMENT HALL', x0: 1000, x1: 1700 }, { name: 'EXTRACTION', x0: 1700, x1: 1920 }, { name: 'DEEP CONTAINMENT', x0: 1920, x1: 2880, deep: true }],
  // floor tile variants: [x tile index] -> terrain id (default alternates 0/1). 4 cracked, 2/3 blood, 5-8 drainage grates
  floorVariants: { 6: 4, 15: 2, 16: 3, 21: 5, 22: 6, 27: 4, 33: 3, 40: 7, 41: 8, 47: 2, 52: 4, 56: 3, 60: 5, 63: 6, 70: 4, 76: 2, 77: 3, 85: 7, 90: 4 },
  // one-way platforms: x, width (sprite), h = deck top above the floor, sprite = terrain id (18 long, 19 medium, 20 short)
  platforms: [
    { id: 'p1', x: 690, sprite: 19, h: 28 }, { id: 'p2', x: 781, sprite: 20, h: 56 },
    { id: 'c1', x: 829, sprite: 18, h: 84 }, { id: 'c2', x: 970, sprite: 18, h: 84 }, { id: 'c3', x: 1111, sprite: 18, h: 84 }, { id: 'c4', x: 1252, sprite: 18, h: 84 },
    { id: 'p3', x: 1420, sprite: 19, h: 28 },
    { id: 'p4', x: 1560, sprite: 19, h: 28 }, { id: 'p5', x: 1651, sprite: 20, h: 56 },
    // deep containment
    { id: 'd1', x: 2010, sprite: 19, h: 28 }, { id: 'd2', x: 2101, sprite: 18, h: 56 }, { id: 'd3', x: 2240, sprite: 19, h: 84 }, { id: 'd4', x: 2336, sprite: 18, h: 84 },
    { id: 'd5', x: 2600, sprite: 19, h: 28 }, { id: 'd6', x: 2640, sprite: 20, h: 56 }
  ],
  // solid walls: the gate between the sectors is open only after the main hunt
  solids: [{ id: 'gate', x: 1896, w: 14, h: 80, closed: true }],
  bounds: { l: 24, r: 1888, deepR: 2856 },
  // art-only props. layer 'back' sits behind the fighters, 'front' in front (never blocks)
  props: [
    { s: 2, x: 24, layer: 'back', note: 'entry door' }, { s: 6, x: 150, layer: 'back' }, { s: 8, x: 118, y: 120, layer: 'back' }, { s: 11, x: 290, y: 150, layer: 'back' }, { s: 10, x: 330, y: 120, layer: 'back' },
    { s: 5, x: 372, layer: 'back' }, { s: 4, x: 396, layer: 'back' },
    { s: 3, x: 560, layer: 'back', door: 'A1' }, { s: 3, x: 905, layer: 'back', door: 'A2' }, { s: 7, x: 520, y: 128, layer: 'back' }, { s: 9, x: 780, y: 150, layer: 'back' },
    { s: 3, x: 1130, layer: 'back', door: 'B1' }, { s: 3, x: 1500, layer: 'back', door: 'B2' }, { s: 0, x: 1250, layer: 'back', sample: 'S1' }, { s: 1, x: 1620, layer: 'back', sample: 'S2' },
    { s: 12, x: 1000, y: 70, layer: 'back' }, { s: 7, x: 1700, y: 128, layer: 'back' }, { s: 2, x: 1760, layer: 'back', extract: 'X1' }, { s: 11, x: 1700, y: 150, layer: 'back' },
    { s: 3, x: 2060, layer: 'back', door: 'D1' }, { s: 3, x: 2380, layer: 'back', door: 'D2' }, { s: 3, x: 2700, layer: 'back', door: 'D3' }, { s: 0, x: 2230, layer: 'back', sample: 'S3' },
    { s: 1, x: 2530, layer: 'back', sample: 'S4' }, { s: 2, x: 2780, layer: 'back', extract: 'X2' }, { s: 7, x: 2200, y: 128, layer: 'back' }, { s: 7, x: 2580, y: 128, layer: 'back' },
    { s: 20, x: 600, y: 140, layer: 'front', small: true }
  ],
  railings: [{ s: 36, x: 24, y: -23 }, { s: 37, x: 420, y: -20 }, { s: 36, x: 1000, y: -23 }],
  // enemy containment doors and wave plan (enemies arrive with the creature art; see docs/PHASE_2_REPORT.md)
  waves: [
    { id: 1, name: 'WAVE 1 - CRAWLERS', x: 440, spawns: [['A1', 'crawler', 0], ['A2', 'crawler', 50], ['A1', 'crawler', 130], ['A2', 'crawler', 190]] },
    { id: 2, name: 'WAVE 2 - SHELLBACKS', x: 1010, spawns: [['B1', 'crawler', 0], ['B2', 'shellback', 40], ['B1', 'crawler', 110], ['B2', 'crawler', 150], ['B1', 'shellback', 230], ['B2', 'crawler', 280]] },
    { id: 3, name: 'WAVE 3 - SKITTERS', x: 2010, deep: true, bonus: 1.5, spawns: [['D1', 'crawler', 0], ['D2', 'skitter', 40], ['D3', 'shellback', 90], ['D1', 'skitter', 180], ['D3', 'crawler', 230], ['D2', 'shellback', 280], ['D3', 'skitter', 340]] }
  ],
  // optional harvest sites: hold the feed key beside a tank; each gives one sample per hunt
  samples: { S1: 'muscle', S2: 'muscle', S3: 'neural', S4: 'rare' },
  steam: [{ x: 410, y: 150 }, { x: 1012, y: 80 }, { x: 1712, y: 140 }, { x: 2398, y: 120 }],
  start: { x: 120 }, extract: [{ id: 'X1', x: 1804 }, { id: 'X2', x: 2824 }]
};
