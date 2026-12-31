// Arc 1 Part 3, the night's second fight: the street outside the ranking house (the gameplay thread's brief,
// gameplay/part3/streets-night-build-brief.md, its shape from the 2 Dec plan). A rough on a plain board, stand-in looks.
//
// Every number here is a dial and the brief's draft [D] or the build's, unless it says Ladi's [L] or the story thread's [S].

type XY = [number, number];

export const STREET_NIGHT = {
  shrine: "street-night",
  title: "The street outside the house at night (rough)",
  /** The board: 50 by 24. The house's south wall and its cellar door along the north; the street runs west. */
  w: 50,
  h: 24,
  house: { y1: 3, x0: 8 },
  /** The cellar door he came out of, in the house's south wall, and where he starts below it. */
  cellar: [38, 3] as XY,
  start: [38, 5] as XY,
  /** The dark doorway on the south side that holds his people (the recess, and where they stand in it). */
  doorway: { x: 30, y: 21, w: 4 },
  /**
   * The ward on its post, and its reach on the ground: a cone `reach` tiles long, `half` degrees each side of `dir` (degrees, 0
   * east, 90 south). It stands so its cone lies across the straight way from the doorway to her side street, down to the fronts [D,
   * 31 Dec; moved 4 tiles east so her place B, beside his people's lane, is out of it],
   * so he brings the offspring round it by the north, between the post and the house. His open lantern in the cone flares it, and
   * a flare sends the guards to take one person still in the doorway, once each `flareGap` s [B: the brief leaves what a flare
   * costs open].
   */
  ward: { at: [24, 7] as XY, dir: 90, half: 25, reach: 14, flareGap: 5 },
  /**
   * The offspring [D]: it walks the street between `range` x, from one point to the next. Within `see` of the doorway it sees
   * the people there [L: one off the lens is faint, seen only from close by], and turns and holds its gaze `turn` ticks before it
   * comes for them at its hunting pace; the one its eye falls on stops where they stand, as the house taught them [the gameplay
   * thread, the story thread's pass, 31 Dec]. It is lost when it comes within `reach` of them (its edge), before it touches them. His open lantern within `lure` turns it on him, with the road's eye. Shut while it hunts, it stands `lose` ticks.
   * Let go by Solenne, it walks back up the street toward the doorway, where it was heading, along his people's lane, at `back`
   * [D, 31 Dec; the pace its hunt's, mine], and sees anyone still in the open within `see`.
   */
  offspring: {
    start: [45, 7] as XY,
    size: 5,
    pace: 0.3,
    hunt: 0.55,
    back: 0.55,
    range: [6, 46] as [number, number],
    see: 6,
    lure: 7,
    lose: 3,
    turn: 4,
    reach: 1.2,
    eye: { ticks: 3, cone: 35, aim: 15, range: 1.5, slack: 4.5, track: 8, hold: 5 },
    /**
     * A lit loose light is food [L, 31 Dec 1:53 AM: "a loose lit light is always food"; the canon's order, his open lantern, then the
     * nearest lit loose light, then people]. It goes for one it can see within `see` tiles (the hall's: every light in the hall, 22 by
     * 14, so its diagonal), at `pace`, and eats it `eat` s, as in the hall. The testing panel's "food" turns it off to compare.
     */
    food: { see: 26, pace: 0.55, eat: 10.5, reach: 0.6 },
    /** Each light eaten adds this to every pace, and no pace goes past `mealCap` against Rook's 1 [L, 31 Dec: "small step, limited"]. */
    perMeal: 0.05,
    mealCap: 0.95,
  },
  /**
   * Solenne [S: all but spent]. She offers, he takes it [L, 31 Dec: "4 is fine", my list's "she offers, he takes it"]: she has
   * two places of her own, `places`, out of the ward's cone and none near his doorway [S], and he picks one by where he brings
   * the offspring. A, the side street's mouth: the long way round the ward. B, beside his people's lane near its middle: a short
   * lure, and when she lets go it is beside the stragglers [the gameplay thread's draft, 31 Dec; C dropped the same day, 7 tiles
   * from A and no different]. She comes in from the lift's side as the fight opens, at `walk` tiles a
   * tick, walks her side once and stands `pause` s at each place in `tour` order, then waits at the last [S]. She moves between her
   * places only once the offspring, hunting him, has committed to one: it is within `commit` tiles of it (its edge) and heading for
   * it, within `heading` degrees; never at his approach [S]. `commit` gets her there before it is within her reach. Each time it comes within `reach` of her (its edge) while she stands at a place, she holds its eye
   * `hold` s [D, 22 s from 31 Dec], and then turns her light down at once; another hold needs it `rearm` tiles farther off first.
   * No count is shown and none is spent [S]. Her light shows a crack while she waits, so when he shuts his lantern while it hunts
   * him within `turnOn` tiles of her (its edge), it turns on hers and walks to her [S; the distance mine].
   */
  solenne: {
    from: [0, 12] as XY,
    after: 0,
    walk: 1,
    places: [[9, 21], [19, 16]] as XY[],
    names: ["A", "B"],
    tour: [0, 1],
    pause: 1.5,
    commit: 12,
    heading: 30,
    turnOn: 10,
    reach: 5,
    hold: 22,
    rearm: 2,
  },
  /** The side street's mouth on the south side, where she stands (open in the fronts, x0..x1). */
  sideStreet: { x0: 8, x1: 10 },
  /**
   * His people leave the doorway one every `gap` ticks while she holds it, and walk at `walk` tiles a tick straight to `to`, an
   * alley in the house's wall on the north side, behind it [D, 31 Dec]. It is 22 tiles from the doorway's mouth as they walk it, so
   * the first is across about 14 s into the hold, and the 4th with 3 s of the hold to spare [D, 31 Dec: "the 4th across with 3
   * seconds to spare"; 3 ticks apart left 2.2 s].
   */
  people: { gap: 2.2, walk: 1, most: 8, to: [17, 3] as XY },
  /** The places beside the house that take people in before it starts [S], and how many each takes [D]. */
  takeIn: { hunters: 2, edge: 2 },
  /**
   * The doorway's nightshades [D, 2 Dec]: one comes about every `every` ticks and presses a person. Pressed `press` ticks, the
   * person shines: the nightshade is gone, the ward sees them, and guards with hand lamps take them. A lit loose light within
   * `clear` of one clears it. More than `taken` taken, and it starts again. The first comes `first` s in [D, 31 Dec: so the lure
   * can be under way before anyone is pressed].
   */
  shades: { first: 20, every: 15, press: 12, clear: 1.5, taken: 3 },
  /** His lantern, and the lights asleep in the gutters (`wake` from them). His staff reaches `pullReach`. */
  lantern: { pool: 2, wake: 2.5 },
  pullReach: 6,
  lightGlow: 2,
  /** Lost: this long black, then again from the start. The end: this beat. */
  lost: 2,
  endBeat: 2,
  /**
   * After [Bible line; Ladi's card of 31 Dec, "Shuts his lantern, one finger"]: shown marked as a draft. His lantern is shut when
   * this ends, so the crossing's first opening is the player's own.
   */
  after: ["I came back for my light. You were next to it.", "She shuts his lantern with one finger and leaves it on his hip."],
};

