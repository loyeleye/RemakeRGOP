# Part 2 runs 5 to 9: build brief (gameplay thread, 1 Dec 2026, DRAFT to prototype)

Workflow step 6 and 8 for the proof of concept Ladi asked for (7:44 AM: "apply the workflow to the rest of part 2").
Design: `part2-runs5-9-gameplay-v3.md` (after a rule check and two critic rounds). Boards: the maps thread's draft 2,
`sogni/lanternfall/production/places/part2-after-run4/` (branch claude/project-thread-x349ko, docs/lanternfall/maps/
part2-after-run4), path script passing. Cast: the cast thread's city draft and rigs in progress. Nothing is ruled
except what the design marks [L]. Every number below is a placeholder dial; put them in one object per run,
overridable from the page (`?p2=key:val`, one RUN5 to RUN9 object each), with the debug menu (restart, win, lose, see
through the dark, dials). One tick is 0.6 s.

## Same demo
These go into the Part 2 preview after "4e" and "1-2d", as pieces with cards for the beats between them
(`part2-after-run4-beats.md`, story branch): camp 1 after run 5, camp 2 after run 6, the city arrival, the gate
after run 7, Zohra's after run 8, the hook after run 9. Cards first, then runs as they're built.

## Order of work
1. Runs 5 and 6 (the wayside boards; they don't wait on Ladi's one-map-or-several call for the city).
2. Run 8 (Ladi said the run works; the thief lesson is LOCKED).
3. Runs 7 and 9 once Ladi picks the city layout.

## Shared
- The shard in his fist (runs 5 to 8): one key, open or covered. Open: a lit pool of radius 4, as in runs 3 and 4 (OFFSPRING.dark.shard), he can pull (reach 6).
  Covered: dark, can't pull, nothing that sees light sees him.
- Nightshades: light snuffs them, so they can't enter his open pool or any lit ground. They take hold only when he
  is dark (covered, or out past lit ground), using run 1's hold numbers and its three warmth marks (one back per bank); at none the fire goes and the
  round resets. They never snuff, dim or touch light.
- A wisp resting in the dark: dims and pulses slower for 3 ticks, then sleeps (invisible). In flight it stays lit.
  His open pool wakes a sleeping wisp inside it, so it shows again (nothing is lost for good).
- Sounds: a warning plays once; a bell repeats only over a run's last stretch (the real emergency).
- A failed run costs the fire (or the pay) and resets the round.
- A bot hook per run (start, positions, actions) so the gameplay thread can run its bots. Bots report; they don't tune.

## Run 5: the first wayside fire
- Bank 12 before the glass (200 ticks). Three wisps at a time on lit ground, never within 2 tiles of the dark's edge.
- Dusk: the dark comes in from the board's sides toward the road and the brazier, linearly over the glass; the
  road's line last.
- Nightshades stand at the dark's edge. Open the whole run, nothing reaches him; the glass is the only loss.
- Fen and Solenne sit at the brazier. Fen points at the nearest lit wisp (head turn only). No offspring.

## Run 6: the second wayside fire
- Bank 12 before the glass (250 ticks). Water in the culvert: the water law as built (no water light).
- The offspring: the Part 2 fight's, size 5, arriving at tick 40 from one of the two exits, random per round, with a
  sound at that exit 4 ticks before. Targets in the engine's order.
- Fen: by himself, walks to the nearest lit loose wisp within 4 tiles, picks it up and carries it to the brazier at
  0.5 tiles a tick. A carried wisp counts as a lit loose wisp for the offspring.
- If it reaches Fen: Solenne steps in (her save from run 4), the boy is kept, the fire goes out, the round resets.
- Lose: it reaches Rook, or Fen, or the glass.

## Run 7: the Fixer's job
- The porter pulls the cart from the Fixer's door to the gate at 1 tile a tick, only on lit ground (within 1.5 of a
  lit wisp or a lamp). At the light's edge he stops and waits.
- Rook pulls wisps into the street's dark gaps; a wisp left on the street stays lit for 30 ticks, then rests and
  sleeps as above.
- The curfew: the gate's two wall lamps dim in three steps over 230 ticks; the bell rings over the last 30.
- No thieves on the Fixer's street. Lose: the gate shuts first, or the nightshades reach him. End on the map at the
  shut gate.

## Run 8: the lamp line
- Six lamps; each holds after 3 banks, then burns for 100 ticks. Its gutter tell: the flame shrinks and its ring of
  light pulls in over its last 25 ticks; one bank refills it.
- Thieves: at most 2 on the board. Their tell: head turns to his open fist, walk quickens toward him (1.2 tiles a
  tick). Covered for 3 ticks, they lose interest and walk off. Passers-by glance at it and look away.
- The LOCKED lesson: the first lamp run ever, no warning; a thief reaching the open shard plays the knockdown, then
  Rook's thought "That was her light. She'll find whoever has it, and then she'll find me." and the game's own
  "Try again". After that, a thief reaching an open shard ends the run the same way.
- Pulls happen standing; he walks between lamps covered (dark, so nightshades in the dark stretches can reach him).
- Lose: a thief takes the shard, or the glass (300 ticks) runs out with fewer than 4 lamps lit.

## Run 9: the shuttered lantern
- The lantern replaces the fist. Open: a beam the way he faces, 1 tile wide and 8 long, and he is dark beside and
  behind it. Pulls go along the beam. Shut: as covered.
- No thieves (a lantern hides what's in it). Nightshades in the alleys.
- The maps thread's alleys: three turning routes, each leg straight and at most 8, lights 6 to 8 behind well-tile
  barricades. Bring about 14 to the warehouse brazier before the bell tower's bell (270 ticks).
- Lose: the bell first, or the nightshades reach him. End: the Fixer's door, the hook.

## Agreed with the build thread (1 Dec, 8:15 AM)
Pool 4; run 1's warmth marks; no wisps near the dark's edge; one-shot warnings and end-only bells; the pool wakes
sleeping wisps; Fen as a room-driven third figure carrying a held wisp; RUN5 to RUN9 dials with room.auto and a
stand-in per run; run 8 reuses runs 3 and 4's knockdown and grunt, then Rook's thought, then the game's own "Try again" card.
