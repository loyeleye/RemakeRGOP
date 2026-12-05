# The hub and the dark field (maps thread, 4 Dec 2026, DRAFT)

Ladi's go for plan pictures: 4 Dec ("1. Yes ... 4. Yes" to the story thread's list). Ladi's name: "We can call fixers
place the hub". "The dark field" is a working name.

- **The hub** (`build/hub.json`, `sketches/hub-plan-1.png`): the Fixer's room, off the wreck city board through his
  door at the city's (2, -3), 16 by 10, with a walled yard behind, 16 by 11. In the room: the street door and window,
  her fixed spot just inside the window, his counter at the back, the stove, the trestle table, benches stacked on the
  east wall, and standing room for eight. In the yard: run 7's cart and crates, the jobs board, the gate to the dark
  field, and two spare doors.
- **The dark field** (`build/dark-field.json`, `sketches/dark-field-plan-1.png`): a base-game shrine for 2 to 4 guilds,
  45 by 45. The brazier is in the middle, each corner has a start with a lamp lit from the start, and wreck heaps break
  sight lines. All four quarters are the same ground turned a quarter. There are 40 wisp spots, nightshade loops, and
  cold posts as scenery. No water.

`python3 build/hub.py` writes both boards and both pictures, and checks that every spot can be reached.

**Approved:** Ladi, 4 Dec 9:02 PM PT, "Looks good", on the hub plan with the lounge (hub-plan-5, and plan-6 with her chair for visit 3) and the dark field plan.

**Lounge moved upstairs:** Ladi, 4 Dec 9:03 PM PT, chose "Upstairs, its own floor". The ground floor is now hub-plan-7 (a stair along the front room's west wall, foot by the street door), and the lounge is its own board, build/upstairs.json, drawn in sketches/hub-upstairs-plan-1.png (two couches by a stove, a table with ten chairs, 16 seats, north window, two lamps). Going up the stair cuts to that board. The side-room version is kept as build/hub-sideroom.py and hub-plan-6. Approved: Ladi, 4 Dec 9:06 PM PT, "Looks good", on hub-plan-7 and hub-upstairs-plan-1.

**Solenne, working version (story thread, 4 Dec):** she is at the street window on the first night only, then leaves; her spot stays empty on visits 2 and 3, and the visit-3 chair is gone. On the last night she comes in by the east leaf of the street door against the crowd coming down the stair, and stands just inside (solenneBack); Rook waits by the stove (rookStove). Drawn in sketches/hub-plan-8.png. The upstairs plan is unchanged.

## Dressed in 3D (5 Dec, draft)

A drop-in replacement for the build's src/client/hub-dress.ts, written against its f94afa3: code/hub-dress.ts. It
places everything from the board's letters, so the moved table (hub-plan-9) follows the rows. The room has old boards,
plaster walls, his counter with a ledger, a cash box and a lamp, shelves either side of the back window, the column in
the glass, the stove with its pipe, kettle and wood (lit after the first night), the trestle table (cups after the
first night), the bench, the stair with its rail and a cloth across its head (shut), and two wall lamps. The yard has
the empty cart, crates, the jobs board with notices under a little roof, the shut gate, the spare doors, the lamp and
barrels. The houses round it stay low south of the street. Stills: still-refs/hub-dressed-visit1-1.png,
hub-dressed-visit2-1.png, hub-dressed-last-night-1.png.
