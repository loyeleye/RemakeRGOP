// Arc 1 Part 2, run 2's two scenes on its own board (the maps thread's part2-story-spots, plan 5, "The yard", approved by
// Ladi on 1 Dec: "Let the map drive the story and the stills supplement what the map cannot tell"). Before the run he
// comes in at the north gate with the crew and is walked to his place on the cold brazier's north rim. After the
// sixteenth bank and the cheer, the offspring comes over the west wall between the carts, the crew strike its back
// and nothing happens, Outrider takes Lumi's lantern from his hip and throws it into the dark south-west corner, the
// offspring goes after it and smashes the west cart in the gap, and Solenne walks in at the gate with the boy behind
// her while the crew run east and hide behind the east carts. Every spot and path is the plan's (spots.json, board
// "5-yard-run-2-start-and-end"), in the yard's own frame: x east, y south, from the brazier. Every timing and speed
// is this thread's pick, a dial (?p2=in.<key>, ?p2=end.yard.<key>). No line but his one thought, the story
// thread's draft; the ending has none ("Wordless shouts only", part2-demo-voice-list.md, section 8).

import type { FilmId } from "./film.js";
import { OFFSPRING } from "./offspring.js";

type Spot = [number, number];

/** The walk in (RUN2.walkIn 1; dials at RUN2.in). */
export const RUN2_IN = {
  /** Where he comes in: the gateway (the plan's "in"), the crew a few steps ahead of him, Outrider nearest. */
  rook: [1, -11] as Spot,
  crew: { outrider: [0, -8] as Spot, lantern: [-2, -7] as Spot, gate: [2, -7] as Spot, lamp: [1, -7] as Spot, cook: [-1, -7] as Spot },
  /**
   * The plan's path, the gate court to the rim. Nobody is made to keep to it: it is checked against the board. Its first
   * point is the plan's (1, -13) brought in a tile: on RUN2_ROWS as built the court's top row is y -12 (see BOARD_NOTE).
   */
  path: [[1, -12], [1, -9], [0, -5]] as Spot[],
  /** Within this many tiles of his place the room walks him the last of the way, and the thought comes when he is on it. */
  reach: 1,
  /** His thought (the story thread's DRAFT, part2-stills-trim.md: "as a thought"): shown with the draft mark. */
  thought: "That is a great deal of fire for six people.",
  /** 0 (now): a silent bubble. 1: his voice says it, the clip that plays over the ask's picture today (Ladi, 30 Nov: Part 2's thoughts aloud). */
  aloud: 0,
  /** Seconds the thought is up before the run starts; and the most the start then waits for the crew to reach their places. */
  thoughtSec: 2.4,
  waitSec: 9,
  /** Never stuck at the gate: after this many seconds the room walks him to his place itself. */
  mostSec: 20,
  /** 1: the crew run to their places; 0: they walk. */
  crewRun: 0,
};

