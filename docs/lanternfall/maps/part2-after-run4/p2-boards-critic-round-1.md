# Part 2 boards after run 4, checks round 1 (maps thread, 1 Dec 2026, about 8:20 AM PT)

The workflow's step 1 checks, run on draft 1: the path script (`build/check.py`, no model), a rule checker (Haiku, R1 to R28
and the runs' needs) and a cold board critic (Sonnet: do shape, colour and landmarks carry each run's feeling and show its
mechanic, G3 and G8). Inputs to both agents: the three taste and rule files, runs v2, the after-run-4 beats, the boards,
plans and the path report. Nothing else. I checked every claim against the grids before acting.

## Path script, before the agents (5 breaks, all fixed)
- Culvert: the offspring couldn't fit out of exit A or along the far bank to the arch. Stream line moved, blocks moved.
- City: run 7's alleys touched run 8's (adjacent tiles at (18, -28) and (18, -27)). Run 8's west alleys shortened.
- City: run 8's last lamp was 17 from the one before. Lamps re-spaced.

## The agents' findings
| Finding | From | Checked | Draft 2 |
|---|---|---|---|
| Exit A: a 5-wide body can't turn out of the 5-wide tunnel | checker | True (my check only asked "within 4 of the reeds", which a body still in the tunnel met) | Ledge 7 wide; the check now needs the body to reach the brazier |
| Run 9: lights 4 from the mouth; Rook can walk into the alleys and pull with a 4 pool, so the beam is never needed | both | True | Crate barricades at each mouth (engine rock tile: no walking, sight passes); lights 6 to 8 from the yard; checked against every walkable tile |
| Run 8: no lights near lamps 5 and 6 | critic | True | A west dead-end alley by the corner |
| Runs 8 and 9 have fewer light spots than the runs' totals | both | Not a break: lights come back at their spots, as in the built runs | Said so in the data and README |
| Run 8: thieves have no entry tile | checker | Partly: the alleys reach the board's edge, but no tile was named | `thievesEnter` named; checked open |
| Run 8: keepers in doorways and thieves from alleys, so position tells who's safe; long straight alleys show thieves early | critic | True, and it works against "every friendly face" | Two idle doorways (not shops) where a thief can stand among the others; east alleys dog-leg |
| Camp 1: Solenne already faces the fire, so her turn doesn't read | critic | True (30 degrees off) | She sits with her back to it, keeping watch east over the wall; the turn is a half turn |
| Camp 2: her step is 0.8 tiles | critic | True | 2 tiles, across the apron's edge |
| Run 6: Fen's drop tile is Rook's start | checker | True | Rook starts on the north rim |
| Run 6: the far bank's nightshade corner isn't placed | checker | True | Three nightshade zones placed |
| Culvert: "protective" is told, not shown; the brazier is a bare block in an open floor | critic | Fair | The apron's broken parapet on its north and east makes it a corner to keep the boy in |
| Run 7: no curfew clock on the board (G7) | critic | True | The gate's two lamps dim as the glass runs |
| Run 7 README: "goal in sight the whole way", "three bends" | critic | True: four corners, the gate shows only on the last stretch | README corrected; the column is what's in sight |
| Run 8 README: "the whole line can be seen" | critic | True: lamp 6 is round the corner | Kept as a reveal (her street); README corrected |
| Run 5: the paving is narrower than the light dusk leaves | critic | True | Paving widened to 5 round the brazier |
| Run 5: a wisp sleeps with no warning | critic | True, but it's the engine's tell, not the map's | Asked of the gameplay thread |
| Arrival wide shot is taken between buildings | critic | True | From the road's mouth on the Fixer's street |
| Long walks back between beats (gate to the Fixer's door 51, Zohra's 65) | critic | True | Cuts to the Fixer's door after runs 7 and 9; beat 6 at Zohra's door with Solenne there |
| Run 7: cart starts 4.5 from the Fixer's door | checker | True but small | Door moved beside the lane's foot |
| Runs 7 and 8 share one look; no wreck in the wreck city | critic | Fair for the grid; it's the 3D pass's job | Each run's look written into the README for the 3D pass; "what is wreck about it" asked of the story thread |

What the checkers got wrong or overreached: the light-count "break" (lights respawn); the critic's "the path script's 173
passes miss" was right for exit A and run 9 and is why both checks are stricter now. No misquotes of Ladi.

## Taste calls (for Ladi)
1. One walkable city map for the arrival and runs 7 to 9 (the gameplay thread's suggestion, built), or a board of its own per
   run (G8 leans that way). My pick: one map, because the arrival and the beats between are walked, not stilled (rule 21),
   and each run closes off its own ground with its own look. A card went to Ladi.
2. Closed by me, reopenable: the wayside board is lopsided on purpose (the far band is east, behind the waystation, away from
   the road); run 8's last lamp round the corner as a reveal.

## After the round: the gameplay thread's answers and runs v3 (4:10 PM UTC)
- Run 9 changed in runs v3 to a route through turning alleys, with a bell as the clock. Rebuilt: three turning routes with
  legs of at most 8, five barred side alleys, lights 6 to 8 behind well-tile barricades, a bell tower. The path script
  caught two lights within 4 of the east route on the first try; the north side alleys were turned to fix it.
- Runs 5, 6 and 7 took the gameplay thread's tells and rules into their data (dusk, sleep tell, random exit with a sound,
  plain gate lamps and the bell).

## Ladi, 1 Dec 8:12 AM PT
Chose "One map (built)" on the card: the wreck city stays one walkable map for runs 7 to 9.
