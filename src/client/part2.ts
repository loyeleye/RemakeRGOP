// Arc 1, Part 2, played through: the wake to the first kill, with no trip back to the menu
// (Ladi, 27 Nov 10:37 PM: "Let's start building out part 2 up to and including run 4"). The order
// of pieces is the story thread's yard brief (story/part2-yard-brief.md, 29 Nov; Ladi's go-ahead
// 8:37 AM), which replaced the den: the cage, the pricing and the burning are cut. Like Part 1 (client/part1.ts), a piece is a run or a
// card, and a card is either its words (a scene not built yet) or held pictures where the cutscene
// thread has pictures Ladi locked. Captions carry only the lines the story thread marks FINAL
// (story/part2-lines-for-build.md); draft lines stay in the cards' words until Ladi picks them.
// Runs 3 and 4 are the one fight room (server/offspring.ts), which hands 3 to 4 on her flare: two
// pieces, so the saved place moves on to run 4 by itself. His place is kept in this browser.

import { OFFSPRING } from "../engine/offspring.js";
import { RUN1 } from "../engine/run1.js";
import { RUN2 } from "../engine/run2.js";
import type { StoryView } from "../engine/protocol.js";
import type { Held, Piece } from "./part1.js";
import type { FbSound } from "./fb-sfx.js";

const DRAFT = "Draft: not ruled by Ladi yet.";

/** The open walk from the yard to run 5 replaces road pictures 1 to 3 (a rough version, for Ladi to play the feel). false: the four pictures, as before. */
export const ROAD_WALK = true;

