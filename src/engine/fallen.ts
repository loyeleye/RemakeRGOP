// Arc 1 Part 3, the town: the fallen (the gameplay thread's brief, gameplay/part3/the-fallen-build-brief.md). A rough on a plain
// board, stand-in looks, no lines. Optional, and it makes the night easier [L, 30 Dec]. One of the three places kept dark [L].
//
// The inside of a wreck standing on its end: five decks, one above another, joined by ladders and one open hoist shaft that runs the
// whole height. A board can't stack them, so they are laid out one above the other on the page, the foot at the bottom (south) and
// the top deck at the top (north); a ladder takes him from one deck's tile to the next deck's, and a light in the shaft rises from
// one deck's shaft tile to the next deck's.
//
// Each deck: the ladder from below comes up on its near side; a partition crosses it with a grate in it (the deck's door), which only
// opens with light on it [L, 30 Dec]; beyond it, the shaft, the hatch lever and the ladder on up. Dark and cold, and no nightshades [S].
// The fallen live at the foot in the light of their own fire. At the top, the deck open to the sky, the rail and the lamp never lit.
//
// No hint or line says "walk" or "run" [L]. Nothing here is called a wall on screen [L]. Lines are the story thread's.
//
// Every number here is a dial and the brief's draft [D] or the build's [B], unless it says Ladi's [L] or the story thread's [S].

type XY = readonly [number, number];

export interface DeckDef {
  /** Where the ladder from the deck below comes up (local tile), or null at the foot. */
  up: XY | null;
  /** The deck's own sleeping light: hard to bring to the door; the way back if the sent light is lost [D]. */
  own: XY;
  /** Extra solid tiles (local), and the gap (tiles he can't cross; a light floats over). */
  solid?: XY[];
  gap?: XY[];
  /** The hatch across the shaft in this deck's ceiling: shut at the start, or stuck open (deck 3) [D]. The top deck has none. */
  hatch: "shut" | "stuck" | null;
  /** What this deck adds, for the panel and the report. */
  adds: string;
}

export const FALLEN = {
  shrine: "the-fallen",
  title: "The fallen (rough)",
  /** Each deck about 20 by 12 [D]: tiles 1 to 20 across, 0 to 11 down, with a solid row between decks. */
  deckW: 20,
  deckH: 12,
  decks: 5,
  /** The partition and its grate (the deck's door): column 11, the grate rows 4 to 6. Shut it is a grate: sight and the staff go through, no one walks and no light passes [B]. */
  partX: 11,
  grate: [4, 5, 6],
  /** The hoist shaft: column 14, rows 4 to 6, on every deck. A light pushed into it rises; nobody can step in it [B]. */
  shaft: [14, [4, 5, 6]] as [number, number[]],
  /** The hatch lever beside the shaft (local); it works only with light on it [L, 30 Dec]. */
  lever: [13, 3] as XY,
  /** The ladder on up, beside the push spot (local). */
  ladder: [12, 7] as XY,
  /**
   * The five decks, the foot first [D]. Deck 3's hatch is stuck open, so a light sent from deck 2 goes on past it to deck 4; deck 4's
   * door is past a gap from where the ladder comes up; deck 5's ladder comes up in the dark far from the shaft.
   */
  deckDefs: [
    { up: null, own: [6, 3], hatch: "shut", adds: "The foot: the fallen's fire. Their own light, the grate, the shaft." },
    { up: [9, 5], own: [2, 10], hatch: "shut", adds: "One deck up: the same, in the dark." },
    { up: [9, 5], own: [7, 7], hatch: "stuck", solid: [[7, 8], [7, 9], [7, 10], [6, 8], [5, 8]], adds: "Its hatch is stuck open: a light sent from below goes on past." },
    { up: [7, 5], own: [4, 4], hatch: "shut", gap: gapTiles(), adds: "The door is past a gap from where the ladder comes up." },
    { up: [4, 10], own: [2, 8], hatch: null, adds: "The ladder comes up in the dark, far from the shaft. The top is past its door." },
  ] as DeckDef[],
  /** The fallen's fire at the foot (local) and how far it lights and warms [D]. */
  fire: { at: [7, 7] as XY, r: 6 },
  /** The foot: where he starts, and where the fallen sit. */
  start: [4, 9] as XY,
  fallen: [[5, 6], [9, 9], [8, 4]] as XY[],
  /** The top: the rail each of the fallen tied a thing to, and the lamp that is never lit [S]. */
  rail: [[19, 1], [19, 2], [19, 3], [19, 8], [19, 9], [19, 10]] as XY[],
  lamp: [16, 9] as XY,
  /** Warmth: 6 s out of light [L], the hint at 75% [L]; lit, back in 2 s [B]. */
  warmth: { alone: 6, hint: 0.75, back: 2 },
  /** A lit light's warmth and its light on a grate or a lever (tiles) [B]. */
  glow: 3,
  doorLit: 2.2,
  leverLit: 3,
  /** His lantern wakes a sleeping light this near; it doesn't warm him or open anything [B]. */
  wake: 2.5,
  /** The staff: pull reach and push reach (tiles), and a pushed light's flight (tiles a tick) [E, as the house's]. */
  pullReach: 10,
  pushReach: 3,
  flight: 2,
  /** A ladder takes this long, in the dark [B]. */
  climb: 1.2,
  /** Out of warmth: shown a beat, then back on the last deck whose door he opened [D]. */
  backBeat: 1.5,
  endBeat: 3,
};

