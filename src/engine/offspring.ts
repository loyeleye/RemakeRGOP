// Arc 1 Part 2, runs 3 and 4: the offspring fight, one fight on one board with no screen between
// the runs. Brief: project files gameplay/part2/runs3-4-fight-brief.md (27 Nov 2026, a draft to
// prototype, nothing locked). Placeholder shapes only. Every number that sets the feel is in
// OFFSPRING, and the page's ?fight=key:val (dots for nested keys) overrides any of them.
// Tiles: x east, y south, the origin at the dead brazier (the board's centre). One tick is 0.6 s.

export const OFFSPRING = {
  run3: "Keep it off them",
  run4: "The first kill",
  title: "Part 2: the offspring fight",
  shrine: "solenne-yard",
  /** Ticks of quiet before the player has control (the scripted opening is the cutscene's). */
  bellTicks: 2,
  /** Where everyone stands at the start. */
  rook: [-6, 3] as readonly [number, number],
  solenne: [10, -1] as readonly [number, number],
  /** Fen just behind her, at the edge (so in run 3 the boy is not nearer to it than the fire). */
  fen: [12, 0] as readonly [number, number],
  /** The offspring at the first pull: four tiles off her toward the fire, facing her, just shoved. */
  start: [6, -1] as readonly [number, number],
  /** The 10 wisps, the same 10 every time. The first is the marked one: pulled to where Rook starts, it flies through the brazier. */
  wisps: [[4, 0], [-3, -6], [-9, -2], [-7, 6], [2, 7], [6, 6], [5, -6], [-1, -8], [-11, 1], [1, 4]] as readonly (readonly [number, number])[],
  /** Rook starts walking (one tile a tick); the run button switches him to running and back, as on every other board. */
  rookRuns: false as boolean,

  /**
   * The offspring. What it goes for (the gameplay thread's rule from its bot runs, 27 Nov 2 PM,
   * gameplay/part2/fight-sim/README.md, replacing brightness over distance): the first of these
   * that there is. In the kill, the brazier only. Then the uncovered shard, from anywhere. Then
   * food, nearest first: a lit loose wisp (one Rook has pulled, or torn from the wound; the rest
   * sleep and it can't see them), and the brazier for `flare` ticks after a bank and while it is
   * eating there. Otherwise the most light of Solenne, Fen and the brazier, as plain amounts.
   */
  it: {
    /**
     * How big it is, in tiles across (Ladi, 27 Nov 1:22 PM: "at least 3x3 tiles wide. Maybe even
     * 4x4"). It is square, the eye on its front edge. Every distance below is from its front edge
     * (or its back edge, for behind it), so changing this one number is enough to try 4.
     * 5 is Ladi's (27 Nov, 10:57 PM, played at ?fight=it.size:5: "5 feels good. It makes it
     * memorable enough that it isn't something you want to go against often"); it was 3.
     */
    size: 5,
    /** Speed in tiles a tick: `slow` with nothing inside it, rising to `speed` with all ten (faster the more it has eaten). */
    slow: 0.6,
    speed: 1.5,
    /** Ticks the brazier counts as food after a wisp is banked in it ("it flares when fed"). */
    flare: 10,
    /**
     * How fast it turns, in degrees a tick, and how near it has to be facing what it is after before
     * it moves. It turns on the spot first, so the turn is the tell for where it goes next (the
     * needle eye is dropped, Ladi 27 Nov 1:10 PM).
     */
    turn: 45,
    moveArc: 35,
    /** How near its front edge has to come to reach a light (tiles): a wisp, Rook, her or the boy; and the brazier, from the brazier's middle. */
    reach: 0.8,
    reachBrazier: 2.5,
    /** Ticks to eat a loose wisp, and a banked one (in run 3, and in run 4: 4 with the hunt, where it sits on the fire; it was 2, then 6 before that). */
    eatLoose: 3,
    eatBanked: 6,
    eatBanked4: 4,
    /** The light it is after keeps its place this much against an equal one, so it doesn't dither. */
    stick: 1.25,
    /** The brazier counts from its rim, this far out from the middle (tiles), when it is nearest-first food. */
    brazierEdge: 2,
    /** A shove also dazes it this many ticks. */
    shoveDaze: 3,
    /** After the first hold in run 4 it stood dazed this many ticks, so cycle 1 was safe. 0 (was 15): Ladi, 27 Nov 3:51 PM, "Take out the two seconds completely its way too easy and theres no danger". */
    daze1: 0,
  },
  /** How much light each thing has, in the most-light step: Solenne's is her light, the brazier's a wisp each. */
  light: {
    shard: 12,
    wisp: 1,
    /** The brazier: this much for each wisp banked. */
    banked: 1,
    fen3: 1,
    /** Fen in run 4: from `fen4` at the flare, rising `fenRise` a tick from cycle `fenFrom` on, up to `fenMax`. */
    fen4: 1,
    fenRise: 0.05,
    fenMax: 10,
    fenFrom: 3,
    /** TRIAL: 1, and her blast puts his light back to fen4 (a clock for each of her rounds). */
    fenReset: 0,
  },
  /** Solenne's light: her charge and her stamina, one number. */
  her: {
    full: 8,
    /**
     * Run 3. She starts at `start3`, a shove costs `shove` and knocks it back `knock` tiles, and her light climbs `regen3` a tick while it leaves her alone.
     * 8, full: she has only just arrived (Ladi's pick on the gameplay thread's card, "Full, she has just arrived", 29 Nov 9:22 AM PT).
     * With the old marked first pull (open3 1) she starts at `start3open`, half, as that opening was tuned (the gameplay thread).
     */
    start3: 8,
    start3open: 4,
    shove: 2,
    knock: 3,
    /** How near its front edge has to come to her or the boy before she shoves (tiles). */
    shoveAt: 1,
    regen3: 0.05,
    /** How bright she looks right after a blast, for `dipTicks`, whatever her light (run 3 has no dip). */
    dip: 0.5,
    dipTicks: 4,
    /** Run 4. The flare and a blast leave her at `afterBlast`. She climbs `regen4` a tick while it leaves her alone, and drains `drain` a tick while it is after her. */
    afterBlast: 2,
    regen4: 0.2,
    drain: 0,
    /** While it is on her, her light goes `eaten` a tick, down to `floor`; at 0 it moves on to the brazier or the boy. */
    eaten: 0.4,
    floor: 0,
    /** The wind-up (ticks), then the hold (ticks). */
    windup: 3,
    /**
     * Her hold (ticks): 18 at first; 10 when the wound began to stay open after it (wound.loose; she
     * held it for almost half the fight, Ladi 27 Nov 3:25 PM); now 12, and she tires (Ladi 3:34 PM,
     * "Shorten the pull each time", read by the gameplay thread as her hold): from the round after
     * wound.looseFrom each hold is `tire` shorter, never under `holdMin` (under 9 he can't get round
     * the fire).
     */
    hold: 12,
    tire: 1,
    holdMin: 9,
    /** The save: what she has left after knocking it off him (a quarter of full), and how far it goes. */
    afterSave: 2,
    saveKnock: 3,
    /**
     * After the save it stands dazed this many ticks before it looks for a light again: 5 (was 3), so
     * he has about 2 ticks to move once the save has played (the gameplay thread's number, 27 Nov).
     */
    saveDaze: 5,
    /**
     * The save, shown (Ladi, 27 Nov 10:57 PM: "an animation of her saving you and stunning the
     * offspring that's visible and easy to tell what happened"; the beats are the gameplay thread's
     * draft): he goes down `down` ticks (his knocked and getup clips), and for `flood` ticks the dark
     * lifts so she, her beam and it can be seen wherever they are. The look is FIGHT_LOOK.save.
     */
    save: { down: 2, flood: 3 },
    /**
     * Run 4 lost to the boy, shown (Ladi, 27 Nov 11:33 PM: "We also need a being drained animation
     * from Fen"): when it reaches him, play stops this many ticks while it feeds on him and his light
     * streams out of him (his drained clip, 3.2 s), then the card. The build's number.
     */
    fenDrain: { ticks: 6 },
  },
  /**
   * TRIAL (Ladi, 27 Nov 11:31 PM: "it takes too long to get to Solenne when you aren't distracting it... it should just jump over to Solenne").
   * on: after her and more than `min` tiles off, it gathers `tell` ticks, facing her, then leaps to her side in `ticks`; no random jump while it is after her or the boy.
   * guard: she guards the boy. While she stands his light draws it to HER; once on her it stays until she is down or the shard or loose light takes it off;
   * her light out, she is down and it turns to the boy and drains him (her.fenDrain, which took the place of the trial's fenTicks) before the run is lost. She gets up only when something takes it off him.
   * walk, noHop, nearFood, aimHop: other things tried (a faster walk instead of the jump; jumps aimed at its food). Off.
   */
  lunge: { on: 1, min: 2, tell: 2, ticks: 3, walk: 1, noHop: 0, nearFood: 0, guard: 1, aimHop: 0 },
  /**
   * Random jumps (Ladi, 27 Nov 2:52 PM: "random jumps where he jumps to a random spot on the map if he
   * is not currently eating from the brazier. He can jump onto wisps. He won't jump on Rook since that
   * would be unfair"). Run 4, out of her hold: about every `every` ticks (give or take `spread` of it)
   * it leaps to a random spot in the yard over `ticks` ticks, or, `onWisp` of the time, onto a loose
   * lit wisp. Never within `clear` tiles of Rook (from its edge), nor onto her or the boy, nor while it
   * eats at the brazier. `run3` 1 lets it jump in run 3 too. `on` 0 turns them off.
   */
  hop: { on: 1, every: 14, spread: 0.4, ticks: 3, onWisp: 0.5, clear: 2, run3: 0 },
  /** The flare at the end of run 3, held this many ticks before run 4 starts on the spot. */
  flareTicks: 4,
  /** Run 3's knockdown: if he is anywhere in the path its body sweeps (its width, and `near` more), he is thrown `aside` tiles clear of it and is down `down` ticks. Off: ?fight=knockdown.on:0. */
  knockdown: { on: 1, aside: 2, down: 3, near: 0.3 },
  /** Run 4. */
  shard: {
    /**
     * Run 4's hand-off, after the Handoff picture: the shard on the map from her to him, `ticks` in the air and `up` tiles high at the
     * top; then his fist closing (a picture); then her lines over the map. The first two are the story thread's drafts, voiced since 5 Dec;
     * the last is ruled by Ladi and voiced. If they play long, the second goes first.
     */
    toss: {
      ticks: 3,
      up: 2.4,
      say: [
        "That is a piece of my light. Uncovered, it opens that thing's back, and it brings the thing straight to you.",
        "Keep it covered until you are behind it.",
        "Run with that and I'll know where you are.",
      ],
      /** How many of `say` are drafts, from the first. */
      drafts: 2,
      /** Each line stays up this long before the next: `lineSec` and `perChar` a letter (seconds). */
      lineSec: 1.2,
      perChar: 0.045,
    },
    /** A hidden shard takes this many ticks to dim to nothing. */
    dim: 3,
    /** Each tick it is uncovered during her hold takes this many more ticks off the hold (0: struck by the gameplay thread, 27 Nov). */
    holdCost: 0,
  },
  wound: {
    /**
     * How near its back edge he has to be (tiles), and how far round from its face counts as behind
     * (degrees from straight ahead). The brief has him "behind it" and then "anywhere" once it is
     * open, and has him pull from the brazier's far side. Was 9 (strike from as far as his pull
     * reaches), which let him strike and pull from the brazier without moving (Ladi, 27 Nov 2:41 PM:
     * too easy there). 2 (the gameplay thread's bots): run in, strike, run back round the fire, pull.
     */
    near: 2,
    behind: 110,
    /** A tap on its back strikes (opens the wound) from behind it with the shard out. Ticks for each pull: one wisp torn out of the wound, which flies to him on its own (a tile a tick), so the next pull can follow at once. */
    pull: 2,
    /**
     * Pulling while it is loose (the gameplay thread's idea 1, Ladi 27 Nov 3:25 PM "Let's try 1"):
     * from round `looseFrom`, when her hold ends the wound stays open for as long as the shard is
     * out, and he keeps pulling while it comes for the shard. Round 1 is as before. 0 for off.
     */
    loose: 1,
    looseFrom: 2,
    /** Its speed while the wound is open and she is not holding it, and for shard.dim ticks after he covers (tiles a tick; 0 for its usual speed). 0.8, was 0.6 (Ladi 27 Nov 3:32 PM: "increase the crawl speed"); at 1 only a frame-perfect player lives. */
    crawl: 0.8,
    /** A pull works only within this many tiles of its back edge, held or loose (0 for from anywhere). 8.5 (was 6, which left only the tiles against the fire, so round 1 could hang): a middle distance up to 10, as far as the staff's pull reaches (the gameplay thread, 27 Nov). */
    reach: 8.5,
  },
  /**
   * Teaching run 4's three steps: show the shard, strike its back, pull the light out (Ladi, 27 Nov
   * 2:01 PM: "we definitely need some explanation"; the gameplay thread's draft, brief "Teaching it").
   * Round 1's hold waits until he has done all three once. Each step gets one order from Solenne
   * (`say`, never on a retry) and one hint bubble naming the key or the tap (`hint`, and `short` on a retry).
   */
  teach: {
    /** Her lines: the story thread's drafts (27 Nov 2:04 PM), not judged by Ladi. Text only, no voice. */
    say: {
      /** Round 1's hold starts, the shard thrown. Always. */
      show: "Get behind it and uncover the shard, Salvage.",
      /** Behind it with the shard out: only if he waits `wait` ticks. */
      strike: "Strike its back.",
      /** The wound open: only if he waits `wait` ticks. */
      pull: "Pull its light out and bank it.",
      /** Round 1's hold nearly spent. Always. */
      cover: "Cover the shard. I am letting go.",
      /** Round 1's dazed gap: he uncovers the shard and its eye snaps to him though it can't move. */
      sees: "With that uncovered you are the brightest thing it can see.",
      /** Round 2, as it starts eating from the brazier. Always. */
      lure: "Draw it off the brazier with the shard, and hide it before it reaches you.",
      /** The first loose wound, as she lets go: the story thread's draft 1, picked by Ladi (27 Nov 3:35 PM). Text only, no voice. */
      loose: "It is still open, and it is coming for the shard. Pull while it walks, and cover before it reaches you.",
    },
    /**
     * Her lines in the hunt, in place of the strike and pull above: the story thread's four, approved by Ladi as
     * worded (27 Nov 5:59 PM, "Those 4 lines are good"; "Send" made "Pull" in the home line at 6:18 PM). Each once, the first time its hint shows. Text only: a
     * voice take needs Ladi's own yes.
     */
    huntSay: {
      strike: "It cannot see you. Go round it and strike its back.",
      pull: "Tear the light out of it while the wound holds.",
      home: "Pull what falls to the fire before it eats it again.",
      eye: "Its eye is on you. Move, or cover the shard.",
    },
    /** The hint bubbles: PLACEHOLDER WORDING, the gameplay thread's to word. */
    hint: {
      show: { key: "Press Space to show the shard.", tap: "Tap Show shard." },
      strike: { key: "From behind it, click its glowing back to strike.", tap: "From behind it, tap its glowing back to strike." },
      pull: { key: "Click the wound to pull the light out.", tap: "Tap the wound to pull the light out." },
      cover: { key: "Press Space to cover the shard.", tap: "Tap Hide shard." },
      lure: { key: "Space shows the shard and draws it off. Hide it before it reaches you.", tap: "Show the shard to draw it off. Hide it before it reaches you." },
      loose: { key: "Keep pulling. Press Space to cover the shard before it reaches you.", tap: "Keep pulling. Hide the shard before it reaches you." },
      far: { key: "Too far to pull. Get closer to its back.", tap: "Too far to pull. Get closer to its back." },
      home: { key: "Pull the fallen light to the fire while it is away.", tap: "Pull the fallen light to the fire while it is away." },
      eye: { key: "Its eye is turning. Get out of its sight: press R to run.", tap: "Its eye is turning. Get out of its sight: tap Running." },
    },
    /** The same on a retry, shortened. */
    short: {
      show: { key: "Space: the shard.", tap: "Show shard." },
      strike: { key: "Click its back.", tap: "Tap its back." },
      pull: { key: "Click the wound.", tap: "Tap the wound." },
      cover: { key: "Space: cover it.", tap: "Hide shard." },
      lure: { key: "Space: draw it off, then hide.", tap: "Show to draw it off, then hide." },
      loose: { key: "Pull, then Space to cover.", tap: "Pull, then hide." },
      far: { key: "Too far. Get closer.", tap: "Too far. Get closer." },
      home: { key: "Pull the light to the fire.", tap: "Pull the light to the fire." },
      eye: { key: "Its eye: run (R).", tap: "Its eye: run." },
    },
    /** Ticks he waits at a step before she says the strike or pull order. */
    wait: 3,
    /** Round 1: the cover step comes with this many ticks of her hold left (and her ring flashes). */
    coverAt: 4,
    /** Round 1's hold ends (down to the cover step) after this many pulls (3, was 5: with 5 the fight was over in three rounds; the gameplay thread, 27 Nov). */
    pulls1: 3,
    /** Ticks the "too far" hint stays up after a tap on the wound out of reach. */
    farTicks: 4,
    /** Ticks the lure hint stays up. */
    hintTicks: 9,
    /** Round 1's mark where to stand: on the line from it through the brazier, this many tiles past the brazier's middle, off the bank zone and within wound.reach of its back where it can be. */
    mark: 3,
  },
  /**
   * Where it stands for each blast (Ladi, 27 Nov 2:41 PM: on the brazier run 4 was too easy; "the
   * offspring should leap itself to the spot rather than be pulled there ... attracted by her flare
   * right before she starts her energy blast"). As she winds up she flares and it leaps, over the
   * wind-up, to `at` tiles in front of her toward the brazier, facing her, its back to the fire,
   * dropping whatever it was doing. The landing is marked on the ground through the wind-up, and if
   * Rook is under its body as it lands (no margin: the close strike has him waiting just behind it)
   * he is knocked aside (run 3's knockdown). `side` (degrees, 0 off): from round 2 the
   * spot swings that far round her, on her side away from Rook, so the fire is off to its side and
   * the wisps come out loose to him (try 75). The leap is `jump` tiles high at the top. Not in the
   * kill: there it stares at the fire.
   */
  cycles: { at: 5, side: 0, jump: 2 },
  /**
   * Run 4 as a hunt (the gameplay thread's rules; Ladi chose "Try the hunt", 27 Nov 3:55 PM). 0 for
   * off gives back the rounds of holds (v291). He strikes its back from behind whenever it is not
   * mid-leap, held or not; the strike brings the shard out and opens the wound, which shuts after
   * `tears` tears (not counted while she stuns it) or when he covers. Torn light is `fling` tiles
   * (give or take `flingSpread`) off, any way, and lies lit until he taps it (within his pull's
   * reach): then it flies home to the fire by itself (`home`). It goes for the shard, then loose
   * light nearest first (`straysFirst`), and only then the fire. While it sits on the fire nothing
   * banks (`block`): light sent home waits at the rim. The brazier is solid to its body (`solid`). Pinned against it for `overFire` ticks with what
   * it wants across it, it leaps over the fire to that side in `overTicks` ticks (Ladi, 27 Nov 6:20 PM; 0 for off; the
   * 2 and 2 are the gameplay thread's picks). Off: ?fight=hunt.overFire:0.
   * Solenne no longer holds: full, she flares and stuns it where it stands for `stun` ticks. No
   * hops while the shard glows or its eye turns (`hopShard` 0).
   */
  /*
   * TRIALS (gameplay thread, 28 Nov 1:30 AM, from Ladi's 1:07 AM message; numbers mine):
   * round 1: with the fire between it and its mark it walks round the ring the short way; a pinned leap over the fire tries more landing angles.
   * idle 16: he has made no pull, strike or shard tap for this many ticks and is not pulling now: loose light no longer holds it, it goes for her (the boy if she is down). 0 off.
   * stuck3 4 (0 off), blind3 30 (the gameplay thread, 28 Nov): run 3's stall. Walking after a loose light and no nearer to it for stuck3 ticks, it doesn't see that light for blind3 ticks.
   * see3 8 (tiles, 0 off; Ladi picked "Short sight on by default", 28 Nov 6:00 AM PT, on the gameplay thread's card): in run 3 it sees loose light only within see3 of it. nearest3 (0 off; trial, withdrawn): in run 3 it goes for the nearest light, her and the boy included.
   * fenOver (0 off): Ladi's question, tested. 2: the boy's light at 2 or more and it leaves loose light for him. -1: only when his light is more than the loose lights together.
   */
  hunt: { stuck3: 4, blind3: 30, see3: 8, nearest3: 0, on: 1, stun: 4, tears: 3, home: 0, block: 0, hopShard: 0, fling: 6, flingSpread: 2, straysFirst: 1, solid: 1, bolt: 1, boltMin: 9, boltTicks: 3, away: 12, flingHeld: 1, safe: 1, overFire: 2, overTicks: 2, round: 1, fenOver: 0, idle: 16 },
  /*
   * The jump (gameplay thread, trial-jump-delta.patch, from Ladi 27 Nov 4:46 PM: "after 2 or 3 taps it
   * jumps to safety", and "Besides tapping which feels kind of like a different game"):
   * - `bolt`: after `tears` tears the wound shuts and it leaps (`boltTicks`) to a random spot at least
   *   `boltMin` tiles from Rook, eye and gaze cleared; it stays there `away` ticks, then limps back
   *   for dark.hurt ticks. `away` 12 (7.2 s): Ladi, 27 Nov 5:17 PM, "lets try 7 seconds and it is
   *   invulnerable" (it was 16, then the gameplay thread's 8).
   * - `safe` (Ladi's, same message): from the jump until its time away ends a tap on its back does
   *   nothing, and Solenne's charge waits (her light doesn't rise, a wind-up freezes, no blast), going
   *   on where it stopped after.
   * - `home` 0 (Ladi's): no tap that sends light home; torn light is ordinary loose lit light, pulled
   *   with the staff and banked at the brazier.
   * - The gameplay thread's own calls, not Ladi's: `block` 0 (the fire no longer shuts while it sits
   *   there) and `flingHeld` 1 (light torn during her stun is flung too, and three tears in a stun
   *   shut the wound and it jumps the moment she lets go).
   */
  /**
   * Its eye, in place of the touch catch (Ladi, 27 Nov 3:57 PM: "it should have to face you then its
   * eye takes 3 or 4 ticks to turn reflective then you are dead if you are in it's cone of vision").
   * After the shard it walks to within `range` tiles of him (from its front edge) and turns to face
   * him (within `aim` degrees). Then the eye turns over `ticks`, while it stands and follows him only
   * `track` degrees a tick (`lock`). Once turned, its gaze holds `hold` more ticks, sweeping after him
   * `sweep` degrees a tick (Ladi, 27 Nov 4:22 PM: "The gaze definitely would need to last longer").
   * On any of those ticks he is caught (the save, then the loss) if the shard still glows and he is
   * within `cone` degrees either side of its facing and `range` + `slack` tiles of its front. If the
   * shard goes dark first the eye lets go.
   */
  eye: { on: 1, ticks: 3, cone: 35, aim: 15, range: 1.5, lock: 1, slack: 4.5, track: 8, hold: 5, sweep: 15 },
  /**
   * TRIAL, the dark (Ladi, 27 Nov 4:24 PM, decision card "Fight it in the dark"; the gameplay thread's
   * trial-dark.patch). How far each light shows its body, in tiles from its body's edge: Rook's own
   * ring, the uncovered shard, the brazier (and more for each banked light), a loose lit wisp,
   * Solenne (and more for her light), Fen. It also shows while she winds up or holds it, for
   * `ateTicks` after each mouthful, and in the kill; its turning eye and its gaze show at any distance.
   * `glow`: ticks it can still follow a covered shard, which lights nothing for him (Ladi, 27 Nov
   * 4:32 PM: "Let's set it to 3 seconds"). `hurt`: ticks of the crawl after the wound shuts.
   */
  dark: { on: 1, rook: 1, shard: 4, brazier: 0.5, perBanked: 0.3, wisp: 0.8, her: 1, perHer: 0.25, fen: 1.5, ateTicks: 2, glow: 5, hurt: 3 },
  /** Her three lines after a save (approved wording, Ladi 27 Nov 12:48 PM). One at random. The second is Ladi's own (5 Dec 10:18 AM), in place of "Next time it has you, I keep what's left for the boy."; it has no voice take yet. */
  // Ladi's ruling (5 Dec, "I think we can just keep the one line"): only Ladi's own line. "I can't do that twice, Salvage." and
  // "That cost more than you're worth. Stay behind it." are retired by Ladi, 5 Dec (her saves should not show she has limits).
  // Said in run 4 only: a catch needs the shard, so nothing catches him in run 3 (it can only land on him and throw him clear).
  saved: ["I saved you once. There won't be a next time."],
  /** Text on the short card. Placeholder wording, not story lines. */
  /** The kill (Ladi, 27 Nov 6:27 PM: "a dramatic kill scene where the light dissipates it"): play holds this many ticks while its light tears out of it and it comes apart, then the card. The gameplay thread's pick. */
  death: { ticks: 6 },
  /**
   * After the kill, before the card: the story thread's yard brief (29 Nov, steps 12 and 13; the lines FINAL in
   * story/part2-lines-for-build.md, 29 Nov update), played on the yard until the cutscene thread has pictures. He goes
   * toward the dark for Lumi's lantern; she takes his collar and puts him on the ground; the collar lines; he pushes
   * toward the dark again; the last two; two offspring show far off; "Move."; she walks off with the boy; his fist (no
   * line: a placeholder stage note until the picture exists); he follows. Every number here is the build's pick.
   * `lantern`: where it lies, out by the broken west wall; `look`: ticks he stands first; `stride`: his walk, spent;
   * `catch`: she has his collar within this many tiles, or at `catchBy` ticks she is at his back; `down`: ticks on the
   * ground; `again`: ticks he pushes toward the dark again; a line holds `line.min` ticks or `line.per` a letter;
   * `far`: where the two show; `exit`: where she walks the boy (the gate); `fist`: ticks the stage note holds;
   * `follow`: ticks he walks before the card. `on` 0: straight to the card, and the held pictures after run 4
   * (client/part2.ts "4e") carry the scene: the gameplay thread's pick, 30 Nov, as the board can't show her face
   * or his hand closing. `on` 1 keeps this board scene, for Ladi to compare. `air` 2: the yard's own night (Ladi's pick on the
   * gameplay thread's card, 5 Dec: wind, the brazier low, the low note, the far knocks; client/main.ts heldScene "yard");
   * 1: the wreck's creak, low, until the fist (30 Nov; Ladi ruled the creak out after run 1); 0: silence throughout.
   */
  /** No wisp comes up within this many tiles of where Lumi's lantern lies (after.lantern), so its corner stays dark through runs 3 and 4. */
  lanternDark: 4,
  after: { on: 0, air: 2, lantern: [-12, 7] as const, look: 2, stride: 1.5, catch: 1.6, catchBy: 16, down: 4, again: 2, line: { min: 5, per: 0.095 }, far: [[14.6, -6], [15, 2]] as const, exit: [0, -10] as const, fist: 9, follow: 5 },
  /** The after scene's words: Ladi's order (28 Nov), FINAL; the fist has none. */
  afterLines: {
    noGlow: "No glow. So you're either dying, or you're worth something.",
    who: "Who are you?",
    deciding: "The one deciding which.",
    lantern: "I need that lantern... It was my daughter's.",
    held: "Then you should have held on to it.",
    move: "Move. I'm not saying it again.",
    /** A stage note, not a line (Ladi: no line there), until the cutscene thread draws the fist. */
    fist: "Placeholder: his hand goes to his empty hip and closes into a fist. He looks at the boy. The fist stays shut, and he follows.",
  },
  card: { won: "It's down.", again3: "Again, from the first pull.", again4: "Again, from her flare." },
  /** Where a loss in run 4 starts again: run 3's first pull (Ladi, 28 Nov 1:29 PM: "Cut #3", the gameplay thread's list item "Losing run 4 restarts run 4 only"), or 4 for her flare as before. A dial for comparing. */
  retryFrom: 3 as 3 | 4,
  /**
   * Run 3's opening. 0 (now): it starts in play, her already holding its eye, and nothing waits on him; with no help from him
   * she shoves, her light drops, and it is lost in about 9 s ("he helps unasked", the story thread's yard brief, 29 Nov; the
   * gameplay thread's interim, until its new run 3). 1: Ladi's marked first pull (27 Nov: "start the Run with Rook noticing
   * and pulling the first wisp to the Brazier"), nothing moving until he banks it. A switch to bring it back.
   */
  open3: 0,
  /**
   * TRIAL, off (the gameplay thread, 29 Nov, gameplay/part2/yard-runs-brief.md; Ladi hasn't seen it): run 3's hood.
   * `at`: lights eaten when the boy's hood comes off (0 off; 7 the gameplay thread's pick). Until then he hides at
   * `spot` on the west side, hood up, light 0: it can't see him, and her shove counts from her alone. Off, he is at
   * whichever of `hides` is farther from it, his light `light` (over hers); nothing else in what it goes for changes.
   * Rook within `cover` tiles puts it back up and the boy runs to his place beside her. Lost if it reaches him with his
   * hood off; no blast at the tenth light while it is off (covered after the tenth, the blast comes then).
   */
  /**
   * `pics` 1: as the hood comes off the room pauses (every timer stands still) for the cutscene thread's five pictures
   * (yard 22a to 23b) over the board, then `quiet` ticks of stillness before it turns in play; first time in a sitting
   * only (the gameplay thread, 30 Nov). If the pictures never report back, play goes on after `wait` ticks.
   */
  hood: { at: 0, light: 10, spot: [-11, 4] as readonly [number, number], cover: 1.5, hides: [[-11, -7], [-11, 8]] as readonly (readonly [number, number])[], pics: 1, quiet: 2, wait: 40 },
  /**
   * His pull's reach on loose light, in tiles, the same in runs 3 and 4 (Ladi, 28 Nov 6:04 AM PT: "I'd rather keep runs 3
   * and 4 reach consistent"). 8: Ladi's pick on the gameplay thread's card, "8 tiles in both runs" (28 Nov, 6:25 AM PT);
   * 10 is the engine's usual (?fight=reach:10). The scripted first pull keeps 10, so the opening is unchanged.
   */
  reach: 8,
  /** Seconds a caption stays up (in ticks). */
  captionTicks: 6,
};