export const PART2: Piece[] = [
  // The first flashback (story/flashback1-brief.md, the story thread's plan of 29 Nov, 10:55 PM): between Part 1's drop and
  // the wake. Timed pictures in the past look (PASTS below), never tapped, words cards until the pictures exist; its run in
  // the middle, then the rest of the pictures and black.
  { id: "f1", name: "The flashback", kind: "card", scene: "past", card: { heading: "Before", summary: "A girl jumps toward a pool, surfaces to cheering, trims lamps with a friend, has her collar put straight, and hears the call for novices to go below.", ruled: "Part ruled: the flashback's place, its timed form, and a played run that is not the point are Ladi's. Its pictures and the sister's line are draft and not made yet." } },
  // Its run (server/trial.ts): the gameplay thread's trial, Ladi's yes for the demo (30 Nov), on run 2's yard as a stand-in court.
  { id: "f1t", name: "The flashback: the trial", kind: "run", trial: true },
  { id: "f1b", name: "The flashback: chosen", kind: "card", scene: "past", card: { heading: "Before, chosen", summary: "Chosen, she finds her sister and her friend in the crowd; her sister warns her; at the muster at dawn an officer calls her name.", ruled: "Part ruled: ending on \"Here!\" is Ladi's. The pictures, the sister's line and the officer's wording are draft." } },
  // Pictures A2 to A5 (locked by Ladi); A1 is the black.
  { id: "0", name: "The wake", kind: "card", scene: "held", card: { heading: "The wake", summary: "Black, the last light of Part 1 going out. Rook on his back in a new net in a rotten wreck, Lumi's dark lantern beside him. \"She sent me the long way.\" He sits up: \"Ground doesn't just go. Not like that.\"", ruled: "Part ruled: the net, the lantern beside him and both thoughts are Ladi's. Pictures A2 to A5 are unlocked for a second review (Ladi, 30 Nov)." } },
  // Run 1 (server/run1.ts): the gameplay thread's second design, after Ladi's ruling that light snuffs nightshades; the maps thread's wreck.
  { id: "1", name: "Run 1, the dark run", kind: "run", run1: true },
  // Pictures B1 (v2), B2 (v2), B3, locked by Ladi. Outrider's two lines are draft, so none is shown.
  { id: "1e", name: "The lamps find him", kind: "card", scene: "held", card: { heading: "The lamps find him", summary: "Lamps come through the gap toward his light. Outrider looks up at the net, not at him, then comes down with the grin.", ruled: "Part ruled: that somebody says the rope is new is Ladi's. Outrider's lines are draft and not in yet. The three pictures are unlocked for a second review (Ladi, 30 Nov)." } },
  // The camp walk (server/camp.ts): the maps thread's warm camp, the gameplay thread's brief, the story thread's lines (drafts marked).
  // The maps thread's plan 2 (approved by Ladi, 1 Dec): the walk comes first. He comes in at the gate with the crew, the bowl and the lantern are taps
  // (the lantern picture, C6, is held over the walk at the lantern man), and sitting at his place apart ends it into night 1's one picture.
  { id: "1-2b", name: "The camp walk", kind: "walk", camp: true },
  // The first night at the fire (the shot list's 1 to 6, story/part2-yard-shot-list.md): camp C1, C2 (v2), C6, yard 4 and 5, camp C3, all locked by Ladi. The lines are draft, so none is shown.
  // After the camp walk now, with yard 5 alone (he looks up at the black and asks; the lift lines over it). The summary is the story thread's DRAFT (1 Dec).
  { id: "1-2a", name: "The first night at the fire", kind: "card", scene: "held", card: { heading: "The first night at the fire", summary: "At his place apart, Rook looks up at the black where the sky should be, and asks if there is a way back up. The lamp hand names the lift; the cook says it is the order's and not for them, and asks who he has up there.", ruled: "The lines are the story thread's set, agreed by Ladi (7 Dec). The picture is unlocked for a second review (Ladi, 30 Nov); this summary is the build's." } },
  // Ladi's order (1 Dec, 4:29 PM, on the story thread's card: "Lamp run, then night 2, then run 2"): after night 1 a day passes into dusk
  // at the camp and Outrider gives the first ask at the gate (server/day.ts; the story thread's draft, lines marked); then the lamp run
  // with the boy down the border road (server/border.ts; the gameplay thread's design, lines draft); then back to camp for night 2.
  { id: "day", name: "The day at the camp, into dusk", kind: "walk", camp: "day" },
  { id: "border", name: "The lamp run with the boy", kind: "run", border: true },
  // The second night on the camp board (server/night2.ts; the maps thread's plan 3, approved by Ladi, 1 Dec): the crew on the seats with the tune going, his seat in
  // the ring, yard 9 and 10 held over the board, the talk of "she" and Outrider's ask as speech, and the bar coming off the gate. It takes the place of the two
  // picture cards (1-2e and 1-2c), which are kept past the end: ?part2=1-2e and ?part2=1-2c still open them.
  { id: "night2", name: "The second night at the fire", kind: "walk", camp: "night2" },
  // After the second ask the gate opens, and they walk the lit posts to the ruin (server/border.ts, its walk; the maps thread's plan 4).
  { id: "borderwalk", name: "The border road", kind: "run", border: "walk" },
  // Run 2 (server/run2.ts): the gameplay thread's numbers, the maps thread's board, the crew's barks drafts (marked).
  { id: "2", name: "Run 2, the crew's brazier", kind: "run", run2: true },
  // The brief's step 7 (the shot list's 13 to 18): camp D6, yard 14, den E2 (the eye) and yard 15 to 18, all locked by Ladi.
  { id: "2-3", name: "The offspring comes", kind: "card", scene: "held", card: { heading: "The offspring comes", summary: "The lit brazier was the lure: they were calling an offspring down, and it comes. The crew strike its back and nothing happens. Outrider grabs Lumi's lantern, and it ends up out in the dark of the yard.", ruled: "Part ruled: the lure and the lantern ending in the dark are Ladi's; the strike on its back is a draft. The pictures are unlocked for a second review (Ladi, 30 Nov)." } },
  // The brief's step 8 (the shot list's 19a to 21): yard 19a to 19d, 20 and 21, locked by Ladi (29 Nov).
  { id: "2-3b", name: "She arrives", kind: "card", scene: "held", card: { heading: "She arrives", summary: "A hooded figure walks in through the gate while the crew run out past her. She holds it off, her light up and its eye on her, and the crew hide and watch.", ruled: "Part ruled: her arriving with it and the crew hiding are Ladi's. The pictures are unlocked for a second review (Ladi, 30 Nov)." } },
  { id: "3", name: "Run 3, keep it off them", kind: "run", fight: 3 },
  { id: "4", name: "Run 4, the first kill", kind: "run", fight: 4 },
  // After the fight and the fist (the brief's steps 12 and 13; the shot list's 26 to 39), in held pictures: play ends at the kill (OFFSPRING.after.on 0, the gameplay thread's pick, 30 Nov). Her lines and his are FINAL. No music, and nothing under the fist.
  { id: "4e", name: "After the fight", kind: "card", scene: "held", card: { heading: "After the fight", summary: "He goes toward the dark for the lantern. She takes him by the collar and puts him on the ground, and they speak. Two more offspring show far off. \"Move. I'm not saying it again.\" His hand goes to his empty hip and closes into a fist; he looks at the boy; the fist stays shut, and he follows.", ruled: "Ruled: the collar, the lines and their order, the two far off, the fist with no line are Ladi's. The pictures are unlocked for a second review (Ladi, 30 Nov)." } },
  // The open walk from the yard to run 5 (Ladi, 28 Dec: "I think we can use the road run 4 to 5 as the open walk. It goes right after
  // the cutscene."; the first play brief in the open-walks doc): a rough version on a plain board, in place of road pictures 1 to 3.
  ...(ROAD_WALK ? [{ id: "4w", name: "The road out (open walk, rough)", kind: "walk" as const, roadwalk: true as const }] : []),
  // The road from the yard to run 5 (the story thread's docs/lanternfall/part2-road-to-the-city.md; Ladi, 3 Dec): four full-screen
  // stills with no words, a night and a day going by (HELD2 below). The card is what shows if the stills are ever taken out.
  { id: "1-2d", name: "The road", kind: "card", scene: "held", card: { heading: "The road", summary: "Four pictures and no words. Night: three figures leave the yard in a line, and only the boy looks back. Grey dawn: they pass through an old camp in the wreck field, taken long ago. Midday: on a bank between black water Rook looks back, and far off a black funnel joins the cloud to the ground. Late afternoon: at a milestone the boy puts a finger on a worn metal plate.", ruled: "Ladi asked for stills of the road here, said yes to drawing these four, and locked the pictures (3 Dec)." } },
  // Section 1 of the story thread's docs/lanternfall/part2-after-run4-beats.md (1 Dec).
  { id: "1-2f", name: "On the road", kind: "card", card: { heading: "On the road", summary: "He follows her and the boy from the yard, and nothing is said: for the lift, and because he has no idea where he is, the crew are gone, and the city has people and light.", ruled: "Why he follows is Ladi's. The four lift lines that were here moved to the day walk between runs 5 and 6 (Ladi, 2 Dec, by the story thread). Her name is not on this card: nobody says it until camp 2." } },
  // Run 5 (server/wayside.ts): the gameplay thread's part2-runs5-9-build-brief.md (1 Dec) on the maps thread's wayside fire. Every number is a placeholder dial (?p2=, and the debug menu).
  { id: "5", name: "Run 5, the first wayside fire", kind: "run", wayside: 5 },
  // Section 2 of the story thread's docs/lanternfall/part2-after-run4-beats.md (1 Dec).
  { id: "5e", name: "Camp 1", kind: "card", card: { heading: "Camp 1", summary: "Over the food Rook says the first three lines of the creed alone and leaves \"No light goes out alone.\" unsaid. Solenne turns and looks at the fire for the first time, and says nothing. The boy looks from one to the other.", ruled: "A draft Ladi approved (\"Your plan works\"). No pictures yet." } },
  // Run 6 (server/wayside.ts): the gameplay thread's brief (1 Dec) on the maps thread's culvert, the fight's offspring. Every number is a placeholder dial (?p2=, and the debug menu).
  // The day walk between runs 5 and 6 (Ladi's yes, 3 Dec): four stretches with a cut between them.
  { id: "dw1", name: "The day walk: morning", kind: "walk", daywalk: 1 },
  { id: "dw2", name: "The day walk: the rise", kind: "walk", daywalk: 2 },
  { id: "dw3", name: "The day walk: the hamlet", kind: "walk", daywalk: 3 },
  { id: "dw4", name: "The day walk: dusk", kind: "walk", daywalk: 4 },
  { id: "6", name: "Run 6, the second wayside fire", kind: "run", wayside: 6 },
  // Section 3 of the story thread's docs/lanternfall/part2-after-run4-beats.md (1 Dec).
  { id: "6e", name: "Camp 2", kind: "card", card: { heading: "Camp 2", summary: "Fen tries the creed: \"The sun gave light, and the light owes us. The bright were born to carry it. The rest carry the bright ones about when they're tired. What the dark asks for, we give with our hands open, so it can see we've got nothing.\" He ends the line Rook broke off his own way, then stops and waits; nobody says the fourth line. Rook thinks: \"Lumi would have corrected every word.\" Fen: \"I'm Fen, by the way, in case you were wondering, which you weren't, I can tell.\" Solenne is silent, one step nearer the fire.", ruled: "A draft Ladi approved (\"The draft looks alright\"). No pictures yet; not voiced yet." } },
  // Section 4 of the story thread's docs/lanternfall/part2-after-run4-beats.md (1 Dec).
  { id: "c1", name: "The wreck city", kind: "card", card: { heading: "The wreck city", summary: "The first wide sight of the city. At Fen's mother's door the Fixer greets them: \"Ah, so you made it out.\" She calls the boy and he runs to her. She sees blood on him; he says it is Rook's. She sends him in to wash, thanks the three and goes in. The Fixer hands Solenne a bag of coin and she leaves for the hub without a word. The Fixer thanks Rook; Rook asks whether he paid her for Fen; the Fixer answers, and says what people call him.", ruled: "Ladi's own scene and words (4 Dec). No pictures yet." } },
  // Run 7 (server/city.ts): the gameplay thread's part2-runs5-9-gameplay-v3.md (1 Dec) on the maps thread's wreck city. Every number is a placeholder dial (?p2=, and the debug menu).
  // The hand-over on the city's board (the card above is passed over while it is on).
  { id: "c1m", name: "The wreck city: the hand-over", kind: "walk", arrival: true },
  // The hub (server/hub.ts): the Fixer's place between the city's jobs, on the maps thread's board. The question lists are the story thread's
  // part2-fixer-questions.md (agreed by Ladi, 4 Dec); the first night and the last are its draft (part2-city-hub-beats.md, "VERSION 2 WORKED THROUGH").
  { id: "h1", name: "The hub: the first night", kind: "walk", hub: 1 },
  { id: "7", name: "Run 7, the Fixer's job", kind: "run", city: 7 },
  // Section 5 of the story thread's docs/lanternfall/part2-after-run4-beats.md (1 Dec).
  // 7e is played inside run 7's end now (the story thread, ruled by Ladi 11 Dec: "One still, no lines"): the crack in the gate as the
  // crates go in (PANELS["run7-crack"]), then the gate shuts on the map. The coin is the hub's (4 Dec). This card only names it in the list.
  { id: "7e", name: "The gate", kind: "card", card: { heading: "The gate", summary: "Hands inside the order's great gate take the crates, and it shuts with Rook outside.", ruled: "Ruled by Ladi (11 Dec): one still, no lines, played at the end of run 7. What Rook asks about the gate is played at the hub, next." } },
  { id: "h2", name: "The hub: after the gate", kind: "walk", hub: 2 },
  // A run card until the run is built (Ladi, 1 Dec, 7:44 AM: "apply the workflow to the rest of part 2"). Every number is the gameplay thread's placeholder. the gameplay thread's part2-runs5-9-build-brief.md (1 Dec).
  { id: "8", name: "Run 8, the lamp line", kind: "run", city: 8 },
  // Section 6 of the story thread's docs/lanternfall/part2-after-run4-beats.md (1 Dec).
  // Played on run 8's street (engine/city8.ts LANTERN; Ladi, 6 Dec: "Can we build out Part 2, 8E?"); it was a text card. Her four lines are Ladi's ruled ones ("I like this also").
  { id: "8e", name: "The shuttered lantern", kind: "walk", city: 8, lantern: true },
  { id: "h3", name: "The hub: after the lamp line", kind: "walk", hub: 3 },
  // Run 9 (server/city9.ts): the gameplay thread's part2-runs5-9-gameplay-v3.md (1 Dec) on the maps thread's wreck city. Every number is a placeholder dial (?p2=, and the debug menu).
  { id: "9", name: "Run 9, the shuttered lantern", kind: "run", city: 9 },
  // Section 7 of the story thread's docs/lanternfall/part2-after-run4-beats.md (1 Dec); the end of Part 2.
  // The last night at the hub: the hook, played on the board (it was a text card).
  { id: "h4", name: "The hub: the last night", kind: "walk", hub: 4 },
  // The teaser after "How much?" and the black (Ladi, 6 Dec: "The teaser is in, let's start building it"): the crew's camp, the lamps going out. Before the end card, which closes the chain.
  { id: "teaser", name: "After the end: the camp", kind: "walk", teaser: true },
  { id: "end", name: "End of Part 2", kind: "card", card: { heading: "End of Part 2", summary: "\"How much?\" Part 2 ends on her answer to his test.", ruled: DRAFT, end: true } },
  // Past the end, so the chain never reaches them: the second night and the ask as picture cards, as they were before the camp board staged them (night2 above).
  // The second night (the shot list's 7 to 11): yard 7 to 11, locked by Ladi on 29 Nov. Lines are draft.
  { id: "1-2e", name: "The second night", kind: "card", scene: "held", card: { heading: "The second night", summary: "They play their tune, the boy close by with his hood up: the tune Lumi hums at home. Rook's brows lift, his boot keeps time and goes still. Then the fire goes quiet and they speak of a woman who hunts them.", ruled: "Part ruled: the tune, Lumi humming it at home, and the crew's fear of her are Ladi's. The pictures are unlocked for a second review (Ladi, 30 Nov); the lines are draft." } },
  // Pictures D1 to D4, locked by Ladi. The cook's and the gate man's lines are draft, so not shown; their sounds are in.
  // The summary is the story thread's DRAFT (1 Dec) for the ask at camp, before the road walk; D2 and D3 are dropped from the yard: they stay in until Ladi rules.
  // Its old last sentence ("Rook sees how much fire they want for six people, and lights it anyway.") belongs to run 2's walk in at the yard now (a draft placeholder).
  // Part 3's lowgrounds city, a rough walk at full size to feel the scale (Ladi, 30 Dec: "Okay looks good to start building"):
  // past the end, reached from the list in debug. Bare: no people, lights, quests or fights (server/citywalk.ts).
  { id: "p3city", name: "Part 3: the lowgrounds city (rough walk)", kind: "walk", citywalk: true },
  // Part 3, slice 1: the ranking house by day (Ladi, 30 Dec: "Okay let's start building Part 3"), a rough on its own board:
  // past the end, reached from the list in debug (server/house.ts; the gameplay thread's brief).
  { id: "p3house", name: "Part 3: the ranking house by day (rough)", kind: "walk", house: true },
  // Part 3: the beacon at the gathering (the gameplay thread's brief, after Ladi's "Okay let's start building Part 3"), a rough on
  // its own board: past the end, reached from the list in debug (server/beacon.ts).
  { id: "p3beacon", name: "Part 3: the beacon (rough)", kind: "walk", beacon: true },
  // Part 3, slice 2: the night's first fight in the same rooms (server/house-night.ts; the gameplay thread's brief).
  { id: "p3night", name: "Part 3: the ranking house at night (rough)", kind: "walk", houseNight: true },
  // Part 3, the night's second fight: the street outside the house (server/street-night.ts; the gameplay thread's brief).
  { id: "p3street", name: "Part 3: the street outside the house at night (rough)", kind: "walk", street: true },
  // Part 3, the town: the pickers' quarter and its wreck field (server/pickers.ts; the gameplay thread's brief).
  { id: "p3pickers", name: "Part 3: the pickers' quarter (rough)", kind: "walk", pickers: true },
  // Part 3, the town: the hunters' yard and its three drills (server/hunters.ts; the gameplay thread's brief).
  { id: "p3hunters", name: "Part 3: the hunters' yard (rough)", kind: "walk", hunters: true },
  // Part 3, the town: the Bazaar, its stall game (a real round against the easy bot) and five voices (server/bazaar.ts).
  { id: "p3bazaar", name: "Part 3: the Bazaar (rough)", kind: "walk", bazaar: true },
  // Part 3, the town: the streets that join the districts, the cart, the Fixer's row and the gate (server/town.ts).
  { id: "p3town", name: "Part 3: the town (rough)", kind: "walk", town: true },
  // Part 3, the town: the edge watch, six outer lamps kept between two marks (server/edge.ts; the gameplay thread's brief).
  { id: "p3edge", name: "Part 3: the edge watch (rough)", kind: "walk", edge: true },
  // Part 3, the town: the growing halls, eight beds and one ration of lamp (server/halls.ts; the gameplay thread's brief).
  { id: "p3halls", name: "Part 3: the growing halls (rough)", kind: "walk", halls: true },
  // Part 3, the town: the fallen, five decks of a wreck on its end and one hoist shaft (server/fallen.ts; the gameplay thread's brief).
  { id: "p3fallen", name: "Part 3: the fallen (rough)", kind: "walk", fallen: true },
  // Part 3, the night's third fight: the crossing, one long street to the lift (server/crossing.ts; the gameplay thread's brief).
  { id: "p3cross", name: "Part 3: the crossing at night (rough)", kind: "walk", crossing: true },
  { id: "1-2c", name: "The ask", kind: "card", scene: "held", card: { heading: "The ask", summary: "After the tune, Outrider comes round the fire to stand by Rook. He asks for one more run: the cold brazier in the old walled ruin at the end of the road they lit. The boy is to come along. The gate opens.", ruled: "Draft: this summary is the story thread's (1 Dec), for the ask's place at camp before the road walk, not ruled by Ladi. The crew's lines are draft and not in yet; Rook's thought is a draft placeholder. Pictures D1 and D4 are unlocked for a second review (Ladi, 30 Nov); D2 (the boy shut in the back cart) and D3 (the gate barred) are retired, as they no longer fit the yard." } },
];

