# Part 3 run 1, the gathering: bots, round 1 (gameplay thread, 4 Dec 2026). Draft

The engine is src/engine/p3run1.ts on the maps thread's north-east beacon board (draft 1, src/engine/p3-beacon-board.ts,
generated from project files sogni/lanternfall/production/places/part3-boards/build/beacon.json). The bots are
tools/p3run1-sim.ts. Bots report; they don't tune. Every number is a dial (?p3=key:value in the page).

## What the numbers say
- **How many hungry ones.** The board draws 4. With 4 the ring has gaps 36 to 39 ticks wide, so the bait is never
  needed. The run card says the ring has no fixed gaps. With 10, the natural gaps are 4 or 5 ticks wide at the start
  and close up as the glow burns down and the ring walks in; with 12 they are 1 tick. **The engine uses 10.**
- **The plant works as the card wants, on the rule alone.** From the slot's inner tile (0,-21) the beam runs on past
  the wisp into the band; opening touches a hungry one on most ticks. It breaks loose and comes; the wisp lands at his
  feet in one tick; he holds the lantern open about 11 ticks (7 s) while it comes, shuts, walks off west, and it eats
  in the slot mouth. Shutting too early sends it back to the ring (no gap, try again); too late, it sweeps him.
- **Full clears, 20 start times each, with 10 hungry.** Plant beat first, then the gap it leaves: 20 of 20, in 175
  ticks (105 s) with perfect timing and 281 ticks (169 s) with 3 ticks of slack. Timing alone, no plant: 18 of 20
  with perfect timing, 0 of 20 with 3 ticks of slack (the nightshades or the beacon get him while he waits).
- **The baits.** The two other wisps are 28 and 32 out, so one pull can't bring them near the ring: it takes two
  (pull to him, walk on, turn back, pull again), and then one lies about 16.6 out, where the next body to pass eats
  it within a few ticks. They work as a second way in. They do not help him out: from inside the ring his beam can't
  reach them without crossing the band.
- **Open: the way out.** It is the hard part. With 3 ticks of slack the bot leaves at about tick 280 of 303, just
  before the beacon goes out. That fits "he can't wait there", but it may be harsher than the card means. Options if
  it plays too hard: fewer hungry ones (8 gives 10-tick gaps), a slower burn, or a rule that lets a bait be used from
  inside.

## The full output
```
hungry 10. Beacon 66.66666666666667, burns 0.22/tick: out after 303 ticks (182 s).
Glow 16.00 tiles, ring 13.00; at level 0 glow 12.00, ring 9.00.
1. 4 hungry: the way in from (-8,-17) is open 132 of 200 ticks (66%), lap 250 ticks. Windows: 39, 37, 36, 20.
1. 6 hungry: the way in from (-8,-17) is open 111 of 200 ticks (56%), lap 250 ticks. Windows: 18, 20, 19, 19, 18, 17.
1. 8 hungry: the way in from (-8,-17) is open 70 of 200 ticks (35%), lap 250 ticks. Windows: 10, 10, 10, 10, 11, 10, 9.
1. 10 hungry: the way in from (-8,-17) is open 39 of 200 ticks (20%), lap 250 ticks. Windows: 4, 5, 4, 4, 4, 5, 5, 4, 4.
1. 12 hungry: the way in from (-8,-17) is open 10 of 200 ticks (5%), lap 250 ticks. Windows: 1, 1, 1, 1, 1, 2, 1, 1, 1.
2. Timing bot, 10 hungry, 0 ticks of slack: cleared 18/20 in 104 ticks on average. Lost: {"warmth":2}.
2. Timing bot, 10 hungry, 3 ticks of slack: cleared 0/20 in - ticks on average. Lost: {"out":12,"warmth":8}.
2. Timing bot, 10 hungry, 6 ticks of slack: cleared 0/20 in - ticks on average. Lost: {"warmth":20}.

3. The plant: reach the slot ok at tick 24; the beam south from (0,-21) reaches (0,-13), 13 from the post (the band is 8.6 to 13.6 now). Opening touches a hungry one on 79 of 120 ticks.
   The beat: a hungry one turned 1 tick(s) after he opened; the wisp landed at his feet after 1 ticks; he held it open 11 ticks; when he shut, the one that came was 4.5 from him; it started eating at tick 15. He walked off alive. Marks: 0.

4. Bait wisp 1 at (-13,-29), 31.8 out: in 2 pull(s) (from (-7,-23) then (-7,-15)) it can lie 16.6 from the post. The ring is at 13.0, so a body passing sees it if that is within 18.0: yes.
   Played: every pull worked, done at tick 32; it lies at (-7,-15). A hungry one left the ring never, ate from 3, was back on the ring at 19. He stayed alive. Marks: 0.
4. Bait wisp 2 at (14,-24), 27.8 out: in 2 pull(s) (from (15,-23) then (7,-15)) it can lie 16.6 from the post. The ring is at 13.0, so a body passing sees it if that is within 18.0: yes.
   Played: every pull worked, done at tick 34; it lies at (7,-15). A hungry one left the ring 2 ticks later, ate from 6, was back on the ring at 22. He stayed alive. Marks: 0.

5. Down the camp road dark: made it, 0 marks, tick 12.
   Across the field to both wisps, dark: made it, 0 marks, tick 43.

6. 10 hungry, plant beat first, 0 ticks of slack: cleared 20/20, in 175 ticks (105 s). Lost: {}.
6. 10 hungry, plant beat first, 3 ticks of slack: cleared 20/20, in 281 ticks (169 s). Lost: {}.
6. 10 hungry, timing only, 0 ticks of slack: cleared 18/20, in 104 ticks (62 s). Lost: {"warmth":2}.
6. 10 hungry, timing only, 3 ticks of slack: cleared 0/20, in - ticks (0 s). Lost: {"out (after the touch)":12,"warmth":8}.
6. 12 hungry, plant beat first, 0 ticks of slack: cleared 16/20, in 285 ticks (171 s). Lost: {"swept":4}.
6. 12 hungry, plant beat first, 3 ticks of slack: cleared 16/20, in 285 ticks (171 s). Lost: {"swept":4}.
6. 12 hungry, timing only, 0 ticks of slack: cleared 0/20, in - ticks (0 s). Lost: {"warmth":11,"out (after the touch)":9}.
6. 12 hungry, timing only, 3 ticks of slack: cleared 0/20, in - ticks (0 s). Lost: {"warmth":20}.
```
