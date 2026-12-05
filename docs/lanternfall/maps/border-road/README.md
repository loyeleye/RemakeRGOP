# The border road (Arc 1 Part 2, the first crew run): layout draft 1

29 Nov 2026, maps thread. From story/part2-yard-brief.md, step 4 ("can work" [A]). **Draft: nothing here is
agreed with the gameplay thread or seen by Ladi.** Drawn in code, 0 Spark. Plan: sketches/border-road-plan-1.png.

What the player should feel: the lit border is a real thing, with safety behind and dark ahead, and a hooded
boy quietly makes Rook's job possible.

## The layout

Tiles in the brazier yard's own frame (x east, y south from its brazier), so the road joins the built yard
with no offset.

- **The camp gate** at (0, -54), the north end. The run starts inside its lit border (L0, the gate lamps).
- **The road** runs south from the camp gate to the yard's gate apron at y -15, about 39 tiles. It is an old
  street about 5 wide through fallen buildings, scavenged bare, with a gentle S bend so it never reads as a
  corridor and each lamp hides the next stretch.
- **Four lamp posts** on the road's edge, L1 to L4, at y -41, -34, -27 and -20: 7 tiles apart, all dark at
  the start. The yard's own lamps by its gate are the last light, and they join the yard's lit apron.
- **Either side**, dark ground thick with nightshades, with low ruin stubs (yard-wall-stub and the like).
  Wisps show as points in the dark but sit where the nightshades are, so they can't be reached until the
  next lamp's light uncovers them.
- **The yard** is joined at its existing north gate and apron, the way the walk already goes out. Nothing in
  the yard moves for this.

Board: about 30 wide by 42 long (x -15..15, y -56..-14) for the road, with the camp and the yard beyond its ends.

## Questions for the gameplay thread
1. Lamp light: what radius is a freshly lit lamp, and what does banking grow it to? I drew 4 at the start,
   reaching the next post (7) when full.
2. How far either side of the road should the dark ground run, for wisps to be visible and tempting? I drew 8.
3. Fen's path: the road's centre line, stopping at each post. Does he need a spot to stand clear of the road?
4. Should the crew follow on the road behind the light, or stay at the camp gate?

## What it means for the existing boards (for the story thread)
- **The camp is now a separate place** at the road's north end. Up to now the crew's camp and the brazier
  were one yard. With the brazier as a lure the crew call an offspring to, the crew can't live round it.
  My recommendation: the camp's living things (the cooking fire and seats, the washing line, the tarps, the
  hood pile) move to a small new camp north of the road, and the brazier yard keeps only the ruin, its old
  brazier, the abandoned wagons in its gaps and the crates. That also matches runs 3 and 4 as built, where
  those things are already gone. The walk and night pictures would then be drawn in the new camp.
- **The yard's gate** stays where it is, in the north wall, and the road comes in through it.
- **The back cart** was the cage. With the den gone it is just an old cart; it can stay, since runs 3 and 4
  are tuned with it.

**Story thread, 29 Nov:** recommends a separate camp, and has put the question to Ladi. Until Ladi answers, the camp at
the north end stays a sketch only: no camp board is built and the warm-camp data stays where it is. If it is approved,
the camp keeps Ladi's rule that its border is lit, with nightshades standing at the light's edge and the gate, as in
the built walk. The back cart stays as an old cart.

## Draft 2 (29 Nov, with the gameplay thread's numbers)

Built as game data, 0 Spark. **Still draft:** the gameplay thread bot-tests it before the numbers are trusted, so
posts and edges are easy to move (edit `build/roadboard.py` and re-run it).

- **sketches/border-road-map-2.jpg** is the labelled map, shown mid-run: L1 at full, L2 just lit.
- **build/board.json** has the rows (x -17..17, y -57..-12), the legend, the starts, the lamp light, every post with
  Fen's spot and the crew's spots, the band where the lights lie, and where the nightshades are.
- **build/pieces.json** places the lamp posts, the camp gate lamps, the low rubble and the ruin stubs.
- **ground/floor-road.webp** is the road: old street stones with earth drifted over them, 4 tiles to a repeat. Off the
  road the ground is the yard's earth (crew-yard/ground/floor-yard.webp).