/** The held pictures of Part 2's picture pieces, by piece id (an empty slot is a black frame). */
const A = OFFSPRING.afterLines;

export const HELD2: Record<string, Held> = {
  // The wake keeps its first timing (Ladi, 6 Dec: "the wake was fine and the pauses might make it worse").
  "0": {
    tag: "Pictures unlocked for a second review (Ladi, 30 Nov)",
    // The film of it, accepted by Ladi (27 Dec); these pictures show only if it can't play.
    film: "wake",
    fade: 0.8,
    lead: 1.2,
    line: 3,
    gap: 0.6,
    pictures: [
      { slot: "", hold: 1.5 },
      { slot: "part2-a2-v2", hold: 3.5 },
      { slot: "part2-a3-v1", hold: 1.2, lines: [{ who: ["Rook"], text: "She sent me the long way." }] },
      { slot: "part2-a4-v2", hold: 1.2, lines: [{ who: ["Rook"], text: "Ground doesn't just go. Not like that." }] },
      { slot: "part2-a5-v2", hold: 3.5 },
    ],
  },
  "1e": {
    // No tune (Ladi, 30 Nov 12:48 PM: "The yard song tune comes in too early... He is still suspicious of them"; the story
    // thread's cueing): the wary loop rises in under the lamps coming, and carries on through the first night.
    wary: "rise",
    tag: "Pictures unlocked for a second review (Ladi, 30 Nov); Outrider's lines are draft",
    fade: 0.7,
    lead: 0,
    line: 3,
    gap: 0.4,
    // With run 1's end on its board (RUN1.end.scene) the picture and both lines play there, so this piece has none left and the page goes straight on.
    get pictures() {
      return RUN1.end.scene > 0 ? [] : this.stills;
    },
    stills: [
      // Only B2 kept (the story and gameplay threads' list, docs/lanternfall/part2-stills-trim.md, after Ladi 30 Nov 10:48 PM: "Let the map drive the story and the stills supplement what the map cannot tell"). B1 (the lamps coming) goes onto run 1's board and B3 is dropped; his two
      // lines play over B2 until the map stages him walking up. B2 v2 (28 Nov, "not their net"). Outrider's lines are
      // story/part2-lines-for-build.md, DRAFT (that somebody says the rope is new is Ladi's).
      {
        slot: "part2-b2-v2",
        hold: 2,
        lines: [
          { who: ["Outrider"], text: RUN1.end.lines[0]!, draft: true },
          { who: ["Outrider"], text: RUN1.end.lines[1]!, draft: true },
        ],
      },
    ],
  } as Held & { stills: Held["pictures"] },
  "1-2a": {
    // No tune yet (the story thread's cueing after Ladi's note, 30 Nov): the wary loop on, the camp fire under the stills, the
    // low note very quiet.
    wary: "under",
    bed: "fire",
    tag: "Pictures unlocked for a second review (Ladi, 30 Nov)",
    fade: 0.7,
    lead: 0,
    line: 3,
    gap: 0.4,
    pictures: [
      // C6 (the lantern in a stranger's hand) and yard 5 kept (the story and gameplay threads' list, docs/lanternfall/part2-stills-trim.md, after Ladi 30 Nov 10:48 PM: "Let the map drive the story and the stills supplement what the map cannot tell"). C1, C2, yard 4 and C3 go to the
      // camp map; Outrider's answer and Rook's thought play over yard 5 until then.
      // C6 is held over the camp walk now, at the first tap on the lantern man (CAMP.still; the maps thread's plan 2).
      // The way up (story/part2-yard-lines-draft.md section 1, all DRAFT; that the crew tell him, and that the lift is not for
      // everyday folk and cannot be paid for, is Ladi's). In on Ladi's "Drafts too, as placeholders" (30 Nov).
      {
        slot: "part2-yard-05-v1",
        hold: 2,
        lines: [
          // The set of 7 Dec (story/part2-crew-final-set.md, section 2), agreed by Ladi: no draft mark. The cook cuts across the lamp hand.
          { who: ["Rook"], text: "Is there a way back up there?" },
          { who: ["The lamp hand"], text: "There's the lift! It's in the big town. Everybody says it goes right up through the..." },
          { who: ["The cook"], text: "It's the order's lift, and they don't sell places on it. Not to us and not to you. Who've you got up there?" },
          { who: ["Rook"], text: "My daughter's up there. She's nine, and I have to get home to her." },
          { who: ["Outrider"], text: "Nine. That's a good age, friend. Did you get enough to eat?" },
          // His thought: a caption that is never voiced (engine/voiced.ts, SCENE_THOUGHTS).
          { who: ["Rook"], text: "There is a way up." },
        ],
      },
    ],
  },
  "1-2e": {
    // The tune's first sound in Part 2 (the story thread's cueing under Ladi's ruling, 30 Nov): the lamp hand starts it low (nobody
    // hums: Ladi, 5 Dec, the crew play it), so it rises in over the first picture, the fire under it.
    tune: "rise",
    bed: "fire",
    tag: "Pictures unlocked for a second review (Ladi, 30 Nov); the lines are draft",
    fade: 0.7,
    lead: 0,
    line: 3,
    gap: 0.4,
    pictures: [
      // Yard 9 and 10 kept (the story and gameplay threads' list, docs/lanternfall/part2-stills-trim.md, after Ladi 30 Nov 10:48 PM: "Let the map drive the story and the stills supplement what the map cannot tell"); yard 7, 8 and 11 go to the camp map (the crew playing, the "she" talk),
      // and the "she" lines play over yard 10 until then. His thought is voiced (Ladi, 30 Nov).
      { slot: "part2-yard-09-v1", hold: 2, lines: [{ who: ["Rook"], text: "That's the tune Lumi hums at home.", draft: true }] },
      // "She": Ladi's own three lines (28 Nov, draft). The brief says "a crew member"; who says each is the build's pick from
      // the story thread's offered alternates (the gate one first, the cook last) until the voice list names them.
      {
        slot: "part2-yard-10-v1",
        hold: 2.5,
        lines: [
          { who: ["The gate one"], text: "We need to get a move on before she hunts us down. You remember what she did to the other group that disobeyed her...", draft: true },
          { who: ["Rook"], text: "Who's she?", draft: true },
          { who: ["The cook"], text: "Trust me, you don't wanna know", draft: true },
        ],
      },
    ],
  },
  // The second night on the camp board (server/night2.ts): the two kept pictures, held over the board while the tune runs (the stills trim's list).
  // The tune is the room's, already playing; the "she" lines are speech on the map there. His thought is voiced (Ladi, 30 Nov) and DRAFT.
  // Ladi (5 Dec): the crew are not humming, they play it, so his thought says whose humming he means. The build's DRAFT wording; the old take ("Lumi hums that one.") no longer matches, so it is unvoiced until it is said again.
  night2: {
    tune: "under",
    tag: "Pictures unlocked for a second review (Ladi, 30 Nov)",
    fade: 0.7,
    lead: 0,
    line: 3,
    gap: 0.4,
    pictures: [
      // His thought as the tune plays (the set of 7 Dec, T11): a caption, never voiced.
      { slot: "part2-yard-09-v1", hold: 2, lines: [{ who: ["Rook"], text: "That's the tune Lumi hums at home." }] },
      { slot: "part2-yard-10-v1", hold: 3 },
    ],
  },
  "4e": {
    tag: "Pictures unlocked for a second review (Ladi, 30 Nov); one still being redrawn (a black frame)",
    // The film of it, approved by Ladi (27 Dec); these pictures show only if it can't play.
    film: "after",
    // The yard at night (Ladi's pick, 5 Dec; the gameplay thread's spec, gameplay/audio/part2/after-the-fight): wind from the first picture, the brazier low, the low
    // note from picture 28, the far knocks as the two show; at the fist the fire and the note go and the wind stays, lower, to black.
    // OFFSPRING.after.air 1: the old creak (cut at the fist); 0: silence throughout.
    get bed() {
      return OFFSPRING.after.air === 2 ? ("yard" as const) : OFFSPRING.after.air ? ("air" as const) : undefined;
    },
    fade: 0.7,
    lead: 0,
    line: 3.2,
    gap: 0.5,
    pictures: [
      { slot: "part2-yard-26-v1", hold: 2.5 },
      { slot: "part2-den-f7-v1", hold: 3 },
      // 28: she has put him on the ground (locked by Ladi, 29 Nov). The hold is the black frame's, kept.
      // The throw is heard as the picture comes up (Ladi, 5 Dec: "pushing SFX for when Solenne throws Rook to the ground"): the fight's knockdown and his grunt, as run 8's theft uses them.
      { slot: "part2-yard-28-v1", hold: 1.5, low: true, push: true },
      { slot: "part2-yard-29-v1", hold: 1, lines: [{ who: ["Solenne"], text: A.noGlow }] },
      // v3 (the cutscene thread, 5 Dec): a grown man's build after Ladi's note that his arms were too small; swapped in at Ladi's word.
      { slot: "part2-yard-30-v3", hold: 0.5, lines: [{ who: ["Rook"], text: A.who }] },
      { slot: "part2-yard-31-v1", hold: 0.5, lines: [{ who: ["Solenne"], text: A.deciding }] },
      { slot: "part2-yard-32-v1", hold: 1, lines: [{ who: ["Rook"], text: A.lantern }] },
      { slot: "part2-yard-33-v7", hold: 1, lines: [{ who: ["Solenne"], text: A.held }] },
      { slot: "part2-yard-34-v1", hold: 2.5, far: true },
      { slot: "part2-yard-35-v2", hold: 1, lines: [{ who: ["Solenne"], text: A.move }] },
      // The fist: no line (Ladi), in silence: the air cuts here.
      // 36 and 37 v2 (the cutscene thread, 5 Dec): the iron ring on his belt; swapped in at Ladi's word ("Yes swap the new iron ring pics in").
      { slot: "part2-yard-36-v2", hold: 2, hush: true },
      { slot: "part2-yard-37-v2", hold: 2 },
      { slot: "part2-yard-38-v1", hold: 2 },
      { slot: "part2-yard-39-v1", hold: 3 },
    ],
  },
  "2-3b": {
    tag: "Pictures unlocked for a second review (Ladi, 30 Nov)",
    fade: 0.7,
    lead: 0,
    line: 3,
    gap: 0.4,
    // With her entrance on the board (RUN2.end.yard.gate.on) the ending runs straight into run 3 with everyone where the map left
    // them, so yard 20 (her light up at the wall, no boy) would contradict it: none left, and the page goes straight on.
    get pictures() {
      return RUN2.end.scene && !RUN2.end.cage && RUN2.end.yard.gate.on ? [] : this.stills;
    },
    stills: [
      // Yard 20 only, her light holding its eye (the story and gameplay threads' list, docs/lanternfall/part2-stills-trim.md, after Ladi 30 Nov 10:48 PM: "Let the map drive the story and the stills supplement what the map cannot tell"). Her walk in and the crew hiding go onto the map.
      // A living still (Ladi, round 2): the cutscene thread's rays layer (yard-20-v6-rays-layer.png, 1 Dec) over yard 20 v5, centred on
      // her palm at (276, 656) of 1024, pulsing 0.7 to 1 and turning about 2 degrees each way on a 3 s loop, as that thread set out.
      { slot: "part2-yard-20-v1", hold: 3.5, live: { layer: "part2-yard-20-rays-v6", at: [276 / 1024, 656 / 1024], sec: 3, low: 0.7, deg: 2 } },
    ],
  } as Held & { stills: Held["pictures"] },
  "2-3": {
    tag: "Pictures unlocked for a second review (Ladi, 30 Nov)",
    fade: 0.7,
    lead: 0,
    line: 3,
    gap: 0.4,
    // With run 2's ending on its board (RUN2.end.scene, engine/run2-scene.ts) these three show over the map at their moments
    // (engine/panels.ts "run2-over", "run2-hip", "run2-dark"), so this piece has none left and the page goes straight on.
    get pictures() {
      return RUN2.end.scene && !RUN2.end.cage ? [] : this.stills;
    },
    stills: [
      // Yard 15, 17 and 18 kept (the story and gameplay threads' list, docs/lanternfall/part2-stills-trim.md, after Ladi 30 Nov 10:48 PM: "Let the map drive the story and the stills supplement what the map cannot tell"). D6 (run 2 already ends on the cheer), yard 14 and 16 go to the map;
      // den E2 is retired.
      { slot: "part2-yard-15-v4", hold: 3 },
      { slot: "part2-yard-17-v1", hold: 2.5 },
      { slot: "part2-yard-18-v2", hold: 3.5 },
    ],
  } as Held & { stills: Held["pictures"] },
  // The road from the yard to run 5's waystation (the story thread's docs/lanternfall/part2-road-to-the-city.md on main;
  // Ladi's idea, 3 Dec 12:19 AM, and "Yes draw the stills", 1:51 AM): four full-screen stills, a night and a day going by,
  // no words. They take the place of the one road picture (part2-yard-road-v1). The pictures are the cutscene thread's second
  // versions (road-s1-v2 to road-s4-v2), locked by Ladi on 3 Dec ("Locked them both in"), so the scene has no draft mark.
  // While the road is walked, its film plays instead (Ladi, 31 Dec: "bring back the other stills as clips - with a redesign"), after
  // a black in which the night passes. These pictures don't stand in for it if it can't play: Ladi calls them "pretty low quality",
  // and the walk has covered their ground, so the story goes straight on into run 5.
  "1-2d": {
    tag: "",
    shape: "full",
    fade: 1.2,
    lead: 0,
    line: 3,
    gap: 0.4,
    film: ROAD_WALK ? "road" : undefined,
    black: 1.2,
    get pictures() {
      return ROAD_WALK ? [] : this.stills;
    },
    stills: [
      { slot: "part2-road-s1", hold: 4.5, ph: "Night. Three small figures on open ground, walking away in a line: her, the boy close behind her, Rook well back. Far behind them the yard is a dull red spot, and two huge shapes are closing on it from either side. Only the boy is looking back." },
      { slot: "part2-road-s2", hold: 5, ph: "Grey dawn. The same three threading between hulks far bigger than they are, straight through an old camp taken long ago: a fire ring with grass grown through it, a cart on its side, bedrolls, boots, a coat lying flat with its sleeves out. She does not turn her head. The boy watches her heels. Rook has slowed, looking down at the coat." },
      { slot: "part2-road-s3", hold: 5, ph: "Midday. A bank with black water on both sides. Rook has stopped and turned to look back the way they came. Far off behind them, past a smear of grey smoke, a black funnel stands from the cloud lid down to the ground, small in the frame." },
      { slot: "part2-road-s4", hold: 5, ph: "Late afternoon. A stone milestone by the road, a worn metal plate set into it: a line with notches, a mark at the far end. Rook has stopped in front of it. The boy stands beside him with one finger on a notch near the near end. She is already walking past." },
    ],
  } as Held & { stills: Held["pictures"] },
  "1-2c": {
    // story/part2-music-notes.md, as the gameplay thread set it out (30 Nov): the squeezebox goes down over the first picture, then silence and the gate bar.
    tune: "out",
    tag: "Pictures unlocked for a second review (Ladi, 30 Nov); D2, D3 and D4 out; D1 stays until the yard board shows the ask; the lines are draft",
    fade: 0.7,
    lead: 0,
    line: 3.2,
    gap: 0.5,
    pictures: [
      // D1 kept for now only to carry Outrider's ask: the list (docs/lanternfall/part2-stills-trim.md) moves the ask onto the yard
      // board, him waiting at the cold brazier, and D1 goes when the board shows it. D4 dropped. The ask is
      // story/part2-lines-for-build.md, DRAFT ("Then you sleep warm." flagged by the story thread as fitting less now).
      {
        slot: "part2-d1-v1",
        hold: 1.5,
        // With the walk in (RUN2.walkIn, engine/run2-scene.ts) his thought, the last of these, plays on the board, on his place at the rim, and not here as well.
        get lines() {
          return RUN2.walkIn ? this.all.slice(0, -1) : this.all;
        },
        all: [
          { who: ["Outrider"], text: "A week that's been cold. They come closer every night.", draft: true },
          { who: ["Outrider"], text: "One fire, friend. You've the hands for it. Then you sleep warm.", draft: true },
          // The story thread's DRAFT thought (part2-lines-for-build.md, 29 Nov update), voiced (Ladi, 30 Nov); it moves to run 2's start once the yard board stages the ask.
          { who: ["Rook"], text: "That is a great deal of fire for six people.", draft: true },
        ],
      } as Held["pictures"][number] & { all: NonNullable<Held["pictures"][number]["lines"]> },
      // D2 (the cook shutting the boy in the back cart) and D3 (the gate barred) retired: neither fits the brazier yard, and
      // Ladi (30 Nov, 10:48 PM): "there were some stills that should be retired still in the demo like them putting the boy
      // in a cage". The story thread had kept D3 for a camp at night; it is not shown here.
    ],
  },
};

