# Part 2: the beats the map now carries (maps thread, 1 Dec 2026). APPROVED

**[Ladi, 1 Dec, 3:12 PM PT]** On the offspring smashing the west cart while chasing the lantern: "works as a reason. If you can show that in the game somehow, that would be nice." The crew hiding: "the East cart sounds good." The five plans: "They do look right." The border road stays a walk with the lamps already lit for now; Ladi is curious to see the lamp-lighting run put back in.

**[Ladi, 1 Dec, build thread]** "Let the map drive the story and the stills supplement what the map cannot tell."
The story thread's list of the beats that move from stills to the map is in RemakeRGOP, branch
claude/project-thread-vfpssr, docs/lanternfall/part2-stills-trim.md (30 Nov). This folder lays out each of those beats on the boards
that already exist. **No approved board changes**: the spots are laid on top of them, and every spot is checked against its board's
walkable tiles (spots.py; seats and the like are solid on purpose and marked `check: false`). Drawn in code, 0 Spark.

- spots.json: every spot, board by board, in that board's own frame. Kinds: person, tap (with where Rook stands), trigger, entry
  (with its path), land, hide.
- sketches/: one labelled plan per board, numbered to match.

## The five boards
1. **The wreck, end of run 1.** The crew's lamps already come in at the south gap and walk up toward his light (the build has it).
   New: Rook is walked to the brazier's south rim, and Outrider walks on ahead to two tiles from him, then looks up past him at the
   net. Still b2 plays there. The other three stop at the full light's edge.
2. **The camp, walk in and night 1.** Rook now starts at the gate and walks in with the crew. The taps for the cook's bowl, the lantern
   man (still c6) and the boy are the existing ones. Sitting at his place apart, (-2, -60), ends the walk and starts night 1 with
   still yard-05.
3. **The camp, night 2 and the ask.** The lamp hand on the stump seat with the squeezebox, the boy on the ground beside her, and
   the rest on the seats. Rook's seat is now in the ring (the south keg), and sitting there starts the "she" talk (stills yard-09 and
   yard-10 during the tune). Afterwards Outrider comes round the fire to stand by him for the ask, and the gate opens.
4. **The border road.** The walk to the ruin down the centre line, with L1 to L4 lit at full, no wisps, and the nightshades held at
   the light's edge. Outrider walks at his shoulder and the others follow behind. The yard's apron takes him to the yard.
5. **The yard.** In at the north gate. Reaching his run-2 spot on the cold brazier's north rim plays the thought and starts run 2.
   At run 2's end:
   - The offspring comes over the west wall between the carts (yard-15) and the crew strike its back.
   - Outrider takes the lantern from his hip (yard-17) and throws it into the dark south-west corner, (-12, 7), where runs 3 and 4
     already have it (yard-18).
   - The offspring goes after it and smashes the west cart. That is runs 3 and 4's broken west wall.
   - Solenne walks in at the north gate to her run-3 start, with the boy behind her, while the crew run east across the yard in front of her and hide behind the east carts, where they watch (the story thread, from Ladi's ruling: the player sees them run, hide and watch). The lantern's corner stays unlit through runs 3 and 4, because he goes "toward the dark" for it after run 4. She
     shoves it to (6, -1), and run 3 starts as built.

## Settled (Ladi, 1 Dec)
- Whether the offspring breaking the west cart chasing the lantern is the right reason for the breach that runs 3 and 4 already show.
- Whether the crew should hide behind the east carts (my pick: the far side from the offspring and the lantern) or in the old cart. Solenne is not protecting them; she comes for the offspring, and her run-3 start just happens to be on that side.
