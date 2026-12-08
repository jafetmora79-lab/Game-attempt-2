/* SECTOR REGISTRY. Every hunting sector is one data module (like data/feeding_level.js) consumed by the same Hunt engine; nothing here is engine code.
   A sector module supplies: layout (zones, walls, platforms, ladders, solids, bounds), terrain/prop atlas ids, parallax layers, props, entrances, breakables,
   enemy mix per encounter (waves), resources, difficulty, evolution requirements (minStage) and extraction points.
   To add a sector: write data/<sector>.js exporting a level object with the same fields, set open:true and level:'<global name>' below. S02-S04 are planned stubs only. */
window.BTK = window.BTK || {};
/* Registry entry fields: id, name, level (global name of the level module), open (playable), status ('built' | 'planned'), minStage (recommended form), difficulty 1-5,
   enemies/resources it will use, contracts (ids from data/contracts.js a sector can host), needs (content that must be built before it can open), note. */
BTK.SECTORS = [
  { id: 'S01', name: 'FEEDING GROUNDS', level: 'feedingLevel', open: true, status: 'built', minStage: 1, difficulty: 1, enemies: ['crawler', 'shellback', 'skitter'], resources: ['biomass', 'muscle', 'bone', 'neural', 'rare'], contracts: ['popctl', 'armor', 'predator', 'breach'], needs: [], note: 'Handcrafted. Five sections A-E.' },
  { id: 'S02', name: 'DRAINAGE WORKS', level: 'drainLevel', open: false, preview: true, status: 'planned', minStage: 2, difficulty: 2, enemies: ['crawler', 'skitter', 'spitter'], resources: ['biomass', 'bone', 'rare'], contracts: [], needs: ['spitter', 'drainage art set'], note: 'Planned. Environment built in Phase 6A (preview only, no monsters, not in the campaign). Flooded channels, pipes, vents.' },
  { id: 'S03', name: 'COLD STORAGE', level: null, open: false, status: 'planned', minStage: 3, difficulty: 3, enemies: ['shellback', 'burrower'], resources: ['muscle', 'neural', 'rare'], contracts: [], needs: ['burrower', 'cold storage art set'], note: 'Planned. Frozen racks, long sightlines.' },
  { id: 'S04', name: 'INFESTATION', level: null, open: false, status: 'planned', minStage: 4, difficulty: 4, enemies: ['skitter', 'broodmother', 'mimic'], resources: ['neural', 'rare'], contracts: [], needs: ['broodmother', 'mimic', 'infestation art set'], note: 'Planned. Organic walls, nest hub.' }
];
/** `preview` lets the dev room and drain.html load a sector whose environment is built but which is not part of the campaign yet (open:false) */
BTK.sectorLevel = (id, preview) => { const s = BTK.SECTORS.find(x => x.id === id && (x.open || (preview && x.preview))); return s ? BTK[s.level] : null; };
/** what a level module must define so the unchanged Hunt engine can run it. Returns a list of problems (empty = valid). Used by tools/campaign_test.js. */
BTK.validateSector = function (lv) {
  const bad = [], need = ['id', 'name', 'ground', 'tile', 'main', 'width', 'parallax', 'zones', 'walls', 'platforms', 'ladders', 'solids', 'bounds', 'entrances', 'breakables', 'props', 'waves', 'samples', 'start', 'extract', 'sector', 'art', 'hazards', 'contracts'];
  need.forEach(k => { if (lv[k] === undefined) bad.push('missing ' + k); });
  if (lv.parallax) ['far', 'mid', 'rear', 'world', 'fg'].forEach(k => { if (typeof lv.parallax[k] !== 'number') bad.push('parallax.' + k); });
  if (lv.art && !(lv.art.dir && lv.art.atlas && lv.art.layers && lv.art.layers.length === 4)) bad.push('art needs dir, atlas and four layers');
  (lv.waves || []).forEach(w => (w.spawns || []).forEach(sp => { if (!(lv.entrances || {})[sp[0]]) bad.push('wave ' + w.id + ' uses unknown entrance ' + sp[0]); }));
  (lv.extract || []).forEach(e => { if (typeof e.x !== 'number') bad.push('extract point without x'); });
  if (lv.extract && !lv.extract.length) bad.push('no extraction point');
  return bad;
};
