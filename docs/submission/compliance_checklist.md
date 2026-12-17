# Compliance checklist (OpenGame Game Jam #1 rules read 17 Dec 2026)

Legend: ✅ verified in this session · ⚠ risk/unknown · ❌ problem · ⏳ manual step

| Rule | Status | Notes |
|---|---|---|
| Created during the jam (from 17 Nov 2026) | ✅ owner-confirmed | Owner states development started ~2 weeks before 17 Dec (≈3 Dec 2026). Consistent with HANDOFF (builds dated 4 Dec). Keep git history/chat logs as evidence; admins may request it. |
| Individual entrant, one account, ≤2 entries | ⏳ | Entry must be in your own name; no team/company. |
| Browser-native, static files, `index.html` at root | ✅ | Release build verified loading from a plain static server. |
| No download / no login / no key | ✅ | Boots to title with no gate. |
| Desktop, fully playable with mouse + keyboard | ✅ (not hands-on) | Lab is mouse-driven, fights keyboard; gamepad optional. Do not market mobile. |
| Must resize | ⚠ | Scales in integer steps and centres; at 1366×768 and 1024×640 it is 960×540; at 3440×1440 pillarboxed (2400×1350). "Fill each size" is a warning-level check. |
| Draws within 30 s, <10 s playable, <50 MB first load | ✅ | Title in ~1.8 s locally; ~21 MB to title. Real-network timing unmeasured. |
| Memory <1.2 GB, 45 fps median at 1080p | ⚠ | Not measured. |
| Free to play, no payments/tips/donations | ✅ | None found. |
| No ads / tracking / crypto | ✅ | No external scripts or analytics in `index.html`. |
| No disallowed origins | ✅ | The only network requests observed were same-origin. One optional-asset 404 (`assets/arena/slaughter/bodies.png`) is handled in code (falls back to none). |
| You own / license all assets | ⚠ | See credits.md ⚠ items (PixelLab terms, illustration tool). |
| AI assets/code allowed | ✅ | Allowed by rules; disclose anyway. |
| Complete game, not a prototype/demo | ✅ (owner judgement) | Full campaign, endings. Window title previously said "Combat Prototype" - **fixed** to "BRED TO KILL". |
| Content/conduct (no sexual content, hate, real-world violence promotion) | ✅ | Stylised creature violence/blood; state this on the page. |
| Declared engine matches the bundle | ⏳ | Declare "custom / HTML5 canvas, no engine". |
| Source code publication | ✅ not required | Admins may ask for development history as evidence (keep git history and dates). |
| Deploy starts before 18 Dec 11:59 pm PT | ⏳ | **~1 day left.** |

## Repo files to exclude from the public build (already excluded in `submission/release/build`)
`.claude/`, `HANDOFF.md`, `docs/`, `tools/`, `assets/source/` (213 MB of generator/source art), `assets/sprites_orig/`, `assets/reference/`, `dev.html`, `combat.html`, `butcher_review.html`, `anim_review.html`, `arena_preview.html`, `drain.html`, `lineage_preview.html`, `sound_fight.html`, stray root images. No credentials were found in tracked files by pattern scan (values not printed). The PixelLab key is kept outside the repo per HANDOFF - never ship it.

## Changes made to the release candidate (branch only)
- `index.html`: title "BRED TO KILL - Combat Prototype" → "BRED TO KILL"; removed the `?expedition=SEED&level=N` test shortcut. No gameplay change.
- Everything else is build 302 as deployed to competition-test (that site's `?devourer`/`?butcher…` shortcuts live only in the separate test shim, not in this build).
