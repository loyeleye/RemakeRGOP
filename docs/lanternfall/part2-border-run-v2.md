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
