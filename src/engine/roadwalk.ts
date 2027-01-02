// Arc 1 Part 2, the open walk from the yard to run 5 (server/roadwalk.ts plays it). A rough first version on a plain
// board, for Ladi to play the feel: the brief is the "First play brief: the open walk from the yard to run 5" in the
// open-walks doc (28 Dec, checked by the story thread). Every number here is a starting dial, the build's, not ruled.
//
// Board tiles: x east, y south. The yard's fire is the board's middle (the game's own bank); the road runs north from
// the yard's gate to run 5's cold fire. Everything south of the yard is open sky.

export const ROADWALK = {
  shrine: "roadwalk",
  title: "The road out",
  /** His shard: shut, a little light leaks through his fingers; open, his pool (run 5's), which keeps the nightshades off and wakes lights. */
  shard: { shut: 1, open: 4, start: 0 },
  /** A woken light: its glow, the nightshades stop at it; once he is this many tiles past it along the road (north), it goes back to sleep where it lies. */
  glow: 2,
  sleepBehind: 12,
  /**
   * The dark as a wall (he can't step onto ground no world light reaches; past the walk's bounds, his open shard is no ground):
   * OFF. Ladi, 28 Dec: not a sustainable rule; he walks on unlit ground everywhere, and the walk's edges are physical (the
   * board's own edge, the hulks and rubble).
   */
  darkBlocks: false,
  /** His pull (run 5's reach). Ordinary lights: they pull with the shard shut too (Ladi, 5 Dec). */
  pullReach: 6,
  /**
   * Solenne's and the boy's own light (Ladi, 31 Dec: "Solenne and Fen should emit their own light in the walk"; "They can warm
   * Rook ... You can make their light a 3 tile radius each"): a pool round each, and within it his warmth comes back. Ladi, 1 Jan:
   * Solenne's reaches 4 tiles from her and Fen's 2 from him ("how far it reaches from them, radius essentially"), and "standing
   * next to them should ward off any nightshades": their light is light to the nightshades as his own is.
   */
  theirLight: { solenne: 4, fen: 2 },
  /**
   * What he makes out in the dark (Ladi, 31 Dec: "give a 10 tile radius where he can see every wisp in that radius or you can do
   * a 10 tile box. Show the range with the regular affordance box", and "Same with any drops"): every light, asleep or not, and
   * every drop within `see` tiles of him as a box (as the staff's reach is measured), shard open or shut. The box is drawn round
   * him on the walk. Lights of the egg, once seen, stay.
   */
  see: 10,
  /** The yard's fire: its lit circle (tiles round the board's middle). */
  fire: 10,
  /** The view: this many tiles across its short side, the eye on him. */
  viewSpan: 22,
  /** The dark's sky (StoryView.dusk). */
  sky: 0.16,
  /**
   * Solenne and the boy. They walk dark (gloved, no lantern), at `pace` tiles a tick, the boy `fenBack` tiles behind her.
   * At each site she stops for the boy for between `patience[0]` and `patience[1]` ticks (20 to 40 s), her back to them, and
   * then walks on, whether or not Rook is with them: the hidden timer. If he is off the road when she moves, her "..." once.
   * The walk opens with the two already at their first wait, the old camp, out of the yard offspring's sight, and they walk on
   * after `first` s (Ladi, 31 Dec: "Spawn them at their starting spot at the start of the walk", they were seen walking out of the
   * gate in front of it; then "Let them wait there longer. They start walking earlier if Rook arrives there earlier. They can wait
   * there for 30 seconds."). Once he is within `joined` tiles of her there, they walk on after `go` s.
   */
  her: { pace: 0.55, fenBack: 1.6, patience: [33, 67] as const, offRoad: 2.5, first: 30, joined: 6, go: 1.5 },
  /** Run 1's nightshades and his three warmth marks (the border run's numbers). */
  shades: { count: 6, near: 7, far: 13, jump: [1, 2] as const, hold: [1, 3] as const, hold1: 1.05, again: 4, free: 1.3, back: 4 },
  warmth: 3,
  /**
   * The dark is cold (Ladi, 28 Dec; it replaces the dark as a wall). Off lit ground his warmth (0 to 1) drains: from full to none
   * in `alone` s by the cold alone (6 s, Ladi's ruling of 30 Dec; it was 12), and each nightshade on him drains it as well, at full in `perShade` s. On lit ground (the yard's
   * fire, a woken light, set down or still being pulled) it comes back, empty to full in `warm` s (3 s, the gameplay thread's draft
   * of 30 Dec, not ruled; it was 5). A warmth meter shows while it isn't full.
   * Switchable defaults, not yet ruled: `shardWarms`, his open shard's own light warms him (it still fills her meter);
   * `atZero`, what none brings: "rescue" (below; Ladi leaning to it, 28 Dec, not yet ruled over the restart), "catch" (black, and
   * he starts again at the edge of the last site, as a nightshade catch), or "none" (nothing; the meter sits empty).
   */
  cold: { alone: 6, perShade: 6, warm: 3, shardWarms: true, atZero: "rescue" as "rescue" | "catch" | "none" },
  /**
   * The rescue at no warmth, the whole scene every time (Ladi, 28 Dec: whoever plays a second time may be someone else). He goes
   * down on one knee, fist shut, still trying to rise (never out, never carried), and the view narrows (the frost at none). She
   * comes out of the dark `from` tiles up the road at `pace` tiles a beat, stops `front` tiles before him, and says her line; he
   * is up after `hold` s, black after `up`, and `black` s later the walk is over: run 5 opens as built ("You walk with us, you
   * light the fires."). They are not shown walking on (Ladi, 31 Dec: "After the fail scene just skip to run 5. Don't show them
   * walking out of the map"). He says nothing, and no "...". The rest of the walk is skipped; what he found stays found.
   * After her line she is already walking away up the road before he is on his feet, and doesn't look back. Her line is Ladi's
   * The film (Ladi, 28 Dec: "worth having a film scene"): `film` is its id in engine/film.ts. While it plays the room holds, and
   * when the page says it's over the walk is over; if it can't be shown, the in-engine scene above plays.
   * `film: null` plays the in-engine scene always. To swap in a new cut, replace public/film/rescue.mp4 and its FILMS entry.
   */
  rescue: { down: 1.2, from: 6, pace: 0.6, front: 1.4, hold: 3, up: 1.4, black: 1.8, line: "Get up, Salvage.", film: "rescue" as "rescue" | null },
  /** The dark has him: this long black, then he starts again at the edge of the last site. */
  closeSec: 2.2,
  /** The road's end: within `meet` tiles of the cold fire she turns to him; `beat` ticks later, run 5. */
  meet: 4,
  beat: 4,
  /**
   * The offspring in the yard (run 6's size and speeds). Shut, it cannot see him: it goes for the nearest woken light in the yard,
   * and crouches over it; with none, the fire's rim. Open within `see` tiles, it turns on him; within its edge and `reach`, it has him.
   * He can't walk through its body. Its eye (`eye`, run 4's numbers, Ladi 31 Dec: "should never allowed to instantly consume
   * your shard without warning"): near him it stands and turns (`ticks`), then holds its gaze (`hold`); only the held gaze,
   * him in its cone, takes the shard's light. The full meter's offspring look the same way. `reach` is left for the old catch.
   */
  it: { size: 5, slow: 0.55, fast: 0.9, see: 12, reach: 0.8, body: 2.2, turn: 0.6, eye: { ticks: 3, cone: 35, aim: 15, range: 1.5, slack: 4.5, track: 8, hold: 5 } },
  /**
   * The shard's price on the road (Ladi, 28 Dec 3:43 PM): an attention meter, on screen, fills while it is open (`fill` s from
   * empty to full) and drains while it is shut (`drain` s; 0, it never drains). Ladi, 31 Dec: "the attention meter can double
   * whatever it was before and not go down", "it should fill at 50% the current speed": 30 s, never drains (were 15 and 30). Past `warn` of the way (about 10 s open) she warns him, once a walk;
   * full, she says they have drawn too much and walks on, which ends that site's wait early, and it stays full from then on
   * (Ladi, 28 Dec: it doesn't refill). It goes when the offspring is drawn (the easter egg, not built yet).
   */
  attention: { fill: 30, drain: 0, warn: 1 / 3 },
  /**
   * Her two lines for it: the story thread's drafts (28 Dec), not yet judged by Ladi, so shown as drafts and unvoiced. She doesn't
   * turn for the first; at the second she walks at once, and the boy goes with her.
   */
  attentionLines: { warn: "Keep that open and the two at the yard will come for it.", full: "One of them has turned. We're leaving." },
  /**
   * The full meter (Ladi, 30 Dec): it brings offspring out of the dark, `first` at once and one more for every `every` s the shard
   * stays open after, up to `most`. They walk in from `enter` tiles off, out of every light (never seen to appear), and one more
   * than `far` tiles from him, out of the light, is taken off and another walks in nearer (as the nightshades). Shard open within
   * `see`, they turn on him (`fast`); shut, they hunt the lights he has woken, nearest first, and eat each in `eat` s (his lit path
   * eaten, Ladi: "adds to the horror"); with none left they come on (`slow`) and within `nose` the covered shard is the brightest
   * thing they can find (Ladi, 29 Dec 11:25 PM). One that reaches him (its edge and `reach`) drinks the shard's light: `sap`.
   * Their size, speeds, turn and body are the yard's (`it`). `enter` is past the view's corner (22 tiles across its short side, a
   * phone held either way), so further than `unseen` tiles off they close at the `fast` pace, where he can't see them do it.
   * The gameplay thread's readings, not yet ruled, each a switch: `sapCatch`, the yard's offspring saps the shard too, in place of
   * the black and the restart; sapped, they leave (and none comes again); `hideFull`, the meter goes once it is full (Ladi, 29 Dec:
   * the bar goes once the offspring it warned of are out); `ear`, her "too much" line is said once he is within this many tiles of
   * her, and that ends the stretch: run 5 opens (`hold` s after it). `on: false` puts back the old full (she says it and walks on).
   * `meals`: Ladi's small step (31 Dec 1:53 AM, "Same rules, small step, limited", for every offspring): each light one eats adds
   * `per` to its paces, never past `cap`. On (the gameplay thread, 31 Dec: nothing a moving player notices changes); `on: false` puts it back.
   */
  herd: { on: true, first: 1, every: 3, most: 5, enter: [22, 26] as const, far: 30, unseen: 14, eat: 2, nose: 6, sapCatch: true, hideFull: true, ear: 6, hold: 3, meals: { on: true, per: 0.05, cap: 0.95 } },
  /**
   * The sapped shard: empty for the rest of the stretch (run 5's room gives it back, nothing said). `hint`: Ladi's words (30 Dec),
   * both sentences everywhere. `button`: the story thread's draft for the greyed button, not yet judged.
   */
  sap: { hint: "The offspring drank the shard's light. Get to another light source quickly.", button: "The shard is empty." },
  /**
   * A hint the first time his warmth falls to `at` on the road (the gameplay thread's draft, 30 Dec, not ruled; words for Ladi):
   * once a play, never once the shard is sapped. The verb matches the button ("Show shard").
   */
  coldHint: { on: true, at: 0.75, text: "The dark is draining your warmth. Stand in light or show the shard to warm up." },
  /**
   * The trail of the one who fell before him (the gameplay thread's storyboard, 30 Dec; TRAIL has the places). Ruled (Ladi, 30 Dec):
   * the milestone wreck is version B, a find shows only while lit ground reaches it, he keeps what he found even if the rescue
   * follows, and her leaving costs nothing. The build's: `fragments` (Lode Fragments in each pile: Ladi ruled there are some, not
   * how many), `reach` (he takes a pickup standing this many tiles from it, as the border road's coin), `shades` (the bedrolls'
   * own three nightshades, Ladi's ruling of 30 Dec: they never leave the bedrolls, light on one fades it out over `fade` s and it
   * can't touch him meanwhile, and it is back once the light there has been gone `back` s; the scream has no sound yet),
   * `clear` (the road's own nightshades never appear or come within this many tiles of the bedrolls' middle, TRAIL_CLEAR_AT, and
   * any inside drift out, so the three there read as unlike the rest; the gameplay thread's draft of 30 Dec, 0 turns it off).
   * No words yet: Rook's thoughts wait for Ladi.
   */
  trail: { on: true, fragments: 3, reach: 1, shades: true, fade: 2, back: 3, clear: 7 },
  /**
   * The easter egg (EGG has its ground). Off until Ladi has played it (`?p2=egg.on:1` turns it on). Ruled (Ladi, 28 and 29 Dec):
   * he holds the open shard to a stone for about `chargeSec` s and it takes the stone's charge, `uses` pulls (a strike spends one
   * too, slice 3); nobody sees it or remarks on it, and no meter shows. A frosted wisp never sleeps, and frost freezes the still
   * water under it as it comes, Rime (boots grip it, wisps skate on it). An ember-charged pull burns the hedge it reaches to ash,
   * for good (the gameplay thread, 30 Dec; cut hedges still grow back elsewhere). Her meter stops once he is over the water into
   * the camp, with no more warnings there, and goes when the old brazier is lit; an ember wisp into its rim (`rim` tiles from
   * its middle) lights it. The build's: `reach` (tiles from the stone, as the king steps), `light` (the lit brazier's pool, wide enough to light the round's spots),
   * `ring` (a held charge shows as a frost or fire ring on the shard button, with no count; for Ladi to judge), `showFill` (the effect while a stone
   * fills the shard: a ring round him, flecks, the button filling. Off here: "it shouldn't show an effect until it charges it", and
   * kept "for stones later in the game", Ladi, 2 Jan; `?p2=egg.showFill:1` shows it),
   * `letGo` (s: hold the shard's button or its key this long and the charge goes, whatever uses were left; Ladi, 2 Jan. The time is the build's).
   * Hidden until found (Ladi, 30 Dec): each of its lights appears once it is within his sight (`see`, Ladi 31 Dec), shard open or
   * not, and the ruins' glow once its clearing is; from the road and the wide ground they are out of it.
   * The round (Ladi: "a 1 to 2 minute round"; he must beat the hard bot's score with the hedges gone): `roundSec` long, every
   * light he banks comes back on a free spot (EGG.spots), and he passes with more than `bar`, the hard bot's own score on this
   * brazier with all five hedges burnt (tests/roadwalk.test.ts measures it). The build's drafts: `fire` (what the fire holds when
   * the fight starts, whatever he scored, the gameplay thread's draft), and `relight` (fail and the fire sinks; he may light it
   * again for another round).
   */
  egg: {
    on: true, chargeSec: 5, reach: 1, uses: 5, rim: 2.3, light: 6, ring: true, showFill: false, letGo: 0.8, letGoHint: "Hold the shard button to clear its charge.", roundSec: 90, bar: 19, fire: 6, relight: true,
    /**
     * The fight (server/roadwalk-fight.ts). Ladi's (29 Dec): `bars` 8 and 6; `sizes` 2.2x and 1.6x (the walk's offspring, 5
     * tiles, is the 1.6x); `trickBars` 3; `root` 4 s; `freeze` 1.5 s; `drink` 2 s a light. Run 4's eye (`eye`, its numbers). The
     * build's: `delay` (s after the round before they come), `speed` (tiles a tick), `turn` (degrees a tick), `reach` (eats a
     * light this far past its edge), `fireReach` (at the fire, past its edge), `short` (tiles: a covered shard it sees this
     * close), `trick` (s after a frosted meal a fire strike still counts as at once; Ladi's word was "immediately"). A strike's
     * reach and its back are run 4's (OFFSPRING.wound.near past its edge, OFFSPRING.wound.behind), so one rule holds.
     */
    /**
     * After the win (the storyboard, Ladi 28 Dec): the crew's lamp hand crawls out from under the overturned cart once the second
     * is dead (`after` s), and says her four lines, unvoiced until Ladi has picked her takes; Rook's "..." after the first. Then
     * she goes along his frosted trail, saying the last as she walks. The carved stone lies where she waved (EGG.prize): picked
     * up, it earns the lamp hand's skin for multiplayer (client/skins.ts), and his unvoiced thought ends that stretch. The build's:
     * `gap` (s between her lines, past each line's own reading time), `kneel` (s on her knees as she comes out).
     */
    hand: {
      after: 2.5,
      kneel: 1.2,
      gap: 0.8,
      lines: ["You lit that? On purpose? You nearly got me killed, sky man!", "Oh, good, the path's lit now, I can find my way back.", "You can have that thing over there, whatever it is.", "Two of them. Nobody said anything about two. I only fill the lamps."],
      thought: "I'd better head back...",
    },
    /** `meals`: Ladi's small step for every offspring (31 Dec): each light it eats off the ground adds `per` to its pace, never past `cap` (drinks at the fire don't count). On; `on: false` puts it back. */
    fight: { delay: 2, bars: [8, 6], sizes: [6.9, 5], trickBars: 3, root: 4, freeze: 1.5, drink: 2, speed: 0.45, meals: { on: true, per: 0.05, cap: 0.95 }, turn: 30, reach: 0.8, fireReach: 1.8, short: 6, trick: 1.5, eye: { ticks: 3, cone: 35, aim: 15, range: 1.5, slack: 4.5, track: 8, hold: 5 } },
  },
};