// ------------------------------------------------------------------ the yard

/**
 * The crew's yard in its third state (the maps thread's plan 2, sogni/lanternfall/production/places/
 * crew-yard/, 27 Nov): a ruin 25 by 21 inside its low walls (x -12..12, y -10..10), the cold brazier
 * in the middle, the west wall breached at y 1..7, an overturned cart on the east wall at x 10..12,
 * y -5..-4 beside Solenne and the boy, and the back cart north-south against the south wall at
 * x -4..-2, y 7..10, the hoods beside it at x -6..-5, y 9..10 (the maps thread's changes, 28 Nov).
 * Lit ground (the apron) runs out past the walls, deeper in the north; past it, dark. The offspring
 * keeps to the clear ground, x -12..12, y -9..9, and off both carts.
 */
export const OY_YARD = {
  inside: [-12, -10, 12, 10] as const,
  clear: [-12, -9, 12, 9] as const,
  cover: [10, -5, 12, -4] as const,
  cage: [-4, 7, -2, 10] as const,
  hoods: [-6, 9, -5, 10] as const,
  breach: { x: -13, y: [1, 7] as const },
  /** Crates and barrels against the walls (solid; the plan's crate tiles). */
  crates: [[-11, -9], [-10, -9], [11, 9], [10, 9], [-11, 9], [-3, -9], [6, 9], [7, 9]] as readonly (readonly [number, number])[],
  /** The gate's bar, leaning on the wall east of the gateway (solid too). */
  bar: [3, -9] as const,
  /** The lit ground's edge (tiles), and how round its corners are. */
  apron: { x: 16, n: -15, s: 13, round: 3 },
};
const HALF_W = 13, HALF_H = 11;
export const OY_SIZE = { w: HALF_W * 2 + 1, h: HALF_H * 2 + 1 };
const inBox = (x: number, y: number, b: readonly [number, number, number, number]) => x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3];

