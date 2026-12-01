# Arc 1 Part 3 prototype: assembly brief for the build thread (gameplay thread, 1 Dec 2026, DRAFT, not sent)

Ladi (1 Dec, 7:40 AM): "wire everything into a prototype. The prototype likely has to be a new demo if we are
following previous practices." Previous practice: Part 2 got its own preview, built as a chain of pieces
(`src/client/part2.ts`): every beat a card with its words and a "ruled" note first, runs swapped in as they were
built on placeholder shapes, then walks, pictures, voice and music. Part 3 does the same in a new Part 3 preview.
Run designs are `a1p3-run-cards-v3.md`; only "Three runs" on the cage night is Ladi's (6:49 AM).

## The chain (piece ids for Jump to)
| id | Piece | Kind |
|---|---|---|
| 3-1 | The price | card |
| 3-r1 | The nest | run |
| 3-2 | Partners | card |
| 3-r2 | The first job | run |
| 3-2b | The top-up | card |
| 3-r3 | The canal job | run |
| 3-3 | The bright district and the poor quarter | walk (card until the map exists) |
| 3-4 | Sold | card |
| 3-r4 | Pinned | run |
| 3-4w | The unit's house | walk (card until the map exists) |
| 3-r5 | His call | run |
| 3-5e | Her light (the lantern left on his hip) | card |
| 3-r6 | Safe-lights | run |
| 3-6w | The carry | walk (card until the map exists) |
| 3-7 | The name, the courier, the order | card |
| end | End of Arc 1 | card |

## Order of work (the riskiest rule first)
1. The chain on cards in a new Part 3 preview, with the debug menu and Jump to, menu button "Play Part 3".
2. Pinned (3-r4): the night's heart and the rule both critics broke in v1 (what an offspring goes for). Reuses
   the offspring fight; new are sealed jars, the children's faint glow as its last choice, the ward flare that
   calls the loose offspring to a spot without making more.
3. The nest (3-r1): a sleeping offspring with a wake level and a visible reach ring; the nightshades as in Part 2.
4. The jobs (3-r2, 3-r3): the planning tap, lamps in glass as food, the shard's short water pull and its
   recharge (the water law is already in the engine).
5. His call (3-r5): the call as one tap before a hold, her spent holds, the guards' sweeping lamps, the count of
   children taken (the count carries to 3-r6's lift).
6. Safe-lights (3-r6): braziers that burn down, the lift's climbing lights as the clock, the saved braziers kept
   lit in the last image.
7. Walks and the dressed boards once the maps thread delivers; pictures, voice and music after.

## For every run, as in Part 2
- Placeholder shapes until the maps land. Every number that sets the feel in one object, overridable from the
  page (like `?fight=key:val`).
- Debug: restart, win now, lose now, see through the dark, the dials.
- A bot hook so the gameplay thread can sim it (the `zz-*.test.ts` bots). The sims report; they don't tune.
- A failed run costs the fire and resets the round.
