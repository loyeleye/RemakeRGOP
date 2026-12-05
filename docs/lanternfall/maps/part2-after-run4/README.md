# Part 2 after run 4: the three boards (maps thread, 1 Dec 2026). DRAFT 2 (after the path script and critic round 1), nothing seen by Ladi

The workflow's step 1 (maps), run as Ladi's proof of concept ("We should apply the workflow to the rest of part 2 as a
proof of concept first", 1 Dec 7:44 AM). Run shapes from the gameplay thread's `part2-runs5-9-gameplay-v2.md` (branch
claude/project-thread-ipepw4); beats from `part2-after-run4-beats.md` (branch claude/project-thread-vfpssr). Drawn in code,
0 Spark. Rows use the border road's conventions (`.` walkable street, `,` darker walkable ground, solid letters).

| Board | Data | Plan | For |
|---|---|---|---|
| The wayside fire | build/wayside-fire.json | sketches/wayside-fire-dusk-a/b/c.png | run 5, camp 1 |
| The ruined culvert | build/culvert.json | sketches/culvert-plan-1.png | run 6, camp 2 |
| The wreck city | build/wreck-city.json | sketches/wreck-city-plan-1.png | arrival (beat 4), runs 7, 8, 9, the gate, Zohra's door, the hook |

Rebuild: `python3 wayside.py; python3 culvert.py; python3 city.py; python3 check.py; python3 render.py` in build/.
The path script (`check.py`, no model) writes `check-report.md`.

## 1. The wayside fire (run 5, camp 1): weary and quiet
- **Shape.** The road runs north (from the yard) to south (toward the city) in a slow bend. A dead brazier sits on old
  paving at a ruined waystation just east of it: an L of low wall open to the road, and a milestone with the city's mark.
  Open scrub either side, a little rubble. Nothing on the board is a threat but the light going.
- **The mechanic on the board: dusk.** The pale road stones and the paving hold the light longest; the dark comes in from
  both sides toward them. Rule (`dusk` in the data): a tile is lit while min(distance from the road's centre, distance
  from the brazier less 1.5) is under a half-width that shrinks from 24 to 3.5 over the glass. At the end the road is lit
  3.5 either side and the paving 5 out. A wisp in the dark sleeps (invisible); nightshades stand on the edge and walk in
  with it. The three plans show it at the start, half way and the end.
- **The water (runs v4: Ladi wants run 5 to show you have to walk round water).** A stream runs beside the road past the
  brazier, east of the waystation, off the board at both ends. The one way over is a footbridge at the south end, 24
  tiles' walk from the rim. Half the 20 light spots (10) are on the far bank. A pull at one from this side stops at the bank
  (R13), so he walks round and pulls it home in legs along the far bank's dry ground, over the bridge and back. The far bank
  is also the ground farthest from the road, so dusk takes it first (its first light sleeps at tick 54 and takes 48 to reach):
  take the near one, or go the long way for the far one before the dark does. No spot starts within 2 of the dark's edge.
  The path script checks far-bank lights only over the bridge, near ones without it, and nothing pulled across water.
- **Solenne's impatience** is staged in the data (`run5.impatience`): the first long walk round, she turns her head to watch
  it, one "...", then looks back at the dark.
- **People.** They walk in on the road; Solenne stops at the brazier and sits with her back to it on the waystation side,
  facing east over the broken wall, keeping watch on the dark; Fen sits by her. Rook's run starts when he reaches the rim.
  Camp 1: Rook sits at his place on the road side, apart; on the creed's missing line Solenne, who has had her back to the
  fire all evening, turns round to look at it for the first time (a half turn on the map, no still).
- The paving round the brazier is now as wide as the light dusk leaves it (5 out), so the last lit ground is the pale ground.

## 2. The ruined culvert (run 6, camp 2): protective
- **Shape.** The outfall basin of an old culvert under the road. The road's embankment closes the north; the stream comes
  out of the tunnel at the north-west, curls round the basin and leaves by a drain grate in the east wall. The brazier is on
  the culvert's old stone apron on the north bank.
- **Two exits** at least the offspring's width (5): **A**, the tunnel under the road, a dry ledge 7 wide beside the water
  (wide enough for the body to turn out of it), opening onto reeds; **B**, a breach in the south wall to a gully, on the far bank.
- **The water law (R12, R13, R15).** One dry way over: **the fallen arch**, a collapsed span lying across the stream, 5 wide.
  Far-bank lights stop at the bank when pulled, so they come over the arch, and so does the offspring from B (R28).
- **What makes it protective.** Fen's patch is the reeds by the tunnel mouth: the boy works where the dark comes in, and
  his route to the brazier is short and open. Most lights (12 of 18) are on the far bank, so Rook's work takes him over the
  arch and away from the boy. When it comes by A he is far; by B, it comes over the same arch he has to use to get back.
