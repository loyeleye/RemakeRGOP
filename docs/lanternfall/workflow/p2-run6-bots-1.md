# Part 2 run 6: bot pass 1 (gameplay thread, 1 Dec 2026, on the build at 4e140b2)

Bots report; they don't tune. 40 rounds per bot (seeds 1 to 40), dials as built (RUN6: 12 banks, glass 250, 4 lights
at a time, offspring at tick 40). Bots in `bots/zz-run6.test.ts` (run them from a worktree of the build branch's
`tests/`). Every pull is made standing (R9).

| Bot | Won | Banks avg | Banked by tick 40 | Lights it ate | Losses |
|---|---|---|---|---|---|
| stand-in (push only) | 0/40 | 3.3 | 1.9 | 2.7 | glass 26, warmth 11, Fen 3 |
| careful (cover at 7, open past 12) | 0/40 | 2.1 | 1.3 | 4.5 | glass 29, Fen 9, warmth 2 |
| legs (pulls far lights home in standing legs; cover 7, open 12) | 0/40 | 3.3 | 1.5 | 4.0 | glass 22, Fen 14, warmth 4 |
| legs (cover 9, open 15) | 0/40 | 3.7 | 1.5 | 9.1 | glass 21, Fen 17, warmth 2 |
| legs, acts every 2nd tick | 0/40 | 3.0 | 1.6 | 6.0 | glass 15, Fen 12, Rook 9, warmth 4 |
| bold (cover 5, open 9) | 0/40 | 1.9 | 1.3 | 2.6 | glass 27, Fen 6, warmth 4, Rook 3 |
| legs, NO offspring (the board's ceiling) | 1/40 | 8.3 | 1.5 | 0 | glass 39 |
| stand-in, NO offspring | 0/40 | 3.1 | 1.9 | 0 | glass 40 |

## What it says
1. The board can't supply 12 in 250 ticks even with no offspring: the best bot banks 8.3 on average, and 1 round in 40
   reaches 12 (at tick 248). With four lights at a time and 11 of the 18 spots across the water from the fire (by a
   straight line), most lights need two to four standing pulls round the stream's south end, and the ones south of
   the pool sit there for most of a round. This is the board and the dials, before the hunter.
2. With the offspring, every bot wins 0 of 40 and banks 2 to 4. About half the losses are the glass; a third are her
   save for Fen (the offspring, covered, going for the light he carries), at tick 120 to 180, from either exit about
   equally.
3. A pull can stall with no tell: standing at the rim's corner (-1,-2) and pulling a light at (-3,-3), the wall stub's
   corner blocks it, and the light stays held and doesn't move, forever. The stand-in and my first bot sat like that
   for 200 ticks. A player would see a held light that never comes. The water law has its grey beam; a blocked pull
   has nothing.
4. A pull alone banks only when the tile in front of him is on the rim: from a rim tile, a light pulled from straight
   out stops one tile short, outside the rim. Players learn it; it's worth knowing for the hints.

## Levers (for the build thread and Ladi; none changed)
Lights at a time, how many spots sit on the near bank, the glass, the bank count, and Fen's reach. Ladi's steer
holds that it should feel unsafe, so the first question is only whether 12 should be reachable on this board at all.

## Ladi's call [L, 1 Dec 8:57 AM, card: "Fix the light supply only"]
Fix the light supply so a good player banks 12 in time without the offspring; the offspring and Fen's danger stay as
built. Sent to the build thread; the bots rerun on its fix.