/** Run 2's ending on the board (RUN2.end.scene 1; dials at RUN2.end.yard). Seconds become whole ticks, at least one. */
export const RUN2_YARD = {
  /** Where he stands while it happens: a tile west of his run 2 place, so Outrider at the plan's "hip" spot is at his side (this thread's pick; the plan gives no spot for him). */
  rook: [-1, -4] as Spot,
  /** 1. Over the west wall between the carts (the plan's "offspring-in"): it shows past the wall for `waitSec`, then is over in `leapSec`, facing the way it came. */
  over: { path: [[-16, -1], [-12.5, -1], [-9, -1]] as Spot[], waitSec: 1.2, leapSec: 1.8, face: 0 },
  /**
   * 2. The crew strike its back from the brazier side (the plan's "strike"), and nothing happens. It turns to `turnTo`
   * (degrees, 0 east, 90 south: the dark corner) so the side to the brazier is its back by the fight's own rule
   * (OFFSPRING.wound.behind). The three who pulled run to `spots`; they strike once it has turned and all are there, or `bySec` after it
   * lands; `hits` blows, `everySec` apart, each `reach` tiles from its middle on the side they are on, then `afterSec` of nothing.
   */
  strike: { at: [-8, -1] as Spot, reach: 0.9, who: ["lantern", "gate", "lamp"], spots: [[-8, -2], [-8, -1], [-8, 0]] as Spot[], turnTo: 0, bySec: 6, hits: 3, everySec: 0.6, afterSec: 0.6 },
  /**
   * 1b. It walks from where it landed to the brazier and feeds (the story thread's beat 3 and 4, 2 Dec, on Ladi's note: the
   * crew try and fail, it is unfazed, then the panic): to `at` at `speed` tiles a tick, its face to the fire, for `sec` before
   * the crew are called round behind it. 2b. After the blows the fire is gone (`darkSec` of that), and it turns from the cold
   * brazier to the crew at its back (`turnTo` degrees) and looks at them for `lookSec`.
   */
  feed: { at: [-5.5, -1] as Spot, speed: 0.75, sec: 1.2, darkSec: 1.2, turnTo: 180, lookSec: 0.6 },
  /**
   * 3. Outrider at his side (the plan's "hip") takes the lantern, once both are in place or `bySec` after the last blow;
   * `heldSec` in his hand, then the throw (the plan's "throw" arc): `throwSec` in the air, `up` tiles high at the top,
   * down where runs 3 and 4 have it (OFFSPRING.after.lantern). It gives no light, and nothing here lights that corner.
   */
  lantern: { hip: [-2, -3.4] as Spot, bySec: 2.4, heldSec: 0.6, throwSec: 1.8, up: 5 },
  /** 4. It goes after the lantern (the plan's "breach"): `speed` tiles a tick along the path, and at its end the west cart in the gap is smashed: the cart at `cart` becomes run 3's, at `smashed`. */
  chase: { path: [[-9, -1], [-11, 3], [-12, 4]] as Spot[], speed: 1.5, cart: [-13, 4] as Spot, smashed: [-13.35, 4] as Spot },
  /**
   * 5. Solenne's entrance: four prototypes to play side by side (the gameplay thread's staging,
   * docs/lanternfall/workflow/p2-entrance-prototypes-brief.md on its branch, 2 Dec, from the story thread's mocks, on Ladi's
   * ask for concrete prototypes). `gate.on` chooses (?p2=end.yard.gate.on:N): 0 the old walk-in (now, to compare against:
   * she comes in at the north gate with the boy behind her as it goes after the lantern, all five hide, the gate one has
   * the line); 5 Two fingers; 1 The walk; 3 The footbridge; 2 Out of reach.
   *
   * Shared by the four: as it goes after the lantern the crew break for the gate; two get out (`out`) and are off the map
   * once the gate pictures have shown; she is in the gateway and walks `path` straight at the offspring in the south-west
   * corner, a tile a tick, never faster or slower, over Lumi's lantern where it lies; the three left (`stay`) step to
   * either side of her line (`lane`); Outrider whispers as she passes within `hear` tiles (`whisper`, the one line, the
   * story thread's DRAFT; strip H with it); her light is `light` of OFFSPRING.her.full only when a version opens it; then
   * the last picture, and the map comes back with her at her run 3 start by the wagons, where the boy has been all
   * through it, and the lunge as built. The new pictures are stand-in cards (`cardSec` each) until Ladi OKs drawing them.
   * Not built: her hood turned east, the footsteps' sound (the gameplay thread's), shadows swinging, the props.
   */
  solenne: { light: 8 },
  gate: {
    /** 1, The walk: Ladi's pick (2 Dec, to the gameplay thread). 5, 3 and 2 are the other prototypes, kept behind the switch; 0 is the walk-in before them. */
    on: 1,
    walkIn: { path: [[1, -12], [1, -9], [6, -5], [10, -1]] as Spot[], boyPath: [[1, -12], [1, -9], [6, -5], [10, -2], [12, 0]] as Spot[], boyBehind: 1, who: ["lantern", "lamp", "cook"], spots: [[11, 6], [10, 7], [11, 7]] as Spot[], line: [{ who: "The gate one", text: "It's her. She's found us, she's, go, go!" }] as YardLine[] },
    /** The cook and the lamp hand run through the gateway and on to the board's north edge (`spots`), and are gone when the gate pictures close, as those pictures show them (Ladi, 2 Dec). */
    out: { who: ["cook", "lamp"], spots: [[0, -12], [2, -12]] as Spot[] },
    /** The walk: the three who stayed slip out through the gate (`by`, then each to his spot at the north edge, where he is gone) once it is over the wall and she has stepped over the lantern, her back to the gate. Nobody hides behind the carts, as runs 3 and 4 have no crew (Ladi, 2 Dec; the timing is the story thread's). */
    slip: { by: [[1, -8], [1, -10]] as Spot[], spots: [[-2, -12], [1, -12], [3, -11]] as Spot[] },
    stay: { who: ["outrider", "gate", "lantern"], spots: [[0, -6], [2, -6], [-1, -5]] as Spot[], lane: [[-3, -6], [-3, -1], [-6, -4]] as Spot[] },
    /** While she walks, on any screen: the eye follows her, this many tiles across, so she and her head can be seen (0: the yard's wide view as before). */
    eyeSpan: 14,
    eyeEase: 0.1,
    path: [[1, -9], [1, -7], [-10, 2], [-12, 4], [-12, 7], [-12, 8]] as Spot[],
    line: { who: "The lamp hand", text: "It's her. It's her, she's come, she's..." },
    whisper: { who: "Outrider", text: "It's her. Down, lads. Down, and not a word." } as YardLine,
    hear: 2.5,
    /** It turns on her when she is this many tiles from it (versions 5 and 2). */
    near: 6,
    cardSec: 1.2,
    /**
     * After The walk (Ladi, 2 Dec, 4:48 PM PT: the walk east with it trailing was "worse than the teleport"; "a jump with it cornering
     * Fen and then her blasting it back so she can run into position"; the story thread's third staging, a draft). Its hands come
     * over the east wall at `wallAt`, above the boy (the eye on him, `hoodSpan` tiles across, to the end). `hoodAfter` ticks on he
     * runs for Rook as far as `fenRun` and his hood tears off: his light shows. It turns to it for `tell` ticks, then drops to
     * `corner` in `jumpSec`, between him and Rook, and he backs into the wagon. `turn` ticks after it lands her head turns; at
     * `loom` her bar of light (`barSec` on the page) throws it to `knock`, by the north wall, over `knockTicks`, where it lies
     * `daze` ticks. She runs `path` at `run` tiles a tick to her run 3 spot; it comes back at `back` to its own; `rest` ticks more
     * and run 3 begins, his hood still off. `close` 1: the closing picture (panels.ts "run2-close") before it. The hood and leap cards each hold `cardSec`.
     */
    after: { wallAt: [14.5, 0] as Spot, hoodAfter: 2, fenRun: [9, 1] as Spot, tell: 2, jumpSec: 1.2, corner: [7, 1] as Spot, turn: 1, loom: 2, barSec: 1, knock: [5, -6.5] as Spot, knockTicks: 2, daze: 3, path: [[-5, 4], [3, 4], [7, 1]] as Spot[], run: 2, back: 1, rest: 2, hoodSpan: 20, close: 1, cardSec: 1.6,
      /**
       * The hand-off into run 3 (Ladi, 3 Dec, 8:25 PM PT, by the gameplay thread's staging): as her bar lands the screen goes white
       * (`fadeSec`, held `holdSec`); behind it everyone is put at run 3's places and Rook is down; his eyes open (dark lids parting
       * over `lidsSec` with a blur that clears and a half-blink) with the eye close on him (`rookSpan` tiles across); he gets up
       * (`down` ticks from the placing to standing); the eye pans east over `panTicks` and widens to `wideSpan` on `wideAt`; the
       * closing picture; his thought (`thoughtSec`), and run 3. `on` 0: her run and its slow return, as before.
       */
      white: { on: 1, fadeSec: 0.3, holdSec: 0.6, lidsSec: 1.2, blur: 10, blink: 0.35, rookSpan: 10, ease: 0.12, down: 5, panTicks: 4, wideSpan: 16, wideAt: [8, -0.5] as Spot, thoughtSec: 0.6 },
    },
    /** 5, Two fingers: it comes to a spot `off` her line `ahead` steps on, at `speed`; its blow lands where she was; her light, `light` wide, shows for one tick; it drops, curled. */
    five: { near: 10, ahead: 3, off: [1.5, 1.5] as Spot, speed: 1.5, light: 1 },
    /** 1, The walk: her light full; it charges at `speed` and halts `stop` tiles from her; it slides back `lead` steps ahead of her to the gap, then out over the wall to `out` in `outSec`; it comes back over the wall in `backSec`. */
    one: { speed: 2, stop: 3.8, lead: 4, out: [-17, 4] as Spot, outSec: 0.9, backSec: 0.9, furrows: 4 },
    /** 3, The footbridge: her hand up, her light full; it lies flat after `downAfter` ticks and she walks over it. */
    three: { downAfter: 4 },
    /** 2, Out of reach: a ring of light `ring` wide round her all the way; it comes to her line `ahead` steps on at `speed`, and its blows land beside her. */
    two: { ring: 1.5, ahead: 3, speed: 1.5, props: [{ kind: "pot", step: 2, off: [1.2, 0.5] as Spot }, { kind: "wheel", step: 4, off: [-1.2, 0.5] as Spot }] as const },
  },
  /**
   * The crew run east in front of her and hide (the plan's "hide-n" and "hide-s"), from `runAfterSec` after the cart is
   * smashed: two behind the north-east cart, three behind the south-east cart, running round the brazier's south side,
   * each from the first point of the path that is more than `skip` tiles east of where they stand. They stay, watching it.
   * The south path's second point is the plan's (0, 3) a tile south: see BOARD_NOTE.
   */
  hide: {
    runAfterSec: 0.6,
    skip: 2,
    north: { path: [[-4, -2], [2, -5], [7, -6.5], [10.6, -7.2]] as Spot[], who: ["outrider", "gate"], spots: [[11, -7], [10, -8]] as Spot[] },
    // In the four prototypes the cook and the lamp hand got out at the gate (`gate.out`), so only the lantern man hides here; the old walk-in hides its three (`gate.walkIn`).
    south: { path: [[-5, 1], [0, 4], [6, 4.5], [10.6, 6.4]] as Spot[], who: ["lantern"], spots: [[11, 6]] as Spot[] },
  },
  /**
   * It turns for her light once she has `early` tiles or fewer left to walk. `on` 1: after `tellSec` it leaps at her in
   * `leapSec`, landing at `land`, she shoves it, and it is back at run 3's start (OFFSPRING.start) in `slideSec`, facing
   * her: the plan's "she shoves it to (6, -1): run 3 starts as built". 0: it only turns. `rookAfter`: ticks after it
   * leaves the corner before he starts for where run 3 has him (OFFSPRING.rook), toward where his lantern went.
   */
  lunge: { on: 1, early: 4, tellSec: 1.2, leapSec: 1.8, land: [7.5, -1] as Spot, slideSec: 0.6, rookAfter: 1 },
  /** Seconds the last picture holds once everyone is where run 3 starts them (or `graceSec` after the shove, if somebody is held up), before the next piece; and the most the whole scene takes, stills apart. */
  endSec: 0.6,
  graceSec: 9,
  mostSec: 90,
  /** The three stills over the paused map (engine/panels.ts): seconds each holds, and their fade. */
  stills: { over: 1.5, hip: 1.3, dark: 1.6, gate: 3.2, through: 2.2, glove: 1.2, pinned: 1.2, rook: 1.2, fade: 0.25 },
  /** Where the eye goes on a phone or zoomed in (tiles from the brazier, and how many tiles across the view shows): until the lantern lands, then for the rest. */
  /** `itSpan`: from its first sign over the wall to the crew's blows the eye follows it on every screen, this many tiles across (0: the wide view, where it is a small grey shape; the gameplay thread, 2 Dec). */
  eye: { west: [-6, 0] as Spot, westSpan: 18, yard: [0, -1] as Spot, yardSpan: 27, ease: 0.06, itSpan: 18 },
  /** 1: the fight's own sounds for the same things (its hop, its landing, a strike on its back), each once. 0: none. */
  sounds: 1,
  /** 0: Solenne and the boy have no name tag while the ending plays (the story thread, 1 Dec: nobody has said her name yet, and one tag without the other would look like a fault). 1: both show. */
  tags: 0,
  /**
   * What is said while it happens (the story thread's docs/lanternfall/part2-offspring-arrival.md, 2 Dec, on Ladi's note that
   * the arrival needs explaining): every line its DRAFT. The scene holds while each is read, one at a time; people already
   * walking keep walking. `talk` 0: the scene plays wordless, as it did. `thought`: Rook's, an unvoiced bubble.
   */
  talk: 1,
  lines: {
    /**
     * Before it shows: the fire was the lure (the story thread's set of 7 Dec, V77 to V80 and T13, agreed by Ladi, so ruled). The shapes
     * past the walls go after Outrider's last line; then Rook's thought (Ladi's words), which waits for a tap, right before it comes over the wall.
     */
    lure: [
      { who: "Rook", text: "Now where's this iron of yours?", ruled: true },
      { who: "Outrider", text: "There's no iron, friend. I'm sorry about that, I am. But a fire that big brings one of them down, and that's what we wanted it for.", ruled: true },
      { who: "Rook", text: "One of what?", ruled: true },
      { who: "Outrider", text: "The big ones that eat every light they find. We owe one, friend, all of us do. Tonight we get our hooks in its back while it's eating.", ruled: true },
      { who: "Rook", text: "The shadows have all disappeared...", thought: true, ruled: true, gone: true },
    ],
    /** After yard 15, as it lands. */
    seen: [
      { who: "The lamp hand", text: "That's an offspring, that is. They said big, they never said, look at the size of it." },
      { who: "Rook", text: "Get the kid away from it!" },
      { who: "Rook", text: "It has not seen me yet.", thought: true },
    ],
    /** As it feeds: he calls the three round behind it. */
    round: [{ who: "Outrider", text: "Round the back of it, lads, now, while it's feeding." }],
    /** After the blows that do nothing. */
    fail: [
      { who: "The gate one", text: "I hit it. I hit it and it never even..." },
      { who: "The lantern man", text: "The hook's in. Pull, will you, it won't come." },
      { who: "Outrider", text: "Harder, then, lads. Is it made of stone? It is not." },
    ],
    /** The brazier dark, its eye come round onto them. */
    dark: [{ who: "The lamp hand", text: "It's had the fire. Outrider, it's had all the, it's looking at us." }],
    /** As Outrider takes the lantern from his hip. */
    grab: [
      { who: "Outrider", text: "You want something bright? Have this, go on, have it!" },
      { who: "Rook", text: "No! Give that here!" },
    ],
    /**
     * As the boy's hood tears off: the lantern man, from the gate as the last three slip out (the story thread's draft, 2 Dec, after
     * Ladi: someone should add urgency, "it can't be Rook and probably shouldn't be Solenne", maybe one of the crew out of
     * self-interest). The wording is the one Ladi liked best (11:29 PM PT: "better than the others but what do you think?"), so it
     * keeps the draft mark until Ladi says it is settled. Rook's "Your hood! Cover it!" is out (Ladi: he "isn't very familiar with that").
     */
    hood: [{ who: "The lantern man", text: "Hood up, lad, hood up! You'll bring it back on all of us!" }],
    /** His thought as run 3 is about to start: the story thread's line, picked by Ladi (3 Dec, 9:05 PM PT: "I like your suggestion lets use that one"). Ruled, so no draft mark; a thought, shown and not spoken. */
    help: [{ who: "Rook", text: "It still has not looked at me. The boy is behind her.", thought: true, ruled: true }],
  } as Record<"lure" | "seen" | "round" | "fail" | "dark" | "grab" | "hood" | "help", YardLine[]>,
  /** How long the page's own marks last (seconds): the spark of a blow, the striker's swing (his push clip, where his figure has one), the dust as the cart goes. */
  fx: { hitSec: 0.45, swingSec: 0.5, dustSec: 1.1 },
};

