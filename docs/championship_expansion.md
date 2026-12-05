# Championship expansion - delivery notes (Fight 02 The Spitter, Fight 04 Sister Vesper)

Branch `feature/championship-arenas`. Nothing here is published; the live site is still v94.

| Phase | Commit | Content |
|---|---|---|
| A | 2fc9022 | reference-guided arena tool (generate-image-v2), Corrosion Chamber previews |
| A/B | see `git log` | full-width Corrosion Chamber and Hollow worlds |
| B | 1e4b6bb | living arenas (tank bodies, bubbles, steam, chains, gauges, screens, lights, crowd), combat reactions, ambience, `arena_preview.html` |
| C | b5f9130 | The Spitter: sheets, projectile engine, zoner AI, arena pre-match, ladder reorder |
| D | 1108356 | Sister Vesper: sheets, double slash, dive, glide, flyer AI, arena pre-match |
| E | this commit | combat fix (a winner mid-dive lands), `tools/championship_test.js`, performance and save checks |

PixelLab credits: 150 (six arena generations x 25, all Phase A/B). Phases C, D and E used 0. Ledger: `docs/pixellab_ledger.csv` (balance 1366 after the last arena job).

Developer previews: `dev.html` (any opponent, arena selector, pre-match buttons, repeat-move dummies, hitbox/hurtbox/pushbox overlays, slow/step, AI profile), `arena_preview.html` (arenas, layers, events).
Tests: `node tools/spitter_test.js`, `tools/vesper_test.js`, `tools/championship_test.js`, `tools/campaign_test.js`.

Known limitations: see the final report in the conversation (limited part motion in frame-built sheets, shared fight music, mirrored arenas, faint floor seams).
