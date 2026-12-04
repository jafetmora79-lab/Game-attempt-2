# Phase 4: campaign progression foundation (build v46)

Live: https://jafetmora79-lab.github.io/Game-attempt-2/  **PixelLab credits spent: 0.** No new art, monsters or environments. Engine, controls and save format are kept; old saves migrate (see below).

## Branch sync
Live Pages build and the local branch `feature/bred-to-kill-combat` match (v46). The local branch is ahead of `origin/feature/bred-to-kill-combat` by about 25 commits because releases go to Pages through `work/pub.sh` (a separate staging clone); the source branch has not been pushed. **Pushing it is a decision for you**, I did not do it.

## Progression diagram
```
HUNT (Feeding Grounds S01) -> EXTRACT -> SELL (money) ---------------+
                                  \-> FEED (growth) -> EVOLVE        |
                                           ^            ^            v
                          IMPROVE: adaptations (buy)   lab upgrade (money + materials)
                                           |            |
 Stage I --growth 7 + bone--> Stage II --beat THE LEECH--> Stage III --beat THE BUTCHER--> Stage IV
   --beat SISTER VESPER--> Stage V --beat THE EXPERIMENT--> Stage VI --beat THE CHAMPION--> end
 Each evolution also needs: growth, catalyst materials, and a lab level that supports the next stage (I-III: L1, IV-V: L2, VI: L3).
 Rematches: pay the smaller prize, never count again.
 BUILT today: everything up to Stage III. BLOCKED by unbuilt content: Stage III -> IV (Butcher).
```

## What changed
- **Unique opponents** (`d.beaten`): evolution from stage N needs the stage-N opponent beaten once. The old cumulative `wins` counter is only a record now. `L.recordWin` pays the first-win prize once, then the rematch prize. Twenty Leech rematches unlock nothing (tested).
- **Ladder**: Leech, Butcher, Vesper, Experiment, Champion in `data/lab.js` (`available:false` for the four unbuilt, no creature, no placeholder fight). A fight needs the opponent built, the right stage and the previous opponent beaten.
- **Honest dead end**: the evolve tab shows "Defeat The Butcher 0/1 - This opponent is not built yet", the lab objective says the next milestone is not built, and the championship tab lists unbuilt opponents as "Not built yet". `L.blockedBy()` exposes it. Nothing silently stalls.
- **Migration** (`B.Save.migrate`): saves without `beaten` get the Leech if they won the first fight, plus every opponent below their current stage (so nobody is re-locked). Five old wins do not unlock more.
- **Mystery**: the Evolve tab shows the current form only ("What it becomes stays unknown until it evolves."), "Stage III (unknown form)" in the next-form box, no future names anywhere in lab panels. The evolution animation itself still reveals the new form at the moment of evolving.
- **Sector framework** (`data/sectors.js`): four registered sectors (S01 built; Drainage Works, Cold Storage, Infestation planned with `needs` lists), `BTK.validateSector` schema (terrain/props, parallax, zones, waves, entrances, extraction, `art`, `hazards`, `contracts`). The Hunt engine now takes its atlas and parallax image set from the level (`art` block, `R.loadSector`) and `startHunt` accepts a sector id. Hazards are a documented data field the engine does not implement yet.
- **Chambers** (`data/lab.js`): modules `tank1` (stages I-III, interior 118x100, built), `tank2` (IV-V, 150x130, needs art), `tank3` (VI, 190x150, needs art). Each lab level names its chamber (`L.chamber()`). The specimen is never scaled. Measured idle ink per form (all frames): I 45x46, II 70x60, III 98x84, IV 98x81, V 108x87; Stage VI has no sprite sheet. Test: every measured form fits its chamber with 12 px clearance. The painted tank art and its animation are untouched; modules for tank2/3 reuse them until art is approved.
- **UI**: opponent rows, contract rows (5 fit without scrolling), hunt tab, requirements. No scrolling anywhere; panels centred.

## Coherence review
- All evolution and lab-upgrade materials drop in S01; all contracts target S01 enemies (tested).
- Economy hazard to keep in mind: contracts are one-time, so after the five are claimed the only repeatable income is selling materials and Leech rematches ($60).
- Lab upgrade level 2 (money 300) can be bought before it is useful, because Stage IV is blocked by the Butcher. The objective says so.

## Tests (targeted; no long playthroughs)
`node tools/campaign_test.js` (37 checks, new), `lab_test` (updated to unique-opponent rules), `sim_test`, `accept_test`, `reach_test`, `hunt_test`, `ui_smoke`: all pass on v46.
Screenshots in `docs/screenshots/phase4/`: championship, blocked evolve tab, lab objective, contracts, hunt tab.

## Remaining blockers
1. The Butcher (fighter art, portrait) blocks Stage III -> IV. Everything after it depends on the ladder order in `docs/ASSET_MANIFEST.md`.
2. Stage VI player sheet is missing, so tank3 cannot be measured or the final form shown.
3. tank2/tank3 art and approval, Spitter and sector art sets (manifest).
4. Hazard types for sectors are not in the engine.
5. Source branch not pushed to origin (your call).
