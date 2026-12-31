// Arc 1 Part 3: the beacon, the one required town quest (the gameplay thread's brief, gameplay/part3/beacon-build-brief.md,
// 30 Dec). A rough on one plain board, stand-in looks, no final lines.
//
// One board, two parts. The unlit road runs east from the city's edge: six dead lamp posts 14 tiles apart, the dark between
// them cold, with nightshades and sleeping lights lying off the road in wreckage, two to a stretch. A light banked into a post
// lights it for good. The road runs into the gathering: the beacon on its iron post, its fire's glow, three full ones asleep at
// its foot, four hungry ones walking a ring two tiles inside the glow's edge, and eight sleeping lights out in the wreckage.
//
// [L] Ladi's own: beacons are great lights kept away from people so offspring gather at them; an offspring sees a bright light
// from far off; warmth in the dark is 6 s, the hint at 75%; and (31 Dec, from the road) no offspring takes his light or
// catches him without a warning the player can see. The rest is the gameplay thread's draft [D] or the build's.

type XY = readonly [number, number];

export const BEACON = {
  shrine: "beacon",
  title: "The beacon",
  /** The board: the road (x 0 to 89) and the gathering (x 90 to 150, its post at the middle). */
  w: 151,
  h: 61,
  /** Where he starts: the city's edge, the west end of the road. */
  start: [2, 30] as XY,
  /** The road's band (y), its middle line, and where the gathering begins (x). */
  road: { y0: 15, y1: 45, mid: 30, x1: 89 },
  /** The beacon's iron post. */
  post: [120, 30] as XY,
  /** The six dead lamp posts by the road, 14 tiles apart [D], and the glow of a lit one (tiles). Within `bank` of one, a loose light lights it. */
  posts: [[9, 28], [23, 28], [37, 28], [51, 28], [65, 28], [79, 28]] as XY[],
  postGlow: 3,
  bank: 1.5,
  /** The shard (the road's): his light round him open (`pool`), and the beam he faces with (`reach` tiles, `cone` degrees each side). */
  shard: { pool: 2, reach: 7, cone: 28 },
  /** A loose light's own glow, and how far his staff reaches. */
  glow: 2,
  pullReach: 6,
  /**
   * A push: the light flies straight on from him through it, `speed` tiles a tick, up to `far` tiles (the build's; the engine's
   * push stops after two ticks). He pushes from within `reach`. Aimed within `aim` degrees of the beacon, it flies to the beacon (as
   * the engine's push home). Aimed off it, it goes `slant` tiles and stops: a bait sent in at a slant, a few tiles to one side
   * of the line and inside where they notice it (the gameplay thread, 31 Dec: one spot, two lights).
   */
  push: { reach: 3, speed: 1.5, far: 32, aim: 25, slant: 5 },
  /**
   * The fire [D]. Its glow's radius: it starts `start`, and each light banked raises it `feed` tiles, up to `most`. It does not
   * burn down (the gameplay thread, 31 Dec: the one required quest must not get harder the longer he takes), so it never goes
   * out and the full ones never wake. Named levels by the glow: `low` under `steady`, `steady` from 13 (three feeds), `high`
   * from 17 (five). `flare`: s the flare draws every hungry one in to the post.
   */
  fire: { start: 7, feed: 2, most: 19, steady: 13, high: 17, flare: 10 },
  /**
   * The hungry ones [D, E]: four, 5 across, walking a ring `inside` tiles inside the glow's edge at `pace` tiles a tick (each meal
   * `faster` more, and no pace past `cap` against Rook's 1 [L, 31 Dec 1:53 AM: "Same rules, small step, limited"; was 0.1, no cap]). `see`: the open shard's beam on one from this far turns it on him. `smell`: a lit loose light this near draws
   * the nearest one. `fast`: hunting him. `body`: within this of its middle he is in its path (knocked down). Its eye is the
   * road's (run 4's), the warning before a hunting one has him.
   */
  hungry: { count: 4, size: 5, inside: 2, pace: 0.45, faster: 0.05, cap: 0.95, see: 20, smell: 6, fast: 0.8, body: 2.8, eat: 0.8, eye: { ticks: 3, cone: 35, aim: 15, range: 1.5, slack: 4.5, track: 8, hold: 5 } },
  /** The full ones: three asleep at the post's foot. They sense nothing while it burns [D]. */
  full: [[123, 28], [123, 32], [117, 33]] as XY[],
  /** The cold [L]: alone in the dark his warmth goes in `alone` s, faster for each nightshade on him; lit, back in `warm` s. The hint at `hint`. */
  cold: { alone: 6, perShade: 6, warm: 3, hint: 0.75 },
  hint: "The dark is draining your warmth. Stand in light or show the shard to warm up.",
  /** The road's nightshades, as the road's. */
  shades: { count: 5, near: 7, far: 13, jump: [1, 2] as const, hold: [1, 3] as const, hold1: 1.05, again: 4, free: 1.3, back: 4 },
  /** Lost: this long black, then again from the edge (tiles out past the glow) with the fire as it was at the last feed. */
  lost: { sec: 2, edge: 3 },
  /** The end: back at the city's edge (x at most `home`) with the fire steady or better, and this beat after. */
  home: 3,
  endBeat: 2,
};