/**
 * The board was widened by `E` tiles a side for the easter egg (the yard's fire must stay the board's middle), so every place on
 * the walk itself is its first drawing's column plus `E`. The egg lies far out east (EGG_X), with the board's edge well past it.
 */
const E = 70;
/** The road's middle column and its half-width. */
export const ROAD_X = 20 + E;
const W = 41 + 2 * E, H = 141;
/** The yard: its walls (inclusive), the gate in the north wall, and the board's middle (the fire). */
export const YARD = { x0: 8 + E, x1: 32 + E, y0: 61, y1: 79, gate: [19 + E, 21 + E] as const };
export const MID = { x: 20 + E, y: 70 };

/** Spots on the road (board tiles). `stop`: where she stands at a site; `edge`: where he starts again after a loss there. */
export const SITES = [
  // The gate: she and the boy walk on past it without waiting (Ladi, 30 Dec: they stood too close to the offspring), so they
  // first wait at the camp, out of its sight and the yard fire's light. It stays a site for the yard's restart edge.
  { id: "gate", name: "The yard's gate", stop: [20 + E, 58] as const, edge: [20 + E, 64] as const, pass: true },
  { id: "camp", name: "A camp taken long ago", stop: [20 + E, 48] as const, edge: [20 + E, 51] as const },
  { id: "milestone", name: "The milestone", stop: [20 + E, 33] as const, edge: [20 + E, 36] as const },
  { id: "door", name: "The wreck with the broken door", stop: [20 + E, 18] as const, edge: [20 + E, 21] as const },
];
/**
 * The walk's bounds: the yard, the causeway (`ROAD_HALF` either side of the road's middle) and the sites' own ground. Out past
 * them his open shard's light doesn't count as ground, only lights in the world do (the hard edges, Ladi 28 Dec).
 */
