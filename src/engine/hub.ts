// Arc 1 Part 2, the hub: the Fixer's place, visited between the city's jobs (Ladi, 4 Dec 2026: "We can call fixers
// place the hub"). The board is the maps thread's draft (docs/lanternfall/maps/part2-hub/build/hub.json on its
// branch): a front room off his street door, a walled yard behind. The words are the story thread's, on main:
// docs/lanternfall/part2-fixer-questions.md (the question lists; every line agreed by Ladi, not yet played) and
// docs/lanternfall/part2-city-hub-beats.md, "VERSION 2 WORKED THROUGH" (the first night and the last; draft, so
// marked). The Fixer's lines are long on purpose and are never split, trimmed or reworded here.
//
// How a visit plays: Rook walks the room freely. Standing at the Fixer opens a short list in the box at the bottom.
// A follow-up row appears only after the question above it has been asked; asked rows drop; unasked rows carry to
// later visits. The last row is Rook asking for the work, and it starts the job. The first night opens with its
// scene (he pays Rook; she is at the street window, her hand out; the Fixer asks once; she leaves). The second and third open, at
// the Fixer, with a question that is always asked. The last night is a scene with no list. The lounge upstairs and
// the arena behind the yard's gate are not built: the stair and the gate are shut.

export type XY = readonly [number, number];
export type Visit = 1 | 2 | 3 | 4;

/** The maps thread's rows (hub.json): see `HUB_LEGEND`. The street door is at the frame's (0, 0); x east, y south. */
export const HUB_ROWS = [
  "                  ",
  "#########GG#######",
  "#kkkkk,,,,,,,,,,,#",
  "#kkkkk,cc,,,,,l,,#",
  "#,,,,,,cc,,,,,,,,#",
  "#,,,,,,,,,,,,,,,,D",
  "#,,,,,,,,,,,,,,,,#",
  "J,,,,,,,,,,,,,,,,#",
  "J,,,,,,,,,,,,,,,,#",
  "#,,,,,,,,,,,,,,,,#",
  "#,,,,,,,,,,,,,,,,D",
  "#cc,,,,,,,,,,,,,,#",
  "#cc,,,,,,,,,,,,,,#",
  "#######vvvv##B####",
  "#......CCCC......#",
  "#......CCCC......#",
  "#................#",
  "#................#",
  "#SS.......TTTTT..#",
  "#SS.......TTTTT..#",
  "#^^..............#",
  "#^^..............#",
  "#^^...b..........#",
  "#................#",
  "###EEww###########",
  "__________________",
];

/** What each letter is: "." the room's boards, "," the yard, "#" wall, "E" the street door, "w" the street window, "C" his counter, "S" the stove, "T" the trestle table, "b" a bench, "B" the back door, "^" the stair up, "v" the high back window, "k" the cart, "c" crates, "J" the jobs board, "G" the gate to the dark field, "D" a spare door, "l" the yard's lamp, "_" his street. */
export const HUB_LEGEND = { floor: ".,B", street: "_" };

export const HUB = {
  shrine: "hub",
  title: "The hub",
  frame: { x0: -4, y0: -24 },
  /** A beat (ms): a walk's pace. */
  beatMs: 400,
  /** The maps thread's spots (hub frame; a tile is its floor). */
  spots: {
    enter: [-1, -1] as XY,
    solenne: [1, -1] as XY,
    solenneBack: [0, -1] as XY,
    /** Where a figure leaving by the street door is last seen (the west leaf, the east leaf). */
    doorWest: [-1, -1] as XY,
    doorEast: [0, -1] as XY,
    rookStove: [-1, -6] as XY,
    /** Where she stands on the last night once she is in (the cutscene thread's ask, 8 Dec, for its picture of the looks; Ladi: "we can ask the build thread to reposition them"): east of Rook, south-west of the Fixer. */
    solenneLast: [3, -4] as XY,
    fixer: [4, -8] as XY,
    rookAtCounter: [4, -7] as XY,
    stairFoot: [-3, -1] as XY,
    /** Where Rook stops on the first night, in front of her. */
    rookFirst: [1, -3] as XY,
    /** The high back window (the lift's lit column in it). */
    backWindow: [4, -11] as XY,
  },
  /** How near the Fixer he must stand for the list (tiles), and how near a tap on the Fixer must land. */
  reach: 2,
  /** Seconds: the coin counted into Rook's hand; her hand out before the Fixer speaks; a figure at the door before it is gone; Rook's look at the back window; the last night's bell before the first comes down, between two of them, the looks, and the hold on "How much?". */
  /** The first night's film (engine/film.ts) in place of the walk-up, her hand, the Fixer's ask, her answer and her exit; null plays them in the room with the hub-hand strip. */
  film: "hand" as "hand" | null,
  hold: { coin: 2.6, hand: 2.2, /** The strip's three bands, one at a time, before the Fixer speaks. */ strip: 5.2, door: 0.8, look: 2, bell: 1.6, file: 1.2, looks: 3, end: 2.5, /** The last night: the two looks (the second 1.2 s in, then held); Rook weighing it (the halves meet, his eyes move at 1.5 s, held 1.5 s more); the map again for a breath before she turns; and how long her "How much?" stands in its box before the black. */ twoLooks: 3.6, weighs: 3.6, breath: 0.6, price: 2 },
  /** The most beats to wait for a walk, or for the page to say a line has been read, before going on anyway. */
  most: 60,
  /** A line's longest wait (seconds): `base`, and `perChar` more a letter (the box types it, then holds it). */
  read: { base: 2.6, perChar: 0.07 },
  /** Tiles on the screen's short side. */
  viewSpan: 15,
  phoneSpan: 12,
  /** The list's heading, the row that closes it, and the stand-in for the look there is no clip for yet. */
  ask: { text: "Ask the Fixer", no: "Not now" },
  /** Who files out on the last night (stand-ins until the lounge upstairs is built). */
  crowd: ["Zohra", "Hob", "The porter", "A carrier"],
  /** Where each of them stands when the bell goes (hub frame), nearest the street door first. */
  crowdAt: [[-1, -3], [2, -4], [7, -3], [10, -3]] as XY[],
};