- **The brazier is a place:** the old apron's broken parapet stands on its north and east, so the fire is a corner to keep
  the boy in, against the open reeds by the tunnel. Fen drops his lights at its west rim; Rook starts at the north rim.
- **Camp 2.** Rook's seat on the brazier's west side; Fen stands to say the creed and sits; Solenne's one step nearer the
  fire is 2 tiles on the map, from outside the apron's edge to its rim (solenneAt to solenneStep).
- Nightshade zones are placed: both exits and the far bank's south-west corner.
- The path script: every light reachable dry; far-bank lights only over the arch, near-bank ones without it; Fen's route
  on his own bank; a 5-wide body gets in by both exits and from B only over the arch.

## 3. The wreck city: one map for the arrival and runs 7 to 9
One map, as the gameplay thread suggested, so the arrival and the beats between runs are walked, not stilled (story rule 21).
x east, y south, the Fixer's door at (0, -3). Each run closes its part off with shutters, carts and the Fixer's people
(`closed` in the data), and the path script checks no run's ground reaches another's.
- **The Fixer's street**, east-west, 5 wide: the low city's main street. The road comes in from the south-west.
  **Arrival (beat 4):** they walk up it to his door; Fen's mother's door is 14 east on the south side, near enough to see
  and far enough to run to. The first wide picture is from the road's mouth on the Fixer's street (not inside the road's
  walls), with the wall and the lift's column over the roofs.
- **Run 7, the wall lane (a rush).** From the lane's foot beside the Fixer's door north to the small gate in the order's
  wall, 4 wide. An S with four corners, so each lamp hides the next stretch; the lift's lit column stands over the roofs the
  whole way, and the gate itself comes into sight only on the last 10-tile stretch. 51 tiles of cart path. **The curfew
  clock:** the gate's two lamps on the wall either side of it are lit at the start and dim as the glass runs; they go out
  when it shuts. Six street lamps on the lane guttering; seven short dead-end
  alleys off it hold the lights and the nightshades. Three of the Fixer's people at doorways on the lane. The end: the cart
  at the gate's apron, Rook held 2.5 behind it, the camera on the shut gate and the column.
- **Run 8, the lamp line (unnerving).** A different street: a straight shop street north from the Fixer's street, 4 wide;
  from its foot five lamps can be seen, and the sixth is round the corner on Zohra's street, two from her door, with the
  niece's shutter window beside it (the last lamp is a reveal: it's her street). Shop doors both sides with their keepers in
  them, and two doorways that are not shops (a stair door, a lodging) where passers-by and now and then a thief stand idle,
  so where someone stands never says who is safe; only the tell does. Six cross alleys: three short dead ends west (one by
  lamps 5 and 6), and three east that dog-leg and run on off the board into the city, so a thief's approach is hidden until
  the last few tiles. Zohra's part of beat 6 plays at her door, then it cuts to the Fixer's door, where Solenne sees the
  new lantern only when he comes back (the story thread: her meeting him would read as looking out for him).
- **Run 9, the warehouse alleys (competence), to runs v3.** The Fixer's warehouse yard, west, with its brazier and a bell
  tower at its corner (the buyers come at its bell). Three alleys turn away from the yard, west, north and east, each leg
  straight and no longer than the beam's 8, so a light brought home stops at every corner and is pulled again from there:
  the job is a route in an order. Off the routes' far corners, five side alleys are barred by low crate barricades with
  gaps (the engine's well tile: nobody walks past, but wisps, sight and reach pass, so the beam needs no new rule). The
  lights lie 6 to 8 behind them: inside the beam, and out of a 4-tile pool from every tile he can walk to. The path script
  checks every leg is straight, within 8 and open, and every light is in the beam from its route tile.
- **Backdrop: two distraction beacons** far outside the city (about 300 tiles out), steady bright points on the horizon,
  brighter and whiter than any lamp below: one north-east over the wall, in view up the wall lane and the lamp line, one west
  over the warehouse roofs, in view from the yard. No play on them; they set up Part 3, where the nest sits under one.
- **Between runs:** the gate (end of run 7) cuts to the Fixer's door for the coin and the gate talk, and run 9 cuts to it for
  the hook, so there are no long walks back.
- **Light spots** are where lights appear; a banked light comes back at its spot after a pause, as in the built runs, so the
  counts on the board (14, 15, 10) aren't the runs' totals.

## Not done yet
- No 3D: no ground textures, models or still references yet (the border road had those by its draft 2). The new models the
  boards need: a milestone; the culvert's tunnel, apron, fallen arch and grate; the city's building faces, doors, shop
  awnings, the order's wall and small gate with its two lamps, the lane's street lamps, the lamp line's post braziers, the
  crate barricades, the lift's column.
- The city has no wreck in it yet: it is one grid of building blocks. Each run needs its own look in the 3D pass (G8): the
  wall lane between tall blind warehouse walls with the wall looming; the lamp line with awnings, shutters and deep
  doorways; the warehouse alleys stacked with crates. **The look (story thread, from the world outline):** built in and out
  of fallen island: tilted slabs of island rock as footings and walls, old masonry reused upside down and on its side,
  low-grounds timber, cloth and hood cloth patched over it; ragged, never clean. Nothing may read as sky work in Part 2 (no
  legible markings, no sky-style lamps or braziers), because Arc 2 lands "the low grounds are fallen sky". The order's
  wall and the lift's column are the opposite: newer dressed stone, built on purpose. So the lamp line's lamps and the lane's
  street lamps are low-grounds make, not the sky's path-lamp.
- Numbers are the gameplay thread's to set by sims and play (dusk speed, banks, the curfew glass, the cart's speed).

