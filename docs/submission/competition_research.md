# Competition research

*Prepared 17 Dec 2026. Official text was read from opengame.io on that date (rules page "Last updated 15 December 2026").*

## 0. Which competition? (needs your confirmation)

You wrote "Open Game Jam". No event with exactly that name exists in search results. The closest and only strong match is **OpenGame Game Jam #1**, run by Vesper Tech, Inc. (d/b/a OpenGame), $100,000 prize pool, browser games. **All findings below assume this is the one.** If you meant a different jam, send the URL and the research must be redone; the other deliverables (copy, screenshots, cover, trailer plan, release package) are largely reusable.

Sources (official): [Jam page](https://opengame.io/jam) · [Official rules](https://opengame.io/rules). Search-result snippets (e.g. a "Dec 30" winners date) disagreed with the official pages; **the official pages are used**.

## 1. Confirmed official facts

| Item | Finding | Source |
|---|---|---|
| Name | OpenGame Game Jam #1 | rules §1 |
| Kickoff | 17 Nov 2026, 9:00 pm PT (18 Nov 12:00 am ET) | jam page |
| **Entries close** | **18 Dec 2026, 11:59 pm PT** (= 19 Dec 07:59 UTC). A deploy counts if it **starts** before then (server clock is official). A deploy that started in time may finish during the next 24 h. | rules §2 |
| Winners | 11 Jan 2027, "subject to winner checks" (14 days to complete eligibility declaration, tax form, payment details) | rules §2, §11 |
| Who | Individuals only, 13+, **no teams or companies**, one account, up to **two entries**; not open in sanctioned regions | rules §3-4 |
| Cost | Free to enter | rules |
| Categories | 10 genre tracks (one primary genre per entry): Shooter & survival, Action & adventure, RPG, Platformer, Strategy, Simulation & management, Racing & sports, **Fighting**, Puzzle & casual, Party/social/sandbox. Plus 3 sponsor tracks (ElevenLabs, fal, Meshy). Every entry also competes for overall. No required theme. OpenGame may reclassify an entry that does not fit its genre. | rules §5 |
| Prizes | $25,000 / $17,500 / $7,500 overall; $2,500 / $1,500 / $1,000 per genre track. An entry wins at most one cash award. Sponsor prizes are separate (credits). | rules §10 |
| Judging criteria | Five, **equal weight**: Creativity & originality; Depth; Fun; Performance; Visual fidelity. Only a *complete game* can win. | rules §9 |
| Judges | Panel of 29 listed on the jam page (21 community, 5 sponsors, 3 OpenGame team). Judges nominate; **the OpenGame team/admins pick final winners** using the criteria, their own judgement and the nominations. Plays/likes/in-game scores are not inputs. | rules §9, jam page |
| Voting | **Judged, not community-voted.** | rules §9 |
| AI policy | AI-generated images, models, audio allowed (before or during) if the tool's terms allow it; AI-written code follows the same line as hand-written code. A game an AI made *before* the jam is "pre-existing". "Thoughtfully crafted games, not one-shot generations." Calling AI models at runtime is allowed. No disclosure requirement is stated. | rules §6-7 |
| Source code | **No requirement to publish source.** Admins may request development history/source/evidence as proof the game was made during the jam. | rules §12 |
| Third-party assets | Must be yours or licensed for browser distribution; attribution licences allowed if honoured; credit in game or on the page. | rules §6 |
| Hosting | Deployed via the OpenGame CLI (`opengame setup`, then deploy); OpenGame hosts static files. Entry = `index.html` at the root. Automated review playtests it, then publishes. Only **published** entries are judged; a private preview is not an entry. | rules §5-6, jam page |
| Size limits | 4.0 GB zip / 5.0 GB unpacked / 25,000 files / 200:1 ratio. Warnings (not failures): <50 MB before first playable frame, <10 s to playable, <1.2 GB memory, median 45 fps at 1080p. **Hard: must render within 30 s.** | rules §6 |
| Window sizes | Loaded at 1920×1080 (reference), 1366×768, 2560×1440, 3440×1440, 1024×640 and resized while running; "should fill each size instead of letterboxing itself into a corner" (warning level). | rules §6 |
| Platform | **Desktop browser, fully playable with mouse + keyboard**, controller optional. **No mobile gameplay.** No download, no login/account/email/key, no payments/tips/donations, no crypto, **no ads or tracking**. | rules §6 |
| Screenshots / trailer | **Not required** by the rules. The jam page asks you to "post your game with a demo video" with `#opengamejam` (posts do not count toward awards). Thumbnail/dimension requirements were not found in the pages read. | jam page |
| Updates after submission | Allowed until close; the judged version is the one recorded at close (latest published at the deadline). Later updates are not judged. A winning game must stay up 1 year. | rules §2, §7, §9 |
| Multiple entries | Up to two games, may be in different tracks. A second account, or >2 entries, is disqualifying. | rules §6, §12 |
| Also | Every jam entry may additionally be entered in **Chroma Awards Season 2** (ElevenLabs; separate $20,500 games pool presented by Meshy). Not researched further. | jam page |

Judges named on the jam page (backgrounds **not verified** here; individual cards were not read): Parik Patel, Ryan Hoover, Marco Gomez, Blake Robbins, Thomas Ricouard, Shalom Rayhamen, Aiko Dai, Gabriel Dechichi, Chong-U, SuperTrip64, Alex Kwon, Charlie Chapman, Scobel, Lovis Odin, Mandeep, Thomas Dimson, Luckey Faraday, Octoberry, Ryan Campbell, GuavaGuy, Meticulai, Daniel Hegedus, Sierra Mon, Bingjun (BJ) Lin, Tina Sang, Kenneth Loebenberg, Keith Lucas, Matt, Rishi. No public statements by judges about preferences were retrieved. **Not confirmed / not found:** judges' professional backgrounds, any published judging preferences, thumbnail/cover requirements.

Field snapshot from the jam page (as read): engines used so far Three.js 77%, Godot 10%, Unity 4%, Phaser 2%, PixiJS 2%, other 5%. Genre share of entries so far: Action & adventure 14%, Puzzle & casual 14%, Shooter & survival 11%, Strategy 11%, Simulation 11%, Racing & sports 11%, RPG 7%, Platformer 7%, **Fighting 7%**, Party 7% (percentages as shown; entry counts not shown).

## 2. Eligibility risks (read before anything else)

1. **RESOLVED by owner statement (17 Dec): development began ~2 weeks earlier (about 3 Dec 2026), after the 17 Nov kickoff, so it is eligible. Kept below for the record; keep dated evidence in case admins ask.** Original concern - "Made during the Jam." Rules §6/§12: projects *already in development* before entries opened, pre-existing game-specific gameplay/levels/"substantial completed game systems", and "a remake or new version of an earlier game, even one rebuilt from scratch" are **not eligible and are grounds for disqualification**, with evidence requests possible. Kickoff was **17 Nov 2026**. This repository's git history begins **10 Dec 2026** (first commit is already "v240") and `HANDOFF.md` references earlier builds (v64-v70 around 4 Dec) and an earlier repo name ("Game-attempt-2"), so the project evidently pre-dates this repository's history. **I cannot determine when development began; only you can.** If substantial development predates 17 Nov, the entry is very likely ineligible and submitting it would be a rules violation (including false declaration risk at the winner checks). If it started on/after 17 Nov, keep proof (dated commits, chat history, file timestamps).
2. **Individual only.** The entry and prize belong to one person; teams/companies are ineligible. AI tools are permitted, but the entrant must be the single named individual.
3. **Deadline is ~1 day away** (18 Dec 11:59 pm PT). Account creation, CLI setup, automated review (may send the build back) and publication must all happen first; start the deploy early. Ideally deploy hours before the cutoff, not minutes.
4. **Desktop-only / no mobile.** The game ships touch controls; harmless, but do not advertise mobile.
5. **Resize rule (warning only).** Integer scaling leaves large margins at some sizes (measured below).
6. **Genre reclassification** possible if reviewers read it as a management/breeding game rather than a fighter.
7. **Licensing documentation gaps** (see credits.md): AI-generated cinematic illustrations and PixelLab output terms are not documented in the repo.

Measured on the release candidate (build 302), canvas size in px: 1920×1080 → 1920×1080 (fills); 1366×768 → 960×540 (centred, ~70% of width); 2560×1440 → 2400×1350; 3440×1440 → 2400×1350 (pillarboxed); 1024×640 → 960×540. Title screen reached in ~1.8 s locally, ~21 MB transferred (513 requests) before the title is interactive.

## 3. Category recommendation

- **Best fit: Fighting** ("2D and 3D fighters, arena fighters ... combat games"). The decisive moments are real-time 2D fights with distinct move sets; Fighting was only ~7% of entries at snapshot time, so less crowded.
- **Alternatives:** RPG (its list explicitly includes "monster collectors"); Simulation & management (the lab/expedition half). A fighter tag risks "depth" being judged against dedicated fighters; an RPG/monster tag fits the breeding loop but the field is larger (11-14% shares).
- You may also use the second entry slot for a *different* eligible game; the same game should not be entered twice (not explicitly addressed; confirm via team@opengame.io if you want to try).

## 4. Competitive advantages / weaknesses (independent assessment)

Advantages: a genuinely uncommon hybrid (breed → expedition → fight with the creature you grew), three lineages with different fight rules, eight authored champions, multiple endings, strong consistent pixel-art/industrial identity, no engine dependency, fast boot (~21 MB to title).
Weaknesses: heavy onboarding (the opening cinematic is ~66 s unless skipped; first evolution needs several lab steps); depth is high but the **first minute** must hook (judging criterion "Fun"); fixed 480×270 integer scaling vs. the "fill each size" check; champion difficulty tuned only by bots (no human playtest evidence in this repo); audio never evaluated by a human in these audits; eligibility question above.

## 5. Competitor research - NOT COMPLETED

The OpenGame gallery pages were not retrievable (`/play` returned 404; search returned no entries). **No competitors were reviewed and no previous-edition winners exist** (this is Jam #1). Nothing here claims to have played any entry. Recommended manual step: browse the Fighting and RPG tracks on opengame.io for 15 minutes before final polish and note first-impression/thumbnail quality.

## 6. What deserves attention before submission

1. Resolve eligibility (item 2.1) honestly.
2. Create the OpenGame account/handle and deploy a **private preview now** to learn what the automated review says (it can send builds back).
3. Manual playtest of the release candidate on a desktop browser with sound (see release_checklist.md).
4. Decide the primary genre (Fighting recommended).
5. Pick a cover (see cover_prompts.md) and post a short demo video with `#opengamejam` (optional but suggested by the organiser).