/**
 * RUN2_ROWS as built against the plan (the board is not changed here). Its rows are drawn with the brazier on row 19,
 * but a board's middle is its centre row, 17 of the 34, and everything in run 2 is placed from the middle. So the ground
 * that can be walked lies two tiles south of the frame the plan, the pieces and run 3 share: the court is y -12 to -10 and
 * the gateway (1, -9), and the brazier is solid from y -1 to 3. Two of the plan's points are therefore off the board and
 * are moved by one tile: the entry paths' first point (1, -13) to (1, -12), and "hide-s"'s (0, 3) to (0, 4).
 */
export const BOARD_NOTE = { moved: [{ plan: [1, -13], now: [1, -12] }, { plan: [0, 3], now: [0, 4] }] } as const;

/** Where the scene's people are when run 3 starts (run 3's own places: the scene ends on these, whatever the plan's spots say). */
export const run3Starts = () => ({ rook: OFFSPRING.rook, solenne: OFFSPRING.solenne, boy: OFFSPRING.fen, it: OFFSPRING.start, lantern: OFFSPRING.after.lantern });

/** A line of the ending: who says it, and whether it is Rook's thought. All drafts. */
export interface YardLine {
  who: string;
  text: string;
  thought?: true;
  /** Ruled by Ladi: shown without the draft mark. */
  ruled?: true;
  /** Said only once the shapes past the walls have gone (RUN2.shades). */
  gone?: true;
}