export const ROAD_HALF = 4;
export const BOUNDS: readonly { x0: number; x1: number; y0: number; y1: number }[] = [
  { x0: 8 + E, x1: 32 + E, y0: 61, y1: 79 },
  { x0: 24 + E, x1: 34 + E, y0: 42, y1: 53 },
  // The milestone wreck (MILESTONE), with its far side.
  { x0: 2 + E, x1: 16 + E, y0: 22, y1: 37 },
  { x0: 26 + E, x1: 32 + E, y0: 15, y1: 21 },
];
export function inBounds(p: { x: number; y: number }): boolean {
  if (Math.abs(p.x - ROAD_X) <= ROAD_HALF && p.y < 61) return true;
  return BOUNDS.some((b) => p.x >= b.x0 && p.x <= b.x1 && p.y >= b.y0 && p.y <= b.y1);
}

/** Run 5's cold fire, at the road's end, and where she waits by it. */
export const COLD = { at: [20 + E, 6] as const, her: [23 + E, 8] as const };
/** Her way, stop to stop. */
export const HER_WAY: readonly (readonly [number, number])[] = [...SITES.map((s) => s.stop), COLD.her];

/** The light by the gate, inside the yard, and where the offspring crouches over it. */
export const GATE_LIGHT = [20 + E, 63] as const;
export const IT_START = [20 + E, 65] as const;
/** Where he starts: the film leaves him on the yard's ground, south of the fire. */
export const ROOK_START = [17 + E, 75] as const;

