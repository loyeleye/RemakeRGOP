# Part 2, the day walk between runs 5 and 6: the four road stretches (maps thread, 3 Dec 2026)

Ladi, 3 Dec 12:20 AM PT: "Yes to the day walk between run 5 & 6." The play is the gameplay thread's
(`workflow/p2-day-walk-play-brief.md` on claude/project-thread-ipepw4), the beats and lines are the story thread's
(`docs/lanternfall/part2-day-walk.md` on main). These are the boards. Drawn in code, 0 Spark.

Each stretch is its own board, running west to east along +x from x=0, with y across (south +). Every stretch starts
with Rook at (0,0), Solenne 5 tiles ahead, and Fen 1.5 tiles behind her. The road is 5 wide and the walkable strip
about 13 wide. Off the board is land, drawn out to the horizon and not walkable. Lanes are narrow because there are
no offspring on the walk.

| Stretch | Light | Road | What's on it |
|---|---|---|---|
| 1 | morning | 72 tiles | Leaves run 5 south on its road. The marker post a few steps off the road's left at x 33. Lift-talk mark at the halfway point. |
| 2 | noon | 70 tiles | The road climbs to a crest around x 34 to 42. A spur of high ground runs off the left at the crest to an edge where the land falls away: the rise. |
| 3 | afternoon | 76 tiles | The road runs straight down the hamlet's lane: 4 houses on the left, 3 on the right. A gap on the left leads to the yard behind, holding the hooded lamp, the loaded cart and Fen's doorway. The last house's open door is on the right. |
| 4 | dusk | 79 tiles | Fork at x 27. The road bears right to meet run 6's road from the west. A 3-wide path goes left and downhill between two wrecks, about 20 tiles to the sign. Past the sign are 4 tiles of soft wall, then dark ground with the shapes on it. Her wait mark is 12 tiles past the fork. |

Files: `build/walk.py` writes `build/walk-*.json` (rows, legend, road centre points, named spots, heights, checks).
`build/render.py` writes `sketches/walk-*-1.png`. Every stretch passes the checks: the road's end and every named
spot can be reached, and every solid spot has a walkable side.

Water flow: run 5's and run 6's streams may be flipped to run north (the story thread's route, waiting on Ladi). No
stretch has water, so that choice doesn't touch these boards.
