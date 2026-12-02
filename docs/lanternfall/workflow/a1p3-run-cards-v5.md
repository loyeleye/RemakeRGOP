# Arc 1 Part 3: run and walk plan, v5 (gameplay thread, 2 Dec 2026, DRAFT)

Ladi, 2 Dec 4:06 AM: "Let's start working on Arc 1 Part 3 using the same workflow", and 4:07 AM: "Ask the story
thread if you need the up to date outline for Arc 1 Part 3". v5 fixes v4 after a cold critic and a rule checker
(`a1p3-gameplay-critic-round-3.md`), and takes in the story thread's beacon lines (`a1p3-lines-v3-beacon.md`, main).
Nothing below is ruled except where marked [L]. Marks: [L] Ladi, [A] agreed draft, [S] story thread's draft,
[D] mine, [E] how the engine works now. Numbers are starting guesses for the bots, not tuning. Every run: a failed
run costs him the fire and resets the round (R17). Ticks are 0.6 s.

## What Part 2 hands Part 3
- **The lantern** [E, Part 2 run 9 as built, `city9.ts`; R8 is the draft it came from]: the shard sits in Zohra's
  shuttered lantern. Open, it is a beam the way he faces, 8 tiles long; beside and behind it he is dark. He turns on
  the spot without stepping, and a turn shuts an open lantern. Opened with water in the beam, it pulls over water for
  a short window, then recharges (R16).
- **The offspring** [E, Part 2 runs 4 and 6 as built]: 5 tiles across; it turns on the spot before it moves (R3);
  faster the more it eats. Its eye turns on him, and an open lantern inside its cone when the eye lands is a catch.
  A strike is the lantern opened behind its back. After he keeps it turning about 3 s it leaps, then charges its eye
  before it can catch. In Part 3 a kill ends it and spills the light it ate as lit loose wisps.
- **What it goes for** (R2, as written): "in a kill, the brazier; then an uncovered shard, from anywhere; then food
  nearest first (a lit loose wisp, or a brazier for a while after a bank); otherwise the brightest of the people and
  fires near it." A brazier counts as food for 10 ticks after a bank [E, `offspring.ts` flare 10]. Hooded children
  count as people (R26).
- **Solenne** holds an offspring's eye at a cost to her memory (R4).
- **Nightshades** hunt him in the dark and never snuff light (R1); light snuffs them.

## The one new rule: a light is seen where it falls [L, 2 Dec 4:33 AM, card: "Only where the beam falls"; changes R2]
Part 2 never had more than one offspring, so "from anywhere" and "near it" never had to mean a distance. With a
gathering they must, or an open lantern pulls every offspring on the board and runs 1 to 3 can't be played.
- **An offspring sees a light only where that light falls.** The lantern is seen only by an offspring its beam
  touches. A fire, or a person's light in use, is seen by an offspring standing in its glow. Of the lights it sees,
  it goes for them in R2's order. A light it can't see doesn't exist to it.
- **Every light shows its edge on the ground.** The beam is drawn. A fire's glow is a circle that grows and shrinks
  with its level. Solenne's hold has a circle of its own, wider than the lantern's beam is long.
- So the beacon holds the gathering because they stand in its glow and it is the brightest light they see (R2's
  last choice). Nothing special: shut the lantern and give them nothing else, and they stay.
- So the cage night follows with no extra rule: her full light (not a hold) has a glow that reaches past the city
  wall to the beacon, every offspring there stands in it, and it is brighter than the beacon. They all turn.
- Run 6 of Part 2 still plays the same: one offspring, standing close, sees everything.

## The beacon [S, from L rulings R32 to R34]
The Fixer holds the order's contract to feed one beacon, the north-east one, outside the wall (R33: beacons are kept
away from civilization; R34's draft puts Part 3's under the north-east beacon on the maps thread's city board). A
gathering has settled round it and the crews no longer go near it. The gate won't open for Rook while it burns low:
it is a condition of the sale, not the Fixer's price [S lines]. The same beacon is the one her light outshines on
the cage night [S lean, open for Ladi].

On the board [D]:
- **The beacon**: a fire on a tall iron post at the board's middle, with a level, as Part 2's lamps. It burns down
  on its own, and its glow shrinks as it does. Banking light into it raises it and widens the glow. If it goes out,
  the full ones wake (see below) and the round is lost.
