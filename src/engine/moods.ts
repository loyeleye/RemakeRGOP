// Which portrait goes with a line. A line can name its mood; otherwise these rules pick one.

// Lumi's open-mouth faces are rare on purpose (four in the whole game, Ladi, 23 Nov 2026). In runs 1
// and 2 there is one: "delight-flash", when her tide pull first works, and only a line naming it gets it.
export const MOODS: Record<string, readonly string[]> = {
  // "grinning" and "dozing" are the optional run's (Granny's rematch): only a line that names them gets them.
  Hesta: ["neutral", "approving", "firm", "grinning", "dozing"],
  // "proud" is the optional run's (Lumi's lesson with Kes), as "teaching" is Kes's: only a line that names them gets them.
  Lumi: ["neutral", "calling", "delighted", "grudging", "smug", "unimpressed", "delight-flash", "proud"],
  // "shocked" is run 10's (a draft face, 25 Nov): only the line that names it gets it.
  Rook: ["neutral", "warm", "proud", "baffled", "shocked"],
  Nell: ["neutral", "curious", "delighted", "determined", "sheepish", "worried"],
  Kes: ["neutral", "smug", "challenging", "wistful", "gracious", "alarmed", "bereft", "teaching"],
  // The two old people on the low one (run 9). First drafts from the cast thread, not approved by Ladi; he has no line yet.
  "Sefa's grandmother": ["talking", "steady", "soft"],
  "Sefa's grandfather": ["neutral"],
  Sefa: ["neutral", "awed", "eager", "grin", "impatient", "indignant", "sheepish"],
  Tilda: ["neutral", "tired", "lost", "asking", "watching"],
  // The neighbours on the walks and the two keepers (the cast thread's bubble faces, brought in on
  // 25 Nov when Ladi asked why Orrin's bubble had none). "talking" is each one's open-mouth face:
  // only a line that names it gets it.
  Orrin: ["neutral", "talking", "amused", "grave"],
  Maudie: ["neutral", "talking", "fond", "worried"],
  Moth: ["neutral", "talking", "grave"],
  Garrick: ["neutral", "talking", "pleased"],
  Marit: ["neutral", "talking", "satisfied"],
  // The crew (Part 2): the cast thread's bubble faces, drafts Ladi has not judged (2 Dec). "talking" is each one's open-mouth face; it,
  // "grinning", "shouting" (a fierce bellow, not fear) and "scared" go only to a line a rule names. The mapping is the gameplay thread's.
  Outrider: ["neutral", "talking", "grinning", "shouting"],
  "The lamp hand": ["neutral", "talking", "scared"],
  "The cook": ["neutral", "talking", "scared"],
  "The lantern man": ["neutral", "talking", "scared"],
  "The gate one": ["neutral", "talking", "scared"],
  // Fen (Part 2): the cast art thread's five faces (24 Nov), hood down, brought in at Ladi's ask (5 Dec). His lines on the border
  // road are "The boy"'s (CREW.boy), and from the wayside camps on they are "Fen"'s: one face for both (SAME below). Neutral unless a rule names
  // another; "scared" has no line yet. Which face goes with which line is the gameplay thread's draft, not ruled by Ladi.
  Fen: ["neutral", "scared", "squint", "resolved", "spent"],
  // Fen's mother (the wreck city): the cast art thread's four faces (5 Dec), drafts Ladi has not judged, at Ladi's ask ("Fen's mother
  // needs a face image for her bark bubble", 5 Dec). Which face goes with which line is that thread's mapping.
  "Fen's mother": ["neutral", "calling", "worried", "warm"],
  // Dounia (the street's third night): the cast art thread's faces (9 Dec), drafts Ladi has not judged, at Ladi's ask ("Dounia needs a
  // face sprite", 9 Dec). Which face goes with which line is this build's draft; that thread's fourth, looking up at the lamp, has no line yet and is not in.
  Dounia: ["neutral", "unimpressed", "grudging"],
  // The Fixer (Part 2): the cast art thread's one face (24 Nov), brought in at Ladi's ask ("Fixer needs a face for his bark bubbles", 5 Dec).
  "The Fixer": ["neutral"],
  // The porter (Ladi, 5 Dec: "The porter needs a faceset for his bark bubble"): one face, cut from the cast thread's persona picture.
  "The porter": ["neutral"],
  // And the rest of the street (Ladi: "Everyone on the street needs a faceset for their bark bubble"): Zohra, eyes down for her silence, and the porter's son.
  Zohra: ["neutral", "down"],
  "The porter's son": ["neutral"],
  /** One face for now: the cast art thread's hooded "cold" draft (24 Nov), at Ladi's ask (27 Nov 6:19 PM). */
  Solenne: ["cold", "turned"],
};