const S = STREET_NIGHT;

/** The gutters' sleeping lights, along both edges of the street. */
export const STREET_LIGHTS: XY[] = [[6, 5], [14, 19], [22, 5], [36, 19], [34, 5], [42, 19], [45, 6], [10, 19]];

export function streetNightRows(): string[] {
  const g: string[][] = Array.from({ length: S.h }, () => Array.from({ length: S.w }, () => "."));
  const put = (x: number, y: number, c: string) => x >= 0 && x < S.w && y >= 0 && y < S.h && (g[y]![x] = c);
  for (let x = 0; x < S.w; x++) put(x, 0, "#"), put(x, S.h - 1, "#"), put(x, S.h - 2, "#");
  // The house's south wall along the north side, with the cellar door in it.
  for (let x = S.house.x0; x < S.w; x++) for (let y = 1; y <= S.house.y1; y++) put(x, y, "#");
  put(S.cellar[0], S.cellar[1], ".");
  // The fronts on the south side, and the dark doorway in them (its recess open).
  for (let x = 0; x < S.w; x++) put(x, S.h - 3, "#");
  for (let x = S.doorway.x; x < S.doorway.x + S.doorway.w; x++) put(x, S.h - 3, "."), put(x, S.h - 2, ".");
  // The side street's mouth, where Solenne stands.
  for (let x = S.sideStreet.x0; x <= S.sideStreet.x1; x++) put(x, S.h - 3, "."), put(x, S.h - 2, ".");
  // The alley in the house's wall his people go to.
  for (let y = 1; y <= S.house.y1; y++) put(S.people.to[0], y, ".");
  // The ward's post.
  put(S.ward.at[0], S.ward.at[1], "#");
  // The east end closed by the house's corner.
  for (let y = 1; y < S.h - 3; y++) put(S.w - 1, y, "#");
  return g.map((r) => r.join(""));
}

export const STREET_NIGHT_ROWS = streetNightRows();

/** In the ward's cone on the ground. */
export function inWard(p: { x: number; y: number }): boolean {
  const [wx, wy] = S.ward.at, dx = p.x - wx, dy = p.y - wy, d = Math.hypot(dx, dy);
  if (d > S.ward.reach) return false;
  if (d < 0.5) return true;
  const a = (Math.atan2(dy, dx) * 180) / Math.PI;
  const off = Math.abs(((a - S.ward.dir + 540) % 360) - 180);
  return off <= S.ward.half;
}

/** What the first fight and the day hand it (the testing panel sets it in the rough). */
export interface StreetDay {
  /** People he brought out of the hall (up to 8). */
  brought: number;
  /** The two places beside the house that take people in before it starts. */
  hunters: boolean;
  edge: boolean;
}
export const STREET_DAY: StreetDay = { brought: 8, hunters: false, edge: false };
export const inDoorway = (d: StreetDay) => Math.max(0, d.brought - (d.hunters ? S.takeIn.hunters : 0) - (d.edge ? S.takeIn.edge : 0));