/**
 * A flashback (Piece scene "past"): timed pictures that drift slowly, never tapped, in the one past look every flashback
 * shares (main.ts pastScene: aged paper, a soft dark edge, colours drained, only glow kept in colour from the `<slot>-glow`
 * mask of a picture marked `glow`; the rest are daylight, with nothing lit in them). Until a picture exists its card shows
 * `words`, the brief's description of it.
 */
export interface Past {
  tag: string;
  /** Seconds of black after the last picture, before the next piece (the flashback's last part only). */
  black?: number;
  /** Seconds: the cross-fade, each line's least time on screen, the pause before a line. */
  fade: number;
  line: number;
  gap: number;
  /**
   * `drift`: "still" for no push-in, "top" to anchor the picture to its top edge (else one of four slow drifts in turn);
   * `lead`: seconds it is up before its lines; `cut`: in without a cross-fade; a line's `len`: its seconds on screen.
   * Sounds (client/fb-sfx.ts): `bed` loops under the picture and goes with it; `hit` plays once `at` seconds after the
   * picture starts to come in; a line's `hit` plays as it shows.
   */
  pictures: {
    slot: string;
    /** Lamplight in it, kept in colour: `story/<slot>-glow.webp` exists. */
    glow?: true;
    words: string;
    hold: number;
    lead?: number;
    cut?: true;
    /** No picture: its lines are heard over black. */
    dark?: true;
    /** Its own cross-fade in (s), in place of the scene's. */
    fade?: number;
    bed?: FbSound;
    hits?: { name: FbSound; at: number }[];
    lines?: { who: string[]; text: string; draft?: true; len?: number; hit?: FbSound }[];
    drift?: "still" | "top";
  }[];
  /**
   * Its music (client/part2-music.ts SCENE_TUNES), from `from` seconds in; `loop`: round again at its end; `out`: it fades
   * with the last picture; `cut`: it stops dead the moment this line shows, and so does the bed; `cutAt`: the point in the
   * tune that line was cut for, so the tune comes in late enough (or starts far enough in) to reach it on the line.
   */
  tune?: { name: "fbA" | "fbB"; from: number; loop?: true; out?: true; cut?: string; cutAt?: number };
}