/** About how far (x, y) is outside the lit ground, in tiles, negative inside (the island's edge for drawing). */
export function oyCoast(x: number, y: number) {
  const A = OY_YARD.apron, cy = (A.n + A.s) / 2, hx = A.x - A.round, hy = (A.s - A.n) / 2 - A.round;
  const qx = Math.abs(x) - hx, qy = Math.abs(y - cy) - hy;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - A.round - 0.5;
}
/** How far the lit ground's edge is from the brazier at each angle. */
export function oyOutline(a: number) {
  let r = 6;
  while (r < 40 && oyCoast(Math.cos(a) * r, Math.sin(a) * r) < 0) r += 0.25;
  return r;
}
/** How far (x, y) is outside the ground the offspring can stand on (its middle), negative inside: the clear yard, off the cart. */
export function oyRoom(x: number, y: number) {
  const C = OY_YARD.clear;
  const out = Math.max(C[0] - 0.5 - x, x - C[2] - 0.5, C[1] - 0.5 - y, y - C[3] - 0.5);
  const off = (K: readonly number[]) => Math.max(K[0]! - 0.5 - x, x - K[2]! - 0.5, K[1]! - 0.5 - y, y - K[3]! - 0.5);
  return Math.max(out, -off(OY_YARD.cover), -off(OY_YARD.cage));
}

