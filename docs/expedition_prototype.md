# Remote Expedition — Phase 1 prototype (branch `prototype/topdown-expeditions`)

A 3–5 minute top-down roguelite run. Platforming Feeding Grounds, championship combat, sprites and saves are untouched.

## Access
- In the lab: Terminal → Feeding Grounds tab → **REMOTE EXPEDITION (TEST)**.
- Direct: `index.html?expedition=SEED` (e.g. `?expedition=5`; same seed = same layout).

## Controls
Move: bound move keys / arrow keys (8 directions). **F** hold to harvest. **Space** defensive pulse. **E** hold on the green pad to extract. **Esc** pause (resume / controls / abandon).

## Mechanics
- Procedural layout: 5–8 rooms from 6 templates (entrance, resource, standard, hazard, hostile, extraction), seedable, validated (extraction reachable, hazard-free route, no blocked routes).
- Robot: hull 100, battery 100 (the run clock, drains faster when moving/harvesting), cargo 20, speed, harvest speed, pulse cooldown.
- Resources: biomass, genetic samples, scrap; hold-to-harvest; cargo is temporary until extraction.
- Scavenger: flees, yields biomass when stunned/cornered. Predator: patrols, detects, chases, winds up and attacks, gives up and returns to territory; slower than the robot.
- Pulse: stuns and repels nearby creatures; costs battery; cooldown.
- Extraction banks cargo into the existing lab inventory. Failure (hull or battery at 0, abandon) loses cargo only; nothing permanent is destroyed.
- Placeholder rectangle art, temporary HUD (bars, cargo, minimap, prompts).

## Existing systems reused
`B.Save` data (`inv`, `money`), `B.MATERIALS`, `B.Input` bindings, pause/controls screens, Lab screen and `toLab`, `U.btn`/`U.tipAt`, `R.text`/`R.panel`, music/sfx. Mapping: biomass→biomass, genetic→neural tissue, scrap→money ($14 each). Only addition to the save: `expedition` run counters.

## Files
Created: `data/expedition.js`, `src/expedition.js`, `src/expedition_ui.js`, `tools/expedition_test.js`, `tools/expedition_ui_test.js`, `tools/expedition_shot.js`, `docs/expedition/*.png`, this doc.
Modified: `index.html`, `src/main.js`, `src/labui.js`.

## Tests
All suites pass on this branch: run, combat_overhaul, accept, sim, jump, hunt, adaptive, lab, lineage, narrative, vesper, championship, expedition (400-seed generation, movement/collision, battery/damage, harvest/cargo, enemies, pulse, extraction/failure/persistence), expedition_ui (real state machine and input).

## Known limitations
- Not played in a real browser by me (access was denied); visuals checked via a software renderer only.
- Scrap converts to money because the lab has no scrap material.
- Metabolism loot bonus not applied; balance numbers are provisional.
- Nothing saves mid-run: closing the page loses cargo.

## Final pixel art needed next phase
Robot (8-direction walk, harvest, hurt, pulse), scavenger and predator (move, flee/attack, stun, death), floor/wall/door/obstacle/toxic-pool/pad tilesets, 3 resource node sprites (+ depleted), pulse effect, harvest/extraction effects, HUD icons and frames, minimap icons, result-screen art.

## Stage C correction pass (environment art)
- World art is now PRE-RENDERED once per seed (`src/expedition_world_art.js`): one RGBA layer at 32 px/tile with one master floor panel (+ variants sharing its border ring, damage/rust/dirt as transparent overlays), a single connected wall structure with ONE continuous outline (faces, tops, inner/outer corners, doorway pillars, continuous conduits, wall-mounted props/lamps), contact shadows that follow the architecture, organic toxic pools (smoothed footprint mask, bubbles/reflections animated on top) and infestation grown from corners, drains, wall cracks and pipes (denser with depth, none at the entrance, open centre preserved).
- Dynamic layer on top: depth-sorted props (crate, damaged crate, drum, barrel, terminal, tanks, workstation, vent, pipes), resource nodes (+ depleted), extraction pad lit overlay, creatures, robot, additive lamp / infestation / scanner glow.
- All placeholder art for pools, pads, spawn and resources is gone; the yellow arrow is replaced by an "EXTRACT n M" chip at the screen edge (pad icon + chevron + distance, hidden when the pad is on screen). Creatures are still rectangles (enemy art is the next stage).
- HUD: top-left hull/battery/cargo, top-right sector + minimap, bottom-left collected materials, bottom-right pulse. The earlier text overlaps were real layout bugs (not a renderer limit); fixed and checked with the real bitmap font.
- Dev tools: `tools/expedition_qa.js` (tileset QA scene: rect/L/T rooms, corners, doorways, mixed floors, all pool shapes, wall props, infestation, pad, nodes, robot x8), `tools/expedition_seeds.js` (five seeds), `tools/expedition_shot.js`, `tools/expedition_layer.js` (native layer crops), shared `tools/exp_harness.js` (software canvas + REAL render.js font/panels).
- Tests: `tools/expedition_env_test.js` (150-seed validation of reachability/doors/pools, continuous outline, pool area vs damage area, floor ring identity, overlay repetition).
- Limitation: never run in a real browser by me (access denied); screenshots come from the software canvas (no additive blending, so lamp glows look like soft translucent discs). Local URL to try: `http://localhost:8123/?expedition=5` after `python -m http.server 8123`.

## Coherence and scale pass
- Scale: robot = 47 px (side) to 55 px (front) of atlas art. New PixelLab pieces (props_d1..d3, 30 generations) plus integer/BOX refits give: small crate 47%, crate 77%, large crate 111%, chemical barrel 57%, scrap 30%, biomass 40%, genetic container 38%, terminal 83%, workstation 85%, tall tank 126% / damaged tank 134%. `tools/expedition_scale.js` renders the comparison sheet; `tests` assert the ranges.
- Props: each group of blocked tiles is one themed arrangement (storage, research, chemical, damaged containment, maintenance) chosen to fill its collision footprint. Collision stays tile-based; sprites are picked per footprint (1x1 / 2x1 / 2x2) so nothing floats beside its blocker.
- Walls: structural posts at every face end (doorway or side-wall joint, full tile height at side-wall joints); pipes follow the wall rim as one network (elbows at corners, end caps, couplings, brackets, wheel valves, leaks that feed infestation); fixtures are scaled to the 25 px panel and bolted on with a plate, shadow and conduit.
- Floors: wear gathers near walls, props and pools; fewer rust / crack marks; overlays flip vertically as well as horizontally.
- Infestation: wall-base growth spreads in connected runs from corner growths; tanks, drains, pipe leaks and damaged equipment are the other origins.

## Level 1: Cold Storage (the lab's field run)
- Terminal > HUNT > SEND THE DRONE. The platformer is kept as OLD HUNT until it is removed.
- Yields biomass, muscle, bone and scrap (money). No neural samples: those belong to level 2 (not built).
- Boss lair: a single-door room with four pillars. THE FROSTBACK charges; a charge into a wall or pillar stuns it; cut one plate per stun, three kills it. The pulse does nothing to it.
- Haul is banked only on extraction. First kill: 1 rare sample, $150 and the level 2 keycard (`save.expedition.cleared[1]`), once only.
- Boss, muscle and bone art are temporary (drawn in code).
- Tests: `tools/expedition_boss_test.js`. Screenshots: `node tools/expedition_boss_shot.js 5 docs/expedition/art/level1`.