const d = (who: string, text: string, o: { len?: number; hit?: FbSound } = {}) => ({ who: [who], text, draft: true as const, ...o });
type PastLine = NonNullable<Past["pictures"][number]["lines"]>[number];
/**
 * The first flashback's lines: 1 is the story thread's take E, ninth pass (docs/lanternfall/flashback1-lines-take-e.md, 1 Dec,
 * 41 lines; a draft Ladi has not approved line by line); 0 is the 46 lines before it (part2-demo-voice-list.md section 0),
 * kept on each picture as `old`. `?fb1=old` on the page opens with the old ones.
 */
export const FB1 = { take: typeof location !== "undefined" && new URLSearchParams(location.search).get("fb1") === "old" ? 0 : 1 };
/** A line of take E (voiced 1 Dec in the placeholder voices). `final`: not a draft. */
const e = (who: string, text: string, o: { len?: number; hit?: FbSound; final?: true } = {}): PastLine => {
  const { final, ...rest } = o;
  return { who: [who], text, ...(final ? {} : { draft: true as const }), ...rest };
};
type RawPast = Omit<Past, "pictures"> & { raw: (Past["pictures"][number] & { old?: PastLine[] })[] };
/** A flashback whose pictures carry both takes: `lines` is take E, `old` the lines before it. */
const takes = (p: RawPast): Past => {
  const { raw, ...rest } = p;
  return {
    ...rest,
    get pictures() {
      return raw.map(({ old, ...m }) => (FB1.take > 0 ? m : { ...m, ...(old ? { lines: old } : {}) }));
    },
  };
};

