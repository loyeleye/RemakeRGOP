# Arc 1 Part 2, the border run, v2: lighting the road with Fen (gameplay thread, 1 Dec 2026, DRAFT)

Why: Ladi, 1 Dec 3:12 and 3:13 PM (maps thread) [L]: put the lamp-lighting run with Fen back between run 1 and run 2,
with a walk on either side and a day-to-night passage after the camp walk "because the transition there kind of seems
abrupt". Built on my 29 Nov design (gameplay/part2/yard-runs-brief.md, "The first crew run" and the two bot passes),
the maps thread's board (production/places/border-road/build/board.json, draft 2; RemakeRGOP 9np80h docs/places/), and
the story thread's draft of 1 Dec 3:15 PM [S]. Marks: [L] Ladi, [S] story thread, [D] mine. Numbers are placeholders
until the bots run on the build. Its number in the run list is the build's and Ladi's call; "the border run" here.

## Where it sits [S, draft]
Run 1; the camp walk and night 1; the day passing into dusk (a map passage, no stills or one at most: the crew mend
poles, the cook works, the boy sleeps hooded under a cart, Outrider weighs their goods, shadows lengthen, the lamp hand
lights the camp's border lamps one by one, the road past the gate stays dark); the ask at the gate; **the border run**;
night 2 (the tune, the talk of "she", the brazier ask); the border road walk down the posts he lit; run 2.

## What the player should feel
The lit border is a real thing, safety behind and dark ahead, and a hooded boy quietly makes Rook's job possible. It is
lamplighter work, the first thing since the fall that Rook is good at, so it should feel competent, not frantic.

## How it plays (run 1's rules on a road) [D, from 29 Nov]
- Rook has his lantern (Outrider takes it only in run 2's aftermath). Run 1's pull, reach 4, run 1's nightshades and
  warmth marks (3 marks). Ground inside any light is safe. Nightshades as run 1 is built: they stand at a light's
  edge, a growing light snuffs the ones it reaches, and they never snuff a light [L].
- **Fen starts a lamp, Rook grows it.** Fen stands on the road's west edge about 5.5 from the newest post and lights
  the next post: a small circle of 3. Rook banks lights into the newest lamp: 2 banks take it 3, 5.25, 7.5 (dial
  `banks`, 2 or 3). At 7.5 it reaches the next post, Fen walks on and lights that one. Fire starts things; it never
  scores [L].
- Four posts 7 apart (L1 to L4 on the board), 8 banks plus the one scripted extra below, about 2 minutes quick.
- Lights lie 5 to 11 from the newest post (the board's band), seen in the dark. Near ones pull from the lit edge;
  far ones need a step into the dark. A new light comes in the band as one is banked; 4 in the band at a time (dial).
- The crew follow one lamp back on lit ground (the board's spots) and do not pull [D; the 29 Nov idea of two crew
  pulling badly is dropped: it would muddy who is good at this]. Outrider watches from the lamp behind.
- The work song changes at banks 3 and 6 (dial), as run 1's music does.
- Lose: his warmth runs out in the dark. The newest lamp goes out (back to Fen's small 3, its banks lost) and he
  wakes at the lit edge of the lamp behind it [D: "it should cost him the fire and reset the round", Ladi's steer,
  with the lamp as the round; the 29 Nov bots showed "every lamp goes out" makes a slow player replay the road].
- Win: L4 at full joins the yard's lit apron. Fen looks back up the lit road; cut to night 2.

## The story beats inside it [S, lines draft, not voiced]
- At the gate, before play, Outrider: "Can you light a post, friend? I'd say you can. The boy sparks them, you feed
  them, and we've a road to the yard by morning."
- At L1 as Fen lights it, Fen: "I can light them, I can light all of them, I just can't make them stay lit, that's the
  bit they want you for."
- After L1 is full, Rook (his one line; he has seen Outrider weighing things): "Keep it small."
- Fen lights L2 as a tiny flame that nearly dies: it starts at 1.5, not 3, and needs one extra bank (scripted once,
  first try only). Fen: "You said keep it small, so I kept it small, that's the smallest one I've ever done."
  Sincere and wrong. After that, silent work.
- Outrider's real reason is never said: from one lamp back he prices how bright the boy burns and how much the
  stranger can pull. Show it only as where he looks (at Fen's hand when a post lights, at Rook when he banks).

## Needs
- Maps: none [maps thread, 1 Dec 3:15 PM: "The board needs nothing new"].
- Build: the board; lamps as growing lights (run 1's banked circle on a post), the bank target moving post to post;
  Fen and the crew as scripted walkers; the L2 small-flame beat; the lose rule; every number on the debug page and in
  ?p2=; the recorder. The passage before it and the walk after it.
- Cast: Fen's light-a-post gesture (a spark from his hand to the lamp), Outrider's look.
- Voice: the four lines above once Ladi has seen them.
- Me: bots on the build (quick, every 2nd tick, careful), then numbers.

## Built (377f9e2, preview v140, ?part2=border) and bots (1 Dec, 3:50 PM)
The build's seven readings of this brief all match what I meant. Bots: the build's stand-in (fetches the nearest
light, ignores nightshades), throttled to act every k-th tick, 40 seeds (bots/zz-border.test.ts).

| Banks a lamp, acts every | Done | No loss | Median (max) | Losses at L1, L2, L3, L4 |
| --- | --- | --- | --- | --- |
| 2, 1st tick | 40/40 | 34/40 | 131 s (163) | 1, 3, 3, 0 |
| 2, 2nd | 40/40 | 34/40 | 138 s (212) | 3, 6, 1, 0 |
| 2, 3rd | 40/40 | 32/40 | 143 s (227) | 1, 8, 2, 1 |
| 2, 4th | 39/40 | 23/40 | 160 s (232) | 6, 147, 5, 3 |
| 3, 1st | 40/40 | 32/40 | 173 s (211) | 1, 3, 1, 3 |
| 3, 3rd | 40/40 | 32/40 | 196 s (239) | 1, 2, 1, 5 |

- About 2 to 2.5 minutes at 2 banks, as planned; losses are rare and land mostly at L2 (the small flame's extra bank).
- Seed 33 at every 4th tick loses at L2 139 times and never finishes: probably the stand-in going back for the same
  light into the same nightshades after each wake. Asked the build to check it isn't a spot the field keeps refilling.
- Not tuned. It reads as competent work, which is the brief's feeling; Ladi's play decides if it is too safe.
- Build 0b78e32 (preview v141): seed 33 was a field trap (all four lights 8 to 11 from L2, same places after a loss);
  now every light regathers elsewhere in the band after a loss. Build's stand-in: 40/40 at every 1st to 4th tick,
  mean losses 0.17 to 0.57. Lights next to stones stay [D]: stepping round for a clear line is part of the job.
  Also the walk to the ruin afterwards, ?part2=borderwalk.
- Ruled [L, 1 Dec 4:29 PM, story thread's card "Lamp run, then night 2, then run 2"]: run 1; camp walk and night 1;
  day into dusk with Outrider's first ask; the lamp run with Fen; night 2 with the second ask; the border road walk;
  run 2. The lines are still drafts.

## v3: the fork, and a loss starts the road again (Ladi, 1 Dec 4:38 PM, maps thread) [L]
"Fork sounds more interesting. Let's try starting over from the camp gate." Board draft 3 (maps):
production/places/border-road/build/board-fork-3.json, RemakeRGOP 9np80h a51deba. Five lamps: L1, the fork lamp L2
(0.5, -35), then west W3 (-4, -30) and W4 (-4, -23.5) or east E3 (5, -30) and E4 (5, -23.5), joining at L5 (0.5, -18.5).

Rules [D, numbers placeholders]:
- **The choice.** With L2 full, Fen waits at his fork spot (0, -36). Rook picks a branch by walking 3 tiles down it,
  or by leaving a light on a branch post's rim (it goes in when Fen's spark lands). Fen then walks that branch and
  sparks its post. The other branch stays dark for that try. No hint which is better; the board says it.
- **West, quick and exposed:** lights close and plentiful (band 4 to 8 from the newest post, 5 at a time), dark open on
  its west side, nightshades from everywhere (2 more standing while he is on it).
- **East, slow and sheltered:** fewer lights (3 at a time, band 5 to 11, some past the arcade wall's gaps, so a walk
  through a gap), nightshades only from the west, ahead and the gaps (no extra).
- Banks: 2 a lamp, 5 lamps, plus the small flame's extra on L2 the first time only: 11 banks.
- **Lose (ruled):** his warmth runs out, every lamp goes dark, and he and Fen start again at the camp gate. Warmth
  whole, nightshades back to the start, the lights regathered, the branch open to choose again. The small flame and
  Fen's two lines are not replayed (Outrider's ask is not either).
- The bots: a quick and a slow player on each branch, how long the road takes and how often the whole road is
  replayed. If a slow player on west replays it more than about twice on average, I'll say so to Ladi, not soften it.

## v3 built (fcd85f7, preview v152) and bots (2 Dec, 5:30 PM)
Stand-in with its branch dial, 40 seeds, every 1st and 3rd tick (bots/zz-border.test.ts).

| Dials | West: no loss, median | East: no loss, median |
| --- | --- | --- |
| Build's (east far 11) | 30/40, 138 s | 20/40, 186 s |
| West 4 extra nightshades | 30/40, 138 s (unchanged) | as above |
| East far 8 | 30/40, 138 s | 29/40, 148 s (every 3rd: 178 s) |

- At the build's numbers east was slower and riskier: about half its field lay past the arcade wall in the dark, so it
  was worse in every way. With east.far 8 the lights stay mostly this side of the wall: slower, about as safe.
- West's extra nightshades changed nothing for this bot, so its danger can't be shown by bots; it is left to play.
- Asked for: east.far 8, and chance lights kept off both branch streets while the fork is open (no accidental pick).
  The build's other readings are right.

## v4: the fork becomes a small maze (Ladi, 5 Dec 1:50 AM) [L where marked, the rest D]
Ladi: "make the border road fork more of a puzzle / miniature maze ... some routes that lead to dead ends. An
experienced player will know the ~8 lamp route that takes you straight to the end but the inexperienced player might
need to explore the 6-8 total routes that lead to dead ends or spare coin on the floor (useful for multiplayer unlocks
later in the game)". And: "you can already lose the run if you are overrun by nightshades. I am not going to change
that. But I won't incur extra penalties like a time penalty since this run has no time limit".

Ruled [L]: 6 to 8 routes; the straight route about 8 lamps; dead ends, some with spare coin; a dead end costs only the
time spent in the dark with the nightshades; being overrun loses the run as now (the road again from the camp gate);
no time limit and no other penalty.

### The layout (for the maps thread to draw) [D]
Posts 6 to 7 tiles apart along streets, so a full lamp (7.5) reaches the next; streets about 5 wide between blocks of
fallen building thick enough that a dead end's blockage is seen only once its last lamp is full. The road still runs
from the camp gate to the yard's apron; it winds (and may widen the board) to fit 8 lamps.

```
L1 - L2 (fork A, the fallen building's nose, as now)
      |- A3 (the arcade) - A4 dead end, coin        } two dead ends
      |                 \ A4b dead end              }
      '- S3 (the old street) - S4 (fork B, a small square)
            |- B5w (west lane) dead end at a dry well
            |- B5e (east alley) - B6e --.           the long way: rejoins at S6 (9 lamps)
            '- S5 --------------------- S6 (fork C)
                  |- C7 - C8 dead end, coin (a drop to the low ground)
                  '- S7 (fork D) - L8 the yard's apron (the end)
                        '- D8 dead end, one lamp short of the yard, in sight of its glow
```
Seven routes: the straight one (L1 L2 S3 S4 S5 S6 S7 L8, 8 lamps), the long way through the east alley (9 lamps), and
five dead ends (A4 and C8 with coin, A4b, B5w, D8). 17 posts in all.

### The rules [D]
- **Any open way.** A post is open when the lamp before it is full and it isn't lit. Rook picks any open post the way
  v3 picks a branch: walking 3 tiles down its street, or leaving a light on its rim. Fen walks there on lit ground and
  sparks it. Lit lamps stay lit until a loss, so going back is safe and quick.
- **A dead end.** When a dead end's last lamp is full, its light shows the blockage. Fen turns back to the nearest
  lamp with an open way and waits there (his "fork spot"). No new rule and no penalty: the cost is the dark time [L].
- **Lights** lie in the band round the newest lamp, or round Fen's fork spot while he waits; none lie on an open
  street until it's picked (so a pick is never an accident; the v3 ask).
- **Coin** lies on the floor at the end of A4 and C8, glinting faintly in the dark from the lamp before. Walking onto
  it picks it up; it's counted, and kept after a loss. What coin buys is parked (Ladi, 5 Dec: not built yet; one
  pick-up per story, across saves).
- **Clues, so the straight way can be read as well as learned** (the coordinator's idea, for Ladi): the crew use this
  road, so the true posts carry the crew's chalk mark, seen only in a lamp's light up close; cart ruts run in the true
  streets; the yard's glow shows over the roofs ahead. Dead ends have newer, bent posts with no bracket.
- **A loss** as v3 [L]: every lamp dark, the road again from the camp gate. Coin found stays found.

### Bots on the shape (tools/border-maze-sim.py; a model, not the engine) [D]
v3's per-lamp numbers (27.6 s a lamp; about 1 lamp in 18 ends in a loss on the west branch), 4000 runs each:
- An expert on the straight route: median 3.7 min (v3's road: 2.3 min), 12% replay the road 3 or more times.
- A first-timer choosing at random, remembering dead ends after a loss: median 8.0 min, 24% replay 3+ times, 1.3
  coins found. At 8% loss a lamp: 9.2 min, 40% replay 3+ times.
- With every dead end one lamp long (A3, A3b, C7 dead ends): first-timer median 7.5 min, 21% replay 3+ times.
- Read: the length of the straight route (8 lamps) costs more than the dead ends do. A loss after a long exploration
  throws a lot away, so a new player may replay a long road. That's Ladi's ruling and the run's feel; worth watching
  in play, not tuned now.

### v4 built (2651414 on the build branch, preview v255) and bots (5 Dec, 2:50 AM PT)
The build's stand-in on each route dial, 40 seeds, acting every tick (quick) and every 3rd tick (slow), with the
nightshades on (docs/lanternfall/workflow/bots/zz-maze-bots.test.ts). A dead end's route lights the way to it first,
then the straight way.

| Route | Quick: no loss, median | Slow: no loss, median, 3+ tries |
| --- | --- | --- |
| straight | 27/40, 4.4 min | 17/40, 7.7 min, 6/40 |
| long | 26/40, 4.8 min | 18/40, 6.5 min, 5/40 |
| A4 first (coin) | 25/40, 6.2 min | 21/40, 8.6 min, 4/40 |
| A4b first | 27/40, 6.3 min | 19/40, 9.0 min, 4/40 |
| B5w first | 27/40, 5.1 min | 15/40, 8.2 min, 5/40 |
| C8 first (coin) | 27/40, 5.4 min | 16/40, 8.8 min, 6/40 |
| D8 first | 27/40, 5.3 min | 17/40, 9.4 min, 6/40 |

- Every seed on every route reached the yard: no stall, so the build's three additions (a walk-pick needs him back by
  a full lamp first; lights by walking distance with lit ground as a fallback; lights off open streets go back to
  the field) hold up.
- The expert's straight route is 4.4 min (the model said 3.7). A dead end costs about 1 to 2 minutes, as meant.
- A slow player loses at least once about half the time and replays the road 3 or more times about 1 in 7. The
  slowest runs were 13 to 26 min. That is Ladi's ruled shape (the road again from the gate); worth watching in play.
