# Part 2 run 6 v5: bot pass 1 (gameplay thread, 1 Dec 2026, on the build at 8bd7563)

Bots report; they don't tune. 40 rounds each (first rounds), dials as built. Bot: `bots/zz-v5.test.ts`, a "striker":
banks with the stand-in until it comes; pulls any light within `guard` of the hide away first (standing); then stays
covered, gets behind it, opens to strike when in reach and well behind it, covers and runs.

| Bot | Won | Exit A | Win at tick | Fire left at the win | Tears avg | Losses |
|---|---|---|---|---|---|---|
| striker, stands 3.5 behind | 17/40 | 5/20 | 139 | 15.1 | 1.8 | Rook 23 |
| striker, stands 4 behind | 27/40 | 14/20 | 147 | 15.0 | 2.3 | Rook 13 |
| striker, no guard of the hide | 17/40 | 4/20 | 130 | 15.4 | 1.7 | hide 8, Rook 15 |
| striker, every 2nd tick | 18/40 | 6/20 | 160 | 14.3 | 1.9 | Rook 22 |
| striker, every 3rd tick | 18/40 | 7/20 | 174 | 13.7 | 1.9 | Rook 22 |
(The push-only stand-in can't strike and stalemates, as the build said.)

## What it says
1. It's winnable by skill: 17 to 27 of 40, and where he stands to strike matters more than how fast he acts. Almost
   every loss is being caught after a strike (opening turns it to him).
2. Guarding the hide matters: without pulling Fen's dropped light away, 8 of 40 rounds are lost at the hide. That is
   the story's first job working as play.
3. The fire never runs low. Her sweep banks every light on the board, and at the win about 15 banks are left, so "keep
   the fire fed" never comes up and the fire is never in danger. Levers (none changed): how fast it drinks the fire, how
   many banks the fire holds, or the respawn pause after the sweep.
4. It comes in at about tick 100: 40 ticks of building, then about 60 of her turn, sweep, walk to Fen, walk to the hide,
   stills and the tell. That's a long time with nothing to do. Levers: her walk and lead speeds, the tell's length.
5. Exit A is harder when he stands close (5 of 20 against 12 of 20 for B): it comes in near the hide.