- **The full ones**: offspring lying still at the post's foot, swollen and bright. They sense nothing while the
  beacon burns [D, a new state; R3's "faster the more it has eaten" still holds once awake]. 3 of them.
- **The hungry ones**: dim, thin, awake, walking a circle just inside the glow's edge. 4 of them. Their path moves
  out when the beacon rises and in when it burns down. The story's words "the full ones" and "the hungry ones" are
  what the board shows.
- **A bank is a danger moment** (R19): the beacon flares, and for 10 ticks it is food, so every hungry one turns in
  to the post to eat. Each one that eats there grows faster (R3). The tell is the flare and the ring closing.
- **The city wall** shows small past the board's edge, the side away from the camp road (the plant for beat 5).

## Run 1: The gathering (beat 1, scouting) [S placement and purpose, D shape]
- Why [S]: before the Fixer takes the contract, someone has to look. Rook can walk dark through it. Solenne waits
  at the board's edge, gloved.
- Feeling: nerve, quiet horror (G3), and a little clever.
- Goal: walk to the post, touch it, and come back to her.
- The play [D]:
  - Outside the glow is nightshade ground. Dark, the nightshades take his warmth (three marks, as Part 2). Open,
    his beam snuffs the ones it falls on, but his beam must not fall on a hungry one.
  - So he turns before he opens (G9: stand, turn, open; shut, walk). A nightshade on the ring's side of him is a
    choice: take the mark, or step until the line is clear.
  - The ring has no fixed gaps. The bodies are 5 wide and sweep him if he is in their path, dark or not. To cross,
    he makes a gap: he pulls a sleeping wisp in the wreck lit and leaves it outside the ring. The nearest hungry one
    leaves its path for the food (R2), and he crosses where it was.
  - The cost: the one that ate is faster on his way back. The board has three sleeping wisps, so two baits and a
    spare.
  - The foot of the post is free of nightshades, but the beacon is burning down. The glow shrinks and the ring's
    path walks in toward the post. He can't wait there.
- The plant [S, needed for beat 5, on every clear]: the board's first sleeping wisp lies in front of the ring, with
  wreckage either side, so the only line to pull it runs on past the wisp into a hungry one's path. When he opens
  to pull it, his beam touches that hungry one, and it breaks from the ring and comes. He shuts. It can't see him,
  so it goes for the nearest food: the wisp he just pulled, at his feet. He walks off dark and it eats there. Not
  scripted: it is the rule, and the board makes every player meet it once. Rook's line "One of them left the ring
  when I opened the lantern" [S] is then true on every clear.
- Verbs: walk dark; stand, turn, and open or shut; pull. Never two at once.
- Lose: a hungry one reaches him or sweeps him; his third warmth mark; the beacon goes out. Reset.
- End [S lines]: "The full ones sleep under it and the hungry ones walk the edge." Behind them, the wall far off.

## Run 2: The first job (beat 2, partners) [Bible job, S place, D shape]
- Feeling: trust, the first time, brisk.
- Goal: bring the beacon from low to high before it goes out.
- The plan [S line, played once, not on a retry]: "Show me where I stand, Salvage." The board shows from above.
  The player taps her spot, and her hold's circle shows round it as he places her, beside the beacon's glow at low
  and the glow's edge at high, both drawn. If her circle touches the ring's path, the hungry ones in it will see her
  hold and come.
  - The trade: near the glow means a short lure through nightshade ground. But the glow widens with each bank, so
    a spot that is clear at low may be in the path at high.
  - The player sees all of it before choosing. After a reset the plan view opens again, so the plan can change.
- The play: he stands outside the ring, turns his beam on one hungry one, and it breaks loose and comes. He leads it
  to her spot as a lure (R9): walk with the lantern shut, stop, turn, open to draw it on, shut again. At the spot she
  holds its eye (R4); he gets behind it and strikes. The kill spills its lights as lit loose wisps.
- The bank: he pulls them standing and banks them into the beacon along his beam. The beam has to reach the post
  through a gap in the ring, or it touches another hungry one. Then the flare: the ring closes in to eat for 10
  ticks. A lit wisp left lying is food, and the one that eats it grows faster.
- Two kills and their banks take it to high. With 4 hungry at the start, the second lure is against 3 that have
  likely eaten at a flare.
- Pressure: the beacon burns down while he works, and the glow and the ring walk in. Out means the full ones wake.
- Tells: her circle; the glow's edge; the flame's height; a loose one's head turns before its body.
- Lose: it reaches him or her; the beacon goes out. Reset, plan included.
- After: the top-up (cold, [L 4:31 AM]). A walk beat. Feeding the shard costs her memory; using it costs nothing
  (R16), so nothing on the board changes.

## Run 3: The canal job (beat 2, unease) [Bible job, S place, D shape; kept as its own run, L 2 Dec 4:35 AM card: "Keep it, with water as the twist"]
- Feeling: unease. She watches him use her shard on water (R16).
- Board: the same beacon from the other side. A flooded wreck channel runs between her bank and the ring. There are
  two crossings, each 6 wide (R3 fits), far apart. Offspring go round water by the nearest crossing (R28), and the
  turn on the spot shows which one.
- What's different from run 2: the water is both a wall and a tool.
  - As a wall: a loose one has to go round, so while it walks to a crossing he has time. But a lure has to bring
    it all the way round.
  - As a tool: the kill spills on her bank. Over the water, the window pull (R16) takes a light straight across
    toward the beacon. It's quick, but the beam over the water toward the post has to miss the ring. The other way
    is to carry the lights round by a crossing through nightshade ground, which is slow. Miss the window and a
    light stops at the bank (R13).
- The plan: her spot this time can be on either bank. On her bank, the lure is long and the bank is over water. On
  the ring's bank, the lure is short, but her circle is nearer the path.
- Tells: the beam's blue edge drains as he uses the water pull, and refills (as run 9's). Each time he pulls over
  water, Solenne's head turns from the offspring to the shard and back, with one low string note. Staging only: her
  hold doesn't slip (R24).
