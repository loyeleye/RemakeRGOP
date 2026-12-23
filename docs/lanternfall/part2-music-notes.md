# Arc 1 Part 2: music, from the wake through runs 3 and 4 (story thread, 27 Nov 2026, 2:15 PM)

For the gameplay thread. **[Ladi, 27 Nov, 2:02 PM]** "Can you send instructions to the gameplay thread on music for the runs and all the scenes up to and including runs 3 & 4?" My reading: Arc 1 Part 2, from the wake to the first kill. **Everything here is [Draft] unless marked.** These are what the story needs the music to do; how it is made and timed is the gameplay thread's and Ladi's.

## The one idea

In Part 1 music was the island: a festival tune, bank chimes as the melody, Lumi's bell, Hesta's voice. **In Part 2 music is something he has lost, and other people have it.** He gets almost none of his own until he earns a little in run 4. The player should miss it before they notice it is gone.

Rules carried over from Part 1, already tested by Ladi:
- Tempo 100 beats a minute, because the game ticks every 600 ms. Root D.
- A silence needs sound before it and a face pointing at it, or nobody hears it.
- Change in steps, not slow fades.
- No bell in Part 2. No voice in his ear until Solenne's in run 3.
- Lumi's tune on its one instrument is used once only in this stretch: two notes in the den, cut off by the clank **[Ladi approved keeping the tune, 23 Nov]**. Nowhere else, however tempting.

Part 1 was in D major pentatonic. Part 2 keeps D and takes the brightness out (D minor or dorian), so anything from Part 1 can come back bent.

## Scene by scene