/**
 * The first flashback (story/flashback1-brief.md), in two parts round its run: F1a to F5c, then the trial, then F6 to F9
 * and F10's black. Revamped 30 Nov as voiced dialogue over the stills (Ladi, 11:17 AM: "almost like a movie with living
 * stills"): the lines, their order and their pictures are the story thread's part2-demo-voice-list.md section 0, all its
 * drafts but "Here!" (Ladi's). The trial's "scores" line is the trial's (server/trial.ts). The sounds are the gameplay
 * thread's cue sheet. The holds, leads, fades and the black's length are this thread's picks.
 */
export const PASTS: Record<string, Past> = {
  f1: takes({
    tag: "Pictures unlocked for a second review (Ladi, 30 Nov); every line a draft",
    // The lines are take E (FB1 above); each picture's `old` keeps the lines before it.
    // From Ladi's harp take (gameplay/audio/part2/flashback/, 30 Nov): p2-fb-a from the start, once, fading as the trial
    // opens; recut to 127 s for the voiced scene (the gameplay thread's 0f2dc50).
    tune: { name: "fbA", from: 0 },
    fade: 1.4,
    line: 1.8,
    gap: 0.35,
    raw: [
      // The match cut (the brief's 12:55 AM note): the girl in Rook's exact pose and place in the frame of his fall.
      // Her friends on the bank, off screen, a beat before.
      // The two on the bank speak before she jumps, so they are heard over black and F1a comes in on her own line (the
      // story thread's check of the lines against the stills, 2 Dec).
      {
        slot: "",
        dark: true,
        lines: [e("Trainee", "If she goes off the top one, do we all have to?", { len: 2.6 }), e("Trainee Four", "She's taken her shoes off.", { len: 1.5 })],
        lead: 0.4,
        hold: 0,
        words: "Black: the bank, heard before the jump.",
        old: [d("Trainee", "She's not going to.", { len: 1.3 }), d("Trainee Four", "She's going to.", { len: 1.2 })],
      },
      {
        slot: "fb1-f1a",
        lines: [e("The girl", "It's deep! Probably!", { len: 1.6 })],
        drift: "still",
        fade: 0.3,
        hold: 0.2,
        words: "Rook's fall, the same pose and the same clouds: a girl on her back in the air, both arms up, in daylight, grinning.",
        old: [d("The girl", "Clear the water!", { len: 1.5 })],
      },
      // The splash on the jump, the bank cheering after it. A quick cross-fade in, so the jump reads as one move (Ladi, by
      // the cutscene thread, 30 Nov: natural, not a slow drift).
      { slot: "fb1-f1b", drift: "top", fade: 0.3, hold: 3, hits: [{ name: "splash", at: 0 }, { name: "bank-cheer", at: 1.6 }], words: "The pool rushing up toward her." },
      {
        slot: "fb1-f2",
        lines: [
          e("Trainee Four", "You've got weed in your hair."),
          e("The girl", "Did everybody see how far out I got?"),
          e("Trainee", "Do I have to do the top one now?"),
          e("The girl", "So get in! Race you to the far side!"),
        ],
        bed: "bank-bed",
        lead: 0.3,
        hold: 1.2,
        words: "She surfaces. Friends her age cheering on the bank, some trainees and some not, a black-haired girl among them.",
        old: [
          d("Trainee", "Off the top! Off the top one! Did everybody see?"),
          d("The girl", "Did I clear the steps? Tell me I cleared the steps."),
          d("Trainee Four", "You cleared the steps. You soaked the whole bank."),
          d("A third friend", "My shoes were on the dry bit. I put them on the dry bit, and now look at them."),
          d("The girl", "Come in, then, they can't get any wetter."),
        ],
      },
      {
        slot: "fb1-f3",
        glow: true,
        lines: [
          // No humming anywhere in this flashback (Ladi, 30 Nov and 1 Dec). The burnt finger is heard, not shown: the picture is locked.
          e("The girl", "If they call it this year, I'm going below."),
          e("The friend", "Careful, that one's still hot from...", { len: 1.8 }),
          e("The girl", "Ow!", { len: 1.2 }),
        ],
        bed: "lamps-bed",
        lead: 1,
        hold: 1.6,
        words: "Evening. She and a black-haired girl trim lamps side by side, quiet.",
        old: [
          d("The girl", "They're saying it's this year. That Dawn's going below."),
          d("The friend", "They say that every year."),
          d("The girl", "My sister says it's true this time."),
          d("The friend", "Then you had better learn to trim a wick. Yours is smoking."),
          d("The girl", "It's smoking because you gave me the bad shears."),
        ],
      },
      {
        slot: "fb1-f5",
        lines: [
          e("The caller", "Dawn goes below before the new moon! Three of this year's trainees go with them!"),
          d("A woman in the crowd", "Your sister will be going, then."),
          e("The girl", "At the front! And I'm going right behind her. Where do I put my name?"),
        ],
        bed: "edge-bed",
        lead: 0.8,
        hold: 1.6,
        words: "A speaker at the island's edge calls for novices to go below. Her face: eyes wide, brows high, mouth open.",
        old: [
          d("An elder of Dawn", "Our elders have felt it stir. Dawn goes below before the new moon, to find the light that will end it. Its brightest will go, and three of this year's trainees with them."),
          d("The girl", "This year. It's this year."),
          d("A woman in the crowd", "Your sister will be going, then."),
          d("The girl", "She'll be leading half of them."),
        ],
      },
      // F5 before F4 (the brief's 1:55 AM order fix): the call is heard first, then the collar on the morning of the trial.
      {
        slot: "fb1-f4",
        lines: [
          e("The sister", "Hold still.", { hit: "collar" }),
          e("The girl", "I can't. What if I miss the first one?"),
          e("The sister", "Then you pull again. That's all the court is, a thing you can do twice. Elbows in when you turn."),
          e("The girl", "Will you wave?"),
          e("The sister", "I sit with the examiners today. I'm not allowed. Look for the one with her arms folded."),
        ],
        lead: 0.4,
        hold: 1.4,
        words: "The morning of the trial, at home. Her older sister straightens the collar of her cream trainee kit, fond and brisk. The girl lets her.",
        old: [
          d("The sister", "Hold still. You've a crowd to face.", { hit: "collar" }),
          d("The girl", "I am still."),
          d("The sister", "You've been bouncing since breakfast."),
          d("The girl", "Wave if I'm doing well?"),
          d("The sister", "I'm sitting with the examiners. I won't be waving at anybody."),
          d("The girl", "You'll wave."),
        ],
      },
      // F5b and F5c (the brief's 1:00 AM note): her number called outside, then the room that has been waiting for her.
      {
        slot: "fb1-f5b",
        lines: [
          // The friend is on the bench beside her and has no line here (Ladi, 30 Nov).
          e("The girl", "Is my collar straight?"),
          // "beard" for "stick" (the story thread, 2 Dec: F5c shows a bearded elder and no stick); a caption until a new take.
          e("Trainee Four", "Even the old one with the beard has come down, and he never comes down."),
          e("Trainee", "I was sick on the court. Do they take marks off for that?"),
          d("An examiner", "Trainee Eight."),
        ],
        // The crowd inside, heard through the walls behind the five on screen (the gameplay thread's e9fadee).
        bed: "hall-crowd-behind",
        lead: 0.4,
        // She is seated when her number is called, so F5c comes on the end of that line with no hold (the story thread, 2 Dec).
        hold: 0,
        words: "Outside the training hall: the girl and her friend on the bench, two trainees chatting by them. The examiner in the doorway calls her number.",
        old: [
          d("Trainee", "Is it true they've all come down for this one?"),
          d("Trainee Four", "The whole bench is full. Even the old one with the stick, and he never comes down."),
          d("The girl", "They've come for all of us."),
          d("Trainee", "They haven't come for me. I was sick on the court."),
          d("An examiner", "Trainee Eight."),
        ],
      },
      {
        slot: "fb1-f5c",
        lines: [d("First elder", "Is this the younger one?"), e("Second elder", "That's her.", { len: 1.4 }), d("An examiner", "Turn the glass.", { hit: "glass-turn" })],
        bed: "hall-hush",
        lead: 0.8,
        hold: 1.2,
        words: "Inside, looking back at the door: elders on a bench, sat forward; her sister beside the examiners in her senior's tunic, arms folded, face still; the girl a bright shape coming through the doorway.",
        old: [d("First elder", "Is this the younger one?"), d("Second elder", "It is. Watch her hands."), d("An examiner", "Turn the glass.", { hit: "glass-turn" })],
      },
    ],
  }),
  f1b: takes({
    tag: "Pictures unlocked for a second review (Ladi, 30 Nov); every line a draft but \"Here!\", the friend's answer and the sister's last",
    // p2-fb-b: the moodier passage under the warning (F7), the build under the muster, cut dead on "Here!", nothing under
    // the black (the story thread's plan, approved by Ladi 30 Nov). Recut for the voiced scene (the gameplay thread's
    // 0f2dc50, a54d98b): quiet under F6, rising into F7, fullest under F8, with a strong beat at 39.95 s for "Here!"; if the scene's
    // timing drifts, it comes in late or starts further in to keep that beat on the word.
    tune: { name: "fbB", from: 0, cut: "Here!", cutAt: 39.95 },
    fade: 1.4,
    line: 1.8,
    gap: 0.35,
    black: 5,
    raw: [
      { slot: "fb1-f6", lines: [e("The girl", "You're not allowed!", { len: 1.6 }), e("The sister", "I know.", { len: 1.8 })], lead: 0.6, hold: 1.8, words: "Chosen. She turns to find her sister and her friend in the crowd, lit up.", old: [d("The girl", "Did you see?", { len: 1.4 }), d("The sister", "I saw.", { len: 1.8 })] },
      {
        slot: "fb1-f7",
        glow: true,
        lines: [
          d("The sister", "Down there nothing gives you a second pull."),
          e("The girl", "I'll be fine."),
          e("The sister", "You stay where I can see you."),
          e("The girl", "Right beside you, the whole way down."),
          // Over her shoulder, to the friend in the foreground; the friend answers (Ladi's wording), and the sister closes (agreed with Ladi).
          e("The girl", "Trim my lamps while I'm gone? Badly, so they miss me!"),
          e("The friend", "Worse than you? That'll be difficult.", { final: true }),
          e("The sister", "Coat on top where you can reach it, Trainee Eight. We're called before light.", { final: true }),
        ],
        bed: "night-bed",
        lead: 1,
        hold: 1.6,
        words: "Night. Her sister faces her, serious, the friend out of focus in the near foreground. The girl is already packing.",
        old: [
          d("The sister", "Down there nothing gives you a second pull."),
          d("The girl", "I know."),
          d("The sister", "Nobody knows till they've been. You stay where I can see you."),
          d("The girl", "I'll stay close to you. I promise."),
          d("The friend", "I'll keep your lamps trimmed till you're back."),
        ],
      },
      // The names over F8, then a silent cut to F9's closed smile, then black (the story thread, 30 Nov). The music and the
      // muster's wind stop dead on "Here!".
      {
        slot: "fb1-f8",
        lines: [
          d("The officer", "Brin.", { len: 1.1 }),
          d("Trainee", "Here.", { len: 1 }),
          d("The officer", "Odile.", { len: 1.1 }),
          d("Trainee Four", "Here.", { len: 1 }),
          d("The officer", "Hesta.", { len: 1.6 }),
          { who: ["The girl"], text: "Here!", len: 1.4 },
        ],
        bed: "muster-bed",
        lead: 1.6,
        hold: 0.2,
        words: "Dawn. A small muster at the island's edge, seen from behind: three accepted trainees in charcoal coats, a row of seniors apart, the dark below. An officer calls three names at most, hers last.",
        old: [
          d("The officer", "Answer when you're called.", { len: 2 }),
          d("The officer", "Brin.", { len: 1.1 }),
          d("Trainee", "Here.", { len: 1 }),
          d("The officer", "Odile.", { len: 1.1 }),
          d("Trainee Four", "Here.", { len: 1 }),
          d("The officer", "Hesta.", { len: 1.6 }),
          { who: ["The girl"], text: "Here!", len: 1.4 },
        ],
      },
      { slot: "fb1-f9", cut: true, hold: 2.5, words: "Close on her: a closed smile." },
    ],
  }),
};