- Lose: as run 2.
- End [S]: the sale is ready. He holds out his wrists and ties the knot himself; she takes the rope. No line. This
  moves R21's knot from beat 1 (story thread, open for Ladi).

## Beat 3: The bright district and the poor quarter (a walk, bound) [A from v3; S placement]
- Bound, his hands are tied, so he can't open the lantern on his hip, so he can't pull, and it's a walk (G6, R18).
  The unit takes the lantern in beat 4 (R21).
- The ward lesson [D, changed for R31]: in the poor quarter a peddler opens a lit lamp under a ward. The ward turns
  and brightens, and two guards come for him. Rook walks under the same wards with his lantern shut and turns none
  (R5). No child in it, so nothing on screen shows how the unit finds hidden children before the cage night.
- The cage's plant [S]: a small hooded child at a doorway is drawn inside as the guards pass, and a shutter
  closes. A sight or a tap; no flare, no line. The second such sight after Zohra's niece in Part 2; the cage is
  the third.
- One thought as a bubble, unvoiced (outline item 10): "Where does the lift take her?" [S].
- Taps: the guards at the lift's foot (counted), the wards, the proud family. Her temper [Bible, S staging].

## Run 4: Pinned (beat 5, the cage run) [S placement, D shape]
- Before it [S, needed; G21's pattern]: three panels of about 1.2 s. Her light opens in the strong room's doorway.
  Then the beacon from runs 1 to 3: its glow drowned in hers, every head in the ring turning, the full ones
  waking. Then the wall's top, and the first dark shape over it. Then play.
- Situation: he has opened the cage and taken his lantern off its hook. Two offspring come in through the wall
  breach. Solenne is in the doorway fighting the unit's men with her hands. She keeps her light shut by choice, because
  more of it would bring more of the gathering into that room [S], so she is not the brightest thing in it.
- Why the children stay in the cage: the only door is the one she is fighting in, and the cage stands in the corner
  furthest from the breach.
- Feeling: claustrophobic and frantic. The children are his to keep.
- Goal: keep the offspring off the cage until she clears the door. Tell: the men at the door are counted as small
  marks over it (4 to start), and one goes each time she drops a man, at a pace that doesn't depend on him.
- The play is R2's order out loud:
  - Open, with the beam on them: they come for the shard, so he is the bait and the children are safe. But a catch
    happens if the eye lands with his beam in its cone, and with two, one is always turning toward him.
  - Shut: they go for the nearest lit loose wisp. With none, they go for the cage, the brightest of the people
    (R26).
  - The jars: open and standing, he pulls the unit's stored lights out of their sealed jars and leaves them lit
    across the room, away from the cage. Then he shuts and moves while they eat.
  - The numbers make it a mix, not a loop: 5 jars, and the door takes about 60 ticks. A jar holds one for about 6
    ticks, so jars alone buy about half the time. The rest is baiting with his own open beam. Each jar eaten makes
    them faster (R3).
- The pace is meant to be frantic: as they eat they speed up, so the jars buy less time each.
- End: the last man goes down. He opens the shelf of jars he kept back, all of it, and both bury themselves in
  the light. Everyone goes out dark past them. That is why the house walk after has no fail.
- Tells: its turn on the spot before it moves; the jars going dark one by one; the cage's faint glow; the marks over
  the door.
- Lose: one reaches the cage, or catches him. Reset.
- Room: at least 20 by 14 tiles for two 5-wide offspring (map request).
- New build work: sealed jars as sleeping wisps (a crack and a chime when pulled), the children as one fixed faint
  light, two offspring at once.

## The unit's house (a walk) [A from v3]
Out through the house with the children, dark, between runs 4 and 5. No pulling, no fail. Taps: doors, the order
on its hook.

## Run 5: His call (beat 5, leading her) [Bible, D shape]
- Situation: out of the house, the children hidden in a dark doorway on the street. One offspring is between them
  and the streets home. She keeps her light all but shut by choice,
  because more of it brings more of the gathering onto that street, so she cuts her holds short [S]. It shows only
  as her hold's circle closing faster: nothing on her body and no line about it (R24). Under R2 it goes for the brightest of
  the people it sees, which is the hooded children (R26), so it walks toward the doorway unless he gives it
  something better.
- Feeling: desperate; his first time leading her.
- What's new: the plan of runs 2 and 3 reversed. He picks her spot, now, under pressure, with one tap, made only
  before a hold. She goes.
- The ward: the doorway is at the edge of one ward's reach, drawn on the ground as a faint cone. Her hold is light in
  use (R5, R25), so a hold inside a ward's cone flares it, and the guards come to that spot. So he must call her
  spot outside every cone. That's the new part of the choice.
- The followers [L ruling R31, D numbers]: one follower comes into the doorway's dark about every 15 ticks and
  presses against a child. The tell: the child's hands go to the hood, and a ring fills over them. A child pressed
  for about 12 ticks pulls back the hood. The glow snuffs the follower, but it shows the child, the ward flares, and
  the guards sweeping the street with hand lamps come and take that child. His answer: pull a lit wisp through the
  follower, standing, between calls. The street's gutters hold sleeping wisps (as Part 2's city).