| Where | The feeling | Music | Other sound that matters |
|---|---|---|---|
| **The wake** | Alone and small. Nobody is coming. | None. The last picture of Part 1 carries its last held note in, and the note dies in the black. | Wind through timber, the net's rope creaking. Then nothing when he listens. |
| **Run 1, the dark run** | The same, with terror at the edges | No music for the whole run. The bank chimes are the only pitched sound, an octave lower than Part 1 and drier, with no rising scale. | One low breath for a nightshade within 3 tiles (the gameplay brief's sound). When the brazier catches, one warm low chord, held: the first comfort. |
| **The lamps find him** | Found, not rescued | The held chord is cut by something else's music arriving: somebody in the crew whistling or squeezing a small box as they walk in. Their tune, not his. | Boots, lamps clinking. |
| **The camp walk** | **[Ladi]** "Suspicion and wary with some underlying guilt from being duped and determination to not be duped again." | Music that the crew are playing, in the yard: a squeezebox or fiddle and somebody humming. Warm, a little out of tune, a real tune you could like. It is the best thing he has heard since the drop, and it should tempt. Under it, very quiet, one low note that never resolves. | When he taps a thing that is wrong (the lantern being weighed, the marks inside the gate) the crew's tune ducks for a beat and the low note is heard alone. At the edge of the light, by the nightshades, the tune is far behind him and thin. |
| **The ask** | Wary, with a plan under it | The tune stops, because the player with the squeezebox puts it down to listen. | The gate bar dropping into its brackets should be the loudest sound in the camp. |
| **Run 2, the crew's brazier** | The plan held under false warmth | The crew's tune becomes the run: a clapping work song at 100, close cousin of the Kindling's second movement, sung by the wrong people. Crew humming and singing is welcome here. It gets faster in feel, not tempo, as the brazier fills: more hands, more voices. | Their calls sit on top, a little wrong. At full, the cheer. |
| **The end of run 2** | Caught by choice, eyes open | The song carries on behind him as he walks to the cart. When the light runs over his boots the low unresolved note comes up under the song. The song does not stop for him. | The cage bars lighting: a hard electric hum, the first machine sound in the game. |
| **The den** | The gut punch **[Ladi]** | As the den brief's sound plan, unchanged: no music; the two notes of Lumi's tune; one cry; breathing; the biggest whoomph; real silence; then the knock, which does not stop. | The knock is slow and repeats. It is the offspring. |
| **Run 3, the bait** | Terror | No melody. The knock is the clock: put it on the beat, so the run's pulse is the monster. Low drum and breath built round it. Layers drop away as his wisps run out, until only the knock is left. | Solenne's voice in his ear, the first since Hesta's: orders, no warmth. |
| **The flare and the thrown shard** | Awe for two seconds | The only big musical moment in this stretch: one enormous bright chord with her light, and then it is gone. A single high note holds while the small glow flies to him, and stops when he catches it. | The knock keeps going underneath the whole time. More knocks join, further off: the flare drew others **[Bible]**. |
| **Run 4, the first kill** | Terror, then the first thing he can do that nobody else can | The first music that is his. Two parts over the knock: a low bowed line for her and a plain plucked line for him. They are out of step until he strikes while she holds, and then they lock for a bar. Each lock is longer than the last. | Each strike spills eaten light, and the wisps he pulls out of it chime in the Part 1 scale, bright and in tune. It should sound like home and feel wrong **[Working notes: a plant]**. |
| **The kill** | Stunned relief. No triumph. | The knock stops. That is the event. Hold the silence on a face. Then the two lines play together once, quietly, and end without a final chord. | The brazier burning. Her breathing. No fanfare, no results jingle. |

## Pieces to make, and slots

Play silence if a file is missing. Any render on Sogni, ElevenLabs or anything else that costs needs Ladi's yes first; nothing in this file approves one.

- `music/p2-camp`: the crew's tune, about 90 seconds, loops. Squeezebox or fiddle, one hummed voice.
- `music/p2-run2`: the same tune as a clapping work song at 100, with voices. Length of the run.
- `music/p2-run3`: drum and breath built round a knock on the beat, in stems so layers can be dropped.
- `music/p2-flare`: one bright chord and a held high note, about 6 seconds.
- `music/p2-run4`: the two lines over the knock, in stems, with a "locked" variation.
- No file for the wake, run 1 or the den. Those are sound, not music.

## What I am least sure of

1. Run 1 with no music at all. It is right for the feeling and may be dull for five minutes. A fallback is one low drone that only comes in when a nightshade is near.
2. Whether the crew's tune should be good. I say yes: if it is sour, the camp is only a trap, and the wariness costs him nothing.
3. The Part 1 chimes inside the offspring in run 4. It is a plant for later, and it may be too clever to notice during a fight.

## 30 Nov 2026, 12:55 PM: yard tune A's first entry moves to the second night (wins over the table above)
**[Ladi]** "The yard song tune comes in too early. It shouldn't be when the crew first arrives. He is
still suspicious of them." **[Draft, agreed with the gameplay thread]** Tune A's first sound in Part 2
is the second night (1-2e): the lamp hand starts it low on the squeezebox, the boy hums, Rook keeps
time and stops. Before that, no melody at all:
- The lamps find him (1e): the camp fire bed rising from nothing, the low note very quiet under it.
- Camp walk: fire and the low note; a wrong tap raises the low note.
- First night: fire and the low note only.
- First crew run (border): a work rhythm with no melody.
After the second night, the brazier run's work song may use tune A. Superseded above: the crew
whistling their tune at "The lamps find him" and the crew's tune under "The camp walk".

## 30 Nov, 1:00 PM: the first-night bed
**[Ladi]** asked for a separate suspicious piece on the yard tune's instruments; settled with the story
thread: one slow, sparse, wary loop on squeezebox and fiddle with no hummable melody, for 1e, the camp
walk and the first night; the low note under it, rising on wrong taps; a two-bar one-shot on tapping the
squeezebox player, who stops. Bed drops out on the second night for tune A's first full play. Ladi made
two renders from the prompt "Sparse folk ambient, accordion drone, slow plucked fiddle, no melody, minor
and uneasy, campfire at night, 70 bpm, loopable, instrumental." and gave them to the gameplay thread.

## 1 Dec 2026, 8:30 PM: the creak stops after run 1; music for the border run and runs 5 to 9
**[Ladi, build thread, 8:12 PM]** "We need to change the audio to stop using the creeking sound after run 1. If the
other runs need their own run then pass a mureka prompt or use elevenLabs". Story side: the creak is the net's rope
at the wake, so it belongs to the wake and run 1 only. No later scene depends on it.

The gameplay thread wrote six Mureka prompts for Ladi to render (the border run and runs 5 to 9), in the project
folder at `gameplay/part2/mureka-bgm-runs-border-5-9.md`. They replace the four draft prompts I had written. They
keep this file's rules: 100 beats a minute, root D, no hummable melody before the second night, Lumi's tune never.

**[Draft, gameplay thread's idea, the story thread agrees]** Runs 5 and 6 (the wayside fires) use run 4's two parts,
the plucked line for him and the bowed line for her, and they never lock. Run 4 locked them for the length of a
fight; on the road she is not his partner yet, and the music should say so before any line does.

**[Draft]** "No bell in Part 2" above means Lumi's bell and any bell in the music. The city's curfew bell in runs 7
to 9 is a game sound, not music, and it should sound nothing like Lumi's: low, iron, flat.

**[Draft, gameplay thread, 8:23 PM, asked of the build]** Runs 5 to 9 had been ringing Part 1's island bell. Now:
no bell on the road in runs 5 and 6 (a swell of the nightshades' hush and a muffled drum in its place); runs 7 to 9
get the city's own curfew bell, low, iron and flat. The island bell stays in Part 1, the trial and the flashback.