/**
 * The road's sleeping lights, rebuilt round the lantern rule (Ladi, 31 Dec: "The beacon road ... get[s] rebuilt round woken lights")
 * [B]: one by the city's edge for the first post; then in each dark gap between posts, one north of the road a short beam from the
 * lit post behind (the stepping stone, pulled onto the road's middle in the gap), and one south of the road a short beam from
 * where that stone lies (pulled on to the next post and banked); and one north past the last post (the stone toward the
 * gathering). Each lies within his beam's reach of lit ground, so the lantern is open only a moment to wake it.
 */
export const ROAD_LIGHTS: XY[] = [
  [5, 21],
  ...[0, 1, 2, 3, 4].flatMap((k) => [[9 + 14 * k + 5, 22], [9 + 14 * k + 9, 35]] as XY[]),
  [84, 22],
];

/** The wreckage on the road: a hulk in each light's lee, on the far side from the road, never on the road's middle (y 26 to 34). */
const ROAD_WRECK: [number, number, number, number][] = ROAD_LIGHTS.map(([x, y]) => (y < 30 ? [x - 2, y - 3, x + 1, y - 2] : [x - 1, y + 2, x + 2, y + 3]) as [number, number, number, number]);

/**
 * The gathering's sleeping lights, thirteen with the mouth's two (the gameplay thread, 31 Dec: high stays optional but within reach). The
 * first (the plant, [S]) lies on the road's line in front of the ring, at the inner end of a channel of wreckage, so the only line
 * to wake it runs on past it into the ring. Seven lie 22 to 27 out, and three more 29 to 30 out.
 */
export const PLANT: XY = [107, 30];
/**
 * Two asleep together where he comes in, on a line to the post, just outside the drawn line (where they notice a light) as it is
 * when he first comes: the lesson's pair, to bait with the first and push the second (the gameplay thread, 31 Dec; was one, on
 * the road's line at the mouth). Off the road's line, so the plant's channel stays as it is.
 */
export const MOUTH: XY[] = [[108, 26], [107, 28]];
export const GATHER_LIGHTS: XY[] = [PLANT, ...MOUTH, ...[[60, 24], [105, 26], [150, 22], [200, 25], [240, 27], [295, 23], [330, 26], [30, 30], [120, 29], [285, 29]].map(([deg, r]) => {
  const a = (deg! * Math.PI) / 180;
  return [Math.round(BEACON.post[0] + Math.cos(a) * r!), Math.round(BEACON.post[1] + Math.sin(a) * r!)] as XY;
})];

/** The city's outer lamps, small far off past the road's west end, and the ranking house's glow just inside them [L, 30 Dec]. */
/** The city's last lamp, at the road's west end: he starts in its light. */
export const CITY_EDGE = { x: 0, y: 30, r: 4.5 };
export const CITY_LAMPS: { x: number; y: number; r: number }[] = [{ x: 0, y: 18, r: 0.7 }, { x: 0, y: 24, r: 0.7 }, { x: 0, y: 36, r: 0.7 }, { x: 0, y: 42, r: 0.7 }, { x: 1, y: 30, r: 1.4 }];

export const inGathering = (p: { x: number; y: number }) => p.x > BEACON.road.x1;

export function beaconRows(): string[] {
  const { w: W, h: H } = BEACON;
  const g: string[][] = Array.from({ length: H }, () => Array.from({ length: W }, () => " "));
  const put = (x: number, y: number, c: string) => x >= 0 && x < W && y >= 0 && y < H && (g[y]![x] = c);
  const box = (x0: number, y0: number, x1: number, y1: number, c: string) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(x, y, c);
  };
  const R = BEACON.road;
  // The road's ground, its edges ragged by a tile.
  for (let x = 0; x <= R.x1; x++) box(x, R.y0 + ((x * 7) % 3 === 0 ? 1 : 0), x, R.y1 - ((x * 5) % 4 === 0 ? 1 : 0), ".");
  for (const b of ROAD_WRECK) box(...b, "#");
  for (const [x, y] of BEACON.posts) put(x, y, "#");
  // The gathering: open ground all round the post, its corners cut.
  for (let y = 0; y < H; y++) for (let x = R.x1 + 1; x < W; x++) if (Math.hypot(x - BEACON.post[0], y - BEACON.post[1]) <= 33) put(x, y, ".");
  // Wreckage out past the ground the ring covers at its widest (the glow at most, less `inside`, and their bodies' reach), each
  // light's lee, and the plant's channel (y 28 and 32, x 100 to 103, open at both ends).
  box(100, 28, 103, 28, "#");
  box(100, 32, 103, 32, "#");
  GATHER_LIGHTS.slice(1 + MOUTH.length).forEach(([x, y]) => {
    const dx = Math.sign(x - BEACON.post[0]), dy = Math.sign(y - BEACON.post[1]);
    // A hulk on the far side of each light from the post, 3 long, across the line out.
    if (Math.abs(x - BEACON.post[0]) >= Math.abs(y - BEACON.post[1])) box(x + dx * 2, y - 1, x + dx * 2, y + 1, "#");
    else box(x - 1, y + dy * 2, x + 1, y + dy * 2, "#");
  });
  // Two more hulks out on the east side (the west's were taken out: a light pulled in from there caught on them).
  for (const b of [[134, 8, 136, 9], [139, 47, 140, 49], [145, 30, 146, 32]] as [number, number, number, number][]) box(...b, "#");
  put(BEACON.post[0], BEACON.post[1], "#");
  return g.map((r) => r.join(""));
}

export const BEACON_ROWS = beaconRows();