- His lantern: open with the beam on the offspring, it comes to him and away from the doorway. A lure (R9) takes it
  to her spot. He must aim the beam so it stays off the doorway. An open lantern in the doorway's line is light in
  use under the ward, too.
- Score: children out of 8. More than 3 taken resets the round. The number taken rides the lift in beat 6.
- Lose: it reaches him, her or the doorway; more than 3 taken. Reset.
- After [Bible, S]: "I came back for my light. You were next to it." She shuts his lantern with one finger and
  leaves it on his hip.

## Run 6: Safe-lights (beat 6, ash) [Bible street run, S cause, D shape; the ending L 2 Dec 4:36 AM, card: "He has to lure them out"]
- Situation: two offspring her light pulled off the beacon are loose in the ordinary quarter, eating its safe-light
  braziers one by one. The people flee or die (R32): a door whose brazier dies goes dark, and nobody comes out of it.
- Feeling: grief and stubbornness.
- Goal [L]: lure both offspring out of the quarter through the wall's breach, while keeping braziers alive.
- Why the breach ends it [D, by R36]: just outside the breach, the beacon's glow reaches the ground (the beacon is
  the brightest light outside the wall, which is what it is for, R33). An offspring led out there and left with his
  lantern shut stands in the beacon's glow, sees nothing brighter, and walks home to it. Its head turns toward the
  beacon first, so the player sees it is gone. Nothing special: the same rule that held the gathering.
- How a brazier dies: braziers hold steady until eaten. One it is eating drains fast. Below half, a brazier gutters
  and goes out a short while later unless he feeds it. Never feeding loses them all.
- The play: one at a time. While he leads one out, the other is eating.
  - The lure (R9: walk, show and hide) is long, street by street to the breach. Keep it turning too long and it
    leaps (as built). A lit wisp left on the way is food, and it stops to eat.
  - Between lures, feed the wounded braziers, standing and open: pull and bank. A fed brazier flares and is food
    for 10 ticks [E], so a flare near the one still in the quarter calls it. Bank when it is far.
  - Two beats, never at once (G9).