/**
 * Pale lights asleep off the road (board tiles). Three in the old camp, three in the wreck by the milestone, one behind the broken
 * door, and a few in the wrecks between, so the player can widen the dark as he likes. The gate's light is awake from the start.
 */
export const SLEEPERS: readonly (readonly [number, number])[] = [
  // The old camp, east of the road.
  [27 + E, 46], [31 + E, 50], [30 + E, 44],
  // The wreck by the milestone, west.
  [10 + E, 31], [9 + E, 35], [12 + E, 36],
  // Behind the broken door, east.
  [30 + E, 18],
  // Between.
  [14 + E, 55], [26 + E, 40], [18 + E, 25], [26 + E, 27], [14 + E, 11], [27 + E, 10], [12 + E, 45],
  // The wide ground east (EAST).
  [38 + E, 12], [46 + E, 20], [53 + E, 24], [41 + E, 33], [48 + E, 37], [54 + E, 45], [42 + E, 48], [47 + E, 57],
  // The north-east corner, and two bridging the old field to the new (every hop 10 tiles or less).
  [50 + E, 5], [35 + E, 30], [36 + E, 46],
  // The first, just north of the gate (Ladi, 31 Dec: "You can put a sleeping light a little bit north of the gate"): seen from the
  // gate, so waking it with the shard and taking it along is the first thing he learns out here.
  [20 + E, 56],
];
/**
 * The wreck field widened east (Ladi, 30 Dec: "stretch the walk out horizontally more? Add about 20 tiles width and put more
 * lode fragments to fill the empty space"; the gameplay thread's tiles). Ground from x0 to its rough east edge (`edge`, by rows),
 * hulks of three, as the others. Board tiles.
 */
