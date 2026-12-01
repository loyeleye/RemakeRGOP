# Part 2 runs 5 and 6 v4: bot pass 2 (gameplay thread, 1 Dec 2026, on the build at 64a020c)

Bots report; they don't tune. 40 rounds each, dials as built. Bots: `bots/zz-v4.test.ts` and `bots/zz-run6-bots.ts`.
The build's new stand-in ferries far lights in legs and is the strongest bot on run 5; my "legs" bot stalls on run
5's board (0.4 banks; a bot fault, not the run's), so run 5 uses stand-in variants.

| Run | Bot | Won | Banks avg | Losses | Her beat fired |
|---|---|---|---|---|---|
| 5 | stand-in | 4/40 (at tick 182 of 200) | 8.2 | glass 36 | 9/40 |
| 5 | stand-in, every 2nd tick | 6/40 | 7.9 | glass 34 | 8/40 |
| 5 | stand-in, walks only | 0/40 | 7.0 | glass 40 | 8/40 |
| 6 | stand-in | 1/40 | 6.3 | glass 31, Fen 7, warmth 1 | 1/40 |
| 6 | stand-in, every 2nd tick | 1/40 | 6.2 | Rook 28, Fen 7, glass 4 | 1/40 |
| 6 | legs (cover 7, open 12) | 0/40 | 4.0 | glass 24, Fen 14, warmth 2 | 3/40 |
| 6 | legs (cover 9, open 15) | 0/40 | 4.3 | glass 19, Fen 16, warmth 5 | 3/40 |
| 6 | careful | 0/40 | 2.0 | glass 20, Fen 20 | 0/40 |
| 6 | stand-in, NO offspring | 32/40 (at 163 of 250) | 11.6 | glass 8 | (no cut-off) |
| 6 | legs, NO offspring | 17/40 | 9.4 | glass 23 | (no cut-off) |

## What it says
1. Run 6's supply fix works: without the offspring a good bot wins 32 of 40 with time to spare (Ladi's "Fix the light
   supply only"). With it, 1 of 40; the hunter and Fen are now the danger, as Ladi chose.
2. Run 5 is tight: the best bots win 4 to 6 of 40 and bank about 8 of 12; a walker never wins. All losses are the
   glass. The far bank is the first ground dusk takes (the maps thread's note).
3. The beats rarely fire. Her "..." in run 5 needs him on the footbridge (8 or 9 rounds in 40); her pull in run 6
   needs a far-bank try before tick 36 (1 to 3 in 40). Bots take near lights first, and many players will too, so
   most players would never see Ladi's two story beats.
4. Proposal [D]: make the beats come to every player. The run's first round opens with its first lights on the far
   bank only (the near-bank spots fill once the beat has played, or after it can no longer fire), so his first job is
   the long way: in run 5 she watches the walk; in run 6 she pulls one over before the offspring. Retries open as
   now. Sent to the build as a draft.

## Rerun on 332a2a1 (far-first opening in the first round)
Her beats now play in 40 of 40 rounds (run 5 at tick 8 to 15, run 6 at tick 3). But every round my harness plays is a
first round, and the opening now costs a lot: run 5's stand-in falls from 8.2 banks and 4 wins to 5.7 and 0; run 6
without the offspring falls from 32 wins to 5 (7.6 banks), and with it from 1 win to 0 (3.2 banks). All five or six
opening lights sit on the far bank, and they stay there after the beat. Retries play as the 64a020c table above.
Proposal [D]: only ONE opening light on the far bank, the nearest light to his start; the rest spawn as usual. He
goes for the nearest, so the beat still plays, and the first round costs one long walk, not five.

## Rerun on 3d54210 (one far-bank light in the opening)
| Run | Bot | Won | Banks avg | Her beat |
|---|---|---|---|---|
| 5 | stand-in (nearest first) | 2/40 | 8.5 | 38/40, tick 21 |
| 5 | stand-in, every 2nd tick | 1/40 | 7.7 | 38/40 |
| 5 | stand-in, walks only | 0/40 | 6.2 | 33/40 |
| 6 | stand-in | 1/40 | 7.1 | 40/40, tick 3 |
| 6 | stand-in, every 2nd tick | 0/40 | 7.0 (Rook 19 losses) | 40/40 |
| 6 | legs bots (cheapest light first) | 0/40 | 2.9 to 3.3 | 0/40 |
| 6 | stand-in, NO offspring | 35/40 | 11.4 | 40/40 |
| 6 | legs, NO offspring | 18/40 | 9.9 | 40/40 |
The opening's cost is gone (back to the 64a020c numbers), and her beats play for a player who goes for the nearest
light. A player who picks the cheapest light instead (my legs bots) skips run 6's beat; that's a fair player choice.
Run 5 stays tight (1 win in 20 for the best bot); run 6 with the offspring is nearly unwinnable for bots, which are
poor at playing the offspring, so it needs a human try before anyone tunes it.