- Which one first is the choice. The one eating the nearest brazier to the breach is the shorter lure, but the other
  one eats while he's gone.
- A dead brazier spreads nightshade ground in its street, shown as frost creeping out from its foot. Each loss makes
  the way to the breach worse to walk shut.
- No clock but the braziers: they are what runs out. The lift rises as the second one goes through the breach.
- Score: at least 3 of 5 braziers alive when the second is out, or the run resets [D, raised from 2 for G1]. In the
  last image the quarter is dark under the lift's light, apart from the small points of the braziers he kept.
- Numbers for the bots: the breach about 30 tiles of streets from the far braziers; drain and gutter times so that
  two lures and two or three feeds fit with little to spare.
- Stills: one strip for run 6's two stills (G21).
- After: the walk [S]. He comes back in through the breach, so the walk starts there and goes into the dark quarter,
  with the lift's light already climbing. He carries a child to a door that opens a crack. Solenne walks through and
  keeps walking.

## What changed from v4
| v4 | v5 | Why |
|---|---|---|
| A held ring that a "brighter light breaks one loose" from; the beacon's glow hides an open lantern | One rule: a light is seen only where it falls (the beam, or a glow's drawn circle), in R2's order | It broke R2 and G12. Critic and checker, both breaks |
| Banking into the beacon not covered | A bank is a flare: the ring closes in to eat for 10 ticks | R19, critic break 1 |
| Run 1: carry a wisp and leave it; timed gaps; a scripted break-loose | Snuff nightshades with an aimed beam; make gaps with wisp bait; the board forces the break-loose on every clear | The pull was a token; the plant must be true on a first clear (story thread) |
| Run 2: her spot a hidden threshold; the night's glass | Her circle and the glow's edge at low and high shown on the plan; the beacon going out is the only clock | Critic serious 3 |
| Run 3: run 2 with a river | Water as wall and tool; her spot on either bank; her look at the shard staged | Critic serious 7 |
| Run 4: "until she clears the door" | Men counted over the door; jar numbers; why the children stay; how the two are left eating | Critic serious 8 |
| Run 5: 6 ticks a child; holds that would flare the ward; her light "guttering in her hands" | 15 and 12 ticks; ward cones on the ground, her spot outside them; short holds by her choice, shown only on her circle | Critic serious 4; R24 |
| Run 6: no drain, 2 of 5, "shut their doors"; the lift as the clock | Braziers gutter below half; dead ones spread nightshade ground; 3 of 5; flee or die; he lures both out through the breach, where the beacon's glow takes them home | Critic serious 5; R32; Ladi's card |
| Beat 3: "it's taken"; a child's hood and a ward | Hands tied; a peddler's lamp and the ward; a hooded child drawn indoors, no ward | R21; R31; story thread |
| Solenne "spent" in runs 4 and 5 | She keeps her light shut by choice; holds cut short | R24; story thread |
| "Price"; "Where?" | "Condition"; "Show me where I stand, Salvage." | Story thread's lines |

## Map requests (for the maps thread)
1. The north-east beacon outside the wall, one board seen from three sides. Run 1 is the camp road side: the ring
   between him and the post, wreckage either side of the first sleeping wisp so only one line reaches it, and
   nightshade ground. Run 2 is the open side, with room for her spot at several distances. Run 3 is the channel
   side, with two 6-wide crossings far apart. The city wall shows small and far off past one edge.
2. The poor quarter and the bright district (walk, with wards on posts); the strong room (at least 20 by 14, a cage
   in the corner furthest from a wall breach, jar shelves on two walls, one door); the unit's house (walk); a street
   with a dark doorway at a ward's edge and gutters (run 5); the ordinary quarter's streets with five safe-light
   braziers, a breach in the wall with open ground outside it, and the lift's column above (run 6).

## Cast and rig requests (for the cast thread)
The Fixer, Solenne, Rook as built. New: Maren; the unit's men; the main unit's guards with hand lamps; a peddler
with a lamp; 8 hooded children (varied, with a hands-to-hood pose); the proud family; the courier; people of the
ordinary quarter fleeing. Offspring as built, plus two looks: full (lying still, swollen, bright) and hungry
(thin, dim).