export type YardBeat = "cheer" | "over" | "feed" | "strike" | "dark" | "lantern" | "chase" | "solenne" | "hold" | "done";

/** What the page is told of the two scenes (StoryView.run2.scene). Board tiles throughout, as the rest of the view. */
export interface Run2SceneView {
  /** The walk in is under way: no lights are out and the work has not begun. `said`: the tick his thought showed. */
  in?: { said?: number };
  /** The ending, from the sixteenth bank. */
  end?: {
    tick: number;
    beat: YardBeat;
    /** The filmed scene is up, and the room waits for it (engine/film.ts). */
    film?: FilmId;
    /** Figures drawn with no name tag. */
    untagged?: number[];
    /** Figures off the map: not drawn at all. */
    gone?: number[];
    /** The entrance prototypes: it dropped and curled, or lying flat; and the marks its feet left as it was walked back. */
    pose?: "curl" | "flat";
    furrows?: { x: number; y: number }[];
    /** Out of reach: what stands beside her line, and whether a blow meant for her has broken it. */
    props?: { x: number; y: number; kind: "pot" | "wheel"; broken: boolean }[];
    /** The offspring, once it shows: as StoryView.fight.it has it (a leap arcs it through the air). */
    it?: { x: number; y: number; face: number; leap?: { from: { x: number; y: number }; to: { x: number; y: number }; t0: number; ticks: number } };
    /** Blows on its back that do nothing: the tick of each and where it lands. */
    hits?: { tick: number; x: number; y: number; by?: number }[];
    /** Lumi's lantern: in somebody's hand (their id), in the air, or lying where it came down. It is dark throughout. */
    lantern?: { by?: number; fly?: { from: { x: number; y: number }; to: { x: number; y: number }; t0: number; ticks: number; up: number }; at?: { x: number; y: number } };
    /** Its face is in the fire and it is drinking it: from when it reaches the brazier until the fire is gone, the crew's blows included. */
    drink?: true;
    /** The tick the brazier's fire was gone: it has eaten it. */
    fed?: number;
    /** The tick the west cart in the gap was smashed. */
    smash?: number;
    /** Solenne and the boy once they are in: their ids, where each is and was a tick ago, and her light. */
    /** `fig`: the entrance prototypes draw her (a plain hooded stand-in); `look`: where her head is turned while her feet go on. */
    her?: { id: number; x: number; y: number; px: number; py: number; light: number; full: number; fig?: true; look?: { x: number; y: number } };
    /** `lit` false: his hood is up, and his light does not show yet (The walk, until it snags). */
    boy?: { id: number; x: number; y: number; px: number; py: number; lit?: false };
    /** The tick she shoved it. */
    shove?: number;
    /**
     * The walk: the ring of light at her open palm that holds it off and pushes it back (Ladi, 10 Dec 9:30 AM PT: "When
     * p2-entrance-stop plays or right after, can we add a ring of light animation like the still that pushes the offspring
     * backwards?"). Up from `tick` (the stop), between her hand and it; gone after `until` (it is over the wall).
     */
    ring?: { tick: number; until?: number };
    /** Her bar of light across the yard, from her to it, from this tick (The walk's ending). */
    bar?: { from: { x: number; y: number }; to: { x: number; y: number }; tick: number };
    /** The screen goes white from this tick (her blast blinds him), and stays white until `lids`. */
    white?: number;
    /** His eyes open from this tick: dark lids parting over the map. */
    lids?: number;
    /** Rook down from the flash and getting up: the fight's knockdown. */
    thrown?: { from: { x: number; y: number }; to: { x: number; y: number }; tick: number; ticks: number };
    /** Where the eye goes when the whole yard is not in view, and how many tiles across to show. */
    /** `follow`: taken on every screen, not only a phone or a zoomed-in view, and zoomed in to `span`. */
    eye: { x: number; y: number; span: number; follow?: true };
    /** The yard is held down under her footsteps (the entrance, until its last picture). */
    hush?: true;
  };
}
