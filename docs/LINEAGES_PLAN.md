# Three lineages: Phase A audit, credit budget, Phase B result

Branch `feature/three-lineages` (from `feature/championship-combat-overhaul` at v90).

## Audit (what the code does today)
* Forms are a flat list: `B.FORM_ORDER = [stage1..stage5, specimen007]` (`data/roster.js`), looked up by `B.STAGES[n]` / `B.FORMS[id]` with `n = Save.data.stage`. There is no lineage field anywhere. Callers that resolve a form from the stage number: `src/lab.js`, `src/labui.js` (chamber, analyzer), `src/hunt.js`, `src/training.js`, `src/main.js` (fight setup, evolution), `src/dev.js`, portraits, `tools/*_test.js`. All of them must go through one new resolver `B.formFor(stage, lineage)`.
* Save: `btk.save.v1`, additive fields only (`src/save.js`). Missing `lineage` on a save at stage >= 3 must read as `devourer`.
* Chamber: fixed `tankRect` 118x100, creature drawn from the form's cell (`src/labui.js`). Juggernaut III is 97 px wide (Devourer III 92) and Nightmare 95x78; larger stages need a measured check, not scaling.
* Combat (`src/combat.js`): `B.FORM_TRADEOFF`, aerial moves and special slots (sp1, sp2) are data-driven per form, so lineage abilities fit as per-form data without new keys. The AI reads `def.ai` and profiles; no lineage-specific code is needed.
* PixelLab: key from a file outside the repo (`PIXELLAB_KEY_FILE`), balance read from `/v2/balance`, ledger `docs/pixellab_ledger.csv`. Verified endpoints that take a reference image: `animate-with-text-v3` (`first_frame`, optional `last_frame`), `animate-with-skeleton-v3` (`first_frame` + keypoints + custom rig), `edit-animation-v2` (frames). The reference is transmitted as base64 in every call.

## Finding: the concept sheet and the shipped Devourer III differ
The sheet's Devourer row, Stage III (first column) is a lighter, outline-free eyeball with tentacles and bone claws. The shipped Stage III has a heavier dark outline and thinner limbs. Both new lineages follow the sheet. If they should match the shipped outline weight, an outline pass (`tools/outline.py`) is cheap and free; say so before Phase E.

## Phase B result (Stage III, credits spent: 4)
Bases extracted free from the sheet at the shipped native density (`tools/extract_forms_ref.py` block sampler, no colour keying): Juggernaut III 97x74, Nightmare III 95x78. Compare: `docs/lineage_III_native_compare.png`.
One `animate-with-text-v3` idle each (8 frames, reference as first and last frame, 2 credits each): **both were rejected.**
* Juggernaut: the generator added ivory smoke puffs above the body from frame 3.
* Nightmare: the left limb grows and re-curls, the silhouette overlap with the base falls to 60%.
Both break the rule that limbs must not change. No retries were made. Procedural row-drop breathing from the exact reference (free, same method as every shipped form) keeps the anatomy intact and is used in the preview.
Contact sheet: `docs/lineage_III_idle_frames.png`. Animated page: `lineage_preview.html`.

## Credit budget (balance 1,522 of 2,000)
Cost basis from the ledger: skeleton-v3 custom-rig job 4-13 credits (256x156), text-v3 job 2-5, rig estimate about 5 per creature.
| Item | Credits |
|---|---|
| Rig estimates, 8 forms | ~40 |
| Stage III, both lineages: move, jump, attack, high, low, block, hit, KO, special (skeleton) | ~2 x 90 = 180 |
| Stages IV-VI, both lineages, same sets (larger canvases) | ~2 x 3 x 110 = 660 |
| Retries (20% allowance) | ~175 |
| Total if every move is generated | ~1,050 |
| With mirrored/procedural idle, walk, crouch, block, landing, victory | **~600 to 700** |
Not affordable alongside Drainage and later stages: generating everything. Recommended: generate only attack, high, low, special, hit and KO per form (about 12 jobs x 8 forms), keep idle, walk, jump, block procedural.

Juggernaut idle retry (2 credits, balance 1,520): the smoke is gone and the anatomy matches, but the whole body rises about 11 px mid-cycle (a float, feet leave the ground), so it is still not usable as an idle. Frames: docs/lineage_jug_idle_try2.png. Total PixelLab spend this feature: 6 credits.

Phase D trial (2 credits, balance 1,518): Juggernaut III attack via animate-with-text-v3 (reference as first and last frame) is unusable: claws vanish, swoosh arcs are invented, silhouette overlap with the base falls to 49%. Frames: docs/lineage_jug_attack_try1.png. Text-to-animation does not hold this front-facing anatomy; next candidate is animate-with-skeleton-v3 with a custom rig. Total PixelLab spend this feature: 8 credits.
