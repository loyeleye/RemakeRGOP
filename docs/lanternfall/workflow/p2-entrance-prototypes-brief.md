# Part 2, Solenne's entrance: four prototypes to play (gameplay thread, 2 Dec 2026, DRAFT)

Ladi, 2 Dec 5:20 AM (story thread): "if you want you can create a couple mock stories and have the gameplay thread
bring the best 3-5 of them to life so we have concrete prototypes to figure out what works best." The mocks are the
story thread's (`docs/lanternfall/part2-solenne-entrance-mocks.md`, main). This is the staging for the build. All
of it is [D]. Nothing here approves a render, a voice take or Spark.

## What gets built
The switch `RUN2.end.yard.gate.on` becomes the chooser (the build's suggestion), settable with
`?p2=end.yard.gate.on:N` and from the testing panel:

| on | Version | Why it's in |
|---|---|---|
| 0 | The old walk-in, as now | To compare against |
| 5 | Mock 5, Two fingers | Skill. First in the second blind ranking, and the cheapest |
| 1 | Mock 1, The walk | Power. First in the first ranking |
| 2 | Mock 2, Out of reach | Indifference. The cleanest hand-over to run 3 |
| 3 | Mock 3, The footbridge | Mock 1's board with another ending, so it costs little |

Mock 4, Put out, is not built. It's last in both rankings, and it bends a rule: a pull moves light, and she would be
pulling the monster.

Build order: 5, 1, 3, 2. The old held rework (gate.on 1 today) is retired, since Ladi turned it down.

## The board problem all four share, and the fix
In the mocks she steps over Lumi's lantern on her way to the boy. On the board she can't: the gate is north at
(1, -9), the boy and her run 3 place are east at (12, 0) and (10, -1), and the lantern lies in the south-west corner
at (-12, 7), where runs 3 and 4 need it. The offspring is there too, its hand on it. The walk from the gate to the
boy never passes it.

So in every version **she walks from the gate straight at the offspring**, not to the boy. That reads as the other
monster coming for the monster, which is the brief. She deals with it near the lantern and steps over the lantern
there. Then the last picture, "her" (glove going back on, already walking away), covers her walk east. The map comes
back with her at the wagons for the boy beat. Then run 3. The twelve seconds run from the footsteps to her stepping
over the lantern. The pictures add to that.

The lantern stays at (-12, 7), so runs 3 and 4 are unchanged.

## Shared by all four
1. **Start.** As now, up to the offspring's hand closing over the lantern (yard-18). The yard's sound thins to
   footsteps at a walk (a new sound: one footfall a step, soft, dry). Gate pictures 19b and 19c v3 can open it, with
   the cook and the lamp hand running out past her (as built: `gate.out`, `gone`).
2. **She doesn't watch it** [S]. Her hood stays turned east, toward the boy, while her hand does the work. If the
   sprite can only face the way it walks, a one-frame head turn east at the moment of contact will do. Her pace
   holds over the lantern too.
3. **Her walk.** From the gateway (1, -9) toward the offspring at one pace that never changes: one tile a tick,
   never faster, never stopping, until the boy. She is drawn with her hood down to the mouth. No name tag (`tags`
   0, as now).
4. **The lane.** The crew still on the map stop running when she's through the gate. They step to either side of
   her line, face down (turned away from her), and stay nearer the offspring than they were. Strip H plays as her
   cloak passes Outrider.
5. **One line.** Outrider, whispered, as she passes him: "It's her. Down, lads. Down, and not a word." It is the only
   line, so it's the same in every version. In the prototype it's a caption. I'll voice it once Ladi picks a version.
   The `talk.her` lines are dropped in all four.
6. **Her light.** Bare for a few seconds at most, then gone (each mock says how much). Strip K v2 plays at the first
   moment it shows.
7. **The lantern.** She steps over it. Her cloak's hem passes across it, drawn as the lantern going dark under the
   cloak for one tick. It stays where it lies.
8. **The last picture, "her".** Then the map: she is at the wagons, and the boy is against a wheel, facing Rook. She
   lifts him and is already walking to her run 3 place. No hand held out.
9. **Run 3.** The offspring ends at run 3's start (6, -1) with its eye on her, using the build's `lunge` (it leaps to
   `land` and is shoved to the start). Run 3 then plays unchanged.

## Mock 5: Two fingers (gate.on 5)
- She walks down the lane, gloved. When she is 6 tiles from it, it turns from the lantern and comes at her (its turn
  on the spot first, R3).
- On the walk she takes one glove off (strip I v2, short).
- **The miss**: its blow lands on the tile she left a tick ago, with a dust mark and the hand sunk into the ground.
  She doesn't change pace. Picture "the miss".
- As its head comes down level with her, a light one tile wide shows at its eye for one tick (0.6 s). Picture "two
  fingers". Strip K at that moment.
- It drops where it stands, curled (new state: its sprite squashed low, the eye shut). She walks on past it and
  over the lantern. The glove goes back on as she walks.
- Run 3: while she lifts the boy, the eye opens; then the lunge.

## Mock 1: The walk (gate.on 1)
- She walks down the lane. Still walking, she takes one glove off (strip I v2). Her light shows at full strength for
  the push only, about 3 s. The shadows of everyone in the yard swing away from her (if the build's lighting can
  do it cheaply; otherwise the light alone). The eye snaps round (strip J). It drops the lantern and charges her,
  fast, at the run's top speed.
- **The stop**: it halts dead one tile from her palm. Picture "the stop".
- She keeps walking, south-west. It slides backward in front of her, one tile for each of her steps, facing her,
  toward the gap it smashed by the west cart (-13, 4). It leaves four furrow marks behind it that stay through run 3.
  Picture "the walk", during the slide.
- At the gap she turns her hand over once. It goes out over the wall (the `over` path run backward). Her light
  closes. She steps over the lantern at (-12, 7).
- Run 3: while she lifts the boy, it comes back over the wall (the `over` path as built), then the lunge. It has to
  come back at once and faster than before, or run 3 feels like a cheat (the first blind reader's worry about Put
  out).

## Mock 3: The footbridge (gate.on 3, mock 1's board)
- From the lane she lifts her bare hand. The eye locks on it (strip J). Her light is open for this one only while
  her hand is up, about 4 s.
- She lowers the hand, palm down, as she walks. It flattens by its eye on her hand (R4: she holds its eye; this is
  the same hold made large). New state: lying flat. Picture "down".
- She doesn't go round it. She paths over its tiles, drawn above it. The crew's hook pole stands in its back (a new
  prop, left from the strike). She moves it aside as she passes and doesn't strike. Picture "the footbridge".
- She steps down on the far side by the lantern and over it. Only then does her hand close.
- Run 3: it rises as she lifts the boy, then the lunge.

## Mock 2: Out of reach (gate.on 2)
- One glove off; her bare hand at her side gives a small ring of light 1.5 tiles across round her, open for this
  whole version (about 8 s, the most of the four).
- It turns from the lantern and comes. It strikes as she walks. Each blow slows inside the ring and slides off, and
  the miss lands on a prop beside her. Two scripted misses: the cook-pot, then a cart wheel. Both props must be
  moved onto her line in this version. They break and stay broken through run 3. Picture "the hand", at the first
  blow.
- She walks under it, through its tiles, drawn beneath it. Picture "under it".
- She comes out the far side by the lantern and over it. It is still swinging at where she was.
- Run 3: it is already on her. Its lunge comes from where it stands.
- The risk the story thread named: the blows may be hard to read at sprite size, so the two pictures carry it.

## Pictures
New pictures, for the cutscene thread to price for Ladi. Until Ladi says yes, the prototype uses plain stand-in cards
(dark, with the picture's name and one line of what it shows) and the strips that exist:
- shared: her
- mock 5: the miss, two fingers
- mock 1: the stop, the walk
- mock 3: down, the footbridge
- mock 2: the hand, under it

That is nine, so Ladi can judge the staging before anything is spent.

## On the story thread's two questions
- **Moving it by its held eye.** Mock 3 is R4 done large and sits well with canon. Mock 1's push is her light as
  force, which Part 2 already has (run 4's blast and stun, `OFFSPRING.her`). Neither one kills it.
- **Run 3 still earned.** Yes in all four, for one reason the player already knows: force doesn't kill an offspring,
  only pulling the light out of a wound does (R4), and that is Rook's. Her arms are full with the boy. Mock 1 is the
  weakest here, so its return is made fast.

## What Ladi plays and what to watch
Play each version with `?part2=2` to the end of run 2 (or the testing panel's jump to the ending), set gate.on, and
watch for the story thread's four checks:
- Does anyone look saved?
- Is the player annoyed with her and unable to look away?
- Can the player tell whether she's on Rook's side? (They shouldn't be able to.)
- Is it about twelve seconds?