const RULES: [who: string, match: RegExp, mood: string][] = [
  // The end of Part 2: her turn toward the Fixer (the cutscene thread's portrait, Ladi's pick of 8 Dec).
  ["Solenne", /^How much\?$/, "turned"],
  ["Hesta", /^(That's it\.|Clean\.|Good\.|That's the way\.|That's the where|Good\. You heard)/, "approving"],
  ["Hesta", /^(Hold still|Back to your square|Stay there)/, "firm"],
  ["Lumi", /^(\.\.\.)?Fine\. (That one|I suppose)/, "grudging"],
  ["Lumi", /^(Dad\. I know\.|I didn't ask for any\.|Forget it\.|Never mind|Fine\. Ignore me\.)/, "unimpressed"],
  ["Lumi", /^(I pulled\.|I don't need pointers\.|You didn't ignore me once)/, "smug"],
  ["Lumi", /^(So I'm coming tomorrow\.|First light!|That's the last bell!)/, "delighted"],
  ["Lumi", /^(Dad\.|Okay\.|[A-Z][a-z]+(-[a-z]+)? one)/, "calling"],
  ["Nell", /^(No fair!|I'm on Lumi's side)/, "determined"],
  ["Nell", /^(A hundred and ten\?|Lumi says you're good|Rematch\?)/, "curious"],
  ["Nell", /^Are the lamps going to be all right\?/, "worried"],
  ["Nell", /more!$/, "determined"],
  ["Sefa", /^(That's cheating!|She's not even running!)/, "indignant"],
  ["Sefa", /^How did you do that\?/, "awed"],
  ["Sefa", /^(We need four!|Are you playing\?)/, "impatient"],
  ["Sefa", /^(Are you a hundred\?|Is it the best of three)/, "grin"],
  ["Sefa", /more!$/, "eager"],
  // Kes (run 5): neutral and smug are close at this size, so anything at all teasing is smug (cast thread).
  ["Kes", /^(You took my pupil|She was going to be my pupil|Two nothing's no fun|Last one takes it)/, "challenging"],
  ["Kes", /^(Rosie would have|Constantly\.)/, "wistful"],
  ["Kes", /^You worked for that\./, "gracious"],
  ["Kes", /^(Whatever you say|Good\.|There he is\.|I pulled\.|Did you see that\?|They like company|You hold on too long|I know\. It's annoying\.|Same time next week|Nice\.|Don't get used to it)/, "smug"],
  // Run 9, the rescue (the gameplay thread checks this mapping; the two Kes faces are placeholders being re-framed).
  ["Kes", /^(Rook\. What is that\.|There's nothing up there\.|It's coming back|(The l|L)amp's gone dark|It went for the heap|It won't keep in this cloud|It goes for the brightest thing|Too few at the stones|It's on the boat|It took the stones|These two stay at the stones)/, "alarmed"],
  ["Kes", /^(My string|They're gone\.|I'm all right\.|They're all right\.)/, "bereft"],
  ["Sefa's grandmother", /^Little ones on the first boat/, "steady"],
  ["Sefa's grandmother", /^You keep looking over there/, "soft"],
  ["Sefa's grandmother", /./, "talking"],
  ["Rook", /^(That's it\.|Just like that\.)/, "proud"],
  ["Rook", /^How did you do that\?/, "baffled"],
  // Run 10's last line: his shocked face (Ladi asked for it, 25 Nov; the face itself is a draft he has not judged).
  ["Rook", /^That's Lumi's lantern\./, "shocked"],
  ["Rook", /^(Yes, ma'am\.|See\?|Now you're the boss|Let's call it)/, "warm"],
  // Tilda (run 8, Ladi: "Tilda needs her face in her bark bubbles"). Which face goes with which line
  // is the gameplay thread's mapping, not ruled by Ladi; it all lives in these five rows. The count
  // lines ("Ten.") are watching; anything not named here is tired.
  ["Tilda", /^(You're Rook\. I'm Tilda\.|A tired one drops\.|They don't wander\.)/, "neutral"],
  ["Tilda", /^(There\. That's what I sent for you about\.|Don't look\. We don't\.|The book says |(\d+|[A-Z][a-z]+(-[a-z]+)?)\.$)/, "watching"],
  ["Tilda", /^They('ve never done| don't do) that\./, "lost"],
  ["Tilda", /^(I can't do that\. I can only hold one\.|Is it me\?|Then what is it\?)/, "asking"],
  ["Tilda", /./, "tired"],
  // The neighbours and the keepers. Which face goes with which line is the build's mapping, not ruled by Ladi.
  ["Orrin", /^More panes in\./, "amused"],
  ["Orrin", /^No jokes tonight/, "grave"],
  ["Maudie", /^Hold still, your collar/, "fond"],
  ["Maudie", /^Keep her close tonight/, "worried"],
  ["Garrick", /^(That's the old patch\. Good\.|That's the jar I owe her|That'll hold till spring|And this is Rosalind's girl)/, "pleased"],
  // The crew in run 2's ending (the gameplay thread's rules, 2 Dec). Outrider's whisper and his other lines are neutral.
  ["Outrider", /^(There's no iron, friend|The big ones that eat every light)/, "grinning"],
  ["Outrider", /^Round the back of it, lads/, "talking"],
  ["Outrider", /^(Harder, then, lads|You want something bright\?)/, "shouting"],
  ["The lamp hand", /^(That's an offspring|It's had the fire)/, "scared"],
  ["The gate one", /^I hit it\./, "scared"],
  ["The lantern man", /^The hook's in\./, "scared"],
  // Fen (the gameplay thread's draft, 5 Dec): the wry aside when he names himself; worn out at his mother's door. On the lamp run he says only what is needed (the set of 7 Dec), with his plain face.
  ["Fen", /^I'm Fen, by the way/, "squint"],
  ["Fen", /^That's his blood, mom\./, "spent"],
  ["Zohra", /^\.\.\.$/, "down"],
  ["Dounia", /^Fine, he can catch\./, "grudging"],
  ["Dounia", /^(Fen does the talking\.|That was luck\.|That's past you\.|Fen, he hasn't had enough\.|He doesn't bend, Fen\.)/, "unimpressed"],
  ["Fen's mother", /^Fen!$/, "calling"],
  ["Fen's mother", /^(You're bleeding|Go inside and wash)/, "worried"],
  ["Fen's mother", /^I can't thank you all enough/, "warm"],
  ["Marit", /^(Patience\. Good\.|As agreed|Thank you, Lumi\.|For the lamplighter, then\.)/, "satisfied"],
];

/**
 * Portraits held back until they're redrawn, and what shows in their place, as "who-mood" names.
 * Lumi's faces are quiet and closed-mouth in this run (Ladi, 23 Nov 2026); the redraws are in.
 */
export const FACE_STANDIN: Record<string, string> = {};

/** Speakers who are someone already in MOODS under another name: the boy is Fen before he says so. */
const SAME: Record<string, string> = { "The boy": "Fen" };

/** Speakers whose portrait files go by a shorter name than the one over their lines. */
const FACE_NAME: Record<string, string> = { "Sefa's grandmother": "grandmother", "Sefa's grandfather": "grandfather", "The lamp hand": "lamphand", "The cook": "cook", "The lantern man": "lanternman", "The gate one": "gateone", "The Fixer": "fixer", "Fen's mother": "fenmother", "The porter": "porter", "The porter's son": "porterson" };

/** The portrait file's name for a line ("lumi-smug"), or null if the speaker has none. */
export function faceOf(who: string, text: string, mood?: string): string | null {
  who = SAME[who] ?? who;
  const m = moodOf(who, text, mood);
  if (!m) return null;
  const f = `${FACE_NAME[who] ?? who.toLowerCase()}-${m}`;
  return FACE_STANDIN[f] ?? f;
}

/** The mood for a line, or null if the speaker has no portraits. */
export function moodOf(who: string, text: string, mood?: string): string | null {
  who = SAME[who] ?? who;
  const moods = MOODS[who];
  if (!moods) return null;
  if (mood && moods.includes(mood)) return mood;
  for (const [w, re, m] of RULES) if (w === who && re.test(text)) return m;
  return moods.includes("neutral") ? "neutral" : moods[0]!;
}
