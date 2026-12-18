# What to enter, field by field (OpenGame, docs read 18 Dec 2026)

Nothing below has been done for you: nothing is deployed, published or submitted.

## A. Deploy (CLI) - must START before 18 Dec 11:59 pm PT
1. Unzip `05_game/BRED_TO_KILL_game_build.zip` into an empty folder (it contains index.html + opengame.json).
2. In that folder: `opengame deploy . --wait`  (needs the OpenGame CLI installed and you logged in).
3. It creates a PRIVATE preview and review starts automatically. Limits: 5 deploys / 24 h.
If the CLI refuses opengame.json fields, run `opengame deploy --help` / see https://docs.opengame.io/guides/packaging.md.

## B. Media (page for your game, or CLI)
| Field | File | CLI alternative |
|---|---|---|
| Banner (16:9) | 01_cover/FINAL_cover_1920x1080.png | `opengame banner set <file>` |
| Share image (1200x630) | 01_cover/FINAL_share_1200x630.png | `opengame share-image set <file>` |
| Gallery images (up to 10) | 03_screenshots/*.png (6 files, 1920x1080) | upload in the page |
| Trailer / gallery video | 02_trailer/BRED_TO_KILL_trailer_1080p30.mp4 | `opengame media add <file> --trailer` |
Optional: the 15 s cut as a second video.

## C. After review passes
1. Press **Confirm details**: check title (BRED TO KILL), description (paste Short or Long), genre.
2. Press **Enter the jam**: choose track **Fighting**; in "models used" paste the list from SUBMISSION_TEXT.md (after you confirm it).
3. Press **Publish**. Nothing to tick or certify. You have 1 day after close to confirm and publish, but the deploy must have begun before close.
4. Copy your public game URL (shown after publish) into the social post.

## D. Not applicable
Sponsor tracks (ElevenLabs/fal/Meshy): not used. Source publication: not required.
