# Gameplay workflow: how a Part gets from beat sheet to playable runs (gameplay thread, 1 Dec 2026, DRAFT)

Ladi asked (1 Dec, 4:43 AM) for gameplay development to be automated like the story thread's, and for this
thread to consider where subagents can act as critics or improve the process. This is my proposal, piloted on
Arc 1 Part 3. Nothing here is ruled.

Ladi's workflow so far, in Ladi's order:
1. Create the maps. 2. Draft the cast (diverse, gender and ethnicity balanced) with persona references.
3. Rig their models. 4. Plan the stills, walks and runs. 5. Create stills from the map and persona references.
6. Fill the runs (consider elemental or other mechanics to keep each run interesting). 7. Plan the walks and
flesh out the walkable area. 8. Wire everything into a prototype: a new demo per Part, as Part 2 had its own
preview (Ladi, 1 Dec 7:40 AM: "One part I didn't mention in the workflow was to wire everything into a
prototype. The prototype likely has to be a new demo if we are following previous practices").

Order matters: the Part 3 pilot planned runs from the story's beats before any Part 3 map or cast existed,
which is out of Ladi's order. Runs planned that way should be checked again against the maps once they land.

## The principle
Each step has one writer (the thread that owns it) and one or two cheap checkers. Checkers never see the
writer's reasoning, only the output, the taste files and the rules, so they can't be talked into agreeing.
The writer verifies every checker claim against the files before acting on it (the story thread's critic
misquoted Ladi once). Only taste calls go to Ladi, as decision cards; holes the writer closes are listed in one
open-questions file with how each was closed, so Ladi can reopen any.

The shared inputs every checker gets: `ladi-taste.md` (story), `gameplay-taste.md`, `gameplay-canon.md`, and the
step's output. Nothing else.

## Step by step

| Step | Writer | Automated checks | What goes to Ladi |
|---|---|---|---|
| 1. Maps | maps thread | **Board critic** (Sonnet, cold): does the board's shape, colour and landmarks carry the run's feeling and show its mechanic (G3, G8)? **Path script** (no model): every tap spot and wisp reachable, nothing stranded by the water law, sight lines as the run needs. | Look and feel picks only |
| 2. Cast | cast thread | **Balance check** (Haiku): count gender and ethnicity across the Part's speaking cast and the whole game so far; flag tokens, a lone member of any group, families missing (story rule 16). **Reference check**: every person has a persona sheet before any still. | Who someone is, not the counts |
| 3. Rig | cast and build | **Coverage script**: every person who moves on a board has a rig and the bubble faces their lines need. | Nothing unless a rig looks wrong in play |
| 4. Plan runs, walks, stills | gameplay (runs, walks), story and cutscene (stills) | **Cold critic** (Sonnet): run cards against both taste files. **Rule checker** (Haiku): every card against `gameplay-canon.md`, rule by rule. **Still counter** (Haiku or script): no more than two stills in a row (story rule 21), each still says what the map can't. | Structure and feel calls, as cards |
| 5. Stills | art and cutscene | **Reference match** (Sonnet with images): each still against the map capture and the persona sheets (catches the Part 1 kindling-ring error, a still drawn from an old draft). | Ladi's eye on finished stills |
| 6. Fill the runs | gameplay, then build | **Bot sims** (the existing `zz-*.test.ts` bots, many seeds): win rates, time to lose, how often each mechanic actually fires. **Feel critic** (Sonnet): reads the sim numbers against G1, G2 and G9 (too safe, too certain, too many verbs at once). **Readability check** (Haiku): every rule that changes play has a named tell (G7). | Ladi plays; numbers move from Ladi's play |
| 7. Walks | gameplay, maps | **Walk script**: every tap spot reachable, the goal shows, no dead ends. **Critic** (Sonnet): does the walk tell what a still would otherwise tell (story rule 21)? | Ladi walks it |
| 8. Prototype | build, from the gameplay thread's assembly brief | **Chain script**: every piece in order, Jump to reaches each, each card says what's ruled. **Bot sims** on each run as it lands. **Screenshot critic** (Sonnet with images): can a first-time player tell what each new mechanic did (G7)? | Ladi plays the demo |

## The loop for one step
1. The writer drafts from the inputs (beat sheet, map plans, rulings), marking every line [L], [A] or [D].
2. The cold critic and the rule checker run in parallel on the draft. Their reports are saved as
   `<part>-gameplay-critic-round-N.md`.
3. The writer checks each claim (quotes against the rulings, mechanics against the engine), fixes what's
   right, answers what's wrong in the record, and splits the rest into closed holes and taste calls.
4. One more round if the first raised a logic break; stop at two.
5. Closed holes and taste calls go in `<part>-gameplay-open-questions.md`; at most three taste calls become
   decision cards. Other threads hear about anything that touches their files.

## Where agents don't help
- They can't feel a run. Only Ladi's play rules on feel, and bot sims only measure it.
- Tuning by sim toward a target win rate is exactly the overtuning Ladi warned against (G2). Sims report; they
  don't set numbers.
- Voice and music choices stay with Ladi's ear, under the voice and music rules.

## Cost
Checkers run on the cheaper models: about a dozen agent calls per Part for steps 4 and 6 together. No Spark or
ElevenLabs credits are involved in any of these checks.