- **still-refs/** has three views: the game camera mid-run, down the road from L1, and the camp gate at the start.

What changed from draft 1:
- **The camp's lit border reaches y -48**, so L1 is 7 from light like the rest (the gameplay thread's pick, over a
  fifth post).
- **All four posts are on the road's east edge, each exactly 7 from the last**: L1 (4.9, -40.5), L2 (2.6, -33.9),
  L3 (0.6, -27.2), L4 (1.2, -20.2). Alternating sides had put them about 11 apart across the road and the bend.
  L4 at full reaches the yard's apron.
- **Lamp light:** 3 when Fen lights it, then 4.5, 6 and 7.5 after one, two and three banks. That is twelve banks for the road.
- **Fen** stands on the road's west edge, about 5.5 from the newest post on the side of the next one, 2 inside its
  full light. He lights the next lamp from there.
- **The crew** stay one lamp back, on lit ground: Outrider on the centre line, one at the pack spot, one tending.
- **Lights** lie 5 to 11 from the newest post. Past 11 there is pure dark with no lights, for the nightshades.
  Within 11 of a post there is only low rubble, sparse, so Rook has a clear line to pull. Ruin stubs stand only past 11.

Still open with Ladi: a fork with a choice of lamp, what happens to the lamps if Rook is lost, and whether the camp
is its own place.

**Gameplay thread's bot test, 29 Nov** (gameplay/part2/yard-runs-brief.md, last section): every lamp can be grown, nothing
traps a player, and one edge at 7 apart is right. Banks a lamp is now a dial, 2 or 3 (their pick for now is 2: about 2
minutes for the road). Only the starting 3 and the full 7.5 are fixed, so don't draw the steps in between into any art.
To look at next time: quick players lose L3 and L4 a little more often (8 to 10 of 40, against 2 to 3); maybe the rubble
near them, maybe the bend.

## DRAFT 3: the fork (2 Dec, for Ladi and the gameplay thread)
**[Ladi, 1 Dec 4:38 PM]** "Fork sounds more interesting. Let's try starting over from the camp gate."

- sketches/border-road-fork-plan-3.png; build/board-fork-3.json, build/pieces-fork-3.json, from build/roadboard3.py. Draft 2's files are unchanged.
- The trunk, L1, the camp gate and the yard's apron are as in draft 2. From L2 the road forks round a fallen building, a block of
  low broken walls and heaped stone, and the branches meet again at L5.
- **L2, the fork lamp**, stands on the fallen building's nose. At full it reaches both W3 and E3 (6.7 each), and Fen waits on the nose.
  My draft rule: Rook picks a branch by banking his next light into its dark post, or by walking 3 tiles down it. Fen lights that one,
  and the other branch stays dark for that try.
- **West, the old street** (W3, W4): open dark ground on its west side. Wisps lie close and plenty, and nightshades come from every side.
  Quicker and more exposed.
- **East, the arcade** (E3, E4): a run of old arches about 3 m high, 2 tiles east of the road, with two open arches (y -29 and -25).
  Nightshades come only from the west, from ahead and through the gaps. There are fewer wisps in reach, and those past the wall have to
  be pulled or pushed through a gap. Slower and safer.
- **L5, the join lamp** at the crossroads. At full it reaches the yard's apron, 4.5 away.
- That makes five lamps a run, up from four. No branch post's full light reaches the other branch's road.
- **Losing** starts the whole road over from the camp gate (Ladi), so the other branch is there for the next try.
- To model: the fallen building and the arcade wall. Everything else uses draft 2's pieces.

## Draft 4: the fork as a small maze (5 Dec)

Ladi, 5 Dec 1:50 AM: "make the border road fork more of a puzzle / miniature maze". The design is the gameplay thread's
v4 (docs/lanternfall/part2-border-run-v2.md on its branch). build/roadboard4.py writes build/board-fork-4.json and
sketches/border-road-maze-plan-4.png. There are 17 posts and seven routes: the straight one (8 lamps, chalked posts,
cart ruts), the long way through the east alley (9 lamps), and five dead ends (A4 and C8 with coin). Each blockage is
outside every other lamp's light. The board is wider (x -26 to 19). The camp gate, the trunk with its open dark ground,
L1 and the yard's apron are where they were, and the last stretch below S7 has open dark ground too, so L8's band has room for lights (gameplay, 5 Dec). Per post, the json gives its parents, next posts, the street tiles from each
parent (for walking 3 tiles down it), Fen's spot (or turnBack to the fork behind a dead end), the crew's spots, the
clue (chalk, plain or bent), the dead end's blockage, and coin. DRAFT.

**Approved:** Ladi, 5 Dec 2:09 AM PT, "This looks good", on border-road-maze-plan-4.
