# Trailer plan (35-45 s) and 15-s social cut

**Status:** *planned shots* + a *verified capture pipeline*. One raw test clip was recorded (`submission/trailer/raw/fight_nightmare_vesper.webm` / `_draft.mp4`, Nightmare vs Vesper, ~34 s incl. load; **raw material, not an edited trailer; not committed to git**). No finished trailer was produced. Playwright records ~25 fps; for 60 fps record the same scenarios with OBS or a screen recorder at 1920×1080.

## Capture method
`NODE_PATH=$(npm root -g) node submission/trailer/capture_clips.js <clip> [baseUrl]` with `python3 -m http.server 8123` running in the repo root or in `submission/release/build`. Clips: `fight_devourer_butcher`, `fight_nightmare_vesper`, `fight_juggernaut_bastion`, `lab_idle`, `evolution`. They use a prepared save (no HP/bio/resource cheats) and real key presses; the bot-like fight input is simple, so **re-record fights by hand** for the best footage. For hand capture on the live test build use: `…/competition-test/?devourer` (stage-3 Devourer), `?butcher&lineage=devourer&go`, `?vesper&lineage=nightmare&go`, `?bastion&lineage=juggernaut&go` (`&go` auto-starts the fight). Hide the browser UI (F11).
Convert: `ffmpeg -i in.webm -vf "fps=60,scale=1920:1080:flags=neighbor" -c:v libx264 -crf 14 -pix_fmt yuv420p out.mp4`

## Timeline (no static logo at the start)
| Time | Shot | Source/scenario | Overlay |
|---|---|---|---|
| 0-3 s | Hard hit or special that lands (e.g. Devourer bite connecting, hitstop + callout) | `fight_devourer_butcher` | none |
| 3-6 | Specimen 007 small in its tank, green fluid | `lab_idle` (new game state) / screenshot 01 | "YOU BREED IT." |
| 6-11 | Drone descends, drives through Cold Storage, harvests pods | `startExpedition` clip or hand-play | "YOU FEED IT." |
| 11-16 | Lab: feeding, splicing bay needle, upgrade installed | hand capture of screenshot-03 flow | none |
| 16-21 | Evolution/mutation lightning in the tank | `evolution` clip (screenshot 04 scene) | "THEN YOU FIGHT AS IT." |
| 21-32 | 3 × ~3.5 s: Juggernaut guard → SOAKED → counter; Nightmare dash → PURSUIT; Devourer bite → FED +HP | lineage fight clips | lineage name only |
| 32-38 | Championship intros / opponents, a big hit, a KO finisher | Butcher, Vesper, Bastion clips | none |
| 38-43 | Logo (extract from title screen / `logo_extracted.png`) + "Champions aren't born. They're bred." | title screen | tagline |
**15-s cut:** 0-3 hit, 3-5 tank, 5-8 expedition, 8-10 evolution, 10-13 one lineage ability, 13-15 logo + tagline.

## Direction
- Cut on beats; pixel-sharp nearest-neighbour scaling; minimal text; no menus, no debug, no flashing >3 Hz.
- Audio: the game's own synthesized music/impacts (no external licences); record game audio or screen audio. Add one low drone swell on 0 s and a hit + silence cue on the logo. **Audio unevaluated by me; check by ear.**
- Do not show endings, the Sovereign or any story twist. Do not stage fake gameplay.
- Export 1920×1080, 60 fps if footage supports it, H.264 MP4, AAC 192 kbps. Keep the file out of Git (the `raw/` folder is gitignored).