/** Deck 4's gap: two columns from the top to near the bottom, the way round by its south end [B]. */
function gapTiles(): XY[] {
  const out: [number, number][] = [];
  for (let y = 0; y <= 9; y++) out.push([8, y], [9, y]);
  return out;
}

const F = FALLEN;
export const FALLEN_W = F.deckW + 2;
export const FALLEN_H = F.decks * (F.deckH + 1) + 1;

/** The board row of a deck's local row 0 (deck 1, the foot, is lowest). */
export const deckY0 = (deck: number) => 1 + (F.decks - deck) * (F.deckH + 1);
/** A deck's local tile on the board. */
export const onBoard = (deck: number, l: XY): [number, number] => [l[0], deckY0(deck) + l[1]];
/** Which deck a board tile is on (1 to 5), or 0 on a solid row. */
export function deckOf(y: number) {
  for (let d = 1; d <= F.decks; d++) if (y >= deckY0(d) && y < deckY0(d) + F.deckH) return d;
  return 0;
}
/** Is a tile past its deck's grate (the shaft's side)? */
export const pastGrate = (x: number) => x > F.partX;

/** The plain board: '#' solid, '.' floor, 'v' the shaft and the gap (no one steps there, a light floats over). The grates are set by the room. */
export function fallenRows(): string[] {
  const g: string[][] = Array.from({ length: FALLEN_H }, () => Array.from({ length: FALLEN_W }, () => "#"));
  const put = (x: number, y: number, c: string) => x >= 0 && x < FALLEN_W && y >= 0 && y < FALLEN_H && (g[y]![x] = c);
  F.deckDefs.forEach((def, i) => {
    const d = i + 1, y0 = deckY0(d);
    for (let y = 0; y < F.deckH; y++) for (let x = 1; x <= F.deckW; x++) put(x, y0 + y, ".");
    for (let y = 0; y < F.deckH; y++) if (!F.grate.includes(y)) put(F.partX, y0 + y, "#");
    for (const y of F.shaft[1]) put(F.shaft[0], y0 + y, "v");
    put(F.lever[0], y0 + F.lever[1], "#");
    for (const [x, y] of def.solid ?? []) put(x, y0 + y, "#");
    for (const [x, y] of def.gap ?? []) put(x, y0 + y, "v");
  });
  return g.map((r) => r.join(""));
}

export const FALLEN_ROWS = fallenRows();