/** Pieces the story goes straight past. "On the road": its lines moved to the day walk. */
export const PASSED2: ReadonlySet<string> = new Set(["1-2f"]);
export const piece2Index = (id: string) => PART2.findIndex((p) => p.id === id);

/** The fight's piece by its run's title (OFFSPRING.run3 and run4), or -1. */
export function piece2OfRun(title: string, run3: string, run4: string, run2?: string, run1?: string, trial?: string): number {
  return title === run3 ? piece2Index("3") : title === run4 ? piece2Index("4") : title === run2 ? piece2Index("2") : title === run1 ? piece2Index("1") : title === trial ? piece2Index("f1t") : -1;
}

const KEY = "lanternfall.part2";

/** The piece of Part 2 he is on (its index), or -1 if it was never started here. */
export function loadPlace2(): number {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as { at?: string } | null;
    return v?.at ? piece2Index(v.at) : -1;
  } catch {
    return -1;
  }
}

/** The furthest piece of Part 2 he has reached (its index), kept when an earlier chapter is played again, or -1. The two pieces kept past the end don't count. */
export function loadFar2(): number {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as { at?: string; far?: string } | null;
    return Math.max(-1, ...[v?.far, v?.at].map((id) => (id ? piece2Index(id) : -1)).filter((i) => i <= piece2Index("end")));
  } catch {
    return -1;
  }
}

