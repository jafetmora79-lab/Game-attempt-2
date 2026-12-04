/* SECTOR REGISTRY. Every hunting sector is one data module (like data/feeding_level.js) consumed by the same Hunt engine; nothing here is engine code.
   A sector module supplies: layout (zones, walls, platforms, ladders, solids, bounds), terrain/prop atlas ids, parallax layers, props, entrances, breakables,
   enemy mix per encounter (waves), resources, difficulty, evolution requirements (minStage) and extraction points.
   To add a sector: write data/<sector>.js exporting a level object with the same fields, set open:true and level:'<global name>' below. S02-S04 are planned stubs only. */
window.BTK = window.BTK || {};
BTK.SECTORS = [
  { id: 'S01', name: 'FEEDING GROUNDS', level: 'feedingLevel', open: true, minStage: 1, difficulty: 1, enemies: ['crawler', 'shellback', 'skitter'], resources: ['biomass', 'muscle', 'bone', 'neural', 'rare'], note: 'Handcrafted. Five sections A-E.' },
  { id: 'S02', name: 'DRAINAGE WORKS', level: null, open: false, minStage: 2, difficulty: 2, enemies: ['crawler', 'skitter', 'spitter'], resources: ['biomass', 'bone', 'rare'], note: 'Planned. Flooded channels, pipes, vents. Needs Spitter.' },
  { id: 'S03', name: 'COLD STORAGE', level: null, open: false, minStage: 3, difficulty: 3, enemies: ['shellback', 'burrower'], resources: ['muscle', 'neural', 'rare'], note: 'Planned. Frozen racks, long sightlines. Needs Burrower.' },
  { id: 'S04', name: 'INFESTATION', level: null, open: false, minStage: 4, difficulty: 4, enemies: ['skitter', 'broodmother', 'mimic'], resources: ['neural', 'rare'], note: 'Planned. Organic walls, nest hub. Needs Broodmother and Mimic.' }
];
BTK.sectorLevel = id => { const s = BTK.SECTORS.find(x => x.id === id && x.open); return s ? BTK[s.level] : null; };