export const EAST = {
  x0: 36 + E,
  y0: 2,
  y1: 60,
  /** The east edge, ragged: the last ground column for each band of rows (others: `x1`). */
  x1: 55 + E,
  edge: [[6, 9, 54 + E], [18, 21, 53 + E], [29, 33, 54 + E], [38, 41, 53 + E], [56, 60, 54 + E]] as [number, number, number][],
  hulks: [
    [40 + E, 8, 42 + E, 9], [48 + E, 15, 50 + E, 17], [38 + E, 27, 40 + E, 28], [50 + E, 31, 52 + E, 33], [43 + E, 40, 45 + E, 41],
    [49 + E, 50, 51 + E, 52], [39 + E, 56, 41 + E, 57],
  ] as [number, number, number, number][],
};

/**
 * More fallen houses, along the street and out on the field, so the walk is as built up as Fen's (Ladi, 31 Dec: "we can try blocking
 * ground a bit ... as long as you can still reach areas 10 tiles around you with at most 5 extra tiles to traverse", then "5 tile
 * rule just a guideline"). [x0, y0, x1, y1], inclusive; some take in a hulk that stood there. Off the street, the ways to the sites,
 * the lights, the finds and the open ground before the gate. tests/roadwalk-ground.test.ts measures the detours.
 */
export const HOUSES: readonly (readonly [number, number, number, number])[] = (
  [
    // West of the street, north to south.
    [13, 2, 16, 4], [7, 7, 12, 10], [12, 13, 17, 18], [14, 40, 17, 45], [14, 48, 17, 52],
    // East of it.
    [23, 10, 25, 12], [23, 24, 24, 27], [23, 30, 26, 32], [23, 35, 27, 38], [29, 6, 33, 9],
    // The wide ground east.
    [37, 6, 42, 9], [38, 15, 43, 18], [38, 25, 43, 28], [42, 35, 45, 39], [50, 37, 53, 40], [46, 47, 51, 50],
  ] as const
).map(([x0, y0, x1, y1]) => [x0 + E, y0, x1 + E, y1] as const);

/** The plain board: ' ' open sky, '.' ground, '#' solid (walls, hulks, the fire ring, the milestone, the cold fire), 'B' the yard's fire, '1' his start. */
export function roadwalkRows(): string[] {
  const g: string[][] = Array.from({ length: H }, () => Array.from({ length: W }, () => " "));
  const put = (x: number, y: number, c: string) => x >= 0 && x < W && y >= 0 && y < H && (g[y]![x] = c);
  const fill = (x0: number, y0: number, x1: number, y1: number, c: string) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(x, y, c);
  };
  // The walk itself is drawn in its first columns, `E` west of where it now lies; the egg is drawn where it lies (EGG).
  const set = (x: number, y: number, c: string) => put(x + E, y, c);
  const box = (x0: number, y0: number, x1: number, y1: number, c: string) => fill(x0 + E, y0, x1 + E, y1, c);
  // The wreck field the causeway crosses: ground from the yard's gate to past the cold fire, the board's margins open sky.
  box(5, 2, 35, YARD.y0 - 1, ".");
  // Hulks off the road, both sides (2 to 3 tiles each), never on the causeway (x 18 to 22).
  const hulks: [number, number, number, number][] = [
    [7, 56, 9, 58], [28, 55, 30, 56], [24, 58, 25, 59], [11, 50, 13, 51], [6, 42, 8, 44], [15, 44, 16, 45],
    [24, 36, 26, 37], [29, 33, 31, 35], [24, 30, 25, 31], [8, 22, 10, 24], [14, 18, 16, 19], [6, 14, 8, 15],
    [24, 11, 25, 12], [30, 8, 32, 9], [10, 7, 12, 8], [15, 3, 16, 4], [31, 40, 33, 41], [6, 27, 7, 28],
  ];
  for (const h of hulks) box(...h, "#");
  // The wide ground east (EAST), its edge ragged, its own hulks.
  for (let y = EAST.y0; y <= EAST.y1; y++) fill(EAST.x0, y, EAST.edge.find(([a, b]) => y >= a && y <= b)?.[2] ?? EAST.x1, y, ".");
  for (const [x0, y0, x1, y1] of EAST.hulks) fill(x0, y0, x1, y1, "#");
  for (const [x0, y0, x1, y1] of HOUSES) fill(x0, y0, x1, y1, "#");
  // On past the wide ground east, the waste that runs out to the egg (EGG_WASTE), its edges ragged.
  for (const [y, x0, x1] of EGG_WASTE) fill(x0, y, x1, y, ".");
  // Site 1, the camp taken long ago (east): a pocket walled by wreck, open to the road at y 47 to 49; its fire ring inside.
  box(24, 42, 34, 42, "#");
  box(24, 53, 34, 53, "#");
  box(34, 42, 34, 53, "#");
  box(24, 42, 24, 46, "#");
  box(24, 50, 24, 53, "#");
  box(28, 47, 30, 49, "#");
  set(29, 48, ".");
  // Site 2, the milestone by the road (west), and a wreck behind it with lights in it, open at y 33.
  set(17, 33, "#");
  box(6, 29, 15, 29, "#");
  box(6, 37, 15, 37, "#");
  box(6, 29, 6, 37, "#");
  box(15, 29, 15, 32, "#");
  box(15, 34, 15, 37, "#");
  // Over it, the milestone wreck of version B (MILESTONE): its walls and floor; maps.ts lays the hulk's own tiles.
  MILESTONE.rows.forEach((r, y) => [...r].forEach((c, x) => put(MILESTONE.at[0] + x, MILESTONE.at[1] + y, c === "#" ? "#" : ".")));
  // Site 3, one wreck with a broken door (east): a walled box, its only way in the gap at (26, 18).
  box(26, 15, 32, 21, "#");
  box(27, 16, 31, 20, ".");
  set(26, 18, ".");
  // Run 5's cold fire at the road's end.
  box(19, 5, 21, 7, "#");
  // The yard: walls, the gate in the north wall, the gap in the west wall where the lantern went, the fire in the middle.
  fill(YARD.x0, YARD.y0, YARD.x1, YARD.y1, "#");
  fill(YARD.x0 + 1, YARD.y0 + 1, YARD.x1 - 1, YARD.y1 - 1, ".");
  fill(YARD.gate[0], YARD.y0, YARD.gate[1], YARD.y0, ".");
  fill(YARD.x0, 71, YARD.x0, 72, ".");
  fill(YARD.x0 - 2, 71, YARD.x0 - 1, 72, ".");
  // The dark open cage (west), the stake on the apron (east), the crew's carts (south).
  box(11, 64, 13, 64, "#");
  box(11, 64, 11, 66, "#");
  box(13, 64, 13, 66, "#");
  set(27, 66, "#");
  box(11, 76, 12, 76, "#");
  box(27, 76, 28, 76, "#");
  fill(MID.x - 1, MID.y - 1, MID.x + 1, MID.y + 1, "B");
  put(ROOK_START[0], ROOK_START[1], "1");
  eggRows(put, fill);
  return g.map((r) => r.join(""));
}


