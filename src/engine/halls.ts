// Arc 1 Part 3, the town: the growing halls (the gameplay thread's brief, gameplay/part3/growing-halls-build-brief.md, as changed
// on 31 Dec before building). A rough on a plain board, stand-in looks, no lines. Optional, and it makes the night easier [L, 30 Dec].
//
// It rehearses shutters and beams, which the house is made of [D]. One sealed hull, lit only by its rationed lamp at the middle.
// Ribs cross it, and each rib has more openings than panels: a panel slides, so opening one way through a rib shuts another. The
// lamp's light goes out all ways through whatever is open, as in the house, in straight lines along the openings' rows, and stops at
// a shut one or at the hull. A bed grows only while the light lies on it. No single setting of the hull lights all eight beds, so
// during the ration he crosses the hull and slides panels to bring the light to the rest. No cold: the hull is shut.
//
// No hint or line says "walk" or "run" [L]. Lines are the story thread's, so none are written here.
//
// Every number here is a dial and the brief's draft [D] or the build's [B], unless it says Ladi's [L] or the story thread's [S].

type XY = readonly [number, number];

export type RibId = "W2" | "W1" | "E1" | "E2";

export const HALLS = {
  shrine: "growing-halls",
  title: "The growing halls (rough)",
  /** One sealed hull, about 40 by 24 [D]. */
  w: 40,
  h: 24,
  /** The rationed lamp, at the middle [D]; the tender stands by it. He starts beside it. */
  lamp: [20, 12] as XY,
  tender: [20, 14] as XY,
  start: [21, 14] as XY,
  /**
   * The ribs [B]: their columns, their openings' rows, and the rows open at the start (the rest have a panel across them). The inner
   * two (W1, E1) have four openings and one panel; the outer two (W2, E2) three openings and two panels, so one is open at a time.
   * The lamp's bay is between W1 and E1; the near bays between the inner and outer ribs; the far bays outside the outer ribs.
   */
  ribs: {
    W2: { x: 5, rows: [21, 3, 15], open: [15] },
    W1: { x: 14, rows: [21, 3, 15, 9], open: [21, 3, 15] },
    E1: { x: 26, rows: [3, 21, 9, 15], open: [3, 21, 9] },
    E2: { x: 35, rows: [3, 21, 9], open: [9] },
  } as Record<RibId, { x: number; rows: number[]; open: number[] }>,
  /**
   * The eight beds [B]: one in each near bay in line with a far bed (two pairs a single line can light at once), and three in each
   * far bay, one to each of the outer rib's openings. `grow`: seconds of light each needs [D, 31 Dec: "about 12"; 14, B, so the best
   * order leaves 10 to 20 s of the ration].
   */
  beds: [
    [30, 3], [37, 3], [37, 21], [37, 9],
    [10, 21], [2, 21], [2, 3], [2, 15],
  ] as XY[],
  grow: 14,
  /** One ration [D: "about 90 seconds"]. A second, the tender's own household's, when he asks; theirs is the window that stays dark [S]. */
  ration: 90,
  /** Where the tender's window is drawn: on the hull's south side, below the lamp [B]. */
  window: [20, 23] as XY,
  /** The hull's two end rows are open through every rib, a walkway along each end [B]: he crosses there whatever is set. */
  walkways: [1, 22],
  /** How dark the unlit floor is drawn (0 to 1), and the lamp's bay with the lamp out. */
  dark: 0.62,
  /** Shown a beat, then done. */
  endBeat: 3,
};

const A = HALLS;

/** The plain board: '.' floor, '#' solid (the hull, the ribs, the lamp). Openings are floor; the room shuts them (wall) as it sets panels. */
export function hallsRows(): string[] {
  const g: string[][] = Array.from({ length: A.h }, () => Array.from({ length: A.w }, () => "."));
  const put = (x: number, y: number, c: string) => x >= 0 && x < A.w && y >= 0 && y < A.h && (g[y]![x] = c);
  for (let x = 0; x < A.w; x++) put(x, 0, "#"), put(x, A.h - 1, "#");
  for (let y = 0; y < A.h; y++) put(0, y, "#"), put(A.w - 1, y, "#");
  for (const r of Object.values(A.ribs)) for (let y = 1; y < A.h - 1; y++) if (!r.rows.includes(y) && !A.walkways.includes(y)) put(r.x, y, "#");
  put(A.lamp[0], A.lamp[1], "#");
  return g.map((r) => r.join(""));
}

export const HALLS_ROWS = hallsRows();

/** Which side and bay a tile is in: the lamp's bay, a near bay or a far bay (west or east). */
export function bayOf(x: number): { side: "W" | "E" | null; far: boolean } {
  const R = A.ribs;
  if (x > R.W1.x && x < R.E1.x) return { side: null, far: false };
  if (x < R.W2.x) return { side: "W", far: true };
  if (x < R.W1.x) return { side: "W", far: false };
  if (x > R.E2.x) return { side: "E", far: true };
  return { side: "E", far: false };
}

/**
 * The lit tiles for a setting (which rows of each rib are open), the lamp burning: all of the lamp's bay, and from each open
 * opening of an inner rib its row out through the near bay, on through the outer rib if that rib is open on the same row, to the
 * hull. Returns a test for a tile.
 */
export function litBy(open: Record<RibId, number[]>): (x: number, y: number) => boolean {
  const R = A.ribs;
  return (x, y) => {
    if (x <= 0 || y <= 0 || x >= A.w - 1 || y >= A.h - 1) return false;
    const b = bayOf(x);
    if (!b.side) return true;
    const inner = b.side === "W" ? "W1" : "E1", outer = b.side === "W" ? "W2" : "E2";
    if (x === R[inner].x || x === R[outer].x) return open[x === R[inner].x ? inner : outer].includes(y) && (x === R[inner].x || open[inner].includes(y));
    if (!open[inner].includes(y)) return false;
    return !b.far || open[outer].includes(y);
  };
}
