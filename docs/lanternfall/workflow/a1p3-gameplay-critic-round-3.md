# Part 3 runs, critic round 3 (gameplay thread, 2 Dec 2026)

v4 was a redraft against the story thread's outline of 2 Dec, so it got a fresh check: a cold critic (Sonnet,
report in `a1p3-critic-v4-report.md`) and a rule checker (Haiku, against `gameplay-canon.md`, the taste file and the
outline). I checked each claim against the rules, the engine (`offspring.ts`, `city9.ts` on the build branch) and
the outline. v5 is `a1p3-run-cards-v5.md`.

## Cold critic
| # | Finding | Checked | v5 |
|---|---|---|---|
| 1 | A bank makes the beacon food (R19), with the ring at its edge; the plan doesn't say what happens | True. The engine's flare is 10 ticks | A bank is a flare: the ring closes in to eat, and each one that eats grows faster |
| 2 | "A brighter light pulls one loose" is not R2: R2 puts the shard above fires, "from anywhere"; one scripted break-loose; the glow hides the lantern in run 1 and not run 2; no radius | True. The engine has no distance at all (it never had two offspring) | One rule: a light is seen only where it falls, with every edge drawn. The beacon hold and the cage night both follow from R2's own order. Card for Ladi, since it changes R2 |
| 3 | Her spot is a hidden threshold reset on a wrong guess; the best spot never changes; the glass has no tell | True | Her circle and the glow at low and high drawn on the plan; the glow widens as it rises, so the spot is a trade; the glass is cut |
| 4 | Run 5: 6 ticks a child can't be met; no wisp source; an open lantern draws it to the children; her holds flare the ward; a ward over hidden children; no unhooding tell | True, except the open lantern: under the beam rule it draws it to him, away from the door | 15 and 12 ticks; gutters hold wisps; ward cones drawn, her spot outside them; the doorway sits at a ward's edge; hands to the hood and a filling ring |
| 5 | Run 6: saving braziers may be perverse; stakes cosmetic; no drain; "open and walking"; no tell for nightshade streets; offspring count | Mostly true. Perverse only if the outbreak's length scores, and the lift's clock ends it either way | Braziers gutter below half; dead ones spread frost (nightshade ground); 3 of 5; two offspring; "what ends it" goes to Ladi |
| 6 | Run 1: the pull is a token; leaving the wisp by the ring is dominant; no wisp for the return; the glow is a rest stop; the plant isn't forced; timed gaps | True | The wisp bait is now the intended clever move, with a cost; the beam snuffs nightshades; the glow shrinks; the board forces the break-loose |
| 7 | Run 3 is run 2 with a river; "she watches him" has no tell; the far bank is dominant; which crossing isn't shown | True | Water as wall and tool; her spot on either bank with a trade; her look staged; nearest crossing, shown by its turn. Keep or fold goes to Ladi |
| 8 | Run 4: the clock has no tell; the jar loop dominant; room size; why the children stay; the two offspring after; her spent light | True | Men counted over the door; 5 jars buy about half the time; 20 by 14; one door; the kept shelf; spent from the flare |
| 9 | Beat 3: "taken" before beat 4; the ward lesson explains how children are found | True | Hands tied; a peddler's lamp |
| 10 | Three panels, not a wide panel; travel time; a second break-loose feels unfair; one loop in three runs | True, except fairness: with her circle drawn it is now readable | Three panels with the wall's top; the rest as above |

## Rule checker
| # | Finding | Checked | v5 |
|---|---|---|---|
| 1, 2, 10, 11 | The hold, the glow and the paraphrase of R2 | True | R2 quoted as written; the beam rule marked as a change |
| 3 | Run 5's guttering light shows vulnerability (R24) | True | Shown only as her circle closing faster. "Spent" is the outline's word; told the story thread |
| 4 | The knot at run 3's end contradicts R21 | True as written; the story thread moved it and asked Ladi | Kept, marked open |
| 5, 6 | Beat 3: lantern taken; the ward lesson and R31 | True | As critic 9 |
| 7 | A thought bubble vs "Rook's thoughts are unvoiced" | False: unvoiced means not spoken; the line is the outline's own | Marked as a bubble |
| 8, 14 | "Shut their doors" not in R32; R1 doesn't hold streets | True | Flee or die; frost as nightshade ground |
| 9 | R8 is a draft, not "as built" | True | Cited to run 9 as built, R8 as its draft |
| 12 | R19 gives no 10 ticks | True of R19; the engine's flare is 10 | Marked [E] |
| 13 | R9 has no eye rule | True | Cited to Part 2's runs |
| 15 | Wreck lands vs R34's draft | True | The north-east beacon, outside the wall |
| 16 | Full ones sleeping vs R3 | Not a clash, but a new state | Marked new |
| 17 | Banking into the beacon | True | As critic 1 |
| 18 | Men and guards in an outbreak (R32) | Minor: R32 says "usually" | Runs 4 and 5 are the unit's own ground; run 6 has people flee |
| 19 | "Card" unexplained | True | Removed |
| 20 | Run 6 strip | True | Added |
| 21 | Last image differs from the outline | True | The outline's image with his kept braziers in it; for the story thread |

## Taste calls for Ladi (cards)
1. The beam rule: an offspring sees a light only where it falls.
2. What ends the outbreak (the story thread's open 2; it changes run 6).
3. Keep run 3 or fold it into run 2.

The knot and the same-beacon question stay with the story thread.

Stop rule: the workflow stops at two rounds per draft. v5 doesn't go to the checkers again. The numbers are guesses
until the bots run on a build.