export type HubLine = { who: "Rook" | "The Fixer" | "Solenne" | ""; text: string; draft?: true };
const R = (text: string): HubLine => ({ who: "Rook", text });
const F = (text: string): HubLine => ({ who: "The Fixer", text });

/** A row of the list: Rook's question, the Fixer's answer, the visit it first shows on, what it waits for, and the row that follows it. */
export interface HubQ {
  id: string;
  visit: Visit;
  ask: string;
  answer: HubLine[];
  /** "gate": once run 7's gate has been played. "noSign": only if he did not find the sign on the day walk (where she has told him already). */
  when?: "gate" | "noSign";
  /** The row above it: shown only once that has been asked. */
  after?: string;
  /** Always asked, at the Fixer, before the list first opens on its visit (Ladi, 5 Dec: "First way-up line can always be asked"). Take the flag off and it is an ordinary row again. */
  opens?: true;
}

/** The questions (part2-fixer-questions.md, take 2; agreed by Ladi 4 Dec 11:31 PM, but for the two answers marked draft). */
export const HUB_QS: HubQ[] = [
  // Added 5 Dec (the file's "ADDED 5 Dec"): the way up. Rook's first two questions and the Fixer's skiff answer are Ladi's word for word; Rook's skiff question is agreed; the Fixer's first two answers are the story thread's draft, so marked.
  { id: "way", visit: 1, opens: true, ask: "I need to get back up to my island in the sky as soon as possible. Do you know a way up?", answer: [{ ...F("The only one I know of is the lift, and that's behind the order's wall, the same wall my crates are going to tonight, so you'll see it for yourself. I should tell you though, it doesn't carry people like you and me."), draft: true }] },
  { id: "other", visit: 1, after: "way", ask: "Is there another way besides the lift? Is this the only one?", answer: [{ ...F("As far as anyone here knows, yes. There are people who've gone looking for another one over the years, but I've never heard of anybody finding one."), draft: true }] },
  { id: "skiff", visit: 1, after: "other", ask: "What about a sky skiff? Is there one down here?", answer: [F("Well, we don't have those down here... You would need a lot of light to hold up a skiff and any light that bright would be sure to bring trouble.")] },
  { id: "fell", visit: 1, ask: "Have others fallen out of the sky?", answer: [F("There have been several over the years, though most of them don't make the drop, I'm afraid.")] },
  { id: "children", visit: 1, after: "fell", ask: "Were any of them children?", answer: [F("Some of them were, yes. Some of those children were taken in by folks here, and the others didn't have such a lucky fate, I'm sorry to say.")] },
  { id: "girl", visit: 1, after: "children", ask: "My daughter's nine. Has a girl come down these last few nights?", answer: [F("No, I've heard nothing about a girl, and that's the kind of thing people bring to me. I'm sorry, I wish I had more for you.")] },
  { id: "her", visit: 1, ask: "Who is she?", answer: [F("Solenne is who this city sends for when someone's lost out past the lamps and nobody else will go after them. They usually come to me first, and she charges for it.")] },
  { id: "group", visit: 1, after: "her", ask: "The crew said she did something to another group.", answer: [F("Ah, that. There was a crew here who used to go out hunting offspring, led by a man with a good deal of light in him, and his wife and child came to me because they wanted him home. So Solenne took their sight for a few days, here in the city before they could leave, and told them to stay out of her area.")] },
  { id: "city", visit: 1, ask: "What is this city?", answer: [F("It's a dim light in the depths of darkness, I suppose you'd say. Everyone here is just as afraid of a bright light as they are of total darkness, so they build down under the wrecks and in between them, where their lamps won't carry.")] },
  { id: "people", visit: 1, after: "city", ask: "What are the people like?", answer: [F("Careful, mostly. They've all lost somebody to the dark or to a light that was too bright, so they'll look after their own street and they won't ask your business, but show a light out in the open and you'll hear every shutter on the row closing.")] },
  { id: "order", visit: 2, when: "gate", ask: "What is the order?", answer: [F("They're the people behind that wall, and they hold the lift, so anything that goes up or comes down goes through them. They keep a kind of peace down here as well, and people pay for it one way or another.")] },
  { id: "good", visit: 2, after: "order", ask: "Are they good or bad?", answer: [F("That depends a great deal on who you ask. There are families here who'll tell you the order is the only reason this city is still standing, and there are others who keep their children hooded because of it.")] },
  { id: "offspring", visit: 2, ask: "What are the offspring?", answer: [F("Nobody really knows, as far as I can tell. They're a part of something greater and a good deal stronger than they are, but what that thing is, I've never met anyone who could say.")] },
  { id: "shadows", visit: 2, after: "offspring", when: "noSign", ask: "What are the shadows?", answer: [F("Those were people, apparently, before their light was taken. What's left of them wants a body with no light in it, so they'll come for you, where the rest of us only have to hold up a lamp.")] },
];

