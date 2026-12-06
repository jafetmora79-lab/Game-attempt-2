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
