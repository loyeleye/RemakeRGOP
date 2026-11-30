# Hesta's home island, a century ago (first flashback): LOCKED, maps thread, 30 Nov

APPROVED: Ladi, 30 Nov 8:29 AM: "Lock it in". The cutscene thread can draw F1 to F5 and F7 from these views.
Ladi, 30 Nov: the training island is "too small and specific to be Hesta's home island", so this one is larger: a whole town.
Pictures here, by the story brief's reading: the pool and ledge (F1a, F1b, F2), the lamps (F3), her family's house (F4, F7), the call (F5).
The training island (../training-island/) has F5b, F5c, the run, the scores, F6 and the muster (F8, F9).

## Look at
- sketches/hesta-home-island-plan-1.png: the plan, numbered.
- still-refs/hesta-home-island-views-1.jpg: nine blockout views, one or two per picture (plain blocks, stand-in figures). Single views beside it.

## The island
Plan space: x east, z south, metres from the town square, north up. About 124 x 84 m, a plateau at 0 with a ridge 5 m higher along the north.
- **The quarry pool (F1, F2):** a cut quarry (x -44..-26, z -22..-8), sheer walls, water 5.2 m below the town. A ledge juts from the ridge on its north
  side, 10.2 m above the water. A wide flat bank at the water on the south side, with 12 cut steps down the east wall: the friends cheer from it.
  See "The quarry pool, rework 2" below.
- **The lamp house (F3):** on the square's west side, a long low house with an open arcade facing the square, racks of lamps and a bench. Evening.
- **Her family's house (F4, F7):** two storeys on the lane just south of the square (x 6..12, z 13..19), the door and a step on the lane (west),
  a saffron band over the door, her room's window above it.
- **The Speaking Edge (F5):** on the east lip, three half-round steps facing the drop, a speaker's platform and a standing stone between two banners.
  The crowd fills the steps.
- The town: about 25 limewashed stone houses with terracotta roofs and blue doors and shutters, round the square with its well and down the lanes;
  lamps on posts along every lane; garden plots in low stone walls; dark cypresses.

## The quarry pool, rework 2 (30 Nov, for F1b and F2)
Ladi: the steps differed between F1b and F2 and the friends stood on the wall in F1b; the pool needs a spot for Hesta to jump and a spot low by the
water to watch from. The model now has all three, the same in every view:
- **The ledge:** 2.4 m wide, juts 3.2 m out from the top of the north wall over open water (x -37.2..-34.8, z -22..-18.8), top 10.2 m above
  the water, on a stone corbel.
- **The bank:** 18 x 4.5 m, wall to wall along the south side (x -44..-26, z -12.5..-8), flat paving 0.4 m above the water, with a low dark kerb
  along the water edge. Room for six people two deep with space to spare.
- **The steps:** 12 steps cut into the east wall, 0.4 m rise, 0.5 m run, 1.2 m wide, pale with dark tread edges. They run south down the wall
  from the rim (z -18.6) and land on the bank's east end (z -12.6).
- Stills: still-refs/f1b-pool-ledge-water-bank-from-the-se-rim-2.jpg, still-refs/f2-pool-bank-and-steps-from-the-water-2.jpg,
  still-refs/pool-plan-ledge-bank-steps-2.jpg (top-down, labelled). Specs: build/pool.json, build/poolplan.json.
- F1b, take 3 (for the cutscene thread): still-refs/f1b-pool-ledge-hesta-midair-bank-from-the-east-rim-3.jpg, spec build/pool-f1b-3.json.
  From the town's level on the east rim at the north end, head height, looking west. The ledge juts from the tall north wall at the top right,
  Hesta in mid-air just below and in front of its tip, the water below, and the six friends small on the bank at the foot of the 4.8 m south wall,
  with the town above it. The steps start right under the camera, so only their top shows (the plan shows the full run). A camera on the north rim
  itself was tried: from there the ledge is seen from above and reads as a causeway running out to the bank, so it was dropped.
- Model: models/hesta-home-island-blockout-2.glb (the earlier models/hesta-home-island-blockout.glb is kept). The older f1, f1a and f2 stills
  show the earlier pool; use the -2 stills for the quarry.

## Not Rook's island, not the training island
No lake, no grass, no fences, no cottages in a field: a deep cut quarry pool, packed earth and paving, stone-walled plots, cypresses.
And it is a lived-in town, not the training island's one pale purpose-built hall.

## Files
- models/home-island.mjs (generator, `node home-island.mjs OUT.glb wall-stone.webp floor.webp`), models/hesta-home-island-blockout-2.glb (current; -blockout.glb is the earlier pool).
- build/*.json: the render specs (cameras and stand-in figures per picture); build/nightview-lifted.html is the render page with a `y` lift for figures standing above 0.

## Open for Ladi
- Is the town the right feel for her people, and the quarry pool the right place for the jump?
- Once approved, the cutscene thread can frame F1 to F5 and F7 from these views; finished pieces only if a scene needs them.