## Open (for the gameplay thread unless marked)
Answered by the gameplay thread (drafts), now in the data: dusk comes in from the sides and the road goes dark last; a
resting wisp dims and pulses for 3 ticks before it sleeps, and a pulled one stays lit in flight; run 6's exit is random
each round with a sound first; run 7's gate lamps are plain lamps and its bell rings on the last stretch; run 9's
barricades are well tiles; light counts wait for bot runs on a build.

The record of the checks is `p2-boards-critic-round-1.md`.

## For the Part 3 boards (gameplay thread, 1 Dec, draft, not ruled)
- Part 3's nest is under the **north-east** beacon, out in the wreck lands in a drowned canal. Keep that bearing: the nest sits
  north-east of the walls.
- On the cage night the offspring at the nest turn away from the beacon toward the walls (Solenne's sunlight in the city
  outshines it). The nest board should read that turn: the beacon behind the nest, the city's glow on the other side.
- The west beacon stays backdrop. Who tends the beacons is the story thread's; check with it before drawing anything that tends them.

## Update, 1 Dec 2026: Solenne's sweep on the culvert (run 6)

From Ladi's idea in the story thread, via the gameplay thread. Just before the offspring comes, Solenne pulls a cluster of lights over the stream into the brazier in one go.

- **The cluster:** four spots at (16,7), (17,7), (16,8) and (17,8), in a pocket on the far bank beside the drain grate. They always spawn. They're in `culvert.json` under `cluster` and also among the `wisps`, flagged `cluster: true`.
- **Her line:** every cluster light has a straight clear line to the brazier that crosses the stream and nothing solid, and each one is in view from the fire.
- **Why they're hers:** a spur of fallen blocks at x 15 (y 8 to 13, plus (16,13)) and a bite of the stream at (15,7) wall the pocket off. The only way in is the gap at (17,13). Rook would have to walk about 44 tiles from the fire to pull them, against 16 to 33 for the other far-bank lights, and his way runs through exit B's dark.
- **Unchanged:** every other spot, the arch, both exits, the dark zones, Fen's patch and the tunnel-mouth hide.
- The path script still reports 0 failed, with the new checks. The plan is in `sketches/culvert-plan-2.png`; plan 1 is kept.

## Update, 1 Dec 2026 (3:14 PM PT): Ladi approves the wreck city plan
Ladi, on `sketches/wreck-city-plan-1.png`: "The city plan looks good to me. Let's go with it, and then I'll give you some feedback after playing it." The city (arrival and runs 7 to 9, `build/wreck-city.json`) goes to the build thread as it stands. Ladi will give feedback after playing it. The 3D dressing follows once the runs are built.

## Floating wrecks over the city (5 Dec, draft)

Ladi, 4 Dec: people build their houses under or between floating island wrecks so their lights don't travel as far.
Ladi, 4 Dec 11:33 PM PT: "Yes let's see how it looks." Drawn in code as dressing only (src/client/city-wrecks.ts),
no tile changes. Seven wrecks hang over the city's houses and its edges, and three big ones sit far out in the dark.
Each one stays under the city's ceiling (capOf), so it never hides the middle of a walkable tile from the camera.
That is why they sit over the big blocks and the edges, not over the streets. The houses under a wreck are cut down
to clear its underside. Their night light is baked in: cold sky on the tops, and the houses' warm light caught on
the undersides. Map: sketches/wreck-city-wrecks-beacons-1.png (with the beacons' bearings). Stills:
still-refs/city-wrecks-run7-far-1.png, city-wrecks-run9-near-1.png.
Revised 5 Dec after gameplay's sight-line check: the wreck over the block west of the Fixer's door (-12, -9) is gone,
since it loomed over run 9's near view, and all of them are darker so they sit in the night. Stills: city-wrecks-run7-far-2.png,
city-wrecks-run9-near-2.png. The map still shows that wreck; the code is the record.
