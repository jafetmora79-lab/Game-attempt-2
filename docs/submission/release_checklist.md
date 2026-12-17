# Release checklist (nothing has been published, merged or submitted)

## State of the three lines (verified 17 Dec 2026)
| Line | Build | Notes |
|---|---|---|
| Production (`main`, live at jafetmora79-lab.github.io/Game-attempt-2/) | **V288** | does **not** contain V289-V302 |
| `feature/competition-final-polish` | V302 | 28 commits ahead of main; main is its ancestor (fast-forward possible) |
| Test deployment `/competition-test/` | V302 | isolated, prefixed save storage, adds URL test shortcuts in a shim |
| `feature/competition-submission` (this branch) | V302 + 2 small `index.html` edits | clean release candidate source |

## Release candidate
- **Proposed version:** 1.0.0 (build **302**, no gameplay changes since the verified V302). If anything is fixed before submission, bump to 303 (`BTK.VERSION` in `data/creatures.js` and every `?v=` in index.html).
- **Package:** `submission/release/BRED_TO_KILL_v302_release_candidate.zip` (69 MB, 1,057 files, `index.html` at the root; built from `submission/release/build/`; both gitignored). Rebuild: copy `index.html src data fonts` and `assets/*` except `source, sprites_orig, reference, lineage_preview`.
- **Files requiring publication:** exactly the contents of that zip. Not needed: docs/, tools/, HANDOFF.md, review/dev HTML pages, assets/source.

## Checks performed on the release build (served from a static folder)
✅ boots to title (build 302, title text "BRED TO KILL"); ✅ no page errors across: title → lab → expedition start → four championship fights loaded (Butcher, Vesper, Ravager, Sovereign) ; ✅ only 404: optional `assets/arena/slaughter/bodies.png` (handled by code); ✅ no external origins; ✅ no test shortcuts in `index.html`; ✅ New Game reaches the cinematic/lab (earlier audits); ✅ no resource injection code paths in `src/` (none found by search; `Lineage.dev`/`debug` overlays are only enabled by the dev room which is not shipped).
Not re-verified now: Continue-from-save after reload (covered by earlier test suites), controller, audio, real-network load time.
**The transient `lineage_forms.js` error:** `data/ending_cells.js` reads `BTK.lineageForms` at load; it only throws if `lineage_forms.js` failed to load first (fetch hiccup). Not reproduced in 8+ fresh loads. In OpenGame's hosting a failed asset would equally break the game, so verify the deployed URL loads cleanly in a fresh profile (below). Not suppressed on purpose.
**Save compatibility:** the build uses the same save key as production (`btk.save.v1`); hosted on opengame.io it has its own origin, so no cross-contamination with the github.io saves.
**Caching:** scripts use `?v=302`; a new deploy must bump the number if any file changes.

## Manual playtest before publishing (you, ~20-30 min, desktop browser, sound on)
1. Fresh profile: New Game → skip intro (Esc) → name → follow lab steps → first expedition → extract → feed → buy at analyzer → evolve to Stage II.
2. Fight the Leech; read results screen; return to lab; confirm the next objective is clear.
3. Try one Stage III lineage (use the test link only for convenience) and confirm its tutorial prompt appears once.
4. Resize the window to 1366×768 and 1920×1080; press F11.
5. Reload (Continue) mid-campaign; confirm money/inventory persist.
6. Listen to music/impacts for clipping or silence (**not evaluated by me**).
7. Check the Controls screen matches the copy; remap one key and play.

## Publication instructions (needs your approval - I did not do any of this)
1. Eligibility: confirmed by owner (started ≈3 Dec 2026). Keep dated history ready.
2. Create/sign in to an OpenGame account (your own, one account).
3. Install the CLI: `npm i -g @opengamehq/cli`, run `opengame setup`; deploy the **unzipped** `submission/release/build/` folder (or let your coding agent do it from the entry page's prompt). Start with a **private preview**.
4. Read the automated review result; fix and redeploy if sent back.
5. On the deploy's page choose primary genre **Fighting**, select no sponsor tracks (none used), paste `submission_copy.md`, upload the six screenshots and chosen cover, add the credits/disclosure text.
6. Publish before **18 Dec 2026 11:59 pm PT** (deploy must *start* before then).
7. Merge to main/production only after you decide; not part of this task.

## Post-publication verification
- Open the public URL in a fresh/incognito profile at 1920×1080: title appears, New Game works, no console errors (F12), network tab shows no failed requests apart from the optional bodies.png.
- Check the OpenGame entry page: review status = published, checks all green/warn, declared engine correct.
- Reload and confirm Continue; test one fight.
- Post the trailer with `#opengamejam` (optional).

## Rollback
- OpenGame: redeploy the previous good zip (keep every deployed zip with its build number); a replacement re-enters review; you can replace until close.
- Repo: nothing is merged; delete/reset `feature/competition-submission` if abandoned. Production (main, V288) is untouched.