/**
 * The easter egg (the gameplay thread's storyboard, Ladi's rulings of 28 and 29 Dec; slice 1: the ground and
 * the charges). A lit clearing of ruins on the walk's own ground, six stones in it, each a different shape; the frost stone is
 * not the centre one. West of it a flooded gap of still water, rubble in it and a wisp on each rock; across it, out of reach of
 * the road's light and hers, a camp taken long ago: the old brazier in four arches and four hedges, a fifth hedge penning a
 * second frost stone in the camp's bottom-left corner, an overturned cart, and a pool with a ledge, a wisp stranded on it and the fire stone by it.
 * Board tiles. The hedges are not drawn in the board's rows (the room sets them, and they burn).
 */
const EGG_DRAWN = {
  /**
   * The ruins' clearing, and its light on the middle stone (a world light: lit ground, so it warms him). It takes in all six stones
   * (Ladi, 31 Dec; it was 3.5). Ladi, 2 Jan: "expand the radius of the stone to 5 tiles instead of 4": its pool is drawn half a
   * tile inside this (as every light that stays put), so it was seen reaching 4.5; now 5.5, drawn reaching 5. Then: "It might
   * need to be 6 tiles then ... so you can stand on the tile opposite of the frost stone and not feel like the nightshade can get
   * you there". At 6 the nightshades crowd its edge a tile from him there, so the build's pick is 7 (they wait about 2 off): 7.5,
   * drawn reaching 7. 6.5 is Ladi's 6.
   */
  ruins: { x0: 26, x1: 34, y0: 38, y1: 47 },
  ruinLight: { x: 30, y: 42, r: 7.5 },
  /** The six stones; `frost` is which of them is the frost stone (not the centre one, index 2). */
  stones: [[27, 39], [33, 39], [30, 42], [27, 45], [33, 45], [30, 47]] as readonly (readonly [number, number])[],
  frost: 4,
  /**
   * The flooded gap: still water, its rocks (each with a wisp), and rubble in it so no straight shot crosses. Ladi, 2 Jan:
   * "nightshades shouldn't follow you to the water": they keep `shadeBank` tiles back from it and out of the camp past it.
   */
  water: { x0: 13, x1: 25, y0: 38, y1: 47 },
  shadeBank: 2,
  rocks: [[22, 41], [19, 44], [16, 40]] as readonly (readonly [number, number])[],
  rubble: [[23, 43], [23, 44], [19, 41], [18, 41], [15, 44], [15, 45], [20, 38], [14, 38]] as readonly (readonly [number, number])[],
  /** The camp: its ground (walled by open sky), the wisp at its bank (the fourth lane), the pool, its ledge, the wisp stranded there, the fire stone. */
  camp: { x0: 1, x1: 12, y0: 36, y1: 58 },
  bankWisp: [11, 42] as const,
  pool: { x0: 2, x1: 7, y0: 36, y1: 40 },
  ledge: [[4, 38], [5, 38]] as readonly (readonly [number, number])[],
  stranded: [4, 38] as const,
  fireStone: [5, 37] as const,
  /** The old brazier (its middle; its ring the 3 by 3 round it), the four arches, the four hedges between them, the frost pen's hedge and its stone, the cart. */
  brazier: [7, 48] as const,
  arches: [[3, 44], [11, 44], [3, 52], [11, 52]] as readonly (readonly [number, number])[],
  hedges: [
    [[4, 44], [5, 44], [6, 44], [7, 44], [8, 44], [9, 44], [10, 44]],
    [[4, 52], [5, 52], [6, 52], [7, 52], [8, 52], [9, 52], [10, 52]],
    [[3, 45], [3, 46], [3, 47], [3, 48], [3, 49], [3, 50], [3, 51]],
    [[11, 45], [11, 46], [11, 47], [11, 48], [11, 49], [11, 50], [11, 51]],
    // The frost pen (Ladi, 30 Dec): the stone in the camp's bottom-left corner, the camp's two edges closing two sides and
    // three hedge tiles the rest, one hedge (one pushed ember opens it).
    [[2, 58], [1, 57], [2, 57]],
  ] as readonly (readonly (readonly [number, number])[])[],
  penStone: [1, 58] as const,
  /** Where the lamp hand comes out (by the cart) and where the carved stone lies, and the way she leaves (over his ice lanes, to the road). */
  handAt: [9, 56] as const,
  prize: [5, 53] as const,
  handWay: [[12, 46], [23, 41], [40, 41]] as readonly (readonly [number, number])[],
  cart: [[10, 57], [11, 57]] as readonly (readonly [number, number])[],
  /** Loose wisps in the camp, awake (the round's, slice 2). */
  loose: [[2, 43], [12, 47], [4, 50], [10, 46], [2, 55], [10, 54]] as readonly (readonly [number, number])[],
  /** The round's spots: a light he banks comes back on a free one of these (the loose lights' own, and more round the camp). */
  spots: [[2, 43], [12, 47], [4, 50], [10, 46], [2, 55], [10, 54], [2, 49], [12, 51], [7, 42], [7, 56], [12, 42], [4, 54]] as readonly (readonly [number, number])[],
};

