# Cover artwork

**Status:** composition drafts only, built from existing game art (no image generation, no credits spent). Files: `submission/cover/`.
- `cover_concepts_sheet.png` - the three concepts at 960×540 plus a 320×180 thumbnail test.
- `concept_{A,B,C}_*_1920x1080.png` - full drafts; `concept_B_championship_{1280x720,630x500,1080x1080}.png` - crops of B.
- `logo_extracted.png` - the logo keyed out of the real title screen (`title_screen_reference.png`). The logo is drawn by code (`src/titleart.js`); there is no logo file in the repo.

**Honest assessment of the drafts:** A is clean and usable today. B uses a real gameplay frame, so HUD remnants show at the edges (needs re-crop or generation). C's tank is empty (existing tank art has no creature) - a layout study only. The competition thumbnail size/aspect is **not specified** in the pages read; use 1920×1080 and 1280×720 and check the OpenGame entry page.

## Recommendation
**Primary: Concept B (The Championship)** for a *Fighting* entry - two readable silhouettes, clear conflict, immediately says "fighting game". It must be redone as clean art (prompt below) because the draft carries HUD. **Fallback today: Concept A** (finished-looking, good thumbnail contrast, strong "experiment" hook). Concept C is the weakest at thumbnail size (low contrast, small subject).

## Reference files to upload to ChatGPT Image
- Creature designs: `assets/ui/portrait_specimen007_big.png`, `portrait_stage3_big.png`, `portrait_butcher_big.png`, `portrait_vesper_big.png`, `portrait_nm4_big.png`, `portrait_jug4_big.png`
- Mood/palette: `assets/cine/cinematic_experiment.webp`, `assets/cine/cinematic_containment.webp`, `assets/reference/lab_tank1_new.webp`, `assets/reference/arenas/` (any pit arena), `submission/screenshots/05_championship_nightmare_vs_vesper.png`
- Logo (compose afterwards, never generate it): `submission/cover/logo_extracted.png`

## Prompts (paste with the references)
**Common style block:** "16-bit-era pixel art illustration, hard pixel edges, no anti-aliasing blur, limited warm palette of rust orange, oxblood red, toxic green and near-black, industrial biological horror, strong rim lighting, high contrast silhouettes readable at thumbnail size, no text, no logo, no watermark, no UI."

**A - The Experiment:** "Use the attached Specimen 007 design exactly. A damaged glass containment chamber in a dark lab, green fluid spilling, cracked glass, warning lights pulsing red, thick cables and pipes. The small creature is emerging; behind it a much larger threatening silhouette suggests what it will become. Leave the bottom-left 40% x 25% empty for the logo. [common style block]"

**B - The Championship:** "Two creatures facing each other in an underground fighting pit, side view, wide composition. Left: Specimen 007's grown form (use the attached stage 3/4 designs exactly). Right: the Butcher (use attached design exactly) with its cleaver raised. Industrial arena, hanging lamps, silhouetted crowd, blood on the floor, dramatic rim light behind both fighters, clear gap of light between silhouettes. Keep the top 20% empty for the logo. [common style block]"

**C - Evolution:** "A small creature (use attached Specimen 007) inside a green biological tank at the centre; around it three dark evolutionary silhouettes - armoured, sleek, and maw-heavy - looming at the edges, only outlines, no details. Strong green glow from the tank, everything else near-black. Keep the lower right 35% x 25% empty for the logo. [common style block]"

## Composition / logo rules
- Logo: place `logo_extracted.png` (aspect 4.9:1) at 40-45% of image width, top-centre (B) or bottom-left (A); keep a 40 px clear margin; do not recolour; scale with nearest-neighbour.
- Tagline "Champions aren't born. They're bred." in the game's pixel font (`fonts/PixelOperator-Bold.ttf`, CC0) beneath the logo, optional.
- Protected areas: logo zone above; the main silhouette must stay inside the central 60%.
- Exports: 1920×1080 (master), 1280×720, 630×500 and 1080×1080 (crop around the focal point; no stretching).
- No misleading imagery: use only creatures that exist in the game; do not show the final opponent or endings.
- After generation, record the tool and prompt in `docs/submission/credits.md` (AI disclosure).