/** The yard as map rows: open ground inside the walls, everything else solid (the dress draws the walls, carts and the rest), the brazier, and the starts. */
export function yardRows(): string[] {
  const Y = OY_YARD;
  const g: string[][] = Array.from({ length: OY_SIZE.h }, (_, by) =>
    Array.from({ length: OY_SIZE.w }, (_, bx) => {
      const x = bx - HALF_W, y = by - HALF_H;
      const crate = Y.crates.some(([cx, cy]) => cx === x && cy === y) || (x === Y.bar[0] && y === Y.bar[1]);
      return inBox(x, y, [...Y.inside]) && !inBox(x, y, [...Y.cover]) && !inBox(x, y, [...Y.cage]) && !inBox(x, y, [...Y.hoods]) && !crate ? "." : "!";
    }),
  );
  const put = (x: number, y: number, ch: string, what: string) => {
    if (g[y + HALF_H]?.[x + HALF_W] !== ".") throw new Error(`solenne-yard: ${what} at ${x},${y} is not on open ground`);
    g[y + HALF_H]![x + HALF_W] = ch;
  };
  put(OFFSPRING.rook[0], OFFSPRING.rook[1], "1", "Rook's start");
  put(OFFSPRING.solenne[0], OFFSPRING.solenne[1], "2", "Solenne's start");
  return g.map((r) => r.join(""));
}
