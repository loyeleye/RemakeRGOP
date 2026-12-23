# Lanternfall

Up to four lamplighter guilds, **Dawn**, **Dusk**, **Tide** and **Grove**, steer drifting wisps into a shrine's brazier with
lodestone staffs that pull or push. The shrine is a floating stone plaza above a sea of cloud
at dusk, rendered in 3D with Three.js and lit by the brazier's fire and the wisps' own glow. Every 0.6 s is one tick, and a round lasts 200 ticks (about
2 minutes). You can play with 2, 3 or 4 guilds of up to 4 each in a browser on a phone or a computer, and fill empty
seats with bots.

The game is original. Its tick-based engine is inspired by the rules of RuneScape's Great Orb
Project minigame: a fixed tick clock, wisps that step one tile per tick, line-of-sight reach,
attract/repel, and rules for who holds a contested wisp. No code, maps or art come from that
game or from [yongyi781/great-orb-project](https://github.com/yongyi781/great-orb-project).
See [docs/design.md](docs/design.md).

## Play locally

```bash
npm install
npm start            # http://localhost:8787
```

To play from a phone on the same Wi-Fi, open `http://<your-computer's-LAN-IP>:8787`.
**Create a room** shows a 4-letter code and an **Invite** link. **Practice alone** runs a whole
round in the page against a bot, with no server needed. **Story: the Grand Kindling** (a prototype of
story run 1) also runs in the page: three movements of about 6 minutes in all, with Hesta's and Lumi's lines as
captions. Its numbers (movement lengths, wisp counts, spawn bands, how often Lumi calls, Kes's pace) are in
`KINDLING` at the top of `src/engine/kindling.ts`. **Story: Lumi's lesson** (a prototype of story run 2) is
the next run: you play Lumi, with Rook as your partner, in three short rounds on her home pond that
restart at once if you miss the goal. Its numbers are in `LESSON` in `src/engine/lesson.ts`.

### Controls

| | Phone | Desktop |
|---|---|---|
| Reach for a wisp | tap it (or near it) | click it |
| Walk | tap the ground | click the ground |
| Pull / Push | right thumb button | **Q** |
| Run / Walk | left thumb button | **R** |
| Stop | | **S** |
| Look around | drag, pinch, or tap the mini-map | wheel to zoom |
| Back to me | double-tap or ◎ | **Space**, **C** or ◎ |

### Bug notes (F1, dev only)

```bash
npm run dev          # http://localhost:8787 with the F1 bug-note window
```

Press **F1** anywhere in the game. It saves the game state, grabs the frame, and opens a small
note window with the picture. Type what looks wrong, or press **F1** again and say it (Chrome or
Edge on `localhost`; Chrome sends the audio to Google to transcribe). Press **Enter** or say "send
note" at the end to save; Esc cancels. Once you've spoken a note, the next F1 starts listening
straight away. Game keys are ignored while the window is open.

The dev server writes `.devnotes/<time>-<words>.json` and a `.png` beside it. The JSON has the
note, the shrine, your position and mode, every player and wisp, the last ~12 s of tick
snapshots, the camera and HUD text, the last bot-log lines, recent console errors and the commit.
In a practice round it also saves the whole engine (grips, queued commands, gates, moss and the
RNG state), so the moment can be rebuilt in a test. The HUD isn't in the picture; its text is in
the JSON. `.devnotes/` is gitignored.

**On a phone or in a Claude artifact:** `npm run build:dev-artifact` builds the same window for a
private Claude artifact, with a 🐞 button (top left) for screens without F1. Publish `dist/` as its
own private artifact (never the shared demo), with each model as a base64 `.glb.txt` from
`tools/plain-models.mjs`, and declare `room`, `db` and `dictation`. Voice there uses the
platform's dictation (the artifact frame blocks the browser mic): Chrome in a browser tab, not the
Claude mobile app. The current one is
[Lanternfall dev](https://claude.ai/artifact/UPxdjBxPcywL2B1WkgdgDT). Notes then save to
the artifact's database (`devnotes/<name>`, with the screenshot as a JPEG in
`devnoteShots/<name>`), where any Claude thread can read them with the artifact db tools.

To get them fixed, run `/process-devnotes` in Claude Code in this clone (or ask a project thread to
run it through Remote Control). It fixes each new note, makes one commit per fix with the note in
the message, and marks the note processed. See
[.claude/commands/process-devnotes.md](.claude/commands/process-devnotes.md).

Only `npm run dev` builds this in. `npm start`, `npm run build` and `cf:deploy` leave it out of
`app.js` entirely, and only the Node dev server (with `--devnotes`) accepts notes.

## Deploy (Cloudflare)

`npm run cf:deploy` publishes a Worker with one Durable Object per room code. That object runs
the authoritative 600 ms clock. Static files come from `dist/`. `npm run cf:dev` runs the same
setup locally.

## Code

| Path | What |
|---|---|
| `src/engine/` | The deterministic tick engine (`game.ts`), the grid (`board.ts`), the shrines (`maps.ts`), the bot (`bot.ts`) and the wire protocol. Shared by the server, the client and the tests. |
| `src/server/room.ts` | One room (lobby, loading, countdown, round, results), independent of the transport. |
| `src/server/story.ts`, `src/engine/kindling.ts` | Story run 1, the Grand Kindling: three Games in a row with the story's lines, Hesta's ring, the fetch-only crew and Lumi's calls; in the relay one crewmate fetches for Rook and the other banks from across the brazier. |
| `src/server/lesson.ts`, `src/engine/lesson.ts` | Story run 2, Lumi's lesson: three rounds with Rook as partner, the pull and call budgets, jammed wisps and the tide pull. |
| `src/client/sound.ts` | Story sound made in code with WebAudio (bank chimes up a D major pentatonic scale, catch, pull hum, slip, Lumi's bell, the eye), plus the music slot in `public/music/`. |
| `src/server/node.ts` | Node server: static files plus `ws`. |
| `cloudflare/worker.ts` | Worker plus the `RoomObject` Durable Object. |
| `src/client/view3d.ts` | The 3D renderer (Three.js): tilted camera, sky, cloud sea, floating plaza, firelight, bloom and the models. |
| `src/client/main.ts` | Lobby, HUD, touch and mouse input, and the frame loop. |
| `src/client/devnotes.ts`, `src/server/devnotes.ts` | The dev-only F1 bug-note window and the endpoint that saves notes and game state to `.devnotes/`. |
| `public/models/`, `public/textures/` | 3D models and floor textures generated with Sogni (see [CREDITS.md](CREDITS.md)). `tools/models.sh` and `tools/textures.py` rebuild them from the raw renders. |
| `tests/` | Vitest: engine rules, shrines, room flow, and bot rounds on every shrine. |
| `tools/smoke.cjs` | Playwright smoke test: a desktop player and a phone player in one room. |
| `tools/rpgm-dump/` | Dumps an RPG Maker XP/VX/Ace game's story, story flags, mechanics and scripts to Markdown in the git-ignored `reference/` folder, for study only. See its [README](tools/rpgm-dump/README.md). |

```bash
npm test          # engine + room tests
npm run typecheck
```

## Quintessence reference

[docs/quintessence/](docs/quintessence/HANDOFF.md) holds a story-beats and mechanics summary of the RPG Maker
game *Quintessence*, written in our own words from a dump made with `tools/rpgm-dump`. Start with
[HANDOFF.md](docs/quintessence/HANDOFF.md). Like the GOP research, it is for study only, and the raw dump stays
out of git.

## Great Orb Project knowledge base

The research behind the rules lives in [docs/gop-knowledge-base.md](docs/gop-knowledge-base.md):
the original minigame's full ruleset, tick engine, altar maps and angle atlas. It is a fan reference
for study only. Its map data describes Jagex's arenas, so nothing from it goes into Lanternfall's
shrines.