/**
 * Where the egg lies (Ladi, 30 Dec: "the easter egg is the most visible thing on the map… Move it to the right side of the map very
 * far off the path", and not so close to the map's side). Its first drawing (EGG_DRAWN, the egg west of the walk at the board's own
 * edge) is mirrored east: a column `x` of that drawing lies at `EGG_X - x`, so the ruins still face the walk, the water lies past
 * them and the camp past that. The ruins' near side is 42 tiles east of the road; the board's edge is 15 tiles past the camp.
 */
export const EGG_X = 96 + E;
/** A tile of the egg's first drawing, where it lies now. */
export const eggAt = (x: number, y: number): [number, number] => [EGG_X - x, y];
function mirror<T>(v: T): T {
  if (Array.isArray(v)) return (v.length === 2 && typeof v[0] === "number" ? eggAt(v[0], v[1] as number) : v.map(mirror)) as T;
  if (v && typeof v === "object") {
    const o = v as Record<string, number>;
    if ("x0" in o) return { ...o, x0: EGG_X - o.x1!, x1: EGG_X - o.x0! } as T;
    if ("r" in o) return { ...o, x: EGG_X - o.x! } as T;
  }
  return v;
}
export const EGG: typeof EGG_DRAWN = {
  ...(Object.fromEntries(Object.entries(EGG_DRAWN).map(([k, v]) => [k, mirror(v)])) as typeof EGG_DRAWN),
  // She leaves over his ice lanes and the ruins onto the waste, and is gone there.
  handWay: [eggAt(12, 46), eggAt(23, 41), [EGG_X - 40, 41]],
};
/** The waste between the wide ground east and the egg's ruins: rows of [y, first column, last column], ragged. */
const EGG_WASTE: readonly (readonly [number, number, number])[] = Array.from({ length: 29 }, (_, i) => {
  const y = 33 + i, wob = [0, 1, 1, 2, 1, 0, -1, 0, 1, 2, 2, 1, 0, 0, -1, -1, 0, 1, 1, 0, 2, 1, 0, -1, 0, 1, 0, -1, 0][i]!;
  return [y, 50 + E + Math.max(0, wob), EGG_X - 35 + (y >= 38 && y <= 47 ? 0 : -2 - wob)] as const;
});

/**
 * The milestone wreck, version B, "three lights and three jobs" (the gameplay thread's storyboard, frame B; Ladi's pick, 30 Dec).
 * Its rows sit with their north-west corner at `at`, over the old wreck by the milestone and the ground north of it, the board
 * widened west for its far side. The gameplay thread's changes after the first tests (30 Dec): the far-side ground runs two tiles
 * further north (to y 26), and the wall west of the ladder's foot is open, so a light pulls straight from the foot to the back stair. '#' wall, '.' floor, 'd' the door (floor); the hulk: 'h' its upper level (high ground), 'K' the
 * keepsake's tile on the top deck (high ground), 'l' the ladder and the back stair (stairs), 'v' the drop between the ledge and
 * the top deck (a rift: he can't cross it, lights and sight do), 'n' the hatch on the back walk (moss on the upper level that he
 * walks through and that holds a light back, and never tears away). The board's rows draw it as ground and walls; maps.ts lays
 * the hulk's tiles over them (MILESTONE_TILES).
 */
export const MILESTONE = {
  at: [2 + E, 22] as const,
  rows: [
    "###############",
    "#hhKhh#.......#",
    "#h#vvv#.......#",
    "#h#vvv#.......#",
    ".h#vvv#.......#",
    ".h#vvv#.......#",
    ".h#hhh#.......#",
    ".h##l##.......#",
    ".h##l##.......#",
    ".n##l##.......#",
    ".h##l##.......#",
    ".h##l##.......#",
    ".h##l##.......#",
    ".l............d",
    "..............#",
    "###############",
  ],
};
/** The wreck's own tiles, by kind (board tiles). */
export const MILESTONE_TILES = (() => {
  const out = { high: [] as [number, number][], stair: [] as [number, number][], drop: [] as [number, number][], hatch: [] as [number, number][], keepsake: [0, 0] as [number, number] };
  MILESTONE.rows.forEach((r, y) =>
    [...r].forEach((c, x) => {
      const p: [number, number] = [MILESTONE.at[0] + x, MILESTONE.at[1] + y];
      if (c === "h" || c === "K") out.high.push(p);
      if (c === "K") out.keepsake = p;
      if (c === "l") out.stair.push(p);
      if (c === "v") out.drop.push(p);
      if (c === "n") out.hatch.push(p);
    }),
  );
  return out;
})();

