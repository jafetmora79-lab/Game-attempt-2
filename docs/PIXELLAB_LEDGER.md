# PixelLab spending ledger - Phase 1 (cap: 100 credits)

Balance before this task: **1,941** generations. Balance after: **1,912**. **Spent: 29 of the 100-credit cap. Remaining under the cap: 71.**
Pricing check: a single job (`animate-with-text-v3`, 9 frames, 137x84) cost exactly **2 credits** (balance read before and after, run alone). Later jobs ran four at a time,
so the per-job `spent` column in `pixellab_ledger.csv` is polluted by overlapping jobs; the totals below come from the balance before and after the whole batch.

| Asset | Model / endpoint | Canvas | Frames | Attempts | Credits |
|---|---|---|---|---|---|
| leech/lunge (first try, frames 6-8 drifted off-model) | animate-with-text-v3 | 137x84 | 9 | 1 | 2 (rejected) |
| leech/lunge_loop (last frame = base sprite, used) | animate-with-text-v3 | 137x84 | 9 | 1 | 2 |
| leech idle, walk, low, hit, block, ko | animate-with-text-v3 | 137x84 | 9/9/9/7/7/9 | 1 each | batch below |
| specimen007 high, low, block, hit, ko, crouch, jump | animate-with-text-v3 | 147x111 | 9/9/7/7/9/5/7 | 1 each | batch below |
| 13-job batch (4 parallel) | | | | | **25** |
| **Total** | | | | 15 jobs | **29** |

Not paid: The Leech base sprite (extracted free from the approved reference sheet by `tools/extract_leech.py`); Specimen 007 base, idle, walk and regular attack
(existing frames from the earlier lab, `assets/source/specimen007_original/`); all UI (LibreSprite-style PIL authoring, `tools/build_ui.py`); the arena (existing layered LibreSprite file).
No credits were spent on arenas or UI. The API key is read from a file outside the repo (`PIXELLAB_KEY_FILE`) and appears in no commit, log or browser code.

## Phase 1B

**Spent: 0 credits.** Everything reused existing generated frames, procedural pixel-row work and a hand-built arena extension. Running total: **29 credits**. No paid batch is started or authorised until approved.

Estimate for the art that is still temporary (about 2 credits per `animate-with-text-v3` job):

| Batch | Contents | Jobs | Credits |
|---|---|---|---|
| A (early game) | Stage I: bite, hit, KO, jump; Stage II: attack, high, low, block, low block, hit, KO, crouch, jump; training organism: idle, flee, hurt, dead | 17 | ~34 |
| B | Stages III-IV: full move set + special 1 each | ~18 | ~36 |
| C | Stage V + Stage VI refinements | ~11 | ~22 |

Not recommended: regenerating idle/walk/evolution clips or the whole six-stage collection.

## Phase 2 - The Feeding Grounds (cap 250, total project cap 2,000)
| Item | Credits |
|---|---|
| Environment: extraction, atlas, parallax, terrain (all local Python/PIL, no generation) | 0 |
| Three training creatures: 13 animation jobs (Crawler 4, Shellback 3, Skitter 4 + leap retry; 1 credit each) | 13 |
| Shellback defend / death / attack retries (stronger prompts; defend/death ended up procedural) | 3 |
| Skitter leap, first request (HTTP 422, free) | 0 |
Balance 1,912 -> 1,896 (read from the account) for the three creatures; see the addendum below. **Phase 2 spent 31 of 250.** Running total: 60 of 2,000.
Bases were extracted free from the approved concept sheet by `tools/extract_creatures.py`; strips built by `tools/build_enemies.py`.

### Phase 2 addendum - player forms rebuilt from the reference sheet
Five Stage I-V walk jobs (8 frames each, 148x112) were generated from the new reference bases: **15 credits** (balance 1,896 -> 1,881). The generator re-drew the limbs
thinner and moved details between frames (the same problem as before), so the results were **not used**; the walks are built procedurally from the reference base instead
(`tools/build_form_frames.py`). Phase 2 total: 31 of 250. Project total: 60 of 2,000. Frames are kept in `assets/source/pixellab/form1..5/` for reference.


## Phase 3 (laboratory)
**0 credits** spent (laboratory art is drawn in code). Earlier in the 007 animation pass: 5 attack-trial jobs, **15 credits** (balance 1,881 -> 1,866). Balance verified before this phase: 1,866 of 2,000.

## Phase 3b (laboratory and fight background redone with PixelLab)
`create-image-pixflux-background`, side view, 400x268 (max width 400; sizes divisible by 4). Lab: 3 isometric tries (rejected), 2 flat walls (labwall_2 used), tank x2, analyzer, terminal, medical x2, generator. Arena: 3 text-only tries (perspective, rejected), 5 init-image strength tests (60-600), 3 final panels (init = slices of the old arena, strength 130). About **32 credits**, balance 1,866 -> 1,843 (see `pixellab_ledger.csv` for per-job rows). Composition is local (`tools/build_pl_env.py`): no scaling, tank is a 9-slice nearest stretch. Old arena layers kept in `assets/arena/world/orig/`.

## Phase 3c (laboratory v2 from the user's concept art)
The user's own concept images (`assets/reference/concept/`) were cleaned of HUD and the creature (tools/concept_guides.py), downscaled to 480x270 and used only as an init-image layout guide for `create-image-pixflux-background` (strength 260, two 400x268 halves joined at x=336). The shipped art is PixelLab output, not a conversion of the concept. Credits about 4 for the lab, plus about 5 for an unused arena attempt (inpaint-v3 needs Tier 2). Balance 1,834 / 2,000.
Arena v2 (from the user's arena concept): sides are built from different concept sections (no mirroring), then 5 chained 400x268 windows (init = previous window's right half), colour-matched across the width. 8 credits for two earlier attempts (seams, rejected) + 5 for the chain. Balance 1,826 / 2,000. Scripts: tools/arena_chain.py, tools/build_pl_env.py.
Arena v3: second chain at guide strength 340 (5 credits) restored the BRED TO KILL banner and THE PIT lettering; wall from this run, floor from v2, stray sign patched, colour-matched (tools/arena_chain.py with PREFIX/STR, tools/build_pl_env.py). Crowd animation is a pure redraw of the same pixels (src/render.js R.crowd), no credits. Balance 1,821 / 2,000.

## Skeleton animation pass (all six monsters)
Stages I-VI re-animated with PixelLab `/animate-with-skeleton-v3` on custom rigs (`/estimate-custom-skeleton`), poses from `tools/skel_lib.py` / `tools/skel_anims.py`; legs and tentacles move, spikes/horns/eyes stay rigid. Built by `tools/build_skel_forms.py` (I-V) and `tools/build_007_skel.py` (VI). About 195 credits spent (balance 1,825 -> 1,554 after the arena work and this pass); per-call rows in `docs/pixellab_ledger.csv`.

## Lair doors and mail portraits (2026-12-06)
Approved up to 150. Spent **80**: three door sheets (`tools/pl_exped.py door_l1..3`, 10 each) and five 64x64 portrait jobs (`tools/pl_portrait.py`, 10 each, 16 variants per job). No retries. Balance 990 -> 910. Built by `tools/build_exped_doors.py` and `tools/build_mail_faces.py`; per-call rows in `docs/pixellab_ledger.csv`.
