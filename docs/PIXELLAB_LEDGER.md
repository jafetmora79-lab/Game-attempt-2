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