/** A find on the trail: a pickup he takes (kept on the device), or a sight, counted once lit. `thought` names a slot for Rook's words (none yet). */
export interface TrailFind {
  id: string;
  kind: "fragments" | "ribbon" | "glass" | "keepsake" | "lamp" | "bedroll" | "scratches" | "hook";
  at: readonly [number, number];
  /** Where he stands to take it, if not by the find itself (the ribbon is caught on a hulk). */
  take?: readonly [number, number];
  sight?: true;
  thought?: string;
}
/**
 * The trail's finds (the gameplay thread's storyboard and its tiles, 30 Dec; the story thread's notes on how each looks). Looks
 * are stand-ins (client/roadwalk-trail.ts).
 */
export const TRAIL: readonly TrailFind[] = [
  // Lode Fragments: in the lee of the first hulk west of the road, far east between the second and third waits, the far north-west.
  { id: "lode-1", kind: "fragments", at: [7 + E, 54] },
  { id: "lode-2", kind: "fragments", at: [33 + E, 24] },
  { id: "lode-3", kind: "fragments", at: [6 + E, 16] },
  // And four out on the wide ground east (EAST; Ladi: up to five more), each hidden from the road by a hulk.
  { id: "lode-4", kind: "fragments", at: [51 + E, 13] },
  { id: "lode-5", kind: "fragments", at: [54 + E, 32] },
  { id: "lode-6", kind: "fragments", at: [44 + E, 42] },
  { id: "lode-7", kind: "fragments", at: [53 + E, 53] },
  // The luck ribbon from the Willing Girl's statue, caught on a hulk: the first Thing for Lumi.
  { id: "ribbon", kind: "ribbon", at: [12 + E, 50], take: [12 + E, 49] },
  // The old camp (her first wait): a lamp trimmed the islands' way in the corner, a glass piece by the cold fire ring.
  { id: "camp-lamp", kind: "lamp", at: [31 + E, 43], sight: true },
  { id: "glass-camp", kind: "glass", at: [31 + E, 48] },
  // The three bedrolls behind a hulk at the board's east edge.
  { id: "bedroll-1", kind: "bedroll", at: [33 + E, 33], sight: true },
  { id: "bedroll-2", kind: "bedroll", at: [34 + E, 34], sight: true },
  { id: "bedroll-3", kind: "bedroll", at: [33 + E, 35], sight: true },
  // The milestone wreck (her second wait): the lamplighter's trimming tool, in its wrap, at the top. Two thoughts here, later.
  { id: "keepsake", kind: "keepsake", at: MILESTONE_TILES.keepsake, thought: "keepsake" },
  // The broken door (her third wait): the room left in order, sixty-one nights scratched on the east wall, the empty hook by the door, a glass piece.
  { id: "door-scratches", kind: "scratches", at: [31 + E, 18], sight: true },
  { id: "door-hook", kind: "hook", at: [27 + E, 17], sight: true },
  { id: "glass-door", kind: "glass", at: [28 + E, 20] },
];
/** The bedrolls' nightshades: where they start (R.trail.shades). */
export const TRAIL_SHADES: readonly (readonly [number, number])[] = [[35 + E, 33], [32 + E, 36], [35 + E, 36]];
/** The bedrolls' middle: the road's own nightshades keep R.trail.clear tiles from it. */
export const TRAIL_CLEAR_AT = [33 + E, 34] as const;
/** Where a thought could fire on the trail with no find of its own: the foot of the wreck's ladder (a slot, no words yet). */
export const TRAIL_SPOTS: readonly { id: string; at: readonly [number, number] }[] = [{ id: "ladder-foot", at: [MILESTONE.at[0] + 4, MILESTONE.at[1] + 13] }];

/** The egg's ground in the board's rows. */
function eggRows(put: (x: number, y: number, c: string) => void, fill: (x0: number, y0: number, x1: number, y1: number, c: string) => void) {
  const G = EGG, at = (p: readonly [number, number], c: string) => put(p[0], p[1], c);
  fill(G.ruins.x0, G.ruins.y0, G.ruins.x1, G.ruins.y1, ".");
  G.stones.forEach((p) => at(p, "#"));
  fill(G.water.x0, G.water.y0, G.water.x1, G.water.y1, "~");
  G.rocks.forEach((p) => at(p, "."));
  G.rubble.forEach((p) => at(p, "o"));
  fill(G.camp.x0, G.camp.y0, G.camp.x1, G.camp.y1, ".");
  fill(G.pool.x0, G.pool.y0, G.pool.x1, G.pool.y1, "~");
  G.ledge.forEach((p) => at(p, "."));
  at(G.fireStone, "#");
  fill(G.brazier[0] - 1, G.brazier[1] - 1, G.brazier[0] + 1, G.brazier[1] + 1, "#");
  G.arches.forEach((p) => at(p, "#"));
  at(G.penStone, "#");
  G.cart.forEach((p) => at(p, "#"));
}

export const ROADWALK_ROWS = roadwalkRows();

/** Which site he has reached: the last whose stop he has come level with (the road runs north, so a smaller y is further on). */
export function siteReached(y: number): number {
  let k = 0;
  SITES.forEach((s, i) => {
    if (y <= s.stop[1] + 2) k = i;
  });
  return k;
}