/** Has Part 2 ever been played to its end here? */
export function donePart2(): boolean {
  try {
    return (JSON.parse(localStorage.getItem(KEY) ?? "null") as { done?: boolean } | null)?.done === true;
  } catch {
    return false;
  }
}

/** Part 2 played to its end: the next Play starts from the beginning, and that it was finished is kept. */
export function finishPlace2() {
  try {
    localStorage.setItem(KEY, JSON.stringify({ far: "end", done: true }));
  } catch {
    /* storage blocked: the place lasts this page only */
  }
}

/** The place in Part 2 goes, for a story started anew. How far he got, and that it was finished, are kept. */
export function dropPlace2() {
  try {
    const far = loadFar2();
    if (far >= 0) localStorage.setItem(KEY, JSON.stringify({ far: PART2[far]!.id, ...(donePart2() && { done: true }) }));
  } catch {
    /* storage blocked: there is no place */
  }
}

export function savePlace2(i: number) {
  try {
    if (i < 0) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, JSON.stringify({ at: PART2[i]!.id, far: PART2[Math.max(i > piece2Index("end") ? -1 : i, loadFar2(), 0)]!.id, ...(donePart2() && { done: true }) }));
  } catch {
    /* storage blocked: the place lasts this page only */
  }
}

/**
 * Part 2: the name shown for her and the boy. She is "???" and he is "The boy" until Fen says both at camp 2, after run 6
 * (Ladi, 2 and 3 Dec). Undefined for anyone else, and once the names are out. Every caption and every tag asks here.
 * `unsaid`: the part is being played through and has not reached camp 2, whatever the room.
 */
export function unsaidName(who: string, st: Partial<Pick<StoryView, "wayside" | "fight" | "daywalk" | "roadwalk">> | null | undefined, unsaid: boolean): string | undefined {
  if (who !== "Solenne" && who !== "Fen") return undefined;
  const her = who === "Solenne", hidden = her ? "???" : "The boy";
  // Runs 5 and 6 with their camps: each name shows from the line that says it.
  if (st?.wayside) return (her ? st.wayside.camp?.her : st.wayside.camp?.fen) ? undefined : hidden;
  return unsaid || st?.daywalk || st?.roadwalk || (her && st?.fight) ? hidden : undefined;
}