/** The question always asked before the list, at the Fixer (the second and third visits). */
export const HUB_OPENER: Partial<Record<Visit, HubLine[]>> = {
  2: [R("Could a man get through that gate, the way your crates did?"), F("The gate opens for what the order has sent for, Rook, and it sent for my crates."), F("If it ever sends for a man, I expect I would hear of it before he did.")],
  3: [R("She said later. She hasn't come."), F("I don't know where she is, I'm afraid. She doesn't tell me where she goes and I've never thought it my place to ask, but she said she'd be back, so I'd expect her.")],
};

/** The last row: Rook asking for the work (its row, then what is said; the job starts after). */
export const HUB_WORK: Record<1 | 2 | 3, { ask: string; lines: HubLine[] }> = {
  1: { ask: "I'm ready.", lines: [] },
  2: { ask: "Is there more work?", lines: [F("The shops on the lamp line would pay to have their lamps lit through curfew tomorrow, if you want it."), R("I'll light your lamps. When that gate sends for anything, I want to hear it from you."), F("You will.")] },
  // The third line is the story thread's (5 Dec; agreed by Ladi the same night, "Those draft lines look good. Can you voice the non-thoughts?"), after Ladi's "It's hard to tell what the objective is of run 9": the job, its deadline and
  // its hard part in the Fixer's mouth, as his other two offers name theirs. Unvoiced until its take is in.
  3: { ask: "Is there more work?", lines: [F("There is, across the water tomorrow night, if you want it."), R("I'll take it."), F("It's my warehouse on the far bank. The brazier in the yard has gone cold, and I've buyers coming at the tower's bell who won't stand about in a dark yard, so I'd want it burning before then. There are lights loose all through the alleys round it, and one of those alleys is flooded, I'm afraid.")] },
};

const D = (l: HubLine): HubLine & { draft: true } => ({ ...l, draft: true });
/** The first night and the last (the story thread's draft, for Ladi to judge by playing them; "I'll be back later." and "How much?" are Ladi's own). The lines in brackets stand in for what there is no clip for yet. */
export const HUB_SCENE = {
  hand: D({ who: "", text: "(She turns from the window and holds out her gloved hand to him, palm up.)" }),
  /** Opens with her name at Ladi's word (5 Dec, 5:29 PM: "Fixer's line right after that should be \"Solenne, it's yours of course...\""). */
  stay: D(F("Solenne, it's yours, of course - but I've got crates that have to be at the order's gate tonight and half the lamps on that street have gone out, so could it stay out with him for one more night?")),
  later: D({ who: "Solenne", text: "I'll be back later." }),
  offer: D(F("That's a lamplighter's staff, isn't it? If you'd walk my crates to the gate tonight and keep the lamps lit on the way, I'd pay you for it.")),
  walk: D(R("I'll walk them.")),
  bell: D({ who: "", text: "(The curfew bell. The lounge comes down the stair and files out by the street door.)" }),
  handAgain: D({ who: "", text: "(She comes in against them, and holds out her gloved hand to him, as on the first night.)" }),
  news: D(F("They are saying at the wall that the order will pay well to know where a man has got to, one with no glow, who fell out of the sky.")),
  price: D({ who: "Solenne", text: "How much?" }),
};

/** The rows as the board reads them: floor, wall, or off the board. */
export function hubRows(): string[] {
  return HUB_ROWS.map((row) => [...row].map((ch) => (HUB_LEGEND.floor.includes(ch) ? "." : ch === " " || ch === "_" ? " " : "#")).join(""));
}

/** A hub-frame tile as a board tile. */
export const hubTile = (at: XY) => ({ x: at[0] - HUB.frame.x0, y: at[1] - HUB.frame.y0 });

/** The rows open on a visit: every row of this visit or an earlier one that has not been asked, whose row above has been, and whose condition holds. */
export function hubList(visit: Visit, asked: readonly string[], o: { gate: boolean; sign: boolean }): HubQ[] {
  return HUB_QS.filter((q) => q.visit <= visit && !asked.includes(q.id) && (!q.after || asked.includes(q.after)) && (q.when === "gate" ? o.gate : q.when === "noSign" ? !o.sign : true));
}
