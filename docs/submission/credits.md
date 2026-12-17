# Credits and licensing inventory

Compiled from the repository on 17 Dec 2026. **Items marked ⚠ could not be verified from the repo and need the owner's confirmation before any public claim.** Nothing here asserts ownership or licences beyond what the repo documents.

| Area | What the repo shows | Status |
|---|---|---|
| Game design / direction | Owner-directed (HANDOFF "The user (working agreements)"). Owner's name for credits not in repo. | ⚠ add your name/handle |
| Programming | Code in `src/`, `data/`, `tools/` written in sessions with **Claude (Claude Code)**; HANDOFF suggests earlier work possibly with other assistants. No third-party runtime libraries (plain JS on canvas; `index.html` loads no CDN scripts). | ⚠ confirm whether Codex or others wrote parts |
| Original artwork | Pixel art assembled/animated by local Python tools (`tools/*.py`, Pillow/numpy), UI atlases (`tools/build_ui.py`), procedural rigs (Butcher, Bastion). | OK (own tooling) |
| **AI-generated art** | Creature animation sheets generated with **PixelLab** (ledger: `docs/PIXELLAB_LEDGER.md`, 29 credits in Phase 1 plus later phases; later phases mostly 0 credits). Source frames under `assets/source/pixellab/`. | ⚠ confirm PixelLab terms allow commercial/browser use of outputs (jam requires "tool's terms let you use them") |
| **AI-generated illustrations** | `assets/cine/*.webp` (cinematic stills, 1536×1024), `assets/reference/*` concept images, `assets/source/ui_kit/*`: style suggests generated images; **tool and prompts are not documented in the repo**. The owner has described using ChatGPT Image for illustration. | ⚠ document tool + terms; keep disclosure honest |
| Fonts | **PixelOperator / PixelOperator8 / Bold** - CC0 1.0 (`fonts/LICENSE.txt`). Baked into atlases. | OK |
| Music | Procedural: text patterns in `data/music.js` played by a code sequencer (`src/music.js`); no audio files. | OK (original; not human-evaluated) |
| Sound effects | Synthesized with Web Audio (`src/audio.js`, HANDOFF: "no files, no licences"). | OK |
| Creature voices / impact samples | Recorded CC0/public-domain sources listed in `assets/audio/CREDITS.md` (Joseph Sardin / BigSoundBank CC0, Wikimedia Commons CC0/PD, NPS public domain). Processed into `assets/audio/*`. Attribution not required by those licences but is given. | OK; one row has a non-Latin author name - keep as listed |
| External libraries | None at runtime. Dev tooling: Python (Pillow, numpy, scipy), Node, Playwright (not shipped). | OK |
| Third-party game assets | None identified. | OK |

## Suggested in-game/page credit block
"BRED TO KILL - by [owner]. Built with AI-assisted tools: code with Claude; creature animation with PixelLab; illustrations with image-generation tools. Font: PixelOperator (CC0). Audio: synthesized in-engine plus CC0/public-domain recordings (see assets/audio/CREDITS.md)." *(edit to match reality)*

## AI disclosure (honest, plain)
Most of the code was written by an AI coding assistant under the owner's direction and review; a proportion of art assets (creature animation, illustrations) were produced with AI generators; sound design and music are procedural. This is not concealed. The OpenGame rules **allow** AI-generated assets and AI-written code, require only that the tools' terms permit your use, and prefer "thoughtfully crafted games, not one-shot generations" - this project is a long iterative build with systems, tuning and tests.

## Gaps to close
1. Owner name/handle and the credits screen text in-game (`Credits` menu exists; contents not re-audited here).
2. Tool + terms record for PixelLab and the illustration generator(s).
3. The OpenGame eligibility question (competition_research.md §2.1) overrides any licence question.
