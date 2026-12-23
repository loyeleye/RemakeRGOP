// The new Blossom Garden (Ladi, 22 Dec): an open walled lawn with an orchard bulging out of two corners and a lily pond
// in the other two. No gimmick; the petal burst is only for show. Two guilds, the same garden turned half round.
//
//   h  clipped hedge    f  flower bed    t  blossom tree
// All three are boulders to the rules: they stop feet and wisps, and staffs reach over them. A few wisp places by the
// hedges and beds can only be pulled free from the right angle, which saves the run round to stand beside them.

export const GARDEN_PLAN: string[] = [
  "                                             ",
  "       ....                                  ",
  "     ........                                ",
  "   ............                              ",
  "  ..............                             ",
  "  ...................................        ",
  " ..........t..........................       ",
  " ......t.............fff.........~~~...      ",
  " ...........................h...~~~~~...     ",
  " ..............h................~~~~~...     ",
  "  ...t....t....h............hh..~~~~~...     ",
  "  .............h.........fff.....~~~....     ",
  "   ..............ff........f............     ",
  "     ...................................     ",
  "     ......h...................hhh......     ",
  "     ....hhh.....................h..2...     ",
  "     ........f.......BBB................     ",
  "     ...1....f.......BBB.......f....2...     ",
  "     ................BBB.......f........     ",
  "     ...1..h.....................hhh....     ",
  "     ......hhh...................h......     ",
  "     ...................................     ",
  "     ............f........ff..............   ",
  "     ....~~~.....fff.........h.............  ",
  "     ...~~~~~..hh............h....t....t...  ",
  "     ...~~~~~................h.............. ",
  "     ...~~~~~...h........................... ",
  "      ...~~~.........fff.............t...... ",
  "       ..........................t.......... ",
  "        ...................................  ",
  "                             ..............  ",
  "                              ............   ",
  "                                ........     ",
  "                                  ....       ",
  "                                             ",
];

/** The plan as the map builder reads it. */
export const GARDEN_ROWS = GARDEN_PLAN.map((r) => r.replace(/[hft]/g, "o"));

/** Ticks between petal bursts, whoever banks: 60 seconds. */
export const PETAL_BURST_EVERY = 100;
