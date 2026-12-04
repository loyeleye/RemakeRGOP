// Arc 1, Part 3, played through: "the first deal" (Ladi, 3 Dec, 7:07 PM PT: "You can keep working on building part 3
// build while the story thread figures out the last story bits for part 2"). Built by the gameplay thread on its own
// branch while the build thread finishes Part 2. The order of pieces is the story thread's outline
// (story/a1p3-outline-2dec.md, 2 Dec) and the gameplay thread's run plan (docs/lanternfall/workflow/a1p3-run-cards-v5.md).
// As in Part 2 (client/part2.ts), every piece starts as a card with its words and how much of it is ruled, and a card
// gives way to its run, walk or pictures as each is built. Marks follow the run plan: Ladi's rulings are named as his,
// the rest is draft.

import type { Piece } from "./part1.js";

export const PART3: Piece[] = [
  { id: "3-1", name: "The price", kind: "card", card: { heading: "The price", summary: "The Fixer's back room, the lift's column through the window. Solenne tells him straight that she is selling him to the order; he agrees, because inside the walls no ward can find a man with no glow, and he means to reach the lift. The Fixer will arrange the sale like crates. It takes some days, and his price is work: one of the order's beacons, out in the wreck lands, is burning low.", ruled: "Part ruled: the price is for his whereabouts and the decree says he must come willingly (Ladi). The staging and lines are the story thread's draft." } },
  // Run 1 (engine/p3run1.ts) on the maps thread's beacon board, top-down for now (client/p3proto.ts). Every number is a dial (?p3=).
  { id: "3-r1", name: "Run 1, the gathering", kind: "run", p3run: 1, card: { heading: "Run 1, the gathering", summary: "Scouting the beacon dark. The full ones sleep at the post's foot; the hungry ones walk the edge of its glow. Walk to the post, touch it, and come back to her. An offspring sees a light only where it falls: turn before you open, snuff nightshades with the beam, and bait a gap in the ring with a wisp.", ruled: "Part ruled: an offspring sees a light only where it falls (Ladi, 2 Dec, \"Only where the beam falls\"). The run's shape is the gameplay thread's draft, played top-down on the maps thread's draft board." } },
  { id: "3-2", name: "Partners", kind: "card", card: { heading: "Partners", summary: "Days of contract work while the sale is arranged. For the first time she agrees to stand in a gathering: she holds one eye at a spot they chose, and he works.", ruled: "Part ruled: beacons are kept away from civilization, and the order's crews feed them on contract (Ladi, 1 Dec). The staging is draft." } },
  { id: "3-r2", name: "Run 2, the first job", kind: "card", card: { heading: "Run 2, the first job", summary: "Bring the beacon from low to high before it goes out. \"Show me where I stand, Salvage.\" Pick her spot on the plan, lure one hungry one to it with the beam, she holds its eye, strike its back, and bank what it spills into the beacon. Every bank flares, and the ring closes in to eat.", ruled: "Draft: the gameplay thread's run plan v5. Not built yet." } },
  { id: "3-2b", name: "The top-up", kind: "card", card: { heading: "The top-up", summary: "She opens his lantern and feeds the shard. Later she asks what he wants inside the wall. \"I told you yesterday: the lift.\" \"You did.\" No apology.", ruled: "Part ruled: the top-up is cold and shown now (Ladi, 2 Dec). The lines are draft." } },
  { id: "3-r3", name: "Run 3, the canal job", kind: "card", card: { heading: "Run 3, the canal job", summary: "The same beacon from the other side, across a flooded channel with two crossings far apart. The water is a wall, and with the lantern it is a quick pull toward the post. She watches him use her shard on water.", ruled: "Part ruled: run 3 is kept, with water as the twist (Ladi, 2 Dec). The shape is draft. Not built yet." } },
  { id: "3-2e", name: "The knot", kind: "card", card: { heading: "The knot", summary: "The sale is ready. Rook holds out his wrists and ties the knot himself; she takes the rope. No line.", ruled: "Draft: moving the knot here from the end of the price is the story thread's, open for Ladi." } },
  { id: "3-3", name: "The bright district and the poor quarter", kind: "card", card: { heading: "The bright district and the poor quarter", summary: "Walked in bound. Inside the walls it looks like home, and Rook says so. A family gives a bright child to the lift, proudly; her temper, one step toward them, stopped. In the poor quarter a peddler opens a lit lamp under a ward, the ward turns and brightens, and two guards come. Rook walks under the same wards with his lantern shut and turns none. \"Where does the lift take her?\"", ruled: "Part ruled: it looks like home, and Rook says so (the bible). The rest is draft. A walk, not built yet." } },
  { id: "3-4", name: "Sold", kind: "card", card: { heading: "Sold", summary: "She leaves while the unit is still counting the children. The strong room: the cage of hooded children, the unsigned order on a hook, his lantern hung on the cage with her shard in it. Maren looks at the children and away; that night the keys land in reach.", ruled: "Part ruled: the cage stays (Ladi, 2 Dec). The staging is draft." } },
  { id: "3-4b", name: "Her light", kind: "card", card: { heading: "Her light", summary: "Three short pictures. Her light opens in the strong room's doorway. Out at the beacon, its glow drowned in hers, every head in the ring turning, the full ones waking. The wall's top, and the first dark shape over it.", ruled: "Part ruled: a brighter light shown in civilization brings an outbreak (Ladi, 1 Dec). The pictures are draft and not made yet." } },
  { id: "3-r4", name: "Run 4, pinned", kind: "card", card: { heading: "Run 4, pinned", summary: "Two offspring in through the wall's breach; she fights the unit's men in the only door; the children in the far corner. Keep them off the cage until she clears the door: bait them with your own beam, or pull the unit's stored lights out of their jars and leave them lit across the room.", ruled: "Part ruled: three runs on the cage night (Ladi, 1 Dec). The shape is draft. Not built yet." } },
  { id: "3-4w", name: "The unit's house", kind: "card", card: { heading: "The unit's house", summary: "Out through the house with the children, dark, while both offspring bury themselves in the jars' light. Doors, and the order on its hook.", ruled: "Part ruled: the house is a walk (Ladi, 1 Dec). The rest is draft. Not built yet." } },
  { id: "3-r5", name: "Run 5, his call", kind: "card", card: { heading: "Run 5, his call", summary: "The children hidden in a dark doorway at a ward's edge; one offspring between them and home. For the first time he picks her spot, under pressure, outside every ward's reach. Followers press the children; a child who pulls back the hood is shown, and the guards take them.", ruled: "Part ruled: the followers (Ladi). The shape is draft. Not built yet." } },
  { id: "3-5e", name: "Her lantern", kind: "card", card: { heading: "Her lantern", summary: "\"I came back for my light. You were next to it.\" She looks at the shard through the open shutter, shuts it with one finger, and leaves it on his hip.", ruled: "Part ruled: her line (the bible). The staging is draft." } },
  { id: "3-r6", name: "Run 6, safe-lights", kind: "card", card: { heading: "Run 6, safe-lights", summary: "Two offspring loose in the ordinary quarter, eating its safe-light braziers one by one. Lure both out through the wall's breach, where the beacon's glow takes them home, and keep braziers alive between lures. What he keeps alight stays lit in the last picture.", ruled: "Part ruled: he has to lure them out (Ladi, 2 Dec). The shape is draft. Not built yet." } },
  { id: "3-6w", name: "The carry", kind: "card", card: { heading: "The carry", summary: "In through the breach into the dark quarter, the lift's light already climbing. He carries a child to a door that opens a crack. Solenne walks through and keeps walking. No lines.", ruled: "Draft: the story thread's. A walk, not built yet." } },
  { id: "3-7", name: "The name, the courier, the order", kind: "card", card: { heading: "The name, the courier, the order", summary: "\"You left me.\" \"Yes.\" \"You'll do it again.\" \"Yes.\" He says Hesta's name for the first time: \"That bitch- Granny Hesta is still alive?\" The courier comes openly: his daughter is waiting. Last, the order: unsigned, it describes a lamplighter with no glow and a lantern with one pane missing, who must come willingly.", ruled: "Part ruled: her line about Hesta is FINAL, the courier then the order, and ending Arc 1 on the order are Ladi's. The rest is draft." } },
  { id: "end", name: "End of Arc 1", kind: "card", card: { heading: "End of Arc 1", summary: "The order, read. Arc 1 ends here.", ruled: "Part ruled: Arc 1 ends on the stolen order (Ladi).", end: true } },
];

export const piece3Index = (id: string) => PART3.findIndex((p) => p.id === id);

const KEY = "lanternfall.part3";

/** The piece of Part 3 he is on (its index), or -1 if it was never started here. */
export function loadPlace3(): number {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as { at?: string } | null;
    return v?.at ? piece3Index(v.at) : -1;
  } catch {
    return -1;
  }
}

export function savePlace3(i: number) {
  try {
    if (i < 0) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, JSON.stringify({ at: PART3[i]!.id }));
  } catch {
    /* storage blocked: the place lasts this page only */
  }
}
