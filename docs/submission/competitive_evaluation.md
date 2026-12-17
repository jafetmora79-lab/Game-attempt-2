# Competitive evaluation (independent assessment)

Rubric: the five **official, equally weighted** OpenGame criteria. Scores are qualitative judgements from code/data, my own earlier audits and the six real captures; **not** from human playtesting, **audio not heard**, **no competitor played**. No winning probability is estimated.

| Criterion | Assessment | Confidence |
|---|---|---|
| Creativity & originality | Strong: breed-then-fight loop where lineage rules change combat | medium |
| Depth | Strong on paper: 3 lineages, 8 champions, endings, upgrades. Real depth for judges depends on how far they play | medium |
| Fun (first minute → first hour) | **Biggest uncertainty.** ~66 s unskippable-by-default opening (skippable with Esc), guided but multi-step first run; champion difficulty only bot-tuned; Spitter looked easy, Butcher/Bastion hard by bot | low |
| Performance | Likely good: ~21 MB/1.8 s local to title, no engine; frame rate and memory unmeasured | medium-low |
| Visual fidelity | Strong and consistent pixel-art; lab, evolution and fights captured cleanly | medium-high |

Other lenses (not official criteria): onboarding good but long; accessibility modest (keyboard-heavy fights, small 480×270 text scaled up; no colour-blind modes verified); presentation assets now exist but the cover needs final art; theme: none required.

## Three strongest advantages
1. A genuinely uncommon hybrid with a coherent identity.
2. Consistent, distinctive art direction and atmosphere across lab, expedition and arenas.
3. Real content volume (8 champions, 3 lineages, multiple endings) in a tiny, no-install package.

## Three biggest risks
1. **Evidence on request** - eligibility is owner-confirmed (started ≈3 Dec, after kickoff); admins may still ask for development history, so keep it.
2. **Time** - under ~1 day to deploy through account setup and automated review.
3. **First impression / fit** - long onboarding and fixed integer scaling (960×540 at 1366×768) against criteria that stress "first minute" and "fill each size"; unproven human difficulty.

## Most important improvement still worth making
Only if time allows and rules permit: a window-fit option so the canvas fills more of non-1080p windows (non-integer scaling) - a rendering change, so not done here. Otherwise none; a human playtest of the first 10 minutes is more valuable than any code change.
Postpone until after submission: champion rebalance (Spitter/Vesper bot results, Stage III HIGH feel), remaining audit items in `docs/audit_issues.md`, trailer polish.

## Ready to submit?
Eligibility confirmed by the owner. Technically **ready with limitations** - release package prepared and verified to load; pending your playtest, the account/deploy steps and the cover/trailer you choose.
